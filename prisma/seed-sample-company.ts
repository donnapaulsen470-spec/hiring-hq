import process from "node:process";

import { PrismaClient } from "@prisma/client";

import { seedBaseData, seedSampleCompanyPreset } from "./seed";

const prisma = new PrismaClient();

async function main() {
  await seedBaseData(prisma);
  await seedSampleCompanyPreset(prisma);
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
