import type { Platform } from "@prisma/client";

import { TEMPLATE_KEYS } from "@/lib/constants";
import { prisma } from "@/lib/db";

const PLATFORM_AUDIT_TEMPLATE_KEYS: Record<"meta" | "google", string> = {
  meta: "audit_assignment_meta",
  google: "audit_assignment_google",
};

type ResolveAuditAssignmentTemplateKeyInput = {
  platform: Platform | null;
  auditAssignmentTemplateKey?: string | null;
  availableTemplateKeys: string[];
};

export function resolveAuditAssignmentTemplateKey(input: ResolveAuditAssignmentTemplateKeyInput) {
  if (input.platform === "both" || input.platform === null || !(input.platform in PLATFORM_AUDIT_TEMPLATE_KEYS)) {
    return TEMPLATE_KEYS.auditAssignmentInvite;
  }

  const expectedTemplateKey = PLATFORM_AUDIT_TEMPLATE_KEYS[input.platform as "meta" | "google"];
  const mappedTemplateKey = input.auditAssignmentTemplateKey?.trim() ?? "";

  if (mappedTemplateKey && !input.availableTemplateKeys.includes(mappedTemplateKey)) {
    throw new Error(`Invalid audit assignment template key: ${mappedTemplateKey}`);
  }

  if (input.availableTemplateKeys.includes(expectedTemplateKey)) {
    if (!mappedTemplateKey) {
      return expectedTemplateKey;
    }

    if (mappedTemplateKey !== expectedTemplateKey) {
      return expectedTemplateKey;
    }
  }

  if (mappedTemplateKey) {
    return mappedTemplateKey;
  }

  return TEMPLATE_KEYS.auditAssignmentInvite;
}

export async function listAuditAssignmentTemplateKeys() {
  const templates = await prisma.emailTemplate.findMany({
    where: {
      templateKey: {
        startsWith: "audit_assignment_",
      },
    },
    orderBy: {
      templateKey: "asc",
    },
    select: {
      templateKey: true,
    },
  });

  return Array.from(new Set([...templates.map((template) => template.templateKey), TEMPLATE_KEYS.auditAssignmentInvite]));
}
