import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { getVisibleNavItems, NAV_ITEMS } from "@/components/shared/top-nav";

const boardsIndexPath = path.join(process.cwd(), "src/app/boards/page.tsx");
const boardsEngineeringPath = path.join(process.cwd(), "src/app/boards/engineering/page.tsx");
const boardsDonnaPath = path.join(process.cwd(), "src/app/boards/donna/page.tsx");
const boardsMonicaPath = path.join(process.cwd(), "src/app/boards/monica/page.tsx");
const boardShellPath = path.join(process.cwd(), "src/components/boards/board-shell.tsx");
const boardDefinitionsPath = path.join(process.cwd(), "src/lib/boards.ts");
const topNavPath = path.join(process.cwd(), "src/components/shared/top-nav.tsx");
const emailQueuePagePath = path.join(process.cwd(), "src/app/email-queue/page.tsx");

test("top navigation does not expose assessments", () => {
  assert.equal(getVisibleNavItems("admin").some((item) => item.href === "/assessments"), false);
  assert.equal(getVisibleNavItems("reviewer").some((item) => item.href === "/assessments"), false);
  assert.equal(NAV_ITEMS.some((item) => item.href === "/assessments"), false);
});

test("top navigation keeps analytics, hiring process, and candidate documents in the shared nav", () => {
  const hrefs = NAV_ITEMS.map((item) => item.href);

  assert.equal(hrefs.includes("/analytics"), true);
  assert.equal(hrefs.includes("/hiring-process"), true);
  assert.equal(hrefs.includes("/documents"), true);
  assert.equal(hrefs.includes("/nda"), false);
  assert.equal(hrefs.includes("/boards"), false);
});

test("legacy board routes and helpers are removed", () => {
  assert.equal(existsSync(boardsIndexPath), false);
  assert.equal(existsSync(boardsEngineeringPath), false);
  assert.equal(existsSync(boardsDonnaPath), false);
  assert.equal(existsSync(boardsMonicaPath), false);
  assert.equal(existsSync(boardShellPath), false);
  assert.equal(existsSync(boardDefinitionsPath), false);
});

test("top navigation reuses a provided pending manual count instead of always fetching it again", () => {
  const topNavSource = readFileSync(topNavPath, "utf8");
  const emailQueueSource = readFileSync(emailQueuePagePath, "utf8");

  assert.match(topNavSource, /pendingManualCount\?: number/);
  assert.match(topNavSource, /pendingManualCount \?\? await getPendingManualCount\(\)/);
  assert.match(emailQueueSource, /<TopNav user=\{user\} pendingManualCount=\{pendingManual.length\} \/>/);
});
