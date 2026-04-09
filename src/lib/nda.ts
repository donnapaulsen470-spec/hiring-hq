import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createHmac, randomBytes } from "node:crypto";

import PDFDocument from "pdfkit";

import { prisma } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { APP_TIME_ZONE, formatDateIST, formatDateTimeIST } from "@/lib/utils";

const NDA_TOKEN_DAYS = 7;
const DEFAULT_APP_URL = "https://hire.localhost:3001";

function getNdaSecrets() {
  const values = [process.env.NDA_LINK_SECRET, process.env.JWT_SECRET].filter(
    (value): value is string => Boolean(value && value.trim()),
  );
  const unique = Array.from(new Set(values));
  if (unique.length === 0) {
    throw new Error("NDA_LINK_SECRET is missing");
  }
  return unique;
}

function hashNdaTokenWithSecret(token: string, secret: string) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

function hashNdaToken(token: string) {
  return hashNdaTokenWithSecret(token, getNdaSecrets()[0]);
}

function buildNdaTokenHashes(token: string) {
  return Array.from(new Set(getNdaSecrets().map((secret) => hashNdaTokenWithSecret(token, secret))));
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ordinalSuffix(day: number) {
  if (day > 3 && day < 21) return "th";
  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function effectiveDateWithSuffix(date: Date) {
  const day = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: APP_TIME_ZONE,
      day: "2-digit",
    }).format(date),
  );
  const monthYear = new Intl.DateTimeFormat("en-IN", {
    timeZone: APP_TIME_ZONE,
    month: "long",
    year: "numeric",
  }).format(date);

  return `${day}${ordinalSuffix(day)} ${monthYear}`;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function getNdaAuditAccessEmail(input: {
  auditAccessEmail?: string | null;
  stageHistoryReasons?: Array<string | null | undefined>;
}) {
  const stored = input.auditAccessEmail?.trim().toLowerCase() ?? "";
  if (stored && isValidEmail(stored)) {
    return stored;
  }

  for (const reason of input.stageHistoryReasons ?? []) {
    if (!reason) continue;
    const match = reason.match(/Audit access email:\s*([^\s]+)/i);
    const email = match?.[1]?.trim().replace(/[),;:!?]+$/, "").toLowerCase() ?? "";
    if (email && isValidEmail(email)) {
      return email;
    }
  }

  return null;
}

function stripLegacyCandidateBlock(html: string) {
  let sanitized = html;
  sanitized = sanitized.replace(
    /<p><strong>\s*For The Candidate:\s*<\/strong><\/p>\s*<p>\s*Name:\s*_+[\s\S]*?<\/p>\s*<p>\s*Signature:\s*_+[\s\S]*?<\/p>\s*<p>\s*Date:\s*_+[\s\S]*?<\/p>\s*/gi,
    "",
  );
  sanitized = sanitized.replace(/<hr[^>]*>\s*$/i, "");
  return sanitized;
}

function resolvePdfFontPath() {
  const candidates = [
    process.env.NDA_PDF_FONT_PATH,
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function buildNdaLinkFromToken(token: string, origin?: string) {
  const base = (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
  return `${base}/n/${token}`;
}

export function isNdaTokenExpired(tokenExpiresAt: Date, now: Date = new Date()) {
  return tokenExpiresAt.getTime() < now.getTime();
}

export type NdaCompanyConfig = {
  companyName: string;
  legalEntity: string;
  address: string;
  governingLaw: string;
  purposeText: string;
};

export async function getNdaCompanyConfig(): Promise<NdaCompanyConfig> {
  const [companyName, legalEntity, address, governingLaw, purposeText] = await Promise.all([
    getSetting("company_name", "Your Company"),
    getSetting("company_legal_entity", ""),
    getSetting("company_address", ""),
    getSetting("company_governing_law", "applicable local laws"),
    getSetting("nda_purpose_text", "The Candidate has been provided access to certain confidential information solely for the purpose of completing an assessment as part of the recruitment process."),
  ]);
  return { companyName, legalEntity, address, governingLaw, purposeText };
}

export function renderNdaHtmlForCandidate(
  candidate: {
    firstName: string;
    lastName: string;
    currentLocation: string;
  },
  effectiveDate: Date,
  company: NdaCompanyConfig,
) {
  const candidateName = `${candidate.firstName} ${candidate.lastName}`.trim();
  const candidateLocation = candidate.currentLocation || "India";

  const legalLine = company.legalEntity
    ? `<strong>${escapeHtml(company.companyName)}</strong>, a ${escapeHtml(company.legalEntity)}, having its registered office at ${escapeHtml(company.address)} ("Firm" or "Disclosing Party"),`
    : `<strong>${escapeHtml(company.companyName)}</strong>, having its registered office at ${escapeHtml(company.address)} ("Firm" or "Disclosing Party"),`;

  return `
<div style="font-family: Poppins, Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 760px; margin: 0 auto;">
  <h2 style="margin-bottom: 20px;">NON-DISCLOSURE AND CONFIDENTIALITY AGREEMENT</h2>

  <p>This Non-Disclosure and Confidentiality Agreement ("Agreement") is made and entered into on this day of ${escapeHtml(
    effectiveDateWithSuffix(effectiveDate),
  )} ("Effective Date") by and between:</p>

  <p>${legalLine}</p>

  <p>And</p>

  <p><strong>${escapeHtml(candidateName)}</strong>, residing at ${escapeHtml(candidateLocation)}, India. ("Recipient" or "Receiving Party").</p>

  <p>The Disclosing Party and the Receiving Party are hereinafter collectively referred to as the "Parties" and individually as a "Party".</p>

  <p><strong>1. Purpose:</strong> ${escapeHtml(company.purposeText)}</p>

  <p><strong>2. Definition of Confidential Information:</strong> Confidential Information includes any non-public information, whether written, electronic, or verbal, that relates to The Agency's clients, including but not limited to:</p>
  <ul>
    <li>Account login credentials.</li>
    <li>Campaign performance data.</li>
    <li>Financial information or budgets.</li>
    <li>Any other proprietary or sensitive information.</li>
  </ul>

  <p><strong>3. Obligations of the Receiving Party:</strong> The Candidate agrees to:</p>
  <ul>
    <li>Use the confidential information solely for the stated purpose.</li>
    <li>Not disclose, share, or reproduce the confidential information with any third party without prior written consent from The Agency.</li>
    <li>Take all reasonable measures to safeguard the confidential information against unauthorized use or disclosure.</li>
  </ul>

  <p><strong>4. Exclusions from Confidential Information:</strong> Confidential Information does not include information that:</p>
  <ul>
    <li>Is publicly available at the time of disclosure.</li>
    <li>Becomes publicly available through no fault of the Candidate.</li>
    <li>Is rightfully received from a third party without breach of any confidentiality obligation.</li>
  </ul>

  <p><strong>5. Duration:</strong> This Agreement will remain in effect for the duration of the recruitment process.</p>
  <p><strong>6. Breach of Agreement:</strong> Any unauthorized use or disclosure of confidential information by the Candidate will result in immediate disqualification from the recruitment process and may lead to legal action.</p>
  <p><strong>7. Governing Law:</strong> This Agreement will be governed by and construed in accordance with the ${escapeHtml(company.governingLaw)}.</p>
  <p><strong>8. Entire Agreement:</strong> This Agreement constitutes the entire agreement between the parties concerning the subject matter and supersedes all prior agreements or understandings.</p>

</div>
  `.trim();
}

async function generateSignedPdf(input: {
  candidateId: string;
  candidateName: string;
  candidateLocation: string;
  acceptedName: string;
  auditAccessEmail: string;
  acceptedAt: Date;
  company: NdaCompanyConfig;
}) {
  const ndaDir = path.join(process.cwd(), "data/uploads/nda");
  await fsp.mkdir(ndaDir, { recursive: true });

  const fileName = `${input.candidateId}-${input.acceptedAt.getTime()}.pdf`;
  const filePath = path.join(ndaDir, fileName);

  const fontPath = resolvePdfFontPath();
  const doc = new PDFDocument({
    margin: 48,
    ...(fontPath ? { font: fontPath } : {}),
  });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  doc.fontSize(15).text("NON-DISCLOSURE AND CONFIDENTIALITY AGREEMENT", { align: "left" });
  doc.moveDown();

  doc
    .fontSize(11)
    .text(
      `This Agreement is made on ${effectiveDateWithSuffix(input.acceptedAt)} between ${input.company.companyName} and ${input.candidateName}, residing at ${input.candidateLocation}, India.`,
    );

  doc.moveDown(0.7);
  doc.text(
    `1. Purpose: ${input.company.purposeText}`,
  );
  doc.moveDown(0.5);
  doc.text(
    "2. Definition of Confidential Information: Confidential Information includes any non-public information, whether written, electronic, or verbal, that relates to The Agency's clients, including account login credentials, campaign performance data, financial information or budgets, and any other proprietary or sensitive information.",
  );
  doc.moveDown(0.5);
  doc.text(
    "3. Obligations: The Candidate agrees to use confidential information solely for the stated purpose, not disclose or reproduce it without prior written consent from The Agency, and safeguard it against unauthorized use or disclosure.",
  );
  doc.moveDown(0.5);
  doc.text(
    "4. Exclusions: Confidential Information does not include information that is publicly available at the time of disclosure, becomes publicly available through no fault of the Candidate, or is rightfully received from a third party without breach.",
  );
  doc.moveDown(0.5);
  doc.text("5. Duration: This Agreement remains in effect for the duration of the recruitment process.");
  doc.moveDown(0.5);
  doc.text(
    "6. Breach: Unauthorized use or disclosure will result in immediate disqualification and may lead to legal action.",
  );
  doc.moveDown(0.5);
  doc.text(`7. Governing Law: ${input.company.governingLaw}.`);
  doc.moveDown(0.5);
  doc.text("8. Entire Agreement: This document supersedes all prior agreements on this subject.");

  doc.moveDown(1.4);
  doc.fontSize(12).text("For The Candidate", { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(11).text(`Name: ${input.acceptedName}`);
  doc.text(`Audit Access Email: ${input.auditAccessEmail}`);
  doc.text("Signature: Accepted electronically");
  doc.text(`Date: ${formatDateIST(input.acceptedAt)}`);
  doc.text(`Accepted At: ${formatDateTimeIST(input.acceptedAt)}`);

  doc.moveDown();
  const footerAddress = input.company.address ? ` | Regd. Office: ${input.company.address}` : "";
  doc.fontSize(9).fillColor("#64748b").text(`${input.company.companyName}${footerAddress}`, {
    align: "left",
  });

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  return filePath;
}

export async function createOrRotateNdaRecord(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      currentLocation: true,
    },
  });

  if (!candidate) {
    throw new Error("Candidate not found");
  }

  const token = randomBytes(16).toString("base64url");
  const tokenHash = hashNdaToken(token);
  const now = new Date();
  const tokenExpiresAt = new Date(now.getTime() + NDA_TOKEN_DAYS * 24 * 60 * 60 * 1000);
  const companyConfig = await getNdaCompanyConfig();
  const renderedHtml = stripLegacyCandidateBlock(renderNdaHtmlForCandidate(candidate, now, companyConfig));

  const record = await prisma.candidateNda.upsert({
    where: { candidateId },
    update: {
      token: null,
      tokenHash,
      tokenExpiresAt,
      tokenUsedAt: null,
      renderedHtml,
      signedPdfPath: null,
      acceptedName: null,
      acceptedAt: null,
      acceptedIp: null,
      acceptedUserAgent: null,
    },
    create: {
      candidateId,
      token: null,
      tokenHash,
      tokenExpiresAt,
      renderedHtml,
    },
  });

  return {
    ...record,
    link: buildNdaLinkFromToken(token),
  };
}

export async function getNdaByToken(token: string) {
  const tokenHashes = buildNdaTokenHashes(token);

  const record = await prisma.candidateNda.findFirst({
    where: {
      tokenHash: { in: tokenHashes },
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          currentLocation: true,
          stage: true,
          role: {
            select: {
              title: true,
            },
          },
        },
      },
    },
  });

  if (!record) {
    return null;
  }

  const sanitizedHtml = stripLegacyCandidateBlock(record.renderedHtml);
  if (sanitizedHtml !== record.renderedHtml) {
    await prisma.candidateNda.update({
      where: { id: record.id },
      data: { renderedHtml: sanitizedHtml },
    });
    return {
      ...record,
      renderedHtml: sanitizedHtml,
    };
  }

  return record;
}

export async function acceptNdaByToken(input: {
  token: string;
  acceptedName: string;
  auditAccessEmail: string;
  accepted: boolean;
  acceptedIp?: string;
  acceptedUserAgent?: string;
}) {
  const token = input.token.trim();
  const acceptedName = input.acceptedName.trim();
  const auditAccessEmail = input.auditAccessEmail.trim().toLowerCase();

  if (!token) {
    throw new Error("missing_token");
  }
  if (!input.accepted) {
    throw new Error("accept_required");
  }
  if (acceptedName.length < 2) {
    throw new Error("name_required");
  }
  if (!auditAccessEmail) {
    throw new Error("audit_email_required");
  }
  if (!isValidEmail(auditAccessEmail)) {
    throw new Error("audit_email_invalid");
  }

  const tokenHashes = buildNdaTokenHashes(token);

  const record = await prisma.candidateNda.findFirst({
    where: {
      tokenHash: { in: tokenHashes },
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          currentLocation: true,
          stage: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!record || record.candidate.deletedAt) {
    throw new Error("invalid_token");
  }
  if (record.tokenUsedAt || record.acceptedAt) {
    throw new Error("already_used");
  }

  const now = new Date();
  if (record.tokenExpiresAt.getTime() < now.getTime()) {
    throw new Error("expired");
  }

  const companyConfig = await getNdaCompanyConfig();

  const signedPdfPath = await generateSignedPdf({
    candidateId: record.candidate.id,
    candidateName: `${record.candidate.firstName} ${record.candidate.lastName}`.trim(),
    candidateLocation: record.candidate.currentLocation,
    acceptedName,
    auditAccessEmail,
    acceptedAt: now,
    company: companyConfig,
  });

  const updatedHtml = stripLegacyCandidateBlock(renderNdaHtmlForCandidate(record.candidate, now, companyConfig));

  await prisma.$transaction(async (tx) => {
    await tx.candidateNda.update({
      where: { id: record.id },
      data: {
        renderedHtml: updatedHtml,
        signedPdfPath,
        acceptedName,
        auditAccessEmail,
        acceptedAt: now,
        acceptedIp: input.acceptedIp || null,
        acceptedUserAgent: input.acceptedUserAgent || null,
        tokenHash: tokenHashes[0],
        token: null,
        tokenUsedAt: now,
      },
    });

    await tx.candidate.update({
      where: { id: record.candidate.id },
      data: {
        ndaSignedAt: now,
      },
    });

    await tx.stageHistory.create({
      data: {
        candidateId: record.candidate.id,
        fromStage: record.candidate.stage,
        toStage: record.candidate.stage,
        changedBy: "candidate",
        reason: `NDA accepted via secure link. Audit access email: ${auditAccessEmail}`,
      },
    });
  });

  return {
    candidateId: record.candidate.id,
    signedPdfPath,
  };
}
