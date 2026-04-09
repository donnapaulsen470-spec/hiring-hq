import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { resolveResumePath } from "@/lib/resume-path";

test("resolveResumePath maps legacy absolute resume paths to the current uploads root", async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "resume-path-"));
  const currentRoot = path.join(tempRoot, "BA-Hiring-HQ", "data/uploads/resumes");
  const legacyRoot = path.join(tempRoot, "monica-hire", "data/uploads/resumes");
  const relativeResumePath = path.join("2024", "candidate-resume.pdf");
  const currentFilePath = path.join(currentRoot, relativeResumePath);
  const legacyFilePath = path.join(legacyRoot, relativeResumePath);

  await fs.mkdir(path.dirname(currentFilePath), { recursive: true });
  await fs.writeFile(currentFilePath, "resume");

  const resolvedPath = await resolveResumePath(legacyFilePath, {
    currentRootDir: currentRoot,
    legacyRootDirs: [legacyRoot],
  });

  assert.equal(resolvedPath, currentFilePath);
});
