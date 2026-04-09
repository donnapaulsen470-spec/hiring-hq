import bcrypt from "bcryptjs";
import { PrismaClient, RoleStatus } from "@prisma/client";

import { DEFAULT_EMAIL_TEMPLATES, DEFAULT_ROLES, DEFAULT_SETTINGS } from "../src/lib/default-data";
import { seedTrustLevels } from "./seed-trust-levels";

const prisma = new PrismaClient();

async function upsertRoleByTitle(role: (typeof DEFAULT_ROLES)[number]) {
  const existing = await prisma.role.findFirst({ where: { title: role.title } });
  if (existing) {
    return prisma.role.update({
      where: { id: existing.id },
      data: {
        ...role,
        status: RoleStatus.open,
      },
    });
  }

  return prisma.role.create({
    data: {
      ...role,
      status: RoleStatus.open,
    },
  });
}

async function ensureAdminUser() {
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@localhost";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe@123";
  const adminName = process.env.ADMIN_NAME ?? "Admin";
  const forceReset = process.env.SEED_FORCE_ADMIN_RESET === "true";

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existing) {
    const hashed = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        name: adminName,
        password: hashed,
        role: "admin",
      },
    });
    return;
  }

  const updateData: { name?: string; role?: "admin"; password?: string } = {
    name: adminName,
    role: "admin",
  };

  if (forceReset) {
    updateData.password = await bcrypt.hash(adminPassword, 10);
  }

  await prisma.user.update({
    where: { id: existing.id },
    data: updateData,
  });
}

async function main() {
  await ensureAdminUser();

  for (const role of DEFAULT_ROLES) {
    await upsertRoleByTitle(role);
  }

  for (const template of DEFAULT_EMAIL_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { templateKey: template.templateKey },
      update: {
        name: template.name,
        description: template.description,
        subject: template.subject,
        bodyHtml: template.bodyHtml,
        variables: template.variables,
      },
      create: {
        templateKey: template.templateKey,
        name: template.name,
        description: template.description,
        subject: template.subject,
        bodyHtml: template.bodyHtml,
        variables: template.variables,
      },
    });
  }

  for (const [key, value] of DEFAULT_SETTINGS) {
    await prisma.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  await seedTrustLevels(prisma);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
