import path from "node:path";

function normaliseToken(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/\/+/g, "/")
    .replace(/^[-/]+|[-/]+$/g, "");
}

export function toWorkingBranchName(input: string) {
  const normalised = normaliseToken(input);

  if (!normalised) {
    throw new Error("Provide a feature name like settings-page or codex/settings-page.");
  }

  if (normalised === "main") {
    throw new Error("Refusing to create a feature worktree on main.");
  }

  if (normalised.includes("/")) {
    return normalised;
  }

  return `codex/${normalised}`;
}

export function toWorktreePath(repoRoot: string, branchName: string) {
  const leaf = branchName.split("/").filter(Boolean).at(-1);

  if (!leaf) {
    throw new Error(`Cannot derive a worktree path from branch ${branchName}.`);
  }

  return path.join(repoRoot, ".worktrees", leaf);
}

export function describeSyncStatus(ahead: number, behind: number) {
  if (ahead === 0 && behind === 0) {
    return "in sync";
  }

  if (ahead > 0 && behind === 0) {
    return `ahead of origin/main by ${ahead} commit(s)`;
  }

  if (ahead === 0 && behind > 0) {
    return `behind origin/main by ${behind} commit(s)`;
  }

  return `diverged from origin/main (${ahead} ahead, ${behind} behind)`;
}
