import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import path from "node:path";
import test from "node:test";

const execFileAsync = promisify(execFile);

async function resolveTargetCommit(ref: string) {
  return execFileAsync(
    "/bin/bash",
    ["-lc", `source ./deploy/config.sh && source ./deploy/lib.sh && resolve_target_commit '${ref}'`],
    {
      cwd: process.cwd(),
      env: process.env,
    },
  );
}

test("resolve_target_commit accepts the head of main", async () => {
  const { stdout } = await resolveTargetCommit("main");

  assert.match(stdout.trim(), /^[0-9a-f]{40}$/);
});

test("resolve_target_commit rejects refs that are not deployable from main by default", async () => {
  const history = execFileSync("git", ["rev-list", "--max-count=2", "origin/main"], {
    cwd: process.cwd(),
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter(Boolean);
  const rejectedRef = history[1] ?? "0000000000000000000000000000000000000001";

  await assert.rejects(
    resolveTargetCommit(rejectedRef),
    /Could not resolve git ref|not on origin\/main|behind origin\/main|Deploy origin\/main/i,
  );
});

test("deploy config runs web and cron as separate PM2 processes", () => {
  const configPath = path.join(process.cwd(), "deploy/config.sh");
  const source = readFileSync(configPath, "utf8");

  assert.match(source, /HEALTHCHECK_CMD=/);
  assert.doesNotMatch(source, /assessment-worker/);
  assert.doesNotMatch(source, /worker:assessment-interviews/);
  assert.match(source, /ENABLE_CRON=false pm2 restart "hiring-hq" --update-env/);
  assert.match(source, /ENABLE_CRON=true pm2 restart "hiring-hq-cron" --update-env/);
  assert.match(source, /ENABLE_CRON=true pm2 start npm --name "hiring-hq-cron" -- run worker:cron/);
});

test("production deploy workflow is manual-only and enforces main from GitHub context", () => {
  const workflowPath = path.join(process.cwd(), ".github/workflows/deploy-production.yml");
  const source = readFileSync(workflowPath, "utf8");

  assert.match(source, /workflow_dispatch:/);
  assert.doesNotMatch(source, /workflow_run:/);
  assert.match(source, /environment:\s*production/);
  assert.match(source, /ref:\s*\$\{\{\s*steps\.deploy_target\.outputs\.ref\s*\}\}/);
  assert.match(source, /if:\s*(?:\$\{\{\s*)?github\.ref_name\s*!=\s*'main'(?:\s*\}\})?/);
  assert.doesNotMatch(source, /echo "branch=main" >> "\$GITHUB_OUTPUT"/);
  assert.match(source, /Production deploys must run from main/);
  assert.match(source, /push-to-server\.sh "\$PROD_SSH_HOST" "\$\{\{\s*steps\.deploy_target\.outputs\.ref\s*\}\}"/);
});

test("validation workflow gates merges before production deploy", () => {
  const workflowPath = path.join(process.cwd(), ".github/workflows/validate.yml");
  const source = readFileSync(workflowPath, "utf8");

  assert.match(source, /pull_request:/);
  assert.match(source, /npm ci/);
  assert.match(source, /npm run lint/);
  assert.match(source, /npm run test/);
  assert.match(source, /npm run build/);
});

test("env example matches the PostgreSQL Prisma datasource", () => {
  const envSource = readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
  const schemaSource = readFileSync(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");

  assert.match(schemaSource, /provider = "postgresql"/);
  assert.match(envSource, /DATABASE_URL="postgresql:\/\//);
  assert.doesNotMatch(envSource, /file:\.\/data\/hiring-hq\.db/);
});
