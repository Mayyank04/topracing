import "./build.js";
import { readFileSync, writeFileSync } from "node:fs";

const readText = (p) => readFileSync(p, "utf8");
const toDataUrl = (mime, content) =>
  `data:${mime};base64,${Buffer.from(content).toString("base64")}`;

// Inline self-hosted WOFF2 fonts inside style.css
let css = readText("public/style.css");
for (const fontName of [
  "barlow-condensed-600.woff2",
  "barlow-condensed-700.woff2",
  "space-grotesk-500.woff2",
  "space-grotesk-700.woff2",
  "jetbrains-mono-500.woff2",
  "jetbrains-mono-700.woff2",
]) {
  const bytes = readFileSync(`public/fonts/${fontName}`);
  css = css.replaceAll(
    `/fonts/${fontName}`,
    `data:font/woff2;base64,${bytes.toString("base64")}`,
  );
}
css += "\n#tab-multi,.online-controls{display:none!important}\n";

const remap = (src, pairs) =>
  pairs.reduce((acc, [a, b]) => acc.replaceAll(a, b), src);

const threeCore = readText("public/vendor/three.core.js");
const threeMod = remap(readText("public/vendor/three.module.js"), [
  ["'./three.core.js'", "'three-core'"],
  ['"./three.core.js"', '"three-core"'],
]);

const jsm = (rel, extra = []) =>
  remap(readText(`public/vendor/${rel}`), [
    ["'../three.module.js'", "'topracing-three'"],
    ['"../three.module.js"', '"topracing-three"'],
    ["'./Pass.js'", "'topracing-pass'"],
    ["'./MaskPass.js'", "'topracing-maskpass'"],
    ["'./ShaderPass.js'", "'topracing-shaderpass'"],
    ["'../shaders/CopyShader.js'", "'topracing-copyshader'"],
    ["'../shaders/LuminosityHighPassShader.js'", "'topracing-lumshader'"],
    ["'../shaders/OutputShader.js'", "'topracing-outshader'"],
    ...extra,
  ]);

const bufUtils = jsm("utils/BufferGeometryUtils.js");
const skelUtils = jsm("utils/SkeletonUtils.js");
const gltfMod = jsm("loaders/GLTFLoader.js", [
  ["'../utils/BufferGeometryUtils.js'", "'topracing-buf-utils'"],
  ["'../utils/SkeletonUtils.js'", "'topracing-skel-utils'"],
]);
const passMod = jsm("postprocessing/Pass.js");
const maskPassMod = jsm("postprocessing/MaskPass.js");
const shaderPassMod = jsm("postprocessing/ShaderPass.js");
const copyShaderMod = jsm("shaders/CopyShader.js");
const lumShaderMod = jsm("shaders/LuminosityHighPassShader.js");
const outShaderMod = jsm("shaders/OutputShader.js");
const composerMod = jsm("postprocessing/EffectComposer.js");
const renderPassMod = jsm("postprocessing/RenderPass.js");
const bloomPassMod = jsm("postprocessing/UnrealBloomPass.js");
const outputPassMod = jsm("postprocessing/OutputPass.js");

const raceJs = readText("public/race.js");
const audioJs = readText("public/audio.js");
const worldJs = remap(readText("public/world.js"), [
  ['"./vendor/three.module.js"', '"topracing-three"'],
  ['"./vendor/loaders/GLTFLoader.js"', '"topracing-gltf"'],
  ['"./vendor/postprocessing/EffectComposer.js"', '"topracing-composer"'],
  ['"./vendor/postprocessing/RenderPass.js"', '"topracing-renderpass"'],
  ['"./vendor/postprocessing/UnrealBloomPass.js"', '"topracing-bloompass"'],
  ['"./vendor/postprocessing/OutputPass.js"', '"topracing-outputpass"'],
  ['"./race.js"', '"topracing-race"'],
]);
const appJs = remap(readText("public/app.js"), [
  ['"./race.js"', '"topracing-race"'],
  ['"./audio.js"', '"topracing-audio"'],
  ['"./world.js"', '"topracing-world"'],
]);

const importMap = JSON.stringify({
  imports: {
    "three-core": toDataUrl("text/javascript", threeCore),
    "topracing-three": toDataUrl("text/javascript", threeMod),
    "topracing-buf-utils": toDataUrl("text/javascript", bufUtils),
    "topracing-skel-utils": toDataUrl("text/javascript", skelUtils),
    "topracing-gltf": toDataUrl("text/javascript", gltfMod),
    "topracing-pass": toDataUrl("text/javascript", passMod),
    "topracing-maskpass": toDataUrl("text/javascript", maskPassMod),
    "topracing-shaderpass": toDataUrl("text/javascript", shaderPassMod),
    "topracing-copyshader": toDataUrl("text/javascript", copyShaderMod),
    "topracing-lumshader": toDataUrl("text/javascript", lumShaderMod),
    "topracing-outshader": toDataUrl("text/javascript", outShaderMod),
    "topracing-composer": toDataUrl("text/javascript", composerMod),
    "topracing-renderpass": toDataUrl("text/javascript", renderPassMod),
    "topracing-bloompass": toDataUrl("text/javascript", bloomPassMod),
    "topracing-outputpass": toDataUrl("text/javascript", outputPassMod),
    "topracing-race": toDataUrl("text/javascript", raceJs),
    "topracing-audio": toDataUrl("text/javascript", audioJs),
    "topracing-world": toDataUrl("text/javascript", worldJs),
  },
});

const license = readText("public/vendor/THREE-LICENSE.txt");
let html = readText("public/index.html")
  .replace(
    /<link rel="stylesheet" href="\/style\.css" \/>/,
    () => `<style>${css}</style>`,
  )
  .replace(
    /<script type="module" src="\/app\.js"><\/script>/,
    () =>
      `<script type="importmap">${importMap}</script>\n    <script type="module">${appJs.replace(/<\/script/gi, "<\\/script")}</script>`,
  );

for (const cardId of [
  "freeroam",
  "circuit",
  "timetrial",
  "ghost",
  "sprint",
  "drift",
  "checkpoint",
  "rally",
  "multiplayer",
  "custom",
]) {
  try {
    const bytes = readFileSync(`public/assets/cards/${cardId}.webp`);
    html = html.replaceAll(
      `/assets/cards/${cardId}.webp`,
      `data:image/webp;base64,${bytes.toString("base64")}`,
    );
  } catch {}
}

const bundle = `${html}\n<!--\n${license}\n-->\n`;
writeFileSync("Top-Racing.html", bundle);
writeFileSync("Kumori-Racing.html", bundle);
console.log("Built standalone offline bundles: Top-Racing.html & Kumori-Racing.html");
