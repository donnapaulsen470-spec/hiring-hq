import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_LEGACY_RESUME_ROOTS = ["/home/hiringhq/monica-hire/data/uploads/resumes"];

type ResolveResumePathOptions = {
  currentRootDir?: string;
  legacyRootDirs?: string[];
};

function isWithinRoot(filePath: string, rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedFile = path.resolve(filePath);
  const relative = path.relative(resolvedRoot, resolvedFile);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

async function fileExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function resolveResumePath(resumePath: string, options: ResolveResumePathOptions = {}) {
  if (!resumePath) {
    return null;
  }

  const currentRootDir = path.resolve(options.currentRootDir ?? path.join(process.cwd(), "data/uploads/resumes"));
  const legacyRootDirs = options.legacyRootDirs ?? DEFAULT_LEGACY_RESUME_ROOTS;
  const resolvedInput = path.isAbsolute(resumePath) ? path.resolve(resumePath) : path.resolve(currentRootDir, resumePath);
  const candidatePaths = new Set<string>([resolvedInput]);

  for (const legacyRootDir of legacyRootDirs) {
    const resolvedLegacyRoot = path.resolve(legacyRootDir);
    const relative = path.relative(resolvedLegacyRoot, resolvedInput);
    if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
      candidatePaths.add(path.join(currentRootDir, relative));
    }
  }

  for (const candidatePath of candidatePaths) {
    if (!isWithinRoot(candidatePath, currentRootDir)) {
      continue;
    }

    if (await fileExists(candidatePath)) {
      return candidatePath;
    }
  }

  return null;
}
