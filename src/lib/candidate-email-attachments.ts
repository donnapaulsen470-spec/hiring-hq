import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { getSetting } from "@/lib/settings";

const execFileAsync = promisify(execFile);

type GogEnv = {
  env: NodeJS.ProcessEnv;
};

type CandidateEmailAttachmentLocation = {
  candidateId: string;
  messageId: string;
  attachmentId: string;
  filename: string;
};

type CandidateEmailAttachmentFile = CandidateEmailAttachmentLocation & {
  storagePath: string;
};

function gogEnv(): GogEnv {
  return {
    env: {
      ...process.env,
      GOG_KEYRING_PASSWORD: process.env.GOG_KEYRING_PASSWORD || "ba-gog-2026",
    },
  };
}

export function getCandidateEmailAttachmentRoot() {
  return path.join(process.cwd(), "data/uploads/candidate-email-attachments");
}

export function sanitizeCandidateEmailAttachmentFilename(filename: string) {
  const baseName = path.basename(filename).trim().replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!baseName) {
    return "attachment.bin";
  }
  return baseName;
}

export function buildCandidateEmailAttachmentStoragePath(input: CandidateEmailAttachmentLocation) {
  const safeFileName = sanitizeCandidateEmailAttachmentFilename(input.filename || input.attachmentId || "attachment.bin");
  return path.join(getCandidateEmailAttachmentRoot(), input.candidateId, input.messageId, input.attachmentId, safeFileName);
}

export async function ensureCandidateEmailAttachmentFile(input: CandidateEmailAttachmentFile) {
  const targetPath = path.resolve(input.storagePath);

  try {
    await fs.access(targetPath);
    return targetPath;
  } catch {
    // download below
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });

  const account = (await getSetting("monica_email_account", "hiring@example.com")).trim();
  await execFileAsync(
    "gog",
    ["gmail", "attachment", input.messageId, input.attachmentId, "--account", account, "--out", targetPath],
    gogEnv(),
  );

  return targetPath;
}
