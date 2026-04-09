import { startCronJobs } from "@/lib/cron";

if (process.env.ENABLE_CRON !== "true") {
  console.log("[cron-worker] ENABLE_CRON is not true. Exiting.");
  process.exit(0);
}

startCronJobs();
console.log("[cron-worker] Monica cron worker booted");
