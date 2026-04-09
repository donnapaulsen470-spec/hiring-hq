import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const ndaTokenPagePath = path.join(process.cwd(), "src/app/nda/[token]/page.tsx");

test("nda token page does not call Date.now directly during render", () => {
  const source = readFileSync(ndaTokenPagePath, "utf8");

  assert.doesNotMatch(source, /Date\.now\(\)/);
});

test("nda token page sanitizes rendered html before injecting it", () => {
  const source = readFileSync(ndaTokenPagePath, "utf8");

  assert.match(source, /from ["']@\/lib\/sanitize-html["']/);
  assert.match(source, /const sanitizedHtml = sanitizeHtml\(record\.renderedHtml\)/);
  assert.match(source, /dangerouslySetInnerHTML=\{\{ __html: sanitizedHtml \}\}/);
  assert.doesNotMatch(source, /dangerouslySetInnerHTML=\{\{ __html: record\.renderedHtml \}\}/);
});
