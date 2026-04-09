import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const cssDir = path.join(root, ".next", "static", "css");
const target = path.join(root, "public", "app-fallback.css");

if (!fs.existsSync(cssDir)) {
  throw new Error(`CSS build directory not found: ${cssDir}`);
}

const cssFiles = fs
  .readdirSync(cssDir)
  .filter((file) => file.endsWith(".css"))
  .sort();

if (cssFiles.length === 0) {
  throw new Error(`No CSS files found in ${cssDir}`);
}

const parts = cssFiles.map((file) => {
  const fullPath = path.join(cssDir, file);
  const content = fs.readFileSync(fullPath, "utf8");
  return `/* ${file} */\n${content}`;
});

fs.writeFileSync(target, parts.join("\n\n"), "utf8");
console.log(`[build] wrote fallback stylesheet from ${cssFiles.length} file(s) -> public/app-fallback.css`);
