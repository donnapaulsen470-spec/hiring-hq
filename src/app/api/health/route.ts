import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

const execFileAsync = promisify(execFile);
const DISK_MIN_FREE_BYTES = 1_000_000_000;

type CheckResult = {
  ok: boolean;
  detail: string;
};

async function checkDb(): Promise<CheckResult> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, detail: "db ok" };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "db failed" };
  }
}

async function checkGog(): Promise<CheckResult> {
  try {
    const { stdout } = await execFileAsync("gog", ["--version"]);
    return { ok: true, detail: stdout.trim() || "gog available" };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "gog unavailable" };
  }
}

async function checkUploads(): Promise<CheckResult> {
  try {
    const roots = ["data/uploads/resumes", "data/uploads/nda"];
    for (const rel of roots) {
      const dir = path.join(process.cwd(), rel);
      await fs.mkdir(dir, { recursive: true });
      await fs.access(dir, fs.constants.R_OK | fs.constants.W_OK);
    }

    return { ok: true, detail: "uploads rw ok" };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "uploads unavailable" };
  }
}

async function checkDisk(): Promise<CheckResult> {
  try {
    const { stdout } = await execFileAsync("df", ["-Pk", process.cwd()]);
    const lines = stdout.trim().split("\n");
    const dataLine = lines[lines.length - 1] || "";
    const parts = dataLine.trim().split(/\s+/);
    const availableKb = Number.parseInt(parts[3] || "0", 10);
    const availableBytes = availableKb * 1024;

    if (!Number.isFinite(availableBytes)) {
      return { ok: false, detail: "disk parse failed" };
    }

    if (availableBytes < DISK_MIN_FREE_BYTES) {
      return { ok: false, detail: `low disk: ${availableBytes} bytes free` };
    }

    return { ok: true, detail: `free ${availableBytes} bytes` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "disk check failed" };
  }
}

export async function GET(request: Request) {
  const [db, gog, uploads, disk] = await Promise.all([checkDb(), checkGog(), checkUploads(), checkDisk()]);
  const assistantAuth = verifyAssistantAgentRequest(request);

  const checks = { db, gog, uploads, disk };
  const issues = Object.entries(checks)
    .filter(([, value]) => !value.ok)
    .map(([name, value]) => `${name}: ${value.detail}`);

  const ok = issues.length === 0;

  if (!assistantAuth.ok) {
    return NextResponse.json(
      {
        ok,
        service: "ba-hiring-hq",
      },
      { status: ok ? 200 : 503 },
    );
  }

  return NextResponse.json(
    {
      ok,
      service: "ba-hiring-hq",
      checks,
      issues,
    },
    { status: ok ? 200 : 503 },
  );
}
