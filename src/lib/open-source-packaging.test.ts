import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const bannedPublicStrings = [
  /Beyond Ads/,
  /Monica from/,
  /Donna/,
  /5\.223\.63\.92/,
  /niceBhaworsenice/,
];

test("public metadata is neutral and docker-first", () => {
  const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
  const envExample = readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
  const deployDoc = readFileSync(path.join(process.cwd(), "docs/github-production-deploy.md"), "utf8");
  const operatingModelDoc = readFileSync(path.join(process.cwd(), "docs/hiring-hq-operating-model.md"), "utf8");
  const license = readFileSync(path.join(process.cwd(), "LICENSE"), "utf8");
  const packageJson = readFileSync(path.join(process.cwd(), "package.json"), "utf8");

  assert.equal(existsSync(path.join(process.cwd(), "Dockerfile")), true);
  assert.equal(existsSync(path.join(process.cwd(), "docker-compose.yml")), true);
  assert.equal(existsSync(path.join(process.cwd(), "docs/docker-compose.md")), true);
  assert.match(readme, /Self-hosted hiring system/i);
  assert.match(readme, /sample company preset/i);
  assert.match(readme, /docker compose up --build/i);
  assert.doesNotMatch(readme, /AI recruiter|small teams/i);

  for (const banned of bannedPublicStrings) {
    assert.doesNotMatch(readme, banned);
    assert.doesNotMatch(deployDoc, banned);
  }

  assert.doesNotMatch(envExample, /hiring@example\.com|monica@example\.com|MONICA_AGENT_SECRET/);
  assert.doesNotMatch(license, /Beyond Ads/);
  assert.match(license, /Hiring HQ contributors|contributors to Hiring HQ/i);
  assert.doesNotMatch(packageJson, /Beyond Ads/);
  assert.match(packageJson, /prisma:seed:sample/);

  for (const source of [operatingModelDoc, deployDoc]) {
    assert.doesNotMatch(source, /Donna|Monica stays inside the product|Asha|Ravi|Kiran|Sentinel/);
  }
});

test("admin-facing packaging avoids internal brand leaks", () => {
  const candidateDetailPage = readFileSync(
    path.join(process.cwd(), "src/app/pipeline/[id]/page.tsx"),
    "utf8",
  );
  const settingsPage = readFileSync(
    path.join(process.cwd(), "src/app/settings/page.tsx"),
    "utf8",
  );

  assert.match(candidateDetailPage, /Assistant Candidate Review/);
  assert.match(candidateDetailPage, /Re-run Assistant Review/);
  assert.match(candidateDetailPage, /Set in company settings/);
  assert.doesNotMatch(candidateDetailPage, /Monica&apos;s Candidate Review/);
  assert.doesNotMatch(candidateDetailPage, /Re-run Monica Review/);
  assert.doesNotMatch(candidateDetailPage, /Banjara Hills, Road No\. 2, Hyderabad/);

  assert.match(settingsPage, /Hiring Email Account/);
  assert.match(settingsPage, /Escalation Alert Email/);
  assert.doesNotMatch(settingsPage, /Monica Email Account/);
  assert.doesNotMatch(settingsPage, /Bhanu Alert Email/);
});

test("public assistant boundaries use neutral route and secret names", () => {
  const envExample = readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
  const envSource = readFileSync(path.join(process.cwd(), "src/lib/env.ts"), "utf8");
  const proxySource = readFileSync(path.join(process.cwd(), "src/proxy.ts"), "utf8");
  const requestSecuritySource = readFileSync(
    path.join(process.cwd(), "src/lib/request-security.ts"),
    "utf8",
  );

  assert.equal(existsSync(path.join(process.cwd(), "src/app/api/assistant")), true);
  assert.equal(existsSync(path.join(process.cwd(), "src/app/api/monica")), false);
  assert.match(envExample, /ASSISTANT_AGENT_SECRET/);
  assert.match(envSource, /ASSISTANT_AGENT_SECRET/);
  assert.doesNotMatch(envSource, /MONICA_AGENT_SECRET/);
  assert.match(proxySource, /\/api\/assistant\//);
  assert.doesNotMatch(proxySource, /\/api\/monica\//);
  assert.match(proxySource, /x-assistant-secret/);
  assert.doesNotMatch(proxySource, /x-monica-secret/);
  assert.match(requestSecuritySource, /x-assistant-secret/);
  assert.doesNotMatch(requestSecuritySource, /x-monica-secret/);
});
