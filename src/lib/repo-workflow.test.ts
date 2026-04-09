import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { describeSyncStatus, toWorkingBranchName, toWorktreePath } from "@/lib/repo-workflow";

test("toWorkingBranchName prefixes codex for plain feature names", () => {
  assert.equal(toWorkingBranchName("settings-page"), "codex/settings-page");
});

test("toWorkingBranchName keeps an explicit branch prefix", () => {
  assert.equal(toWorkingBranchName("codex/settings-page"), "codex/settings-page");
});

test("toWorktreePath uses the .worktrees directory and the branch leaf name", () => {
  assert.equal(
    toWorktreePath("/Users/donnapaulsen/monica-hire", "codex/settings-page"),
    path.join("/Users/donnapaulsen/monica-hire", ".worktrees", "settings-page"),
  );
});

test("describeSyncStatus reports when refs are aligned", () => {
  assert.equal(describeSyncStatus(0, 0), "in sync");
});

test("describeSyncStatus reports when a ref is behind origin/main", () => {
  assert.equal(describeSyncStatus(0, 2), "behind origin/main by 2 commit(s)");
});

test("describeSyncStatus reports when a ref has unique commits", () => {
  assert.equal(describeSyncStatus(1, 0), "ahead of origin/main by 1 commit(s)");
});
