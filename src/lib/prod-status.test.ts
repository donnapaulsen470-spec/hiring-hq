import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const scriptPath = path.join(process.cwd(), "scripts/prod-status.ts");
const envExamplePath = path.join(process.cwd(), ".env.example");

test("prod status script requires PROD_HOST instead of falling back to a hardcoded server IP", () => {
  const source = readFileSync(scriptPath, "utf8");
  const envExample = readFileSync(envExamplePath, "utf8");

  assert.match(source, /host:\s*process\.env\.PROD_HOST\?\.trim\(\) \|\| ""/);
  assert.match(source, /throw new Error\("PROD_HOST is required\. Set PROD_HOST or pass --host\."\);/);
  assert.match(source, /PROD_HOST=your-server npm run prod:status/);
  assert.doesNotMatch(source, /5\.223\.63\.92/);
  assert.match(envExample, /^PROD_HOST="replace-me"$/m);
});
