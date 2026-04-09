import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const templateDetailPagePath = path.join(process.cwd(), "src/app/templates/[id]/page.tsx");

test("template detail page sanitizes preview html before rendering", () => {
  const source = readFileSync(templateDetailPagePath, "utf8");

  assert.match(source, /from ["']@\/lib\/sanitize-html["']/);
  assert.match(source, /const sanitizedPreview = sanitizeHtml\(preview\)/);
  assert.match(source, /dangerouslySetInnerHTML=\{\{ __html: sanitizedPreview \}\}/);
  assert.doesNotMatch(source, /dangerouslySetInnerHTML=\{\{ __html: preview \}\}/);
});
