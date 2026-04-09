import { PrismaClient } from "@prisma/client";

import { DEFAULT_ROLES } from "../src/lib/default-data";

const prisma = new PrismaClient();
const force = process.argv.includes("--force");

const SHARED_ABOUT = {
  title: "About Hiring HQ",
  text:
    "Hiring HQ is a performance marketing agency based in Hyderabad. The team manages 150+ crores in annual ad spend across Meta, Google, and Amazon for fast-growing D2C brands. We work in pod structures, go deep on fewer brands, and focus on measurable growth outcomes.",
};

function shouldWrite(current: string | null | undefined) {
  return force || !current || !current.trim();
}

async function upsertSharedAbout() {
  const existingTitle = await prisma.appSetting.findUnique({ where: { key: "careers_about_title" } });
  const existingText = await prisma.appSetting.findUnique({ where: { key: "careers_about_text" } });

  if (shouldWrite(existingTitle?.value)) {
    await prisma.appSetting.upsert({
      where: { key: "careers_about_title" },
      update: { value: SHARED_ABOUT.title },
      create: { key: "careers_about_title", value: SHARED_ABOUT.title },
    });
  }

  if (shouldWrite(existingText?.value)) {
    await prisma.appSetting.upsert({
      where: { key: "careers_about_text" },
      update: { value: SHARED_ABOUT.text },
      create: { key: "careers_about_text", value: SHARED_ABOUT.text },
    });
  }
}

async function backfillRoles() {
  for (const roleSeed of DEFAULT_ROLES) {
    const matchingRoles = await prisma.role.findMany({
      where: {
        platform: roleSeed.platform,
        level: roleSeed.level,
      },
      orderBy: { createdAt: "asc" },
    });

    for (const role of matchingRoles) {
      const updateData: Record<string, string | null> = {};

      if (shouldWrite(role.pageIntro) && roleSeed.pageIntro) updateData.pageIntro = roleSeed.pageIntro;
      if (shouldWrite(role.kraText) && roleSeed.kraText) updateData.kraText = roleSeed.kraText;
      if (shouldWrite(role.requirementsText) && roleSeed.requirementsText) updateData.requirementsText = roleSeed.requirementsText;
      if (shouldWrite(role.whyJoinText) && roleSeed.whyJoinText) updateData.whyJoinText = roleSeed.whyJoinText;
      if (shouldWrite(role.growthPathText) && roleSeed.growthPathText) updateData.growthPathText = roleSeed.growthPathText;
      if (shouldWrite(role.compensationText) && roleSeed.compensationText) updateData.compensationText = roleSeed.compensationText;
      if (shouldWrite(role.workModeText) && roleSeed.workModeText) updateData.workModeText = roleSeed.workModeText;

      if (Object.keys(updateData).length > 0) {
        await prisma.role.update({ where: { id: role.id }, data: updateData });
        console.log(`Updated role page content: ${role.title} (${role.id})`);
      }
    }
  }
}

async function main() {
  await upsertSharedAbout();
  await backfillRoles();
  console.log("Role page content backfill complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
