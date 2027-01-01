import { mkdirSync, copyFileSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
for (const name of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${name}`, `public/vendor/${name}`);
}
copyFileSync("node_modules/three/LICENSE", "public/vendor/THREE-LICENSE.txt");
copyFileSync("race.js", "public/race.js");
