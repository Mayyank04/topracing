import "./build.js";
import { readFileSync, writeFileSync } from "node:fs";

const readText = (p) => readFileSync(p, "utf8");
const toDataUrl = (mime, content) =>
  `data:${mime};base64,${Buffer.from(content).toString("base64")}`;

// Inline WOFF2 fonts inside style.css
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

// Build self-contained ESM import map using data URLs (zero external network or esbuild needed)
const threeCore = readText("public/vendor/three.core.js");
const threeModule = readText("public/vendor/three.module.js")
  .replaceAll("'./three.core.js'", "'three-core'")
  .replaceAll('"./three.core.js"', '"three-core"');
const raceJs = readText("public/race.js");
const worldJs = readText("public/world.js")
  .replaceAll('"./vendor/three.module.js"', '"kumori-three"')
  .replaceAll('"./race.js"', '"kumori-race"');
const appJs = readText("public/app.js")
  .replaceAll('"./race.js"', '"kumori-race"')
  .replaceAll('"./world.js"', '"kumori-world"');

const importMap = JSON.stringify({
  imports: {
    "three-core": toDataUrl("text/javascript", threeCore),
    "kumori-three": toDataUrl("text/javascript", threeModule),
    "kumori-race": toDataUrl("text/javascript", raceJs),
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
