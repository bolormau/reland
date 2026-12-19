// Hand control runs from our own files: the library goes into public/hand/v<version>, next to the model (which is in git).
// The version is in the folder name, so the browser can keep the files for a year.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
const from = "node_modules/@mediapipe/tasks-vision";
const { version } = JSON.parse(readFileSync(`${from}/package.json`, "utf8"));
for (const name of readdirSync("public/hand")) if (/^v\d/.test(name)) rmSync(`public/hand/${name}`, { recursive: true, force: true });
const to = `public/hand/v${version}`;
mkdirSync(to, { recursive: true });
for (const file of ["vision_bundle.mjs", "LICENSE", "wasm/vision_wasm_module_internal.js", "wasm/vision_wasm_module_internal.wasm"]) cpSync(`${from}/${file}`, `${to}/${file}`);
console.log(`Hand control files copied to ${to}`);
