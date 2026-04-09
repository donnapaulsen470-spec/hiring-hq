import { Level, Platform, RoleStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

function asInt(value: FormDataEntryValue | null, fallback = 0) {
  const raw = Number.parseInt(String(value ?? ""), 10);
  return Number.isNaN(raw) ? fallback : raw;
}

function asText(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function asOptionalText(value: FormDataEntryValue | null) {
  const text = asText(value);
  return text ? text : null;
}

function safeRedirectPath(path: string, fallback: string) {
  if (!path || !path.startsWith("/")) {
    return fallback;
  }
  if (path.startsWith("//")) {
    return fallback;
  }
  return path;
}

function redirectWithError(request: Request, redirectTo: string, fallback: string, error: string) {
  const targetPath = safeRedirectPath(redirectTo, fallback);
  const url = new URL(targetPath, process.env.APP_URL || request.url);
  url.searchParams.delete("saved");
  url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

export async function POST(request: Request) {
  await requireAdmin();

  const formData = await request.formData();
  const id = asText(formData.get("id"));
  const interviewLink = asText(formData.get("interviewLink"));
  const auditAssignmentTemplateKey = asOptionalText(formData.get("auditAssignmentTemplateKey"));
  const redirectTo = asText(formData.get("redirectTo"));
  const fallback = id ? `/roles/${id}` : "/roles";

  const data = {
    title: asText(formData.get("title")),
    platform: (asOptionalText(formData.get("platform")) as Platform) ?? null,
    level: asText(formData.get("level") || "junior") as Level,
    location: asText(formData.get("location")),
    salaryMin: asInt(formData.get("salaryMin")),
    salaryMax: asInt(formData.get("salaryMax")),
    description: asText(formData.get("description")),
    requirements: asText(formData.get("requirements")),
    headcount: asInt(formData.get("headcount"), 1),
    filledCount: asInt(formData.get("filledCount"), 0),
    interviewLink: interviewLink || null,
    auditAssignmentTemplateKey,
    status: asText(formData.get("status") || "open") as RoleStatus,
    pageIntro: asOptionalText(formData.get("pageIntro")),
    kraText: asOptionalText(formData.get("kraText")),
    requirementsText: asOptionalText(formData.get("requirementsText")),
    whyJoinText: asOptionalText(formData.get("whyJoinText")),
    growthPathText: asOptionalText(formData.get("growthPathText")),
    compensationText: asOptionalText(formData.get("compensationText")),
    workModeText: asOptionalText(formData.get("workModeText")),
  };

  if (!data.title || !data.location || !data.description || !data.requirements) {
    return redirectWithError(request, redirectTo, fallback, "invalid");
  }

  let roleId = id;

  if (id) {
    await prisma.role.update({
      where: { id },
      data,
    });
  } else {
    const created = await prisma.role.create({
      data,
    });
    roleId = created.id;
  }

  const successFallback = roleId ? `/roles/${roleId}?saved=1` : "/roles?saved=1";
  const targetPath = safeRedirectPath(redirectTo, successFallback);

  return NextResponse.redirect(new URL(targetPath, process.env.APP_URL || request.url));
}
