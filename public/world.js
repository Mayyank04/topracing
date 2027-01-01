import * as T from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { EffectComposer } from "./vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/postprocessing/OutputPass.js";
import {
  CALIPER_COLORS,
  FINISHES,
  GRID_SIZE,
  RIM_COLORS,
  STANCES,
  encodeCarConfig,
  getLivery,
  getTrack,
  normalizeCarConfig,
} from "./race.js";

const V = (...v) => new T.Vector3(...v);

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(56, 1, 0.15, 2200);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setClearColor(0x0b0e13, 1);
document.body.prepend(renderer.domElement);

// Post-processing pipeline: Render -> restrained HDR UnrealBloom -> Filmic Output
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, cam);
const bloomPass = new UnrealBloomPass(
  new T.Vector2(innerWidth, innerHeight),
  0.2,
  0.32,
  1.35,
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

let graphicsQuality = "ultra";
let useComposer = true;
let brakingLineEnabled = true;
let showroomOrbitYaw = 0;
let showroomOrbitPitch = 0;

function getDprCap() {
  return graphicsQuality === "ultra" ? 1.75 : graphicsQuality === "high" ? 1.35 : 1.0;
}

function resize() {
  const dpr = Math.min(devicePixelRatio, getDprCap());
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.resolution.set(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();

// Lights (configured per season/circuit in setTrack)
const hemiLight = new T.HemisphereLight(0xdff1ff, 0x3b4836, 1.35);
scene.add(hemiLight);

const sunLight = new T.DirectionalLight(0xfff1d6, 2.5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 240;
const shSize = 38;
sunLight.shadow.camera.left = -shSize;
sunLight.shadow.camera.right = shSize;
sunLight.shadow.camera.top = shSize;
sunLight.shadow.camera.bottom = -shSize;
sunLight.shadow.bias = -0.00045;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

const fillLight = new T.DirectionalLight(0x8ec5fc, 0.85);
fillLight.position.set(-90, 65, 80);
scene.add(fillLight);

// Player dynamic headlight projection
const headSpot = new T.SpotLight(0xfff4df, 0, 62, Math.PI * 0.25, 0.62, 1.25);
scene.add(headSpot);
scene.add(headSpot.target);

// Forza Horizon 4 Sky Dome Shader (Crisp Daylight + Procedural Cumulus Clouds / Winter / Golden Sunset / Shuto Night)
const skyUniforms = {
  sunDir: { value: V(0.55, 0.42, -0.72).normalize() },
  zenith: { value: new T.Color(0x1b4d89) },
  midSky: { value: new T.Color(0x5b9bd5) },
  horizon: { value: new T.Color(0xdbeafe) },
  sunTint: { value: new T.Color(0xfff0c8) },
  cloudColor: { value: new T.Color(0xf8fafc) },
  sunPower: { value: 1.0 },
  cloudPower: { value: 0.72 },
};

const sky = new T.Mesh(
  new T.SphereGeometry(1700, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader:
      "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;
uniform vec3 sunDir;
uniform vec3 zenith;
uniform vec3 midSky;
uniform vec3 horizon;
uniform vec3 sunTint;
uniform vec3 cloudColor;
uniform float sunPower;
uniform float cloudPower;

float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){
  vec2 i=floor(q), f=fract(q);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 q){
  float v=0., a=0.5;
  for(int i=0;i<4;i++){v+=a*noise(q); q*=2.05; a*=0.5;}
  return v;
}

void main(){
  vec3 n=normalize(p);
  float h=max(0.,n.y);
  vec3 c=mix(horizon,midSky,smoothstep(0.0,0.22,h));
  c=mix(c,zenith,smoothstep(0.18,0.68,h));
  if(cloudPower>0.01 && n.y>0.03){
    vec2 uv=n.xz/(n.y+0.26)*1.45;
    float cl=fbm(uv+vec2(1.4,0.8));
    float mask=smoothstep(0.46,0.78,cl)*smoothstep(0.03,0.18,n.y)*smoothstep(0.88,0.25,n.y);
    float sunLit=0.75+0.25*max(0.,dot(n,sunDir));
    c=mix(c,cloudColor*sunLit,mask*cloudPower);
  }
  float sd=max(0.,dot(n,sunDir));
  c+=sunTint*pow(sd,10.0)*0.36*sunPower;
  c+=sunTint*pow(sd,120.0)*1.5*sunPower;
  if(sd>0.9993) c=vec3(2.3,2.15,1.85)*sunPower + c*(1.0-sunPower);
  gl_FragColor=vec4(c,1.);
}`,
  }),
);
scene.add(sky);

// Procedural HDR PMREM reflection map tailored per season
const pmrem = new T.PMREMGenerator(renderer);
let envTex = null;

function buildEnvironment(season) {
  if (envTex) envTex.dispose();
  const envScene = new T.Scene();
  const palette =
    season === "shuto-night"
      ? { top: 0x0a1424, hor: 0x2c3c4f, bot: 0x12161e, card: new T.Color(2.6, 1.8, 1.0) }
      : season === "winter-snow"
        ? { top: 0x3870a8, hor: 0xe6f2ff, bot: 0xb7cadb, card: new T.Color(4.5, 4.3, 4.0) }
        : season === "golden-sunset"
          ? { top: 0x2a527a, hor: 0xffc07a, bot: 0x222830, card: new T.Color(4.2, 2.8, 1.4) }
          : { top: 0x2d6cb5, hor: 0xd9ecff, bot: 0x3f4c3a, card: new T.Color(4.6, 4.2, 3.6) };

  const dome = new T.Mesh(
    new T.SphereGeometry(60, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        top: { value: new T.Color(palette.top) },
        hor: { value: new T.Color(palette.hor) },
        bot: { value: new T.Color(palette.bot) },
      },
      vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 vP;uniform vec3 top;uniform vec3 hor;uniform vec3 bot;
      void main(){vec3 n=normalize(vP);vec3 c=n.y>=0.?mix(hor,top,smoothstep(0.,0.55,n.y)):mix(hor*0.55,bot,smoothstep(0.,0.45,-n.y));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  envScene.add(dome);

  const sunCard = new T.Mesh(
    new T.PlaneGeometry(18, 12),
    new T.MeshBasicMaterial({ color: palette.card, side: T.DoubleSide }),
  );
  sunCard.position.set(22, season === "golden-sunset" ? 10 : 20, -28);
  sunCard.lookAt(0, 0, 0);
  envScene.add(sunCard);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const strip = new T.Mesh(
      new T.PlaneGeometry(12, 3),
      new T.MeshBasicMaterial({
        color:
          season === "shuto-night"
            ? i % 2
              ? new T.Color(1.5, 1.1, 0.7)
              : new T.Color(0.8, 1.3, 1.8)
            : new T.Color(1.6, 1.65, 1.75),
        side: T.DoubleSide,
      }),
    );
    strip.position.set(Math.cos(a) * 34, 14 + (i % 2) * 8, Math.sin(a) * 34);
    strip.lookAt(0, 0, 0);
    envScene.add(strip);
  }

  const rt = pmrem.fromScene(envScene, 0.03);
  envTex = rt.texture;
  scene.environment = envTex;
  dome.geometry.dispose();
  dome.material.dispose();
}

// =========================================================================
// PROCEDURAL PBR TEXTURES (Material-Maker Quality: Dry/Wet/Winter Asphalt,
// Biome Terrain Ground, Stone/Concrete Barriers, Corner Chevrons & Foliage)
// =========================================================================

function makeAsphaltTextures(winter = false) {
  const size = 512;
  const cAlb = document.createElement("canvas");
  const cRough = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  cAlb.width = cRough.width = cBump.width = size;
  cAlb.height = cRough.height = cBump.height = size;
  const aCtx = cAlb.getContext("2d");
  const rCtx = cRough.getContext("2d");
  const bCtx = cBump.getContext("2d");

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  let s = winter ? 441923 : 918273;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      const grain = (rnd() - 0.5) * 26;
      const coarse =
        Math.sin(u * 26 + Math.cos(v * 19)) * 7 +
        Math.cos(v * 37 + u * 11) * 5;

      const groove =
        Math.exp(-(((u - 0.28) / 0.1) ** 2)) +
        Math.exp(-(((u - 0.72) / 0.1) ** 2));
      const base = (winter ? 58 : 48) + grain * 0.65 + coarse * 0.5 - groove * 12;

      const puddleWave =
        Math.sin(u * 12.56 + 0.7) * Math.sin(v * 12.56 + 1.9) +
        0.5 * Math.cos((u + v) * 18.84);
      const damp = puddleWave > (winter ? 0.35 : 0.52) ? (puddleWave - (winter ? 0.35 : 0.52)) / 0.9 : 0;

      // Frosted snow-dusted road edges on Frozen Horizon winter track!
      const edgeFrost = winter
        ? Math.max(0, 1 - Math.min(u, 1 - u) / 0.13) * (0.72 + rnd() * 0.28)
        : 0;

      let r = Math.max(22, Math.min(92, base - damp * 12));
      let g = r + (winter ? 4 : 2);
      let b = r + (winter ? 9 : 5);
      if (edgeFrost > 0.01) {
        r = r * (1 - edgeFrost) + 236 * edgeFrost;
        g = g * (1 - edgeFrost) + 244 * edgeFrost;
        b = b * (1 - edgeFrost) + 252 * edgeFrost;
      }

      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const roughVal = Math.max(
        30,
        Math.min(225, (winter ? 172 : 196) - groove * 38 - damp * 140 + grain * 0.7),
      );
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      const bumpVal = Math.max(0, Math.min(255, 128 + grain * 3.2 + coarse * 2));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Crisp high-contrast painted white track edge lines
  aCtx.fillStyle = "rgba(246, 248, 250, 0.96)";
  aCtx.fillRect(10, 0, 10, size);
  aCtx.fillRect(size - 20, 0, 10, size);

  // Clean dashed motorsport centerline
  aCtx.fillStyle = winter ? "rgba(235, 244, 255, 0.78)" : "rgba(255, 200, 105, 0.65)";
  for (let y = 16; y < size; y += 96) {
    aCtx.fillRect(size / 2 - 3, y, 6, 46);
  }

  // Subtle tar seams
  aCtx.fillStyle = "rgba(18, 20, 24, 0.45)";
  aCtx.fillRect(size * 0.34, 0, 3, size);
  aCtx.fillRect(size * 0.66, 0, 3, size);

  const cfg = (c, srgb = false) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = T.RepeatWrapping;
    t.wrapT = T.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  return {
    map: cfg(cAlb, true),
    roughnessMap: cfg(cRough, false),
    bumpMap: cfg(cBump, false),
  };
}

function makeTerrainTexture(kind) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  const palettes = {
    derwent: ["#475e38", "#556b3e", "#667844", "#7b6c46", "#3d5030"],
    frozen: ["#e4eef8", "#eef5fc", "#d5e4f3", "#c4d7eb", "#f5faff"],
    bayside: ["#525c4c", "#5e6656", "#6a685c", "#475146", "#746d5f"],
    tokyo: ["#202630", "#272e3a", "#1c222b", "#2d3543", "#181d25"],
  };
  const pal = palettes[kind] || palettes.derwent;
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 512, 512);
  let s = kind.charCodeAt(0) * 971;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = pal[Math.floor(rnd() * pal.length)];
    ctx.globalAlpha = 0.28 + rnd() * 0.35;
    const rad = 6 + rnd() * 28;
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 512, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(96, 96);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeBuildingTextures() {
  const c = document.createElement("canvas");
  const e = document.createElement("canvas");
  c.width = e.width = 512;
  c.height = e.height = 512;
  const ctx = c.getContext("2d");
  const ectx = e.getContext("2d");

  ctx.fillStyle = "#48505c";
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, 512, 512);

  let s = 4421;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    ctx.fillStyle = row % 4 === 0 ? "#5f6876" : "#3a414d";
    ctx.fillRect(0, y, 512, 7);
    for (let col = 0; col < 12; col++) {
      const x = col * 42 + 6;
      const lit = rnd();
      ctx.fillStyle = lit > 0.62 ? "#8998aa" : "#26303f";
      ctx.fillRect(x, y + 9, 32, 18);
      if (lit > 0.66) {
        ectx.fillStyle =
          lit > 0.86 ? "#ffd296" : lit > 0.76 ? "#d8ecff" : "#ffb05c";
        ectx.fillRect(x + 2, y + 11, 28, 14);
      }
    }
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  const emissiveMap = new T.CanvasTexture(e);
  emissiveMap.wrapS = emissiveMap.wrapT = T.RepeatWrapping;
  emissiveMap.colorSpace = T.SRGBColorSpace;
  return { map, emissiveMap };
}

function makeBrakeBoardTexture(meters) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#12161f";
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = "#f4f1ea";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = meters === 50 ? "#ff3b30" : meters === 100 ? "#ff9e2c" : "#f4f1ea";
  ctx.font = "700 84px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(meters), 128, 86);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeChevronBoardTexture(turnRight) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#11151d";
  for (let i = 0; i < 3; i++) {
    const ox = 24 + i * 76;
    ctx.beginPath();
    if (turnRight) {
      ctx.moveTo(ox, 16);
      ctx.lineTo(ox + 34, 16);
      ctx.lineTo(ox + 64, 64);
      ctx.lineTo(ox + 34, 112);
      ctx.lineTo(ox, 112);
      ctx.lineTo(ox + 30, 64);
    } else {
      ctx.moveTo(ox + 64, 16);
      ctx.lineTo(ox + 30, 16);
      ctx.lineTo(ox, 64);
      ctx.lineTo(ox + 30, 112);
      ctx.lineTo(ox + 64, 112);
      ctx.lineTo(ox + 34, 64);
    }
    ctx.closePath();
    ctx.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeSoftCircleTexture(r, g, b) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.38)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeFoliageTexture(winter = false, autumn = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);
  let s = winter ? 9923 : autumn ? 6311 : 7719;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  ctx.strokeStyle = "#2b2119";
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(128, 224);
    ctx.lineTo(50 + rnd() * 156, 42 + rnd() * 110);
    ctx.stroke();
  }
  for (let i = 0; i < 290; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.64) * 98;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad * 0.92;
    const rx = 7 + rnd() * 11;
    const ry = 4 + rnd() * 6;
    const shade = rnd();
    let r, g, b;
    if (winter) {
      if (ly < 118 && shade > 0.45) {
        r = 228 + shade * 24;
        g = 238 + shade * 16;
        b = 248 + shade * 7;
      } else {
        r = 26 + shade * 30;
        g = 52 + shade * 42;
        b = 42 + shade * 30;
      }
    } else if (autumn) {
      r = shade > 0.48 ? 168 + shade * 68 : 42 + shade * 66;
      g = shade > 0.48 ? 105 + shade * 66 : 74 + shade * 78;
      b = 24 + shade * 28;
    } else {
      r = 34 + shade * 58;
      g = 58 + shade * 80;
      b = 26 + shade * 32;
    }
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeSmokeCloudTexture(r, g, b) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);
  const lobes = [
    [64, 66, 36, 0.34],
    [46, 58, 28, 0.28],
    [82, 60, 26, 0.28],
    [58, 46, 25, 0.26],
    [72, 78, 24, 0.24],
    [38, 72, 20, 0.18],
    [90, 74, 18, 0.18],
  ];
  for (const [x, y, rad, a] of lobes) {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},${a * 0.45})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeConcreteTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a8f96";
  ctx.fillRect(0, 0, 256, 128);
  let s = 5113;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1600; i++) {
    const v = Math.round(108 + rnd() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.22)`;
    ctx.fillRect(rnd() * 256, rnd() * 128, 3 + rnd() * 8, 2 + rnd() * 4);
  }
  ctx.fillStyle = "rgba(32,36,42,0.48)";
  ctx.fillRect(126, 0, 3, 128);
  ctx.fillRect(252, 0, 4, 128);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = "rgba(18,20,24,0.24)";
    ctx.fillRect(rnd() * 230, 84 + rnd() * 34, 16 + rnd() * 32, 4 + rnd() * 8);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

const asphaltDry = makeAsphaltTextures(false);
const asphaltWinter = makeAsphaltTextures(true);
const terrainTextures = {
  derwent: makeTerrainTexture("derwent"),
  frozen: makeTerrainTexture("frozen"),
  bayside: makeTerrainTexture("bayside"),
  tokyo: makeTerrainTexture("tokyo"),
};
const bldgTex = makeBuildingTextures();
const concreteTex = makeConcreteTexture();
const brakeBoardTex = {
  150: makeBrakeBoardTexture(150),
  100: makeBrakeBoardTexture(100),
  50: makeBrakeBoardTexture(50),
};
const chevronRightTex = makeChevronBoardTexture(true);
const chevronLeftTex = makeChevronBoardTexture(false);
const contactShadowTex = makeSoftCircleTexture(6, 8, 12);
const smokeTex = makeSmokeCloudTexture(224, 228, 234);
const dustTex = makeSmokeCloudTexture(184, 158, 124);
const snowSprayTex = makeSmokeCloudTexture(242, 248, 255);
const foliageGreen = makeFoliageTexture(false, false);
const foliageAutumn = makeFoliageTexture(false, true);
const foliageWinter = makeFoliageTexture(true, false);

const sharedBox = new T.BoxGeometry();
const sharedCyl = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const sharedCone = new T.ConeGeometry(0.5, 1, 9);
const sharedIco = new T.IcosahedronGeometry(1, 2);
const sharedFoliagePlane = new T.PlaneGeometry(1, 1);

// Flat arrow geometry for Forza Horizon 4 Dynamic Braking Line chevrons
const arrowShape = new T.Shape();
arrowShape.moveTo(0, 1.35);
arrowShape.lineTo(0.88, -0.45);
arrowShape.lineTo(0.45, -0.65);
arrowShape.lineTo(0, 0.32);
arrowShape.lineTo(-0.45, -0.65);
arrowShape.lineTo(-0.88, -0.45);
arrowShape.closePath();
const sharedArrowGeo = new T.ShapeGeometry(arrowShape);
sharedArrowGeo.rotateX(-Math.PI / 2);

let currentTrackId = null;
let trackLength = 2200;
let path = [];
let angle = [];
let trackGroup = null;
let brakingLineMesh = null;
let safetyTruckTemplate = null;
let safetyTruckSpots = [];

// Cached normalized 2D circuit polylines for Maps Tab Preview & In-Race GPS Minimap!
const trackMapCache = new Map();

export function getTrackMapPoints(trackId = "derwent") {
  const track = getTrack(trackId);
  if (trackMapCache.has(track.id)) return trackMapCache.get(track.id);
  const L = track.length;
  const pts = [[0, 0]];
  const ang = [0];
  let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
  for (let i = 0; i < L; i++) {
    const a = ang[i] + (track.bend(i) * 2 * Math.PI) / L;
    const nx = pts[i][0] + Math.sin(a);
    const nz = pts[i][1] - Math.cos(a);
    pts.push([nx, nz]);
    ang.push(a);
    if (nx < minX) minX = nx;
    if (nx > maxX) maxX = nx;
    if (nz < minZ) minZ = nz;
    if (nz > maxZ) maxZ = nz;
  }
  const span = Math.max(maxX - minX, maxZ - minZ, 1);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const poly = [];
  for (let i = 0; i < L; i += 8) {
    poly.push([0.5 + (pts[i][0] - cx) / (span * 1.16), 0.5 + (pts[i][1] - cz) / (span * 1.16)]);
  }
  const entry = {
    length: L,
    poly,
    project(d, x = 0) {
      const w = ((d % L) + L) % L;
      const j = Math.floor(w);
      const frac = w - j;
      const a = ang[j] + (frac * track.bend(w) * 2 * Math.PI) / L;
      const px = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * frac + x * Math.cos(a);
      const pz = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * frac + x * Math.sin(a);
      return {
        nx: 0.5 + (px - cx) / (span * 1.16),
        ny: 0.5 + (pz - cz) / (span * 1.16),
        heading: a,
      };
    },
  };
  trackMapCache.set(track.id, entry);
  return entry;
}

function wrap(d) {
  return ((d % trackLength) + trackLength) % trackLength;
}

function yaw(d) {
  const track = getTrack(currentTrackId);
  const i = wrap(d);
  return angle[Math.floor(i)] + ((i % 1) * track.bend(i) * 2 * Math.PI) / trackLength;
}

function point(d, x = 0, y = 0) {
  const i = wrap(d);
  const j = Math.floor(i);
  const a = yaw(d);
  return path[j]
    .clone()
    .lerp(path[j + 1], i - j)
    .add(V(x * Math.cos(a), y, x * Math.sin(a)));
}

function minDistToTrack(wx, wz) {
  let bestSq = Infinity;
  for (let i = 0; i < trackLength; i += 3) {
    const p = path[i];
    const dx = wx - p.x;
    const dz = wz - p.z;
    const sq = dx * dx + dz * dz;
    if (sq < bestSq) bestSq = sq;
  }
  return Math.sqrt(bestSq);
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (
      obj.geometry &&
      obj.geometry !== sharedBox &&
      obj.geometry !== sharedCyl &&
      obj.geometry !== sharedCone &&
      obj.geometry !== sharedIco &&
      obj.geometry !== sharedFoliagePlane &&
      obj.geometry !== sharedArrowGeo
    ) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m.userData?.shared) m.dispose();
      });
    }
  });
  scene.remove(group);
}

// Persistent skid mark ribbon system
const MAX_SKIDS = 1200;
let skidCursor = 0;
const skidPos = new Float32Array(MAX_SKIDS * 6 * 3);
const skidGeo = new T.BufferGeometry();
skidGeo.setAttribute("position", new T.BufferAttribute(skidPos, 3));
const skidMat = new T.MeshBasicMaterial({
  color: 0x07090d,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
  side: T.DoubleSide,
});
skidMat.userData.shared = true;
const skidMesh = new T.Mesh(skidGeo, skidMat);
skidMesh.frustumCulled = false;
scene.add(skidMesh);

export function clearSkidMarks() {
  skidPos.fill(0);
  skidGeo.attributes.position.needsUpdate = true;
  skidCursor = 0;
}

function addSkidQuad(d, x, len = 1.45) {
  const hw = 0.22;
  const p0 = point(d - len * 0.5, x - hw, 0.024);
  const p1 = point(d - len * 0.5, x + hw, 0.024);
  const p2 = point(d + len * 0.5, x - hw, 0.024);
  const p3 = point(d + len * 0.5, x + hw, 0.024);
  const base = skidCursor * 18;
  skidPos.set(
    [
      p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z,
      p1.x, p1.y, p1.z, p3.x, p3.y, p3.z, p2.x, p2.y, p2.z,
    ],
    base,
  );
  skidCursor = (skidCursor + 1) % MAX_SKIDS;
  skidGeo.attributes.position.needsUpdate = true;
}

// Tyre smoke, gravel dust & winter snow-spray particle pool
const MAX_PARTICLES = 150;
const particles = [];
const smokeGroup = new T.Group();
scene.add(smokeGroup);

for (let i = 0; i < MAX_PARTICLES; i++) {
  const mat = new T.SpriteMaterial({
    map: smokeTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const spr = new T.Sprite(mat);
  spr.visible = false;
  smokeGroup.add(spr);
  particles.push({ spr, age: 99, life: 1, vx: 0, vy: 0, vz: 0, baseScale: 0.6 });
}
let particleCursor = 0;

function spawnSmoke(pos, surface, intensity) {
  const p = particles[particleCursor];
  particleCursor = (particleCursor + 1) % MAX_PARTICLES;
  p.spr.visible = true;
  p.spr.material.map =
    surface === "snow" ? snowSprayTex : surface === "gravel" ? dustTex : smokeTex;
  p.spr.position.copy(pos);
  p.age = 0;
  p.life = 0.55 + Math.random() * 0.42;
  p.vx = (Math.random() - 0.5) * 1.5;
  p.vy = 0.72 + Math.random() * 0.85;
  p.vz = (Math.random() - 0.5) * 1.5;
  p.baseScale = 0.7 + intensity * 0.66;
  p.spr.scale.setScalar(p.baseScale);
  p.spr.material.rotation = Math.random() * Math.PI * 2;
  p.spr.material.opacity = Math.min(0.5, 0.24 + intensity * 0.24);
}

function stepParticles(dt) {
  for (const p of particles) {
    if (p.age >= p.life) {
      p.spr.visible = false;
      continue;
    }
    p.age += dt;
    const t = p.age / p.life;
    p.spr.position.x += p.vx * dt;
    p.spr.position.y += p.vy * dt;
    p.spr.position.z += p.vz * dt;
    p.spr.material.rotation += dt * 0.45;
    p.spr.scale.setScalar(p.baseScale * (1 + t * 2.5));
    p.spr.material.opacity = Math.max(0, (1 - t) * 0.4);
  }
}

function attachSafetyTrucks() {
  if (!safetyTruckTemplate || !trackGroup || !safetyTruckSpots.length) return;
  for (const spot of safetyTruckSpots) {
    const truck = safetyTruckTemplate.clone(true);
    truck.position.copy(spot.pos);
    truck.rotation.y = spot.rotY;
    trackGroup.add(truck);
  }
}

export function setBrakingLineVisible(visible) {
  brakingLineEnabled = !!visible;
  if (brakingLineMesh) brakingLineMesh.visible = brakingLineEnabled;
}

export function setGraphicsQuality(quality = "ultra") {
  graphicsQuality =
    quality === "performance" || quality === "high" ? quality : "ultra";
  useComposer = graphicsQuality !== "performance";
  bloomPass.strength = graphicsQuality === "ultra" ? 0.2 : 0.14;
  sunLight.castShadow = graphicsQuality !== "performance";
  const shMap = graphicsQuality === "ultra" ? 2048 : 1024;
  if (sunLight.shadow.mapSize.x !== shMap) {
    sunLight.shadow.mapSize.set(shMap, shMap);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  resize();
}

export function setShowroomOrbit(yawRad = 0, pitchRad = 0) {
  showroomOrbitYaw = yawRad;
  showroomOrbitPitch = Math.max(-0.22, Math.min(0.42, pitchRad));
}

export function setTrack(trackId = "derwent") {
  const track = getTrack(trackId);
  if (currentTrackId === track.id && trackGroup) return;
  currentTrackId = track.id;
  trackLength = track.length;

  const isNight = track.season === "shuto-night";
  const isWinter = track.season === "winter-snow";
  const isDay = track.season === "horizon-day";

  clearSkidMarks();
  buildEnvironment(track.season);

  // Crystal-clear Forza Horizon 4 atmosphere presets (minimal haze, razor-sharp sightlines!)
  if (isDay) {
    scene.fog = new T.FogExp2(0xc8dff2, 0.00032);
    hemiLight.color.setHex(0xdff0ff);
    hemiLight.groundColor.setHex(0x46523b);
    hemiLight.intensity = 1.38;
    sunLight.color.setHex(0xfff1d2);
    sunLight.intensity = 2.5;
    fillLight.color.setHex(0x9bc7f8);
    fillLight.intensity = 0.88;
    skyUniforms.sunDir.value.set(0.55, 0.44, -0.7).normalize();
    skyUniforms.zenith.value.setHex(0x1b4d89);
    skyUniforms.midSky.value.setHex(0x5b9bd5);
    skyUniforms.horizon.value.setHex(0xdbeafe);
    skyUniforms.sunTint.value.setHex(0xfff2cc);
    skyUniforms.cloudColor.value.setHex(0xf8fafc);
    skyUniforms.sunPower.value = 0.95;
    skyUniforms.cloudPower.value = 0.72;
    renderer.toneMappingExposure = 1.03;
  } else if (isWinter) {
    scene.fog = new T.FogExp2(0xdcebf8, 0.00038);
    hemiLight.color.setHex(0xe8f4ff);
    hemiLight.groundColor.setHex(0x99b3cc);
    hemiLight.intensity = 1.48;
    sunLight.color.setHex(0xfff4e0);
    sunLight.intensity = 2.35;
    fillLight.color.setHex(0x9ec5eb);
    fillLight.intensity = 0.92;
    skyUniforms.sunDir.value.set(0.48, 0.3, -0.82).normalize();
    skyUniforms.zenith.value.setHex(0x1f4b7e);
    skyUniforms.midSky.value.setHex(0x7aa9d6);
    skyUniforms.horizon.value.setHex(0xeaf5ff);
    skyUniforms.sunTint.value.setHex(0xfff0d4);
    skyUniforms.cloudColor.value.setHex(0xffffff);
    skyUniforms.sunPower.value = 0.92;
    skyUniforms.cloudPower.value = 0.62;
    renderer.toneMappingExposure = 1.0;
  } else if (isNight) {
    scene.fog = new T.FogExp2(0x0c1320, 0.00095);
    hemiLight.color.setHex(0x94b8e2);
    hemiLight.groundColor.setHex(0x28211b);
    hemiLight.intensity = 1.28;
    sunLight.color.setHex(0xd0e2ff);
    sunLight.intensity = 1.55;
    fillLight.color.setHex(0xffab56);
    fillLight.intensity = 0.95;
    skyUniforms.sunDir.value.set(0.35, 0.34, -0.87).normalize();
    skyUniforms.zenith.value.setHex(0x060b14);
    skyUniforms.midSky.value.setHex(0x111e33);
    skyUniforms.horizon.value.setHex(0x322b26);
    skyUniforms.sunTint.value.setHex(0xc8deff);
    skyUniforms.cloudColor.value.setHex(0x2c3b52);
    skyUniforms.sunPower.value = 0.42;
    skyUniforms.cloudPower.value = 0.25;
    renderer.toneMappingExposure = 1.14;
  } else {
    // Bayside Coast — Crisp Golden Sunset (clear visibility, zero muddy fog)
    scene.fog = new T.FogExp2(0x9c826c, 0.00046);
    hemiLight.color.setHex(0xffe7c9);
    hemiLight.groundColor.setHex(0x3a4350);
    hemiLight.intensity = 1.22;
    sunLight.color.setHex(0xffc98a);
    sunLight.intensity = 2.2;
    fillLight.color.setHex(0x82b0e0);
    fillLight.intensity = 0.85;
    skyUniforms.sunDir.value.set(0.56, 0.24, -0.79).normalize();
    skyUniforms.zenith.value.setHex(0x1a3b61);
    skyUniforms.midSky.value.setHex(0x5b7ea0);
    skyUniforms.horizon.value.setHex(0xeaa465);
    skyUniforms.sunTint.value.setHex(0xffdf9e);
    skyUniforms.cloudColor.value.setHex(0xffe4c4);
    skyUniforms.sunPower.value = 1.0;
    skyUniforms.cloudPower.value = 0.5;
    renderer.toneMappingExposure = 0.98;
  }

  disposeGroup(trackGroup);
  trackGroup = new T.Group();
  scene.add(trackGroup);
  brakingLineMesh = null;
  safetyTruckSpots = [];

  path = [V()];
  angle = [0];
  let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
  for (let i = 0; i < trackLength; i++) {
    const a = angle[i] + (track.bend(i) * 2 * Math.PI) / trackLength;
    const nextP = path[i].clone().add(V(Math.sin(a), 0, -Math.cos(a)));
    path.push(nextP);
    angle.push(a);
    if (nextP.x < minX) minX = nextP.x;
    if (nextP.x > maxX) maxX = nextP.x;
    if (nextP.z < minZ) minZ = nextP.z;
    if (nextP.z > maxZ) maxZ = nextP.z;
  }

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  let rMax = 0;
  for (let i = 0; i < trackLength; i += 4) {
    const d = Math.hypot(path[i].x - cx, path[i].z - cz);
    if (d > rMax) rMax = d;
  }

  let seed =
    track.id === "derwent" ? 509 : track.id === "frozen" ? 733 : track.id === "bayside" ? 311 : 137;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // 1. CONTINUOUS BIOME TERRAIN GROUND PLANE (Eliminates all floating buildings & empty voids!)
  const terrainMesh = new T.Mesh(
    new T.PlaneGeometry(5200, 5200),
    new T.MeshStandardMaterial({
      map: terrainTextures[track.id] || terrainTextures.derwent,
      roughness: isWinter ? 0.72 : 0.94,
      metalness: 0.03,
    }),
  );
  terrainMesh.rotation.x = -Math.PI / 2;
  terrainMesh.position.set(cx, -0.16, cz);
  terrainMesh.receiveShadow = true;
  trackGroup.add(terrainMesh);

  // Shimmering Lake / Harbor Water cleanly positioned OUTSIDE the western shoreline (never under buildings!)
  if (!isNight) {
    const waterMesh = new T.Mesh(
      new T.PlaneGeometry(2400, 4800),
      new T.MeshStandardMaterial({
        color: isWinter ? 0x9ec5e6 : isDay ? 0x26648e : 0x1c3d59,
        roughness: isWinter ? 0.14 : 0.2,
        metalness: isWinter ? 0.35 : 0.58,
        envMapIntensity: 1.25,
      }),
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(minX - 1310, -0.09, cz);
    trackGroup.add(waterMesh);
  }

  // 2. PBR Textured Asphalt Road Mesh
  const rHalf = track.roadHalf;
  const wHalf = track.wallHalf;
  const roadTex = isWinter ? asphaltWinter : asphaltDry;
  {
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= trackLength; i++) {
      const pL = point(i, -rHalf - 0.18, 0);
      const pR = point(i, rHalf + 0.18, 0);
      pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      const vCoord = i / 14;
      uv.push(0, vCoord, 1, vCoord);
      const a = i * 2;
      if (i < trackLength) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const roadMesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: roadTex.map,
        roughnessMap: roadTex.roughnessMap,
        bumpMap: roadTex.bumpMap,
        bumpScale: 0.025,
        roughness: isWinter ? 0.72 : 0.86,
        metalness: isWinter ? 0.18 : 0.12,
        envMapIntensity: isNight ? 1.4 : isWinter ? 1.3 : 1.15,
      }),
    );
    roadMesh.receiveShadow = true;
    trackGroup.add(roadMesh);
  }

  // Run-off gravel / snow / grass verges smoothly transitioning into ground terrain
  function buildStrip(left, right, y, color, roughness = 0.92) {
    const pos = [];
    const col = [];
    const idx = [];
    for (let i = 0; i <= trackLength; i++) {
      for (const x of [left, right]) {
        pos.push(...point(i, x, y).toArray());
        col.push(...new T.Color(color).toArray());
      }
      const a = i * 2;
      if (i < trackLength) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0.04 }),
    );
    m.receiveShadow = true;
    trackGroup.add(m);
  }

  const shoulderColor = isWinter ? "#dbe9f7" : isDay ? "#827b69" : isNight ? "#2a313d" : "#706a5d";
  const vergeColor = isWinter ? "#ecf4fc" : isDay ? "#50683c" : isNight ? "#222933" : "#4f5946";
  buildStrip(-wHalf - 0.6, -rHalf - 0.12, -0.02, shoulderColor, isWinter ? 0.68 : 0.95);
  buildStrip(rHalf + 0.12, wHalf + 0.6, -0.02, shoulderColor, isWinter ? 0.68 : 0.95);
  buildStrip(-wHalf - 16, -wHalf - 0.5, -0.07, vergeColor, isWinter ? 0.78 : 0.96);
  buildStrip(wHalf + 0.5, wHalf + 16, -0.07, vergeColor, isWinter ? 0.78 : 0.96);

  // 3. FORZA HORIZON 4 DYNAMIC RACING / BRAKING LINE (Teal -> Amber -> Crimson ahead of corners)
  {
    const arrows = [];
    const arrowColors = [];
    const dummyLine = new T.Object3D();
    for (let i = 18; i < trackLength - 10; i += 7) {
      const bNow = track.bend(i);
      const bAhead = Math.max(
        Math.abs(track.bend(i + 24)),
        Math.abs(track.bend(i + 52)),
        Math.abs(track.bend(i + 82)),
      );
      const lineX = Math.max(
        -(rHalf - 1.5),
        Math.min(rHalf - 1.5, -Math.sign(bNow) * Math.min(3.3, Math.abs(bNow) * 1.4)),
      );
      const p = point(i, lineX, 0.028);
      dummyLine.position.copy(p);
      dummyLine.rotation.set(0, -yaw(i), 0);
      dummyLine.scale.set(1.05, 1, 1.3);
      dummyLine.updateMatrix();
      arrows.push(dummyLine.matrix.clone());
      arrowColors.push(
        new T.Color(
          bAhead > 1.72 ? 0xe63329 : bAhead > 1.36 ? 0xff9e2c : 0x14d8b4,
        ),
      );
    }
    const lineMat = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    brakingLineMesh = new T.InstancedMesh(sharedArrowGeo, lineMat, arrows.length);
    arrows.forEach((mtx, idx) => {
      brakingLineMesh.setMatrixAt(idx, mtx);
      brakingLineMesh.setColorAt(idx, arrowColors[idx]);
    });
    brakingLineMesh.visible = brakingLineEnabled;
    trackGroup.add(brakingLineMesh);
  }

  // Instanced geometry collectors
  const pbrBatches = new Map();
  const litBatches = new Map();
  const dummy = new T.Object3D();

  function put(geo, color, pos, w, h, l, a = 0, tilt = 0, lit = false) {
    const map = lit ? litBatches : pbrBatches;
    if (!map.has(geo)) map.set(geo, []);
    dummy.position.copy(pos);
    dummy.scale.set(w, h, l);
    dummy.rotation.set(0, -a, tilt, "YXZ");
    dummy.updateMatrix();
    map.get(geo).push([dummy.matrix.clone(), new T.Color(color)]);
  }

  // Raised 3D FIA curbs, K-rail / British dry-stone walls, snowbanks, reflectors & corner chevrons
  for (const s of [-1, 1]) {
    for (let i = 0; i < trackLength; i += 4) {
      const a = yaw(i);
      const bVal = track.bend(i);
      const b = Math.abs(bVal);

      // Raised FIA curbs on corners & pit straight
      if (b > 1.08 || i < 90 || i > trackLength - 60) {
        put(
          sharedBox,
          i % 8 < 4 ? (isWinter ? 0x0284c7 : 0xd92d26) : 0xf4f1ea,
          point(i, s * (rHalf + 0.5), 0.032),
          0.95,
          0.072,
          4.06,
          a,
        );
      }

      // Outer roadside wall / British stone barrier / winter snowbank
      const wallCol = isDay ? 0x868174 : isWinter ? 0xcfddec : isNight ? 0x414b5b : 0x84898f;
      const baseCol = isDay ? 0x625d52 : isWinter ? 0xeef6ff : isNight ? 0x2b3340 : 0x5c6168;
      put(sharedBox, wallCol, point(i, s * (wHalf + 0.25), 0.48), 0.54, 0.96, 4.12, a);
      put(sharedBox, baseCol, point(i, s * (wHalf + 0.2), 0.16), 0.68, 0.3, 4.12, a);

      // Winter plowed snowdrift piled outside barriers
      if (isWinter && i % 8 === 0) {
        put(sharedBox, 0xf1f7fe, point(i, s * (wHalf + 1.1), 0.34), 1.3, 0.68, 8.2, a);
      }

      // Glowing cat's-eye barrier reflectors every 8m (crystal-clear corner tracking at night & winter!)
      if (i % 8 === 0 && (isNight || isWinter || b > 1.35)) {
        put(
          sharedBox,
          b > 1.45 ? 0xff9e2c : s > 0 ? 0x38bdf8 : 0xf8fafc,
          point(i, s * (wHalf - 0.06), 0.64),
          0.08,
          0.14,
          0.42,
          a,
          0,
          true,
        );
      }

      // Catch-fence posts (urban circuits bayside & tokyo, plus start/finish grandstand zone)
      if (!isDay && !isWinter || i < 160 || i > trackLength - 120) {
        if (i % 12 === 0) {
          put(sharedBox, 0x495364, point(i, s * (wHalf + 0.48), 1.85), 0.12, 2.9, 0.12, a);
        }
        put(sharedBox, 0x626f82, point(i, s * (wHalf + 0.44), 2.85), 0.06, 0.07, 4.1, a);
      }

      // Outside tire wall stacks on heavy braking zones
      if (b > 1.6 && i % 8 === 0) {
        const outSide = bVal > 0 ? -1 : 1;
        if (s === outSide) {
          put(sharedCyl, i % 16 === 0 ? 0xd92d26 : 0x1e2228, point(i, s * (wHalf - 0.38), 0.42), 0.85, 0.84, 0.85, a);
        }
      }
    }
  }

  // High-visibility Yellow/Black Corner Chevron Signs (>>> / <<<) on outside of every sharp corner!
  for (let i = 40; i < trackLength - 40; i += 24) {
    const bVal = track.bend(i);
    if (Math.abs(bVal) > 1.42) {
      const outSide = bVal > 0 ? -1 : 1;
      const a = yaw(i);
      const chevronMesh = new T.Mesh(
        new T.BoxGeometry(2.2, 0.85, 0.08),
        new T.MeshStandardMaterial({
          map: bVal > 0 ? chevronRightTex : chevronLeftTex,
          roughness: 0.35,
          metalness: 0.1,
        }),
      );
      chevronMesh.position.copy(point(i, outSide * (wHalf + 0.65), 1.55));
      chevronMesh.rotation.y = -a;
      trackGroup.add(chevronMesh);
      put(sharedBox, 0x3b4452, point(i, outSide * (wHalf + 0.65), 0.72), 0.1, 1.4, 0.1, a);
    }
  }

  // Checkered start/finish line + starting grid boxes + Horizon Festival Start Gantry
  for (let i = 0; i < 28; i++) {
    for (let j = 0; j < 3; j++) {
      put(
        sharedBox,
        (i + j) % 2 ? 0x12151c : 0xf4f1ea,
        point(j * 0.5, (i - 13.5) * 0.5, 0.022),
        0.5,
        0.014,
        0.5,
        yaw(0),
      );
    }
  }
  for (let slot = 0; slot < GRID_SIZE; slot++) {
    const gd = -(slot >> 1) * 8.5 - (slot % 2 ? 2.5 : 0);
    const gx = slot % 2 ? 2.8 : -2.8;
    const ga = yaw(gd);
    put(sharedBox, 0xf2f0ea, point(gd + 2.4, gx, 0.02), 2.3, 0.01, 0.14, ga);
    put(sharedBox, 0xf2f0ea, point(gd + 1.4, gx - 1.15, 0.02), 0.14, 0.01, 2.0, ga);
    put(sharedBox, 0xf2f0ea, point(gd + 1.4, gx + 1.15, 0.02), 0.14, 0.01, 2.0, ga);
  }

  // Horizon Festival Overhead Timing Arch
  for (const s of [-1, 1]) {
    put(sharedBox, 0x26303d, point(0, s * (wHalf + 1.0), 4.1), 0.72, 8.2, 0.72, yaw(0));
  }
  put(sharedBox, 0x18202c, point(0, 0, 7.6), wHalf * 2 + 3.0, 1.55, 1.15, yaw(0));
  put(sharedBox, 0xff8c1a, point(-0.62, 0, 8.2), wHalf * 2 + 2.6, 0.22, 0.14, yaw(0), 0, true);
  for (let l = -2; l <= 2; l++) {
    put(sharedBox, 0xff3b30, point(-0.64, l * 1.15, 6.85), 0.38, 0.38, 0.2, yaw(0), 0, true);
  }

  // 150m / 100m / 50m brake marker boards
  let lastBoardD = -220;
  for (let i = 180; i < trackLength - 100; i += 10) {
    const bNow = Math.abs(track.bend(i));
    const bPrev = Math.abs(track.bend(i - 10));
    const bNext = Math.abs(track.bend(i + 10));
    if (bNow > 1.48 && bNow >= bPrev && bNow >= bNext && i - lastBoardD > 250) {
      lastBoardD = i;
      const outSide = track.bend(i) > 0 ? -1 : 1;
      for (const dist of [150, 100, 50]) {
        const bd = wrap(i - dist);
        const ba = yaw(bd);
        const boardMesh = new T.Mesh(
          new T.BoxGeometry(1.45, 0.92, 0.08),
          new T.MeshStandardMaterial({ map: brakeBoardTex[dist], roughness: 0.4, metalness: 0.1 }),
        );
        boardMesh.position.copy(point(bd, outSide * (wHalf + 0.9), 1.45));
        boardMesh.rotation.y = -ba;
        trackGroup.add(boardMesh);
        put(sharedBox, 0x3b4452, point(bd, outSide * (wHalf + 0.9), 0.6), 0.1, 1.2, 0.1, ba);
      }
    }
  }

  // 4. DISTANT HIGHLAND PEAKS / MOUNTAIN RING — Strictly centered at (cx, cz) at R_max + 310..660m!
  // Kept to realistic alpine horizon elevation so crisp sunlit sky & clouds stay wide open above!
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const dist = rMax + 310 + rand() * 350;
    const h = (isDay || isWinter ? 46 : 34) + rand() * (isDay || isWinter ? 58 : 54);
    const w = 135 + rand() * 145;
    const hx = cx + Math.sin(a) * dist;
    const hz = cz + Math.cos(a) * dist;
    const peakCol = isWinter
      ? rand() > 0.35
        ? 0xdce9f5
        : 0x97b0c8
      : isDay
        ? rand() > 0.5
          ? 0x5c7c58
          : 0x718962
        : isNight
          ? 0x101824
          : 0x3f5363;
    put(sharedIco, peakCol, V(hx, h * 0.24 - 6, hz), w, h, w * 0.78, a);
    if (isWinter) {
      put(sharedCone, 0xf3f9ff, V(hx, h * 0.44, hz), w * 0.52, h * 0.42, w * 0.52, a);
    }
  }

  // 5. TRACKSIDE ARCHITECTURE — Authentic British Cottages / Alpine Chalets on Derwent & Frozen,
  // Urban Skyline Towers on Bayside & Tokyo — Strictly spatially culled against minDistToTrack!
  const bldgMat = new T.MeshStandardMaterial({
    map: bldgTex.map,
    emissive: new T.Color(0xffd296),
    emissiveMap: bldgTex.emissiveMap,
    emissiveIntensity: isNight ? 1.5 : 0.42,
    roughness: 0.68,
    metalness: 0.24,
  });
  const bldgMatrices = [];
  const bldgColors = [];

  const bldgStep = isDay || isWinter ? 54 : 24;
  for (let i = 0; i < trackLength; i += bldgStep) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      if ((isDay || isWinter) && i > 160 && i < trackLength - 140 && rand() < 0.58) continue;
      if (track.id === "bayside" && s === 1 && rand() < 0.45) continue;
      if (rand() < 0.16) continue;

      const dist = wHalf + 18 + rand() * 34;
      const w = isDay || isWinter ? 9 + rand() * 6 : 12 + rand() * 15;
      const h = isNight ? 28 + rand() * 76 : isDay || isWinter ? 4.8 + rand() * 3.4 : 14 + rand() * 44;
      const d = isDay || isWinter ? 7.5 + rand() * 5 : 12 + rand() * 15;
      const basePos = point(i, s * dist, h * 0.5 - 0.14);

      const objRadius = Math.hypot(w, d) * 0.5;
      if (minDistToTrack(basePos.x, basePos.z) < wHalf + objRadius + 6.5) continue;
      if (!isNight && basePos.x < minX - 82) continue;

      if (isDay || isWinter) {
        // Warm Cotswold stone cottages (Derwent) & timber Alpine ski lodges (Frozen) with pitched gable roofs!
        const wallHue = isWinter
          ? rand() > 0.5
            ? 0x7d624c
            : 0x9b8d7e
          : rand() > 0.5
            ? 0xc4b59b
            : 0xb0a38e;
        put(sharedBox, wallHue, basePos, w, h, d, a);
        // Warm glowing lodge/cottage window strip
        put(sharedBox, 0xffd28a, point(i, s * (dist - w * 0.42), h * 0.52), 0.18, 1.2, d * 0.55, a, 0, true);
        // Pitched slate or snow-covered roof
        put(
          sharedCone,
          isWinter ? 0xf2f8ff : 0x3b424c,
          point(i, s * dist, h + 2.2),
          Math.max(w, d) * 1.48,
          4.4,
          Math.max(w, d) * 1.48,
          a + Math.PI / 4,
        );
      } else {
        dummy.position.copy(basePos);
        dummy.scale.set(w, h, d);
        dummy.rotation.set(0, -a, 0);
        dummy.updateMatrix();
        bldgMatrices.push(dummy.matrix.clone());
        bldgColors.push(
          new T.Color(
            isNight
              ? rand() > 0.5
                ? 0x4b586d
                : 0x394557
              : rand() > 0.55
                ? 0xb89c84
                : 0x7c8c9e,
          ),
        );
        put(
          sharedBox,
          isNight ? 0x262f3d : 0x4a515c,
          point(i, s * dist, h + 0.3),
          w + 0.7,
          0.95,
          d + 0.7,
          a,
        );
        if (rand() > 0.35) {
          put(
            sharedBox,
            isNight ? 0x1d2532 : 0x5c6470,
            point(i, s * dist, h + 2.4),
            w * 0.45,
            3.4 + rand() * 3.2,
            d * 0.45,
            a,
          );
        }
      }
    }
  }
  if (bldgMatrices.length) {
    const bm = new T.InstancedMesh(sharedBox, bldgMat, bldgMatrices.length);
    bm.castShadow = true;
    bm.receiveShadow = true;
    bldgMatrices.forEach((mtx, idx) => {
      bm.setMatrixAt(idx, mtx);
      bm.setColorAt(idx, bldgColors[idx]);
    });
    trackGroup.add(bm);
  }

  // 6. BIOME TREES & FORESTS (Snow-Laden Conifers on Frozen Horizon, Autumn Birch/Pine on Derwent, Clear Road Checks!)
  const foliageMatrices = [];
  const foliageColors = [];
  const treeStep = isDay || isWinter ? 11 : 15;
  for (let i = 10; i < trackLength; i += treeStep) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      if (rand() < (isNight ? 0.72 : 0.16)) continue;
      const dist = wHalf + 4.8 + rand() * (isDay || isWinter ? 24 : 9);
      const base = point(i, s * dist, 0);
      if (minDistToTrack(base.x, base.z) < wHalf + 3.8) continue;
      if (!isNight && base.x < minX - 80) continue;

      if (isWinter) {
        // Layered snow-laden alpine spruce conifers
        const trunkH = 2.6 + rand() * 2.2;
        put(sharedCyl, 0x3b2c20, base.clone().add(V(0, trunkH * 0.5, 0)), 0.36, trunkH, 0.36, a);
        const tiers = 3;
        for (let t = 0; t < tiers; t++) {
          const rad = (4.2 - t * 0.95) * (0.85 + rand() * 0.35);
          const coneH = 3.2 - t * 0.45;
          const cy = trunkH + t * 1.9 + coneH * 0.4;
          put(sharedCone, t === 2 ? 0xdcebf7 : 0x264b3c, base.clone().add(V(0, cy, 0)), rad, coneH, rad, a);
          put(sharedCone, 0xf2f8ff, base.clone().add(V(0, cy + 0.32, 0)), rad * 0.86, coneH * 0.48, rad * 0.86, a);
        }
      } else {
        const trunkH = 3.8 + rand() * 3.4;
        put(sharedCyl, isDay && rand() > 0.6 ? 0xcfc8be : 0x3b2d22, base.clone().add(V(0, trunkH * 0.5, 0)), 0.38, trunkH, 0.38, a);
        const crownSize = 5.6 + rand() * 3.6;
        const tint = new T.Color(
          isNight ? 0x3a5248 : isDay ? (rand() > 0.45 ? 0xf2e4c8 : 0xdde8cc) : 0xe4dcc8,
        );
        for (let k = 0; k < 3; k++) {
          dummy.position.copy(
            base.clone().add(
              V(
                (rand() - 0.5) * 1.1,
                trunkH + crownSize * (0.28 + k * 0.1),
                (rand() - 0.5) * 1.1,
              ),
            ),
          );
          dummy.rotation.set(
            (rand() - 0.5) * 0.2,
            a + (k * Math.PI) / 3 + rand() * 0.4,
            (rand() - 0.5) * 0.18,
          );
          const sc = crownSize * (1.06 - k * 0.12);
          dummy.scale.set(sc, sc * 0.92, 1);
          dummy.updateMatrix();
          foliageMatrices.push(dummy.matrix.clone());
          foliageColors.push(tint);
        }
      }
    }
  }
  if (foliageMatrices.length) {
    const fMat = new T.MeshStandardMaterial({
      map: isWinter ? foliageWinter : isDay ? foliageAutumn : foliageGreen,
      alphaTest: 0.42,
      roughness: 0.86,
      metalness: 0.02,
      side: T.DoubleSide,
    });
    const fm = new T.InstancedMesh(sharedFoliagePlane, fMat, foliageMatrices.length);
    fm.castShadow = true;
    fm.receiveShadow = true;
    foliageMatrices.forEach((mtx, idx) => {
      fm.setMatrixAt(idx, mtx);
      fm.setColorAt(idx, foliageColors[idx]);
    });
    trackGroup.add(fm);
  }

  // Streetlamps & Sector Gantries
  const lampStep = isDay || isWinter ? 56 : 30;
  for (let i = 20; i < trackLength; i += lampStep) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      put(sharedBox, 0x3d4654, point(i, s * (wHalf + 0.95), 4.2), 0.18, 8.4, 0.18, a);
      put(sharedBox, 0x3d4654, point(i, s * (wHalf - 0.35), 8.25), 2.5, 0.14, 0.18, a);
      put(
        sharedBox,
        isNight ? 0xffcb78 : 0xfff6e5,
        point(i, s * (wHalf - 1.35), 8.1),
        0.95,
        0.12,
        0.34,
        a,
        0,
        true,
      );
    }
  }

  for (let i = 380; i < trackLength; i += 480) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      put(sharedBox, 0x313a47, point(i, s * (wHalf + 1.0), 4.1), 0.48, 8.2, 0.48, a);
    }
    put(sharedBox, 0x1d2532, point(i, 0, 7.6), wHalf * 2 + 2.8, 1.1, 0.6, a);
    put(sharedBox, isWinter ? 0x0369a1 : isDay ? 0xea580c : 0x134e4a, point(i, 0, 7.6), 9.6, 0.86, 0.68, a);
    put(sharedBox, 0xff9e2c, point(i, 0, 7.18), 9.4, 0.12, 0.72, a, 0, true);
  }

  // Park Forge safety trucks cleanly in marshal bays (road-clearance verified)
  for (const dSpot of [44, 720, 1400]) {
    if (dSpot < trackLength) {
      const sp = point(dSpot, -(wHalf + 3.4), 0);
      if (minDistToTrack(sp.x, sp.z) >= wHalf + 2.5) {
        safetyTruckSpots.push({ pos: sp, rotY: -yaw(dSpot) + 0.15 });
      }
    }
  }
  attachSafetyTrucks();

  // Flush instanced batches
  for (const [geometry, items] of pbrBatches) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshStandardMaterial({
        map: geometry === sharedBox ? concreteTex : null,
        roughness: isWinter && geometry === sharedCone ? 0.72 : 0.82,
        metalness: 0.1,
      }),
      items.length,
    );
    m.castShadow = true;
    m.receiveShadow = true;
    items.forEach(([matrix, color], idx) => {
      m.setMatrixAt(idx, matrix);
      m.setColorAt(idx, color);
    });
    trackGroup.add(m);
  }
  for (const [geometry, items] of litBatches) {
    const m = new T.InstancedMesh(geometry, new T.MeshBasicMaterial(), items.length);
    items.forEach(([matrix, color], idx) => {
      m.setMatrixAt(idx, matrix);
      m.setColorAt(idx, color);
    });
    trackGroup.add(m);
  }
}

// =========================================================================
// VEHICLE CUSTOMIZATION & RIGGING: 765LT Longtail + Horizon GT-R
// (Live Paint Color, Paint Finish, Wheel Rim Finish, Brake Caliper Color,
//  Aero Wing Package, Ride Stance, 4 Spinning/Steering Wheels & LEDs)
// =========================================================================

const modelTemplates = { 0: null, 1: null };
const liveryTextureCache = new Map();

function buildRecoloredTexture(baseTex, targetHex, modelIdx) {
  if (!baseTex?.image) return baseTex;
  const cacheKey = `${modelIdx}:${targetHex}`;
  if (liveryTextureCache.has(cacheKey)) return liveryTextureCache.get(cacheKey);

  const img = baseTex.image;
  const w = img.width || 1024;
  const h = img.height || 1024;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);

  const target = new T.Color(targetHex);
  const tR = target.r * 255;
  const tG = target.g * 255;
  const tB = target.b * 255;

  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const isBodyPaint =
      modelIdx === 1
        ? b > 86 && b > r * 1.28 && b - r > 28 // Horizon GT-R sky-blue bodywork mask
        : r > 88 && r > b * 1.45 && r - b > 34; // 765LT papaya-orange bodywork mask
    if (isBodyPaint) {
      const lum =
        modelIdx === 1
          ? Math.min(1.26, (0.14 * r + 0.38 * g + 0.48 * b) / 172)
          : Math.min(1.28, (0.58 * r + 0.34 * g + 0.08 * b) / 178);
      px[i] = Math.min(255, tR * lum);
      px[i + 1] = Math.min(255, tG * lum);
      px[i + 2] = Math.min(255, tB * lum);
    }
  }
  ctx.putImageData(data, 0, 0);

  const tex = new T.CanvasTexture(c);
  tex.flipY = baseTex.flipY;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  liveryTextureCache.set(cacheKey, tex);
  return tex;
}

function buildWheelAssembly(rimHex, caliperHex, isLeft) {
  const knuckle = new T.Group();
  const spinGroup = new T.Group();
  knuckle.add(spinGroup);
  const sideSign = isLeft ? -1 : 1;

  // Rubber tire sidewall & tread
  const tire = new T.Mesh(
    new T.CylinderGeometry(0.335, 0.335, 0.25, 24),
    new T.MeshStandardMaterial({ color: 0x16181e, roughness: 0.86, metalness: 0.05 }),
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  // Recessed dark inner rim barrel so spokes & brake discs read with real 3D depth!
  const barrel = new T.Mesh(
    new T.CylinderGeometry(0.228, 0.228, 0.16, 20),
    new T.MeshStandardMaterial({ color: 0x191d24, roughness: 0.4, metalness: 0.75 }),
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.x = -sideSign * 0.03;
  spinGroup.add(barrel);

  // Outer forged alloy lip ring
  const lip = new T.Mesh(
    new T.TorusGeometry(0.232, 0.017, 10, 24),
    new T.MeshStandardMaterial({ color: rimHex, roughness: 0.2, metalness: 0.88 }),
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.x = sideSign * 0.118;
  spinGroup.add(lip);

  // 10 crisp forged alloy spokes
  const spokeMat = new T.MeshStandardMaterial({
    color: rimHex,
    roughness: 0.22,
    metalness: 0.88,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new T.Mesh(new T.BoxGeometry(0.024, 0.44, 0.034), spokeMat);
    spoke.position.x = sideSign * 0.114;
    spoke.rotation.x = a;
    spinGroup.add(spoke);
  }

  // Center-lock hub nut
  const hub = new T.Mesh(
    new T.CylinderGeometry(0.048, 0.048, 0.06, 14),
    new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.28, metalness: 0.82 }),
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = sideSign * 0.118;
  spinGroup.add(hub);

  // Ventilated carbon-ceramic brake disc visibly nested behind spokes
  const disc = new T.Mesh(
    new T.CylinderGeometry(0.185, 0.185, 0.032, 20),
    new T.MeshStandardMaterial({ color: 0xa2acb8, roughness: 0.3, metalness: 0.9 }),
  );
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sideSign * 0.065;
  spinGroup.add(disc);

  // Fixed painted brake caliper (does NOT spin with wheel!)
  const caliper = new T.Mesh(
    new T.BoxGeometry(0.075, 0.135, 0.082),
    new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.24, metalness: 0.52 }),
  );
  caliper.position.set(sideSign * 0.075, 0.055, 0.13);
  knuckle.add(caliper);

  return { knuckle, spinGroup };
}

function buildSculptedFallbackBody(cfg) {
  const g = new T.Group();
  const liv = getLivery(cfg.paint);
  const fin = FINISHES[cfg.finish] || FINISHES[0];
  const isGtr = cfg.model === 1;

  const paint = new T.MeshPhysicalMaterial({
    color: liv.hex,
    metalness: fin.metalness,
    roughness: fin.roughness,
    clearcoat: fin.clearcoat,
    clearcoatRoughness: fin.clearcoatRoughness,
    envMapIntensity: fin.env,
  });
  const carbon = new T.MeshStandardMaterial({ color: 0x171a20, roughness: 0.4, metalness: 0.42 });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });

  const profile = new T.Shape();
  if (isGtr) {
    profile.moveTo(-2.3, 0.24);
    profile.quadraticCurveTo(-2.22, 0.62, -1.42, 0.72);
    profile.quadraticCurveTo(-0.7, 1.18, 0.1, 1.24);
    profile.quadraticCurveTo(0.95, 1.2, 1.65, 0.92);
    profile.lineTo(2.26, 0.84);
    profile.lineTo(2.22, 0.24);
  } else {
    profile.moveTo(-2.28, 0.22);
    profile.quadraticCurveTo(-2.15, 0.48, -1.55, 0.62);
    profile.quadraticCurveTo(-0.78, 0.74, -0.35, 1.08);
    profile.quadraticCurveTo(0.25, 1.18, 0.95, 0.98);
    profile.quadraticCurveTo(1.72, 0.84, 2.26, 0.72);
    profile.lineTo(2.22, 0.24);
  }
  profile.closePath();

  const bodyGeo = new T.ExtrudeGeometry(profile, {
    depth: 1.74,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.12,
  });
  bodyGeo.translate(0, 0, -0.87);
  bodyGeo.rotateY(-Math.PI / 2);
  const body = new T.Mesh(bodyGeo, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const canopyGeo = new T.SphereGeometry(0.84, 24, 16);
  canopyGeo.scale(0.82, isGtr ? 0.5 : 0.44, isGtr ? 1.48 : 1.38);
  const canopy = new T.Mesh(canopyGeo, glass);
  canopy.position.set(0, isGtr ? 0.98 : 0.92, -0.02);
  g.add(canopy);

  const splitter = new T.Mesh(new T.BoxGeometry(1.96, 0.08, 0.72), carbon);
  splitter.position.set(0, 0.18, -1.98);
  g.add(splitter);
  return g;
}

function buildAeroWing(wingIdx, isGtr) {
  const g = new T.Group();
  if (wingIdx === 0) return g; // Factory Aero (preserves native 765LT Longtail / GT-R factory wing!)
  const carbon = new T.MeshStandardMaterial({ color: 0x16191f, roughness: 0.3, metalness: 0.52 });
  const baseY = isGtr ? 1.02 : 0.96;
  if (wingIdx === 1) {
    // Sleek swan-neck carbon FIA GT3 wing (low-profile blade + tapered endplates)
    const blade = new T.Mesh(new T.BoxGeometry(1.86, 0.032, 0.26), carbon);
    blade.position.set(0, baseY + 0.18, 2.02);
    blade.rotation.x = 0.08;
    blade.castShadow = true;
    g.add(blade);
    for (const s of [-1, 1]) {
      const strut = new T.Mesh(new T.BoxGeometry(0.034, 0.22, 0.12), carbon);
      strut.position.set(s * 0.48, baseY + 0.07, 1.99);
      g.add(strut);
      const endplate = new T.Mesh(new T.BoxGeometry(0.022, 0.14, 0.3), carbon);
      endplate.position.set(s * 0.93, baseY + 0.17, 2.02);
      g.add(endplate);
    }
  } else {
    // Subtle Carbon Ducktail Lip Spoiler
    const lip = new T.Mesh(new T.BoxGeometry(1.52, 0.055, 0.18), carbon);
    lip.position.set(0, baseY + 0.02, 2.08);
    lip.rotation.x = 0.34;
    lip.castShadow = true;
    g.add(lip);
  }
  return g;
}

function buildCarRig(cfgRaw) {
  const cfg = normalizeCarConfig(cfgRaw);
  const liv = getLivery(cfg.paint);
  const fin = FINISHES[cfg.finish] || FINISHES[0];
  const rimCol = RIM_COLORS[cfg.rim]?.hex || RIM_COLORS[0].hex;
  const calCol = CALIPER_COLORS[cfg.caliper]?.hex || liv.caliper;
  const stanceOffset = STANCES[cfg.stance]?.yOffset || 0;
  const isGtr = cfg.model === 1;

  const root = new T.Group();
  const chassis = new T.Group();
  root.add(chassis);

  const shadowDecal = new T.Mesh(
    new T.PlaneGeometry(2.68, 5.15),
    new T.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.y = 0.022;
  root.add(shadowDecal);

  const bodyHolder = new T.Group();
  chassis.add(bodyHolder);

  function mountBodyMesh() {
    bodyHolder.clear();
    const tpl = modelTemplates[cfg.model];
    if (tpl) {
      const clone = tpl.clone(true);
      clone.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        const srcMat = node.material;
        const keepOriginal =
          (cfg.model === 0 && cfg.paint === 0) || (cfg.model === 1 && cfg.paint === 1);
        const recolored = keepOriginal
          ? srcMat.map
          : buildRecoloredTexture(srcMat.map, liv.hex, cfg.model);
        node.material = new T.MeshPhysicalMaterial({
          map: recolored || null,
          normalMap: srcMat.normalMap || null,
          roughnessMap: srcMat.roughnessMap || null,
          metalnessMap: srcMat.metalnessMap || null,
          color: new T.Color(0xffffff),
          metalness: fin.metalness,
          roughness: fin.roughness,
          clearcoat: fin.clearcoat,
          clearcoatRoughness: fin.clearcoatRoughness,
          envMapIntensity: fin.env,
        });
      });
      bodyHolder.add(clone);
    } else {
      bodyHolder.add(buildSculptedFallbackBody(cfg));
    }
    bodyHolder.add(buildAeroWing(cfg.wing, isGtr));
  }
  mountBodyMesh();

  // 4 Articulated Wheel, Brake & Suspension Rigs
  const wheelZFront = isGtr ? -1.42 : -1.36;
  const wheelZRear = isGtr ? 1.33 : 1.31;
  const wheelDefs = [
    { name: "FL", x: -0.84, y: 0.335, z: wheelZFront, front: true, left: true },
    { name: "FR", x: 0.84, y: 0.335, z: wheelZFront, front: true, left: false },
    { name: "RL", x: -0.86, y: 0.34, z: wheelZRear, front: false, left: true },
    { name: "RR", x: 0.86, y: 0.34, z: wheelZRear, front: false, left: false },
  ];
  const wheels = wheelDefs.map((w) => {
    const rig = buildWheelAssembly(rimCol, calCol, w.left);
    rig.knuckle.position.set(w.x, w.y, w.z);
    root.add(rig.knuckle);
    return { ...w, ...rig };
  });

  // Working Headlight LEDs, Recessed Crimson Brake Lights & Exhaust Flames
  const drlMat = new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.1, 1.9) });
  const brakeMat = new T.MeshBasicMaterial({ color: new T.Color(1.0, 0.04, 0.03) });
  const exhaustMat = new T.MeshBasicMaterial({
    color: new T.Color(3.4, 1.6, 0.42),
    transparent: true,
    opacity: 0,
  });

  for (const s of [-1, 1]) {
    const headBlade = new T.Mesh(new T.BoxGeometry(0.32, 0.038, 0.1), drlMat);
    headBlade.position.set(s * 0.66, isGtr ? 0.58 : 0.5, -2.08);
    headBlade.rotation.y = s * -0.24;
    chassis.add(headBlade);

    if (isGtr) {
      // Flush subtle LED rings nested dead-center inside the GT-R's native quad round taillight housings
      for (const offset of [0.4, 0.54]) {
        const ring = new T.Mesh(new T.TorusGeometry(0.042, 0.01, 8, 18), brakeMat);
        ring.position.set(s * offset, 0.88, 2.125);
        chassis.add(ring);
      }
    } else {
      const tailBlade = new T.Mesh(new T.BoxGeometry(0.34, 0.026, 0.04), brakeMat);
      tailBlade.position.set(s * 0.5, 0.665, 2.13);
      tailBlade.rotation.y = s * 0.24;
      chassis.add(tailBlade);
    }

    const flame = new T.Mesh(new T.ConeGeometry(0.065, 0.55, 8), exhaustMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(s * (isGtr ? 0.52 : 0.16), isGtr ? 0.34 : 0.72, 2.34);
    chassis.add(flame);
  }

  return {
    root,
    chassis,
    wheels,
    brakeMat,
    exhaustMat,
    mountBodyMesh,
    wheelAngle: 0,
    stanceOffset,
    cfgKey: encodeCarConfig(cfg),
  };
}

const slotPool = Array.from({ length: GRID_SIZE }, () => ({
  cfgKey: "",
  rig: null,
}));

function ensureVehicle(slotId, cfgRaw) {
  const cfg = normalizeCarConfig(cfgRaw);
  const key = encodeCarConfig(cfg);
  const entry = slotPool[slotId];
  if (entry.rig && entry.cfgKey === key) return entry.rig;
  if (entry.rig) {
    scene.remove(entry.rig.root);
  }
  const rig = buildCarRig(cfg);
  scene.add(rig.root);
  entry.cfgKey = key;
  entry.rig = rig;
  return rig;
}

function loadVehicleGlb(url, modelIdx, targetLength, frontZ, rearZ) {
  const gltfLoader = new GLTFLoader();
  gltfLoader.load(
    url,
    (gltf) => {
      const model = gltf.scene;
      model.rotation.y = -Math.PI / 2;
      model.updateMatrixWorld(true);

      const box = new T.Box3().setFromObject(model);
      const size = box.getSize(new T.Vector3());
      const scale = targetLength / Math.max(0.001, size.z);
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);

      const box2 = new T.Box3().setFromObject(model);
      const center = box2.getCenter(new T.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box2.min.y - 0.04;
      model.updateMatrixWorld(true);

      // Tuck static baked wheel vertices slightly inward so our 4 rigged alloy wheels spin & steer cleanly
      const tmp = new T.Vector3();
      const invMat = new T.Matrix4();
      model.traverse((node) => {
        if (!node.isMesh || !node.geometry?.attributes?.position) return;
        const pos = node.geometry.attributes.position;
        node.updateWorldMatrix(true, false);
        invMat.copy(node.matrixWorld).invert();
        const minXArch = modelIdx === 1 ? 0.74 : 0.69;
        const maxYArch = 0.57;
        for (let i = 0; i < pos.count; i++) {
          tmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          const inFrontArch = Math.abs(tmp.z - frontZ) < 0.37;
          const inRearArch = Math.abs(tmp.z - rearZ) < 0.38;
          if (Math.abs(tmp.x) > minXArch && tmp.y < maxYArch && (inFrontArch || inRearArch)) {
            tmp.x *= 0.74;
            tmp.y = Math.max(tmp.y, 0.28);
            tmp.applyMatrix4(invMat);
            pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
          }
        }
        pos.needsUpdate = true;
        node.geometry.computeVertexNormals();
      });

      modelTemplates[modelIdx] = model;
      slotPool.forEach((s) => s.rig?.mountBodyMesh());
    },
    undefined,
    () => {},
  );
}

if (location.protocol !== "file:") {
  loadVehicleGlb("/assets/models/supercar.glb", 0, 4.6, -1.36, 1.31);
  loadVehicleGlb("/assets/models/gtr.glb", 1, 4.65, -1.42, 1.33);

  const truckLoader = new GLTFLoader();
  truckLoader.load(
    "/assets/models/safety-truck.glb",
    (gltf) => {
      const truck = gltf.scene;
      truck.rotation.y = Math.PI / 2;
      truck.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(truck);
      const size = box.getSize(new T.Vector3());
      truck.scale.setScalar(5.3 / Math.max(0.001, size.z));
      truck.updateMatrixWorld(true);
      const b2 = new T.Box3().setFromObject(truck);
      const ctr = b2.getCenter(new T.Vector3());
      truck.position.set(-ctr.x, -b2.min.y, -ctr.z);
      truck.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
      const holder = new T.Group();
      holder.add(truck);
      safetyTruckTemplate = holder;
      attachSafetyTrucks();
    },
    undefined,
    () => {},
  );
}

setTrack("derwent");

let lastDrawTime = 0;
let camLatSmooth = 0;
let camRollSmooth = 0;

export function draw(
  cars,
  myId,
  menu,
  time,
  trackId = "derwent",
  cameraMode = "chase",
) {
  setTrack(trackId);
  const dt = Math.min(0.05, Math.max(0.001, time - lastDrawTime));
  lastDrawTime = time;
  const track = getTrack(trackId);
  const isNight = track.season === "shuto-night";

  slotPool.forEach((s) => {
    if (s.rig) s.rig.root.visible = false;
  });

  for (const c of cars) {
    const slot = c.id % GRID_SIZE;
    const rig = ensureVehicle(slot, c.cfg ?? c.livery ?? slot);
    rig.root.visible = true;

    const a = yaw(c.d);
    const carPos = point(c.d, c.x, 0);
    rig.root.position.copy(carPos);
    rig.root.rotation.y = -a - (c.dx || 0) * 0.014;

    // Suspension bounce + curb rumble + customized ride stance + weight transfer pitch/roll
    const bump =
      c.offTrack && c.v > 4
        ? Math.sin(time * 42 + c.id) * 0.025
        : c.onCurb && c.v > 8
          ? Math.sin(time * 68 + c.id) * 0.016
          : Math.sin(time * 18 + c.d * 0.5) * (c.v / 90) * 0.005;
    rig.chassis.position.y = rig.stanceOffset + bump;
    rig.chassis.rotation.x = -(c.pitch || 0);
    rig.chassis.rotation.z = c.roll || 0;

    rig.wheelAngle -= ((c.v || 0) / 0.345) * dt;
    for (const w of rig.wheels) {
      w.spinGroup.rotation.x = rig.wheelAngle;
      if (w.front) w.knuckle.rotation.y = -(c.steerAngle || 0);
    }

    if (c.braking) {
      rig.brakeMat.color.setRGB(3.6, 0.07, 0.04);
    } else {
      rig.brakeMat.color.setRGB(0.95, 0.04, 0.03);
    }
    const exhaustOn = c.boost || (c.shiftTimer && c.shiftTimer > 0.02);
    rig.exhaustMat.opacity = exhaustOn ? 0.72 + Math.sin(time * 65) * 0.2 : 0;

    // Skid marks & smoke / gravel / snow spray particles
    if (!menu && c.v > 12) {
      const skidding = (c.slip || 0) > 0.48 || (c.braking && c.v > 32);
      if (skidding && !c.offTrack) {
        addSkidQuad(c.d - 1.3, c.x - 0.88);
        addSkidQuad(c.d - 1.3, c.x + 0.88);
      }
      const particleRate = graphicsQuality === "performance" ? 0.3 : 0.7;
      if ((skidding || c.offTrack || (track.season === "winter-snow" && c.v > 35)) && Math.random() < particleRate) {
        const surf = c.offTrack ? track.offSurface : track.season === "winter-snow" && !skidding ? "snow" : "asphalt";
        for (const side of [-0.9, 0.9]) {
          spawnSmoke(
            point(c.d - 1.35, c.x + side, 0.22),
            surf,
            Math.min(1, (c.slip || 0.38) + (c.braking ? 0.35 : 0)),
          );
        }
      }
    }
  }

  stepParticles(dt);

  const player = cars.find((v) => v.id === myId) || cars[0];
  const playerPos = point(player.d, player.x, 0);

  const sunVec = skyUniforms.sunDir.value.clone().multiplyScalar(88);
  sunLight.position.copy(playerPos).add(sunVec);
  sunLight.target.position.copy(playerPos);
  sunLight.target.updateMatrixWorld();

  headSpot.intensity = isNight ? 20 : 2.5;
  headSpot.position.copy(point(player.d + 1.8, player.x, 0.75));
  headSpot.target.position.copy(point(player.d + 24, player.x, 0.1));
  headSpot.target.updateMatrixWorld();

  if (menu) {
    const narrow = cam.aspect < 1.0;
    const baseOrbit = showroomOrbitYaw + Math.sin(time * 0.26) * 0.18;
    const dist = narrow ? 6.9 : 5.85;
    const baseAng = yaw(player.d) + Math.PI * 0.86 + baseOrbit;
    const target = point(player.d + 0.3, player.x - (narrow ? 0 : 1.05), 0.76);
    const camPos = point(player.d, player.x, 0).add(
      V(
        Math.sin(baseAng) * dist,
        (narrow ? 2.05 : 1.65) + showroomOrbitPitch * 2.2,
        -Math.cos(baseAng) * dist,
      ),
    );
    cam.position.copy(camPos);
    cam.lookAt(target);
    cam.fov = 44;
    cam.rotation.z = 0;
  } else if (cameraMode === "hood") {
    const shake =
      (player.offTrack ? 0.028 : player.onCurb ? 0.016 : Math.max(0, player.v - 55) * 0.00035) *
      Math.sin(time * 58);
    cam.position.copy(point(player.d + 0.88, player.x + shake * 0.4, 1.0 + shake));
    cam.lookAt(point(player.d + 32, player.x * 0.96, 0.84 - (player.pitch || 0) * 5));
    cam.fov = 62 + (player.v / 88) * 10 + (player.boost ? 3.5 : 0);
  } else {
    const isFar = cameraMode === "far";
    camLatSmooth += ((player.dx || 0) * 0.08 - camLatSmooth) * Math.min(1, dt * 6);
    camRollSmooth += (-(player.roll || 0) * (isFar ? 0.24 : 0.36) - camRollSmooth) * Math.min(1, dt * 6);

    const speedPull = (player.v / 88) * 0.65 - (player.braking ? 0.42 : 0);
    const shake =
      (player.offTrack ? 0.045 : player.onCurb ? 0.022 : Math.max(0, player.v - 60) * 0.0005) *
      Math.sin(time * 54);
    const distBack = (isFar ? 7.35 : 5.5) + speedPull;
    cam.position.copy(
      point(
        player.d - distBack,
        player.x * 0.92 - camLatSmooth + shake * 0.5,
        (isFar ? 2.55 : 1.82) + shake,
      ),
    );
    cam.lookAt(point(player.d + (isFar ? 14 : 11), player.x * 0.85, isFar ? 1.08 : 0.96));
    cam.rotateZ(camRollSmooth);
    cam.fov = (isFar ? 58 : 54) + (player.v / 88) * 11 + (player.boost ? 4.5 : 0);
  }

  cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  if (useComposer) composer.render();
  else renderer.render(scene, cam);
}
