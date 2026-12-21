#!/usr/bin/env node
// One-command release publisher for FridayPulse.
// Usage: node scripts/release.js [patch|minor|major|x.y.z]
// Requires `gh` CLI authenticated to Rca-Team/FridayPulse and a clean git tree.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;

function nextVersion(current, arg = "patch") {
  if (versionPattern.test(arg)) return arg;
  const [major, minor, patch] = current.split(".").map(Number);
  if (arg === "major") return `${major + 1}.0.0`;
  if (arg === "minor") return `${major}.${minor + 1}.0`;
  if (arg === "patch") return `${major}.${minor}.${patch + 1}`;
  throw Error(`Invalid version bump "${arg}". Use patch, minor, major, or x.y.z.`);
}

const run = (cmd, args) =>
  execFileSync(cmd, args, { cwd: root, stdio: "inherit" });

const target = nextVersion(pkg.version, process.argv[2]);
const tag = `v${target}`;
const match = /github\.com\/([^/]+\/[^/.]+)/.exec(pkg.repository?.url || "");
const repo = match ? match[1] : "Rca-Team/FridayPulse";

console.log(`Preparing Friday release ${tag} for ${repo}...`);
pkg.version = target;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

run("npm", ["test"]);
run("git", ["add", "package.json"]);
run("git", ["commit", "-m", `Release Friday ${tag}`]);
run("git", ["tag", tag]);
run("git", ["push", "origin", "HEAD", tag]);

console.log(`\nPushed ${tag} to ${repo}!`);
console.log(
  `GitHub Actions is now building Windows & macOS installers and publishing the release.`,
);
console.log(`Track progress: https://github.com/${repo}/actions`);
