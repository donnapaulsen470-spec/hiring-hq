import fs from "node:fs/promises";

import { NextRequest, NextResponse } from "next/server";

import { getMonicaReviewResume } from "@/lib/monica-review";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  try {
    const resume = await getMonicaReviewResume(id);
    const fileBuffer = await fs.readFile(resume.path);
    const safeName = resume.resumeOriginalName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const extension = safeName.toLowerCase().split(".").pop();
    const contentType =
      extension === "docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : extension === "doc"
          ? "application/msword"
          : "application/pdf";

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeName}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resume file not found";
    const status = message === "Review job not found" ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
