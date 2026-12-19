import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextRoot = path.dirname(require.resolve("next/package.json"));
const files = [
  path.join(nextRoot, "dist/build/webpack/plugins/flight-manifest-plugin.js"),
  path.join(nextRoot, "dist/esm/build/webpack/plugins/flight-manifest-plugin.js"),
];

const buggy = "if (concatenatedModId) {";
const fixed = "if (concatenatedModId != null) {";

for (const file of files) {
  if (!fs.existsSync(file)) {
    throw new Error(`Next client manifest plugin was not found: ${file}`);
  }
  const source = fs.readFileSync(file, "utf8");
  if (source.includes(fixed) || source.includes("if (concatenatedModId !== null) {")) {
    continue;
  }
  if (!source.includes(buggy)) {
    throw new Error(`Next client manifest plugin did not contain the expected module-id check: ${file}`);
  }
  fs.writeFileSync(file, source.replace(buggy, fixed));
}
