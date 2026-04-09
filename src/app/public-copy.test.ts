import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const careersPagePath = path.join(process.cwd(), "src/app/page.tsx");
const roleApplyPagePath = path.join(process.cwd(), "src/app/apply/[roleId]/page.tsx");
const rolesPagePath = path.join(process.cwd(), "src/app/roles/page.tsx");
const faqDataPath = path.join(process.cwd(), "src/lib/faq-data.ts");
const founderNotePath = path.join(process.cwd(), "src/components/public/founder-note.tsx");
const culturePath = path.join(process.cwd(), "src/components/public/the-culture.tsx");

test("landing page presents a neutral self-hosted product story", () => {
  const source = readFileSync(careersPagePath, "utf8");

  assert.match(source, /Run a structured hiring process without giving up control/i);
  assert.match(source, /sample company preset/i);
  assert.doesNotMatch(source, /fastest growing D2C agency|150\+ crores|pod structures|media buyers/i);
});

test("role-page fallback content uses the sample preset instead of internal agency copy", () => {
  const applySource = readFileSync(roleApplyPagePath, "utf8");
  const rolesSource = readFileSync(rolesPagePath, "utf8");

  assert.match(applySource, /About SampleCo/);
  assert.match(rolesSource, /About SampleCo/);
  assert.match(applySource, /fictional company preset/i);
  assert.match(rolesSource, /fictional company preset/i);
  assert.doesNotMatch(applySource, /performance marketing agency based in Hyderabad|150\+ crores/i);
  assert.doesNotMatch(rolesSource, /performance marketing agency based in Hyderabad|150\+ crores/i);
});

test("faq and support sections stay generic for the public sample company", () => {
  const faqSource = readFileSync(faqDataPath, "utf8");
  const founderNoteSource = readFileSync(founderNotePath, "utf8");
  const cultureSource = readFileSync(culturePath, "utf8");

  assert.doesNotMatch(faqSource, /Hyderabad|Bhanu|Krishna/i);
  assert.doesNotMatch(founderNoteSource, /Bhanu|Krishna|agency|clients/i);
  assert.doesNotMatch(cultureSource, /client|Brand Lead|CPM spike/i);
  assert.match(founderNoteSource, /sample company preset/i);
});
