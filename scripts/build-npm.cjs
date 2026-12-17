const fs = require("node:fs");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { bin, exports: entries } = require("../package.json");

// Only clean generated npm files. The Action is built and tracked separately.
fs.rmSync("dist/npm", { recursive: true, force: true });
execFileSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.npm.json"], {
  stdio: "inherit",
});
for (const file of [...Object.values(bin), ...Object.values(entries)]) {
  assert.match(file, /^(\.\/)?dist\/npm\/[\w/-]+\.js$/);
  assert.ok(fs.statSync(file).isFile(), `Missing npm entry point: ${file}`);
}
for (const file of Object.values(bin)) {
  assert.ok(fs.readFileSync(file, "utf8").startsWith("#!/usr/bin/env node"));
  fs.chmodSync(file, 0o755);
}
