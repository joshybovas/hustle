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
const targetRoot = join(root, "src-tauri", "target");
const outDir = join(root, "release", variant);

/** Platform bundle folders hold the installers; only files are collected. */
const folders = ["msi", "nsis", "dmg", "appimage", "deb", "rpm"];

// The dmg folder also holds the disk image helper script and the icon Tauri uses
// to build it, so filter on the installer extensions rather than taking all.
const installerExtensions = [".msi", ".exe", ".dmg", ".appimage", ".deb", ".rpm"];

/**
 * A native build writes to target/release/bundle. A build with --target (for
 * example the macOS universal build) writes to target/<triple>/release/bundle.
 * Look in both, so the same script works for every platform.
 */
function bundleRoots() {
  const roots = [join(targetRoot, "release", "bundle")];
  if (existsSync(targetRoot)) {
    for (const name of readdirSync(targetRoot)) {
      const candidate = join(targetRoot, name, "release", "bundle");
      if (existsSync(candidate)) roots.push(candidate);
    }
  }
  return roots;
}

// Newest file wins, so stale output from an earlier build never shadows the
// installers that were just produced.
const latest = new Map();
for (const bundleRoot of bundleRoots()) {
  for (const folder of folders) {
    const dir = join(bundleRoot, folder);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (!installerExtensions.some((ext) => name.toLowerCase().endsWith(ext))) continue;
      const file = join(dir, name);
      if (!statSync(file).isFile()) continue;
      const mtime = statSync(file).mtimeMs;
      const seen = latest.get(name);
      if (!seen || seen.mtime <= mtime) latest.set(name, { file, mtime });
    }
  }
}

const collected = [...latest.entries()].map(([name, { file }]) => ({ file, name }));

if (collected.length === 0) {
  console.error(`No bundles found under ${targetRoot}. Build the ${variant} app first.`);
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const { file, name } of collected) {
  cpSync(file, join(outDir, name));
}

console.log(`${variant} installers → ${outDir}`);
for (const { name } of collected) console.log(`  ${name}`);
