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
    ...extra,
  ]);

const copyShader = jsm("shaders/CopyShader.js");
const lumShader = jsm("shaders/LuminosityHighPassShader.js");
const outShader = jsm("shaders/OutputShader.js");
const bufUtils = jsm("utils/BufferGeometryUtils.js");
const skelUtils = jsm("utils/SkeletonUtils.js");
const passMod = jsm("postprocessing/Pass.js");
const maskPass = jsm("postprocessing/MaskPass.js", [["'./Pass.js'", "'topracing-pass'"]]);
const shaderPass = jsm("postprocessing/ShaderPass.js", [["'./Pass.js'", "'topracing-pass'"]]);
const renderPass = jsm("postprocessing/RenderPass.js", [["'./Pass.js'", "'topracing-pass'"]]);
const outputPass = jsm("postprocessing/OutputPass.js", [
  ["'./Pass.js'", "'topracing-pass'"],
  ["'../shaders/OutputShader.js'", "'topracing-out-shader'"],
]);
const bloomPass = jsm("postprocessing/UnrealBloomPass.js", [
  ["'./Pass.js'", "'topracing-pass'"],
  ["'../shaders/LuminosityHighPassShader.js'", "'topracing-lum-shader'"],
]);
const composerMod = jsm("postprocessing/EffectComposer.js", [
  ["'../shaders/CopyShader.js'", "'topracing-copy-shader'"],
  ["'./ShaderPass.js'", "'topracing-shader-pass'"],
  ["'./MaskPass.js'", "'topracing-mask-pass'"],
]);
const gltfMod = jsm("loaders/GLTFLoader.js", [
  ["'../utils/BufferGeometryUtils.js'", "'topracing-buf-utils'"],
  ["'../utils/SkeletonUtils.js'", "'topracing-skel-utils'"],
]);

const raceJs = readText("public/race.js");
const audioJs = readText("public/audio.js");
const worldJs = remap(readText("public/world.js"), [
  ['"./vendor/three.module.js"', '"topracing-three"'],
  ['"./vendor/loaders/GLTFLoader.js"', '"topracing-gltf"'],
  ['"./vendor/postprocessing/EffectComposer.js"', '"topracing-composer"'],
  ['"./vendor/postprocessing/RenderPass.js"', '"topracing-render-pass"'],
  ['"./vendor/postprocessing/UnrealBloomPass.js"', '"topracing-bloom-pass"'],
  ['"./vendor/postprocessing/OutputPass.js"', '"topracing-output-pass"'],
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
    "topracing-copy-shader": toDataUrl("text/javascript", copyShader),
    "topracing-lum-shader": toDataUrl("text/javascript", lumShader),
    "topracing-out-shader": toDataUrl("text/javascript", outShader),
    "topracing-buf-utils": toDataUrl("text/javascript", bufUtils),
    "topracing-skel-utils": toDataUrl("text/javascript", skelUtils),
    "topracing-pass": toDataUrl("text/javascript", passMod),
    "topracing-mask-pass": toDataUrl("text/javascript", maskPass),
    "topracing-shader-pass": toDataUrl("text/javascript", shaderPass),
    "topracing-render-pass": toDataUrl("text/javascript", renderPass),
    "topracing-output-pass": toDataUrl("text/javascript", outputPass),
    "topracing-bloom-pass": toDataUrl("text/javascript", bloomPass),
    "topracing-composer": toDataUrl("text/javascript", composerMod),
    "topracing-gltf": toDataUrl("text/javascript", gltfMod),
    "topracing-race": toDataUrl("text/javascript", raceJs),
    "topracing-audio": toDataUrl("text/javascript", audioJs),
    "topracing-world": toDataUrl("text/javascript", worldJs),
  },
});

const license = readText("public/vendor/THREE-LICENSE.txt");
const html = readText("public/index.html")
  .replace(
    /<link rel="stylesheet" href="\/style\.css" \/>/,
    () => `<style>${css}</style>`,
  )
  .replace(
    /<script type="module" src="\/app\.js"><\/script>/,
    () =>
      `<script type="importmap">${importMap}</script>\n    <script type="module">${appJs.replace(/<\/script/gi, "<\\/script")}</script>`,
  );

const bundle = `${html}\n<!--\n${license}\n-->\n`;
writeFileSync("Top-Racing.html", bundle);
writeFileSync("Kumori-Racing.html", bundle);
console.log("Built standalone offline bundles: Top-Racing.html & Kumori-Racing.html");
