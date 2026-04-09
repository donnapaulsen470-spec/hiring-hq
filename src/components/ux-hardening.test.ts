import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const metaTrackOnLoadPath = path.join(process.cwd(), "src/components/analytics/meta-track-on-load.tsx");
const inlineCollapsePath = path.join(process.cwd(), "src/components/hiring/inline-collapse.tsx");

test("meta track on load dedupes repeated fires for the same dedupe key", () => {
  const source = readFileSync(metaTrackOnLoadPath, "utf8");

  assert.match(source, /useRef/);
  assert.match(source, /lastFiredDedupeKeyRef/);
  assert.match(source, /if \(dedupeKey && lastFiredDedupeKeyRef\.current === dedupeKey\)/);
  assert.match(source, /lastFiredDedupeKeyRef\.current = dedupeKey/);
});

test("inline collapse exposes expanded state and hides the disclosure icon from screen readers", () => {
  const source = readFileSync(inlineCollapsePath, "utf8");

  assert.match(source, /aria-expanded=\{open\}/);
  assert.match(source, /<span aria-hidden="true">\{open \? "▼" : "▶"\}<\/span>/);
});
