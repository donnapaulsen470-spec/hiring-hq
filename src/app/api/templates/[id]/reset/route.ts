import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DEFAULT_EMAIL_TEMPLATES } from "@/lib/default-data";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await context.params;

  const template = await prisma.emailTemplate.findUnique({ where: { id } });
  if (!template) {
    return NextResponse.redirect(new URL("/templates?error=not_found", process.env.APP_URL || request.url));
  }

  const fallback = DEFAULT_EMAIL_TEMPLATES.find((item) => item.templateKey === template.templateKey);
  if (!fallback) {
    return NextResponse.redirect(new URL(`/templates/${id}?error=no_default`, process.env.APP_URL || request.url));
  }

  await prisma.emailTemplate.update({
    where: { id },
    data: {
      subject: fallback.subject,
      bodyHtml: fallback.bodyHtml,
      variables: fallback.variables,
      isDefault: true,
      updatedById: session.id,
    },
  });

  return NextResponse.redirect(new URL(`/templates/${id}?reset=1`, process.env.APP_URL || request.url));
}
