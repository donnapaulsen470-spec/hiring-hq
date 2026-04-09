import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { upsertSetting } from "@/lib/settings";

const settingKeys = [
  "zia_name",
  "zia_calendar_link",
  "nda_pdf_path",
  "default_audit_deadline_days",
  "sla_review_hours",
  "sla_escalation_hours",
  "monica_email_account",
  "bhanu_alert_email",
  "hiring_email_cc",
  "careers_about_title",
  "careers_about_text",
] as const;

export async function POST(request: Request) {
  await requireAdmin();

  const formData = await request.formData();

  for (const key of settingKeys) {
    if (!formData.has(key)) {
      continue;
    }
    const value = String(formData.get(key) ?? "").trim();
    await upsertSetting(key, value);
  }

  return NextResponse.redirect(new URL("/settings?saved=1", process.env.APP_URL || request.url));
}
