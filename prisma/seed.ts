import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import bcrypt from "bcryptjs";
import { PrismaClient, RoleStatus } from "@prisma/client";

import { DEFAULT_EMAIL_TEMPLATES, DEFAULT_ROLES, DEFAULT_SETTINGS } from "../src/lib/default-data";
import { seedTrustLevels } from "./seed-trust-levels";

const prisma = new PrismaClient();

export async function upsertRoleByTitle(prismaClient: PrismaClient, role: (typeof DEFAULT_ROLES)[number]) {
  const existing = await prismaClient.role.findFirst({ where: { title: role.title } });
  if (existing) {
    return prismaClient.role.update({
      where: { id: existing.id },
      data: {
        ...role,
        status: RoleStatus.open,
      },
    });
  }

  return prismaClient.role.create({
    data: {
      ...role,
      status: RoleStatus.open,
    },
  });
}

export async function ensureAdminUser(prismaClient: PrismaClient) {
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@localhost";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe@123";
  const adminName = process.env.ADMIN_NAME ?? "Admin";
  const forceReset = process.env.SEED_FORCE_ADMIN_RESET === "true";

  const existing = await prismaClient.user.findUnique({ where: { email: adminEmail } });

  if (!existing) {
    const hashed = await bcrypt.hash(adminPassword, 10);
    await prismaClient.user.create({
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

  await prismaClient.user.update({
    where: { id: existing.id },
    data: updateData,
  });
}

export async function seedBaseData(prismaClient: PrismaClient) {
  await ensureAdminUser(prismaClient);
  for (const template of DEFAULT_EMAIL_TEMPLATES) {
    await prismaClient.emailTemplate.upsert({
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
    await prismaClient.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  await seedTrustLevels(prismaClient);
}

export async function seedSampleCompanyPreset(prismaClient: PrismaClient) {
  for (const role of DEFAULT_ROLES) {
    await upsertRoleByTitle(prismaClient, role);
  }
}

async function main() {
  await seedBaseData(prisma);
}

const executedDirectly = process.argv[1]
  ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  : false;

if (executedDirectly) {
  main()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
