import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const pagePaths = [
  "src/app/apply/[roleId]/page.tsx",
  "src/app/call/[token]/page.tsx",
  "src/app/nda/[token]/page.tsx",
  "src/app/status/[token]/page.tsx",
  "src/app/background-verification/[token]/page.tsx",
  "src/app/reference-check/[token]/page.tsx",
  "src/app/settings/page.tsx",
];

test("candidate-facing pages reuse the shared contact email constant", () => {
  // Pages that import CONTACT_EMAIL directly
  for (const relativePath of pagePaths) {
    const source = readFileSync(path.join(process.cwd(), relativePath), "utf8");

    assert.match(source, /CONTACT_EMAIL|CareersFooter/);
    assert.doesNotMatch(source, /monica@example\.com/);
  }

  // The CareersFooter component must use the shared constant
  const footer = readFileSync(path.join(process.cwd(), "src/components/public/careers-footer.tsx"), "utf8");
  assert.match(footer, /CONTACT_EMAIL/);
  assert.doesNotMatch(footer, /monica@example\.com/);

  // The landing page uses CareersFooter which provides the contact email
  const landing = readFileSync(path.join(process.cwd(), "src/app/page.tsx"), "utf8");
  assert.match(landing, /CareersFooter/);
  assert.doesNotMatch(landing, /monica@example\.com/);
});
