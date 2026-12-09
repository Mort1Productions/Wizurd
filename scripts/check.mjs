import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(entries.map(entry => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? collect(filename) : /\.m?js$/.test(entry.name) ? [filename] : [];
  }));
  return groups.flat();
}

const files = (await Promise.all(["public", "scripts", "server"].map(dir => collect(path.join(root, dir))))).flat();
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/(?:\bfrom\s+|\bimport\s*)["'](\.[^"']+)["']/g)) {
    await access(path.resolve(path.dirname(file), match[1]));
  }
}
console.log(`Checked syntax and relative import paths in ${files.length} JavaScript files.`);

await import("./check-sprites.mjs");
