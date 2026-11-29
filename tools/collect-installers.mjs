// Copies the installers Tauri just produced into release/<variant>/, because
// both variants are named "Hustle" and therefore bundle to the same file names.
// Run by the tauri:build:men / tauri:build:women scripts.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const variant = process.argv[2];
if (variant !== "men" && variant !== "women") {
  console.error("usage: bun tools/collect-installers.mjs <men|women>");
  process.exit(1);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundleRoot = join(root, "src-tauri", "target", "release", "bundle");
const outDir = join(root, "release", variant);

/** Platform bundle folders hold the installers; only files are collected. */
const folders = ["msi", "nsis", "dmg", "appimage", "deb", "rpm"];

const collected = [];
for (const folder of folders) {
  const dir = join(bundleRoot, folder);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    if (!statSync(file).isFile()) continue;
    collected.push({ file, name });
  }
}

if (collected.length === 0) {
  console.error(`No bundles found in ${bundleRoot}. Build the ${variant} app first.`);
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const { file, name } of collected) {
  cpSync(file, join(outDir, name));
}

console.log(`${variant} installers → ${outDir}`);
for (const { name } of collected) console.log(`  ${name}`);
