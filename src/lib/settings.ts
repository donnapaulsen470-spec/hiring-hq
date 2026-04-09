import { prisma } from "@/lib/db";

export async function getSetting(key: string, fallback = "") {
  const setting = await prisma.appSetting.findUnique({ where: { key } });
  return setting?.value ?? fallback;
}

export async function getSettingsMap() {
  const settings = await prisma.appSetting.findMany();
  return settings.reduce<Record<string, string>>((acc, current) => {
    acc[current.key] = current.value;
    return acc;
  }, {});
}

export async function upsertSetting(key: string, value: string) {
  return prisma.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}
