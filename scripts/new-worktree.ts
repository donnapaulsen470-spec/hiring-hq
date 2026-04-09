import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { toWorkingBranchName, toWorktreePath } from "@/lib/repo-workflow";

function read(command: string, args: string[], cwd: string) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function run(command: string, args: string[], cwd: string) {
  execFileSync(command, args, {
    cwd,
    stdio: "inherit",
  });
}

function printUsage() {
  console.log("Usage: npm run worktree:new -- <feature-name> [base-ref]");
  console.log("Example: npm run worktree:new -- settings-page");
  console.log("Example: npm run worktree:new -- codex/settings-page origin/main");
}

const [featureName, baseRef = "origin/main"] = process.argv.slice(2);

if (!featureName || featureName === "--help" || featureName === "-h") {
  printUsage();
  process.exit(featureName ? 0 : 1);
}

const repoRoot = read("git", ["rev-parse", "--show-toplevel"], process.cwd());
const branchName = toWorkingBranchName(featureName);
const worktreePath = toWorktreePath(repoRoot, branchName);

if (fs.existsSync(worktreePath)) {
  throw new Error(`Worktree path already exists: ${worktreePath}`);
}

const existingBranch = read("git", ["branch", "--list", branchName], repoRoot);

if (existingBranch) {
  throw new Error(`Branch already exists: ${branchName}`);
}

run("git", ["fetch", "origin", "main"], repoRoot);
fs.mkdirSync(path.dirname(worktreePath), { recursive: true });
run("git", ["worktree", "add", "-b", branchName, worktreePath, baseRef], repoRoot);

console.log("");
console.log(`Worktree ready: ${worktreePath}`);
console.log(`Branch: ${branchName}`);
console.log(`Base ref: ${baseRef}`);
console.log("Next steps:");
console.log(`  cd ${worktreePath}`);
console.log("  npm ci");
console.log("  npm run test");

