import { execFileSync } from "node:child_process";
import process from "node:process";

import { describeSyncStatus } from "@/lib/repo-workflow";

type Options = {
  appDir: string;
  host: string;
  skipFetch: boolean;
  user: string;
};

function read(command: string, args: string[], cwd?: string) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function tryRead(command: string, args: string[], cwd?: string) {
  try {
    return read(command, args, cwd);
  } catch {
    return "";
  }
}

function sshRead(target: string, command: string) {
  return read("ssh", [target, command]);
}

function trySshRead(target: string, command: string) {
  return tryRead("ssh", [target, command]);
}

function parseArgs(argv: string[]) {
  const options: Options = {
    appDir: "/home/hiringhq/BA-Hiring-HQ",
    host: process.env.PROD_HOST?.trim() || "",
    skipFetch: false,
    user: "hiringhq",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === "--host") {
      options.host = argv[index + 1] ?? options.host;
      index += 1;
      continue;
    }

    if (token === "--user") {
      options.user = argv[index + 1] ?? options.user;
      index += 1;
      continue;
    }

    if (token === "--app-dir") {
      options.appDir = argv[index + 1] ?? options.appDir;
      index += 1;
      continue;
    }

    if (token === "--no-fetch") {
      options.skipFetch = true;
      continue;
    }

    if (token === "--help" || token === "-h") {
      console.log(
        "Usage: PROD_HOST=your-server npm run prod:status -- [--host your-server] [--user hiringhq] [--app-dir /home/hiringhq/BA-Hiring-HQ] [--no-fetch]",
      );
      process.exit(0);
    }
  }

  if (!options.host) {
    throw new Error("PROD_HOST is required. Set PROD_HOST or pass --host.");
  }

  return options;
}

function compareToOriginMain(repoRoot: string, ref: string) {
  const counts = read("git", ["rev-list", "--left-right", "--count", `${ref}...origin/main`], repoRoot);
  const [aheadText = "0", behindText = "0"] = counts.split(/\s+/);

  return describeSyncStatus(Number.parseInt(aheadText, 10), Number.parseInt(behindText, 10));
}

const options = parseArgs(process.argv.slice(2));
const repoRoot = read("git", ["rev-parse", "--show-toplevel"], process.cwd());
const sshTarget = `${options.user}@${options.host}`;

if (!options.skipFetch) {
  execFileSync("git", ["fetch", "origin", "main"], {
    cwd: repoRoot,
    stdio: "inherit",
  });
}

const currentBranch = read("git", ["rev-parse", "--abbrev-ref", "HEAD"], repoRoot);
const currentCommit = read("git", ["rev-parse", "HEAD"], repoRoot);
const localMainCommit = read("git", ["rev-parse", "main"], repoRoot);
const originMainCommit = read("git", ["rev-parse", "origin/main"], repoRoot);

const deployMetaRaw = sshRead(sshTarget, `cat /home/${options.user}/backups/deploy/monica-hire/current.json`);
const deployMeta = JSON.parse(deployMetaRaw) as {
  appDir?: string;
  deployedAt?: string;
  deployedCommit?: string;
  deployedRef?: string;
};

const pm2Raw = sshRead(sshTarget, "pm2 jlist");
const pm2Processes = JSON.parse(pm2Raw) as Array<{ name?: string; pm2_env?: { status?: string } }>;
const healthCode = trySshRead(sshTarget, "bash -lc 'curl -s -o /dev/null -w \"%{http_code}\" http://127.0.0.1:3001/api/health || true'");
const appUrl = trySshRead(
  sshTarget,
  `bash -lc 'if [ -f "${options.appDir}/.env" ]; then grep "^APP_URL=" "${options.appDir}/.env" | cut -d= -f2- | tr -d "\\r" | sed "s/^\\\"//; s/\\\"$//"; fi'`,
);

const webProcess = pm2Processes.find((entry) => entry.name === "hiring-hq");
const cronProcess = pm2Processes.find((entry) => entry.name === "hiring-hq-cron");
const deployedCommit = deployMeta.deployedCommit ?? "";
const deployedSync = deployedCommit ? compareToOriginMain(repoRoot, deployedCommit) : "unknown";
const currentSync = compareToOriginMain(repoRoot, currentCommit);

console.log("Hiring HQ production status");
console.log("");
console.log(`Repo root: ${repoRoot}`);
console.log(`Current branch: ${currentBranch}`);
console.log(`Current commit: ${currentCommit}`);
console.log(`Current branch vs origin/main: ${currentSync}`);
console.log(`Local main: ${localMainCommit}`);
console.log(`Origin main: ${originMainCommit}`);
console.log("");
console.log(`VPS host: ${options.host}`);
console.log(`App dir: ${deployMeta.appDir ?? options.appDir}`);
console.log(`App URL: ${appUrl || "unknown"}`);
console.log(`Deployed ref: ${deployMeta.deployedRef ?? "unknown"}`);
console.log(`Deployed commit: ${deployedCommit || "unknown"}`);
console.log(`Deployed at: ${deployMeta.deployedAt ?? "unknown"}`);
console.log(`Deployed commit vs origin/main: ${deployedSync}`);
console.log(`PM2 hiring-hq: ${webProcess?.pm2_env?.status ?? "missing"}`);
console.log(`PM2 hiring-hq-cron: ${cronProcess?.pm2_env?.status ?? "missing"}`);
console.log(`Health endpoint: ${healthCode || "unknown"}`);

if (webProcess?.pm2_env?.status !== "online") {
  process.exitCode = 1;
}

if (cronProcess?.pm2_env?.status !== "online") {
  process.exitCode = 1;
}

if (healthCode && healthCode !== "200" && healthCode !== "302") {
  process.exitCode = 1;
}
