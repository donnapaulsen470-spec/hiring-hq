import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const pipelinePagePath = path.join(process.cwd(), "src/app/pipeline/[id]/page.tsx");

test("pipeline detail page exposes a public status resend action", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.match(source, /publicStatusSent/);
  assert.match(source, /api\/candidates\/\$\{candidate\.id\}\/public-status\/resend/);
  assert.match(source, /Resend status link/);
});
