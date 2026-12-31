import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const source = "node_modules/@mediapipe/tasks-vision/wasm";
mkdirSync("public/wasm", { recursive: true });
for (const file of readdirSync(source)) {
  if (file.startsWith("vision")) copyFileSync(`${source}/${file}`, `public/wasm/${file}`);
}
