import "./build.js";
import { readFileSync, writeFileSync } from "node:fs";

const readText = (p) => readFileSync(p, "utf8");
const toDataUrl = (mime, content) =>
  `data:${mime};base64,${Buffer.from(content).toString("base64")}`;

// Inline self-hosted WOFF2 fonts inside style.css
let css = readText("public/style.css");
for (const fontName of [
  "chakra-petch-600.woff2",
  "chakra-petch-700.woff2",
  "jetbrains-mono-500.woff2",
  "jetbrains-mono-700.woff2",
]) {
  const bytes = readFileSync(`public/fonts/${fontName}`);
  css = css.replaceAll(
    `/fonts/${fontName}`,
    `data:font/woff2;base64,${bytes.toString("base64")}`,
  );
}
css += "\n.online-controls{display:none!important}\n";

// Remap relative module paths to bare importmap specifiers for file:// execution
const remap = (src, pairs) =>
  pairs.reduce((acc, [a, b]) => acc.replaceAll(a, b), src);

const threeCore = readText("public/vendor/three.core.js");
const threeMod = remap(readText("public/vendor/three.module.js"), [
  ["'./three.core.js'", "'three-core'"],
  ['"./three.core.js"', '"three-core"'],
]);

const jsm = (rel, extra = []) =>
  remap(readText(`public/vendor/${rel}`), [
    ["'../three.module.js'", "'kumori-three'"],
    ['"../three.module.js"', '"kumori-three"'],
    ...extra,
  ]);

const copyShader = jsm("shaders/CopyShader.js");
const lumShader = jsm("shaders/LuminosityHighPassShader.js");
const outShader = jsm("shaders/OutputShader.js");
const bufUtils = jsm("utils/BufferGeometryUtils.js");
const skelUtils = jsm("utils/SkeletonUtils.js");
const passMod = jsm("postprocessing/Pass.js");
const maskPass = jsm("postprocessing/MaskPass.js", [["'./Pass.js'", "'kumori-pass'"]]);
const shaderPass = jsm("postprocessing/ShaderPass.js", [["'./Pass.js'", "'kumori-pass'"]]);
const renderPass = jsm("postprocessing/RenderPass.js", [["'./Pass.js'", "'kumori-pass'"]]);
const outputPass = jsm("postprocessing/OutputPass.js", [
  ["'./Pass.js'", "'kumori-pass'"],
  ["'../shaders/OutputShader.js'", "'kumori-out-shader'"],
]);
const bloomPass = jsm("postprocessing/UnrealBloomPass.js", [
  ["'./Pass.js'", "'kumori-pass'"],
  ["'../shaders/LuminosityHighPassShader.js'", "'kumori-lum-shader'"],
]);
const composerMod = jsm("postprocessing/EffectComposer.js", [
  ["'../shaders/CopyShader.js'", "'kumori-copy-shader'"],
  ["'./ShaderPass.js'", "'kumori-shader-pass'"],
  ["'./MaskPass.js'", "'kumori-mask-pass'"],
]);
const gltfMod = jsm("loaders/GLTFLoader.js", [
  ["'../utils/BufferGeometryUtils.js'", "'kumori-buf-utils'"],
  ["'../utils/SkeletonUtils.js'", "'kumori-skel-utils'"],
]);

const raceJs = readText("public/race.js");
const audioJs = readText("public/audio.js");
const worldJs = remap(readText("public/world.js"), [
  ['"./vendor/three.module.js"', '"kumori-three"'],
  ['"./vendor/loaders/GLTFLoader.js"', '"kumori-gltf"'],
  ['"./vendor/postprocessing/EffectComposer.js"', '"kumori-composer"'],
  ['"./vendor/postprocessing/RenderPass.js"', '"kumori-render-pass"'],
  ['"./vendor/postprocessing/UnrealBloomPass.js"', '"kumori-bloom-pass"'],
  ['"./vendor/postprocessing/OutputPass.js"', '"kumori-output-pass"'],
  ['"./race.js"', '"kumori-race"'],
]);
const appJs = remap(readText("public/app.js"), [
  ['"./race.js"', '"kumori-race"'],
  ['"./audio.js"', '"kumori-audio"'],
  ['"./world.js"', '"kumori-world"'],
]);

const importMap = JSON.stringify({
  imports: {
    "three-core": toDataUrl("text/javascript", threeCore),
    "kumori-three": toDataUrl("text/javascript", threeMod),
    "kumori-copy-shader": toDataUrl("text/javascript", copyShader),
    "kumori-lum-shader": toDataUrl("text/javascript", lumShader),
    "kumori-out-shader": toDataUrl("text/javascript", outShader),
    "kumori-buf-utils": toDataUrl("text/javascript", bufUtils),
    "kumori-skel-utils": toDataUrl("text/javascript", skelUtils),
    "kumori-pass": toDataUrl("text/javascript", passMod),
    "kumori-mask-pass": toDataUrl("text/javascript", maskPass),
    "kumori-shader-pass": toDataUrl("text/javascript", shaderPass),
    "kumori-render-pass": toDataUrl("text/javascript", renderPass),
    "kumori-output-pass": toDataUrl("text/javascript", outputPass),
    "kumori-bloom-pass": toDataUrl("text/javascript", bloomPass),
    "kumori-composer": toDataUrl("text/javascript", composerMod),
    "kumori-gltf": toDataUrl("text/javascript", gltfMod),
    "kumori-race": toDataUrl("text/javascript", raceJs),
    "kumori-audio": toDataUrl("text/javascript", audioJs),
    "kumori-world": toDataUrl("text/javascript", worldJs),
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

writeFileSync("Kumori-Racing.html", `${html}\n<!--\n${license}\n-->\n`);
console.log("Built standalone offline bundle: Kumori-Racing.html");
