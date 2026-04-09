import { createHmac, timingSafeEqual } from "node:crypto";

import { jwtVerify } from "jose";

const DEFAULT_APP_URL = "https://localhost:3001";

const CS2_PREFIX = "cs2";
const CS2_PAYLOAD_BYTES = 21; // 16 (candidate uuid) + 1 (stage) + 4 (exp unix)
const CS2_SIGNATURE_BYTES = 8;

const CS1_PREFIX = "cs1";
const CS1_PAYLOAD_LENGTH = 40; // 32 (candidate uuid hex) + 1 (stage code) + 7 (exp base36)
const CS1_SIGNATURE_LENGTH = 16;

export type CallScheduleStage = "zia_call" | "founder_call" | "founder_call_2" | "technical_review";

type CallSchedulePayload = {
  typ: "call_schedule";
  candidateId: string;
  stage: CallScheduleStage;
};

function getCallSecrets() {
  const values = [process.env.CALL_LINK_SECRET, process.env.JWT_SECRET].filter(
    (value): value is string => Boolean(value && value.trim()),
  );
  const unique = Array.from(new Set(values));
  if (unique.length === 0) {
    throw new Error("CALL_LINK_SECRET is missing");
  }
  return unique;
}

function getSigningCallSecret() {
  return getCallSecrets()[0];
}

function getCallSecretBytesList() {
  return getCallSecrets().map((secret) => new TextEncoder().encode(secret));
}

function getBaseUrl(origin?: string) {
  return (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
}

function parseExpiresInToUnix(expiresIn: string) {
  const now = Math.floor(Date.now() / 1000);
  const day = expiresIn.match(/^(\d+)d$/);
  if (day) return now + Number.parseInt(day[1], 10) * 24 * 60 * 60;

  const hour = expiresIn.match(/^(\d+)h$/);
  if (hour) return now + Number.parseInt(hour[1], 10) * 60 * 60;

  return now + 7 * 24 * 60 * 60;
}

function normalizeCandidateId(candidateId: string) {
  const compact = candidateId.toLowerCase().replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/.test(compact)) {
    throw new Error("Invalid candidate id format");
  }
  return compact;
}

function compactToUuid(compact: string) {
  return `${compact.slice(0, 8)}-${compact.slice(8, 12)}-${compact.slice(12, 16)}-${compact.slice(16, 20)}-${compact.slice(20)}`;
}

function uuidToBuffer(candidateId: string) {
  return Buffer.from(normalizeCandidateId(candidateId), "hex");
}

function bufferToUuid(bytes: Buffer) {
  return compactToUuid(bytes.toString("hex"));
}

function stageToByte(stage: CallScheduleStage) {
  if (stage === "zia_call") return 1;
  if (stage === "founder_call") return 2;
  if (stage === "founder_call_2") return 3;
  return 4;
}

function byteToStage(value: number): CallScheduleStage | null {
  if (value === 1) return "zia_call";
  if (value === 2) return "founder_call";
  if (value === 3) return "founder_call_2";
  if (value === 4) return "technical_review";
  return null;
}

function codeToStage(code: string): CallScheduleStage | null {
  if (code === "z") return "zia_call";
  if (code === "f") return "founder_call";
  if (code === "g") return "founder_call_2";
  if (code === "t") return "technical_review";
  return null;
}

function safeEqual(left: Buffer, right: Buffer) {
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function signCs2WithSecret(payload: Buffer, secret: string) {
  return createHmac("sha256", secret).update(payload).digest().subarray(0, CS2_SIGNATURE_BYTES);
}

function signCs2(payload: Buffer) {
  return signCs2WithSecret(payload, getSigningCallSecret());
}

function signCs1WithSecret(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url").slice(0, CS1_SIGNATURE_LENGTH);
}

export async function createCallScheduleToken(candidateId: string, stage: CallScheduleStage, expiresIn: string = "7d") {
  const expUnix = parseExpiresInToUnix(expiresIn);

  const payload = Buffer.alloc(CS2_PAYLOAD_BYTES);
  uuidToBuffer(candidateId).copy(payload, 0);
  payload.writeUInt8(stageToByte(stage), 16);
  payload.writeUInt32BE(expUnix, 17);

  const signature = signCs2(payload);
  const body = Buffer.concat([payload, signature]).toString("base64url");
  return `${CS2_PREFIX}${body}`;
}

function verifyCs2Token(token: string): CallSchedulePayload | null {
  if (!token.startsWith(CS2_PREFIX)) {
    return null;
  }

  const raw = token.slice(CS2_PREFIX.length);
  let decoded: Buffer;
  try {
    decoded = Buffer.from(raw, "base64url");
  } catch {
    return null;
  }

  if (decoded.length !== CS2_PAYLOAD_BYTES + CS2_SIGNATURE_BYTES) {
    return null;
  }

  const payload = decoded.subarray(0, CS2_PAYLOAD_BYTES);
  const signature = decoded.subarray(CS2_PAYLOAD_BYTES);
  const validSignature = getCallSecrets().some((secret) => safeEqual(signature, signCs2WithSecret(payload, secret)));

  if (!validSignature) {
    return null;
  }

  const stage = byteToStage(payload.readUInt8(16));
  if (!stage) {
    return null;
  }

  const expUnix = payload.readUInt32BE(17);
  if (expUnix < Math.floor(Date.now() / 1000)) {
    return null;
  }

  const candidateId = bufferToUuid(payload.subarray(0, 16));
  return {
    typ: "call_schedule",
    candidateId,
    stage,
  };
}

function verifyCs1Token(token: string): CallSchedulePayload | null {
  if (!token.startsWith(CS1_PREFIX) || token.length !== CS1_PREFIX.length + CS1_PAYLOAD_LENGTH + CS1_SIGNATURE_LENGTH) {
    return null;
  }

  const body = token.slice(CS1_PREFIX.length, CS1_PREFIX.length + CS1_PAYLOAD_LENGTH);
  const signature = token.slice(CS1_PREFIX.length + CS1_PAYLOAD_LENGTH);
  const validSignature = getCallSecrets().some((secret) => {
    const expected = signCs1WithSecret(body, secret);
    return safeEqual(Buffer.from(signature), Buffer.from(expected));
  });

  if (!validSignature) {
    return null;
  }

  const candidateHex = body.slice(0, 32);
  const stageCode = body.slice(32, 33);
  const expEncoded = body.slice(33);

  if (!/^[0-9a-f]{32}$/.test(candidateHex)) {
    return null;
  }

  const stage = codeToStage(stageCode);
  if (!stage) {
    return null;
  }

  const expUnix = Number.parseInt(expEncoded, 36);
  if (!Number.isFinite(expUnix) || expUnix < Math.floor(Date.now() / 1000)) {
    return null;
  }

  return {
    typ: "call_schedule",
    candidateId: compactToUuid(candidateHex),
    stage,
  };
}

async function verifyLegacyJwtToken(token: string): Promise<CallSchedulePayload | null> {
  for (const secretBytes of getCallSecretBytesList()) {
    try {
      const { payload } = await jwtVerify(token, secretBytes);

      const candidateId = typeof payload.candidateId === "string" ? payload.candidateId : "";
      const stage = payload.stage;
      const type = payload.typ;

      if (type !== "call_schedule") return null;
      if (!candidateId) return null;
      if (stage !== "zia_call" && stage !== "founder_call" && stage !== "founder_call_2" && stage !== "technical_review") return null;

      return {
        typ: "call_schedule",
        candidateId,
        stage,
      };
    } catch {
      // continue with next secret
    }
  }

  return null;
}

export async function verifyCallScheduleToken(token: string): Promise<CallSchedulePayload | null> {
  const cs2 = verifyCs2Token(token);
  if (cs2) return cs2;

  const cs1 = verifyCs1Token(token);
  if (cs1) return cs1;

  // Backward compatibility for old JWT-based links
  return verifyLegacyJwtToken(token);
}

export function buildCallScheduleLinkFromToken(token: string, origin?: string) {
  return `${getBaseUrl(origin)}/c/${token}`;
}

export async function createCallScheduleLink(candidateId: string, stage: CallScheduleStage, origin?: string) {
  const token = await createCallScheduleToken(candidateId, stage);
  return buildCallScheduleLinkFromToken(token, origin);
}
