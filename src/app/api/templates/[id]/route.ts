import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { templateTextToHtml } from "@/lib/template-format";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await context.params;
  const formData = await request.formData();
  const subject = String(formData.get("subject") ?? "").trim();
  const bodyText = String(formData.get("bodyText") ?? "").trim();
  const bodyHtmlFromLegacyField = String(formData.get("bodyHtml") ?? "").trim();
  const bodyHtml = bodyText ? templateTextToHtml(bodyText) : bodyHtmlFromLegacyField;

  if (!subject || !bodyHtml) {
    return NextResponse.redirect(new URL(`/templates/${id}?error=missing`, process.env.APP_URL || request.url));
  }

  await prisma.emailTemplate.update({
    where: { id },
    data: {
      subject,
      bodyHtml,
      isDefault: false,
      updatedById: session.id,
    },
  });

  return NextResponse.redirect(new URL(`/templates/${id}?saved=1`, process.env.APP_URL || request.url));
}
