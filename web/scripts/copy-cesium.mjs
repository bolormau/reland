// Cesium loads its workers and styles from static files, so we copy its build into public/cesium.
import { cpSync, rmSync } from "node:fs";
rmSync("public/cesium", { recursive: true, force: true });
cpSync("node_modules/cesium/Build/Cesium", "public/cesium", { recursive: true });
console.log("Cesium files copied to public/cesium");
