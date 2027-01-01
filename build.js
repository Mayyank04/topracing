import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

mkdirSync("public/vendor", { recursive: true });
for (const name of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${name}`, `public/vendor/${name}`);
}
copyFileSync("node_modules/three/LICENSE", "public/vendor/THREE-LICENSE.txt");

const jsmFiles = [
  "loaders/GLTFLoader.js",
  "utils/BufferGeometryUtils.js",
  "utils/SkeletonUtils.js",
  "postprocessing/EffectComposer.js",
  "postprocessing/RenderPass.js",
  "postprocessing/UnrealBloomPass.js",
  "postprocessing/OutputPass.js",
  "postprocessing/Pass.js",
  "postprocessing/ShaderPass.js",
  "postprocessing/MaskPass.js",
  "shaders/CopyShader.js",
  "shaders/LuminosityHighPassShader.js",
  "shaders/OutputShader.js",
];

for (const rel of jsmFiles) {
  const src = `node_modules/three/examples/jsm/${rel}`;
  const dst = `public/vendor/${rel}`;
  mkdirSync(path.dirname(dst), { recursive: true });
  const code = readFileSync(src, "utf8")
    .replaceAll("from 'three';", "from '../three.module.js';")
    .replaceAll('from "three";', 'from "../three.module.js";');
  writeFileSync(dst, code);
}

copyFileSync("race.js", "public/race.js");
