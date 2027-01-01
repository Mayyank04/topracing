import * as T from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { EffectComposer } from "./vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/postprocessing/OutputPass.js";
import { GRID_SIZE, LIVERIES, getLivery, getTrack } from "./race.js";

const V = (...v) => new T.Vector3(...v);

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(56, 1, 0.15, 1600);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setClearColor(0x0b0e13, 1);
document.body.prepend(renderer.domElement);

// Post-processing pipeline: Render -> restrained HDR UnrealBloom -> Filmic Output
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, cam);
const bloomPass = new UnrealBloomPass(
  new T.Vector2(innerWidth, innerHeight),
  0.22,
  0.34,
  1.38,
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

function resize() {
  const dpr = Math.min(devicePixelRatio, 1.75);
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

// Lights (reconfigured per circuit in setTrack)
const hemiLight = new T.HemisphereLight(0xffdfb8, 0x2a313d, 1.15);
scene.add(hemiLight);

const sunLight = new T.DirectionalLight(0xffcb8c, 2.8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 220;
const shSize = 36;
sunLight.shadow.camera.left = -shSize;
sunLight.shadow.camera.right = shSize;
sunLight.shadow.camera.top = shSize;
sunLight.shadow.camera.bottom = -shSize;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

const fillLight = new T.DirectionalLight(0x7ca6d8, 0.75);
fillLight.position.set(-90, 60, 80);
scene.add(fillLight);

// Player dynamic headlight projection
const headSpot = new T.SpotLight(0xfff4df, 0, 55, Math.PI * 0.24, 0.65, 1.3);
scene.add(headSpot);
scene.add(headSpot.target);

// Sky dome shader (switches cleanly between Golden Dusk & Shuto Night, zero violet)
const skyUniforms = {
  sunDir: { value: V(0.55, 0.16, -0.82).normalize() },
  zenith: { value: new T.Color(0x162b44) },
  midSky: { value: new T.Color(0x4b6a88) },
  horizon: { value: new T.Color(0xe69553) },
  sunTint: { value: new T.Color(0xffd58a) },
  sunPower: { value: 1.0 },
};

const sky = new T.Mesh(
  new T.SphereGeometry(1250, 48, 32),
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
uniform float sunPower;
void main(){
  vec3 n=normalize(p);
  float h=max(0.,n.y);
  vec3 c=mix(horizon,midSky,smoothstep(0.0,0.22,h));
  c=mix(c,zenith,smoothstep(0.18,0.68,h));
  float sd=max(0.,dot(n,sunDir));
  c+=sunTint*pow(sd,9.0)*0.45*sunPower;
  c+=sunTint*pow(sd,110.0)*1.8*sunPower;
  if(sd>0.9992) c=vec3(2.4,2.1,1.65)*sunPower + c*(1.0-sunPower);
  gl_FragColor=vec4(c,1.);
}`,
  }),
);
scene.add(sky);

// Procedural HDR PMREM reflection map for mirror-gloss car paint & wet road glare
const pmrem = new T.PMREMGenerator(renderer);
let envTex = null;

function buildEnvironment(isNight) {
  if (envTex) envTex.dispose();
  const envScene = new T.Scene();
  const dome = new T.Mesh(
    new T.SphereGeometry(60, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        top: { value: new T.Color(isNight ? 0x0a1424 : 0x26486e) },
        hor: { value: new T.Color(isNight ? 0x2b394a : 0xffb870) },
        bot: { value: new T.Color(0x14181f) },
      },
      vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 vP;uniform vec3 top;uniform vec3 hor;uniform vec3 bot;
      void main(){vec3 n=normalize(vP);vec3 c=n.y>=0.?mix(hor,top,smoothstep(0.,0.55,n.y)):mix(hor*0.45,bot,smoothstep(0.,0.45,-n.y));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  envScene.add(dome);

  // HDR sun/light reflection strips so metallic car bodywork catches crisp specular bands without blowout
  const sunCard = new T.Mesh(
    new T.PlaneGeometry(18, 12),
    new T.MeshBasicMaterial({
      color: isNight ? new T.Color(2.8, 1.8, 0.9) : new T.Color(4.2, 2.7, 1.3),
      side: T.DoubleSide,
    }),
  );
  sunCard.position.set(22, isNight ? 16 : 9, -30);
  sunCard.lookAt(0, 0, 0);
  envScene.add(sunCard);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const strip = new T.Mesh(
      new T.PlaneGeometry(10, 2.5),
      new T.MeshBasicMaterial({
        color: i % 2 ? new T.Color(1.4, 1.1, 0.8) : new T.Color(0.9, 1.3, 1.7),
        side: T.DoubleSide,
      }),
    );
    strip.position.set(Math.cos(a) * 34, 12 + (i % 2) * 8, Math.sin(a) * 34);
    strip.lookAt(0, 0, 0);
    envScene.add(strip);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  envTex = rt.texture;
  scene.environment = envTex;
  dome.geometry.dispose();
  dome.material.dispose();
}

// High-detail 1024x1024 procedural PBR textures (weathered asphalt + damp roughness + bump + facades)
function makeAsphaltTextures() {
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

  let s = 918273;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      const grain = (rnd() - 0.5) * 26;
      const coarse =
        Math.sin(u * 26 + Math.cos(v * 19)) * 7 +
        Math.cos(v * 37 + u * 11) * 5;

      // Rubbered racing grooves near u = 0.28 and u = 0.72
      const groove =
        Math.exp(-(((u - 0.28) / 0.1) ** 2)) +
        Math.exp(-(((u - 0.72) / 0.1) ** 2));
      const base = 44 + grain * 0.65 + coarse * 0.5 - groove * 11;

      // Damp sheen patches (lower roughness for sunlit road glare!)
      const puddleWave =
        Math.sin(u * 12.56 + 0.7) * Math.sin(v * 12.56 + 1.9) +
        0.5 * Math.cos((u + v) * 18.84);
      const damp = puddleWave > 0.52 ? (puddleWave - 0.52) / 0.9 : 0;

      const lum = Math.max(18, Math.min(82, base - damp * 14));
      aImg.data[idx] = lum;
      aImg.data[idx + 1] = lum + 2;
      aImg.data[idx + 2] = lum + 5;
      aImg.data[idx + 3] = 255;

      // Roughness: coarse dry ~198 (0.78), rubber groove ~145 (0.57), damp patch ~48 (0.19)
      const roughVal = Math.max(
        38,
        Math.min(225, 196 - groove * 42 - damp * 145 + grain * 0.8),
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

  // Crisp painted white track edges + subtle dashed centerline + tar seams
  aCtx.fillStyle = "rgba(236, 238, 240, 0.92)";
  aCtx.fillRect(10, 0, 8, size);
  aCtx.fillRect(size - 18, 0, 8, size);

  aCtx.fillStyle = "rgba(255, 190, 96, 0.55)";
  for (let y = 16; y < size; y += 96) {
    aCtx.fillRect(size / 2 - 3, y, 6, 44);
  }

  // Dark tar longitudinal seam
  aCtx.fillStyle = "rgba(18, 20, 24, 0.65)";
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

function makeBuildingTextures() {
  const c = document.createElement("canvas");
  const e = document.createElement("canvas");
  c.width = e.width = 512;
  c.height = e.height = 512;
  const ctx = c.getContext("2d");
  const ectx = e.getContext("2d");

  ctx.fillStyle = "#3a404a";
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, 512, 512);

  let s = 4421;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  // Horizontal concrete slab ledges + realistic glass office/apartment bays
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    ctx.fillStyle = row % 4 === 0 ? "#4e5663" : "#2f3540";
    ctx.fillRect(0, y, 512, 7);
    for (let col = 0; col < 12; col++) {
      const x = col * 42 + 6;
      const lit = rnd();
      ctx.fillStyle = lit > 0.62 ? "#7a8696" : "#1d2430";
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

function makeSunbeamTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  const gradX = ctx.createLinearGradient(0, 0, 256, 0);
  gradX.addColorStop(0, "rgba(255,214,150,0)");
  gradX.addColorStop(0.5, "rgba(255,214,150,0.42)");
  gradX.addColorStop(1, "rgba(255,214,150,0)");
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, 256, 512);
  ctx.globalCompositeOperation = "destination-in";
  const gradY = ctx.createLinearGradient(0, 0, 0, 512);
  gradY.addColorStop(0, "rgba(255,255,255,0)");
  gradY.addColorStop(0.28, "rgba(255,255,255,1)");
  gradY.addColorStop(0.75, "rgba(255,255,255,0.65)");
  gradY.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, 256, 512);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeFoliageTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);
  let s = 7719;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Dark interior twigs
  ctx.strokeStyle = "#2b2119";
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(128, 220);
    ctx.lineTo(50 + rnd() * 156, 45 + rnd() * 110);
    ctx.stroke();
  }
  // 280 overlapping organic leaf shapes with sunlit golden-olive & deep shadow variation
  for (let i = 0; i < 280; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.65) * 98;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad * 0.92;
    const rx = 7 + rnd() * 11;
    const ry = 4 + rnd() * 6;
    const shade = rnd();
    const r = Math.round(32 + shade * 58);
    const g = Math.round(52 + shade * 78);
    const b = Math.round(24 + shade * 32);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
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
  ctx.fillStyle = "#7a7e83";
  ctx.fillRect(0, 0, 256, 128);
  let s = 5113;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1600; i++) {
    const v = Math.round(92 + rnd() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.22)`;
    ctx.fillRect(rnd() * 256, rnd() * 128, 3 + rnd() * 8, 2 + rnd() * 4);
  }
  // Vertical panel expansion joints & black tire scuff marks along barrier base
  ctx.fillStyle = "rgba(32,36,42,0.55)";
  ctx.fillRect(126, 0, 3, 128);
  ctx.fillRect(252, 0, 4, 128);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = "rgba(18,20,24,0.28)";
    ctx.fillRect(rnd() * 230, 82 + rnd() * 34, 16 + rnd() * 32, 4 + rnd() * 8);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

const asphaltTex = makeAsphaltTextures();
const bldgTex = makeBuildingTextures();
const concreteTex = makeConcreteTexture();
const brakeBoardTex = {
  150: makeBrakeBoardTexture(150),
  100: makeBrakeBoardTexture(100),
  50: makeBrakeBoardTexture(50),
};
const contactShadowTex = makeSoftCircleTexture(6, 8, 12);
const smokeTex = makeSmokeCloudTexture(224, 228, 234);
const dustTex = makeSmokeCloudTexture(184, 158, 124);
const sunbeamTex = makeSunbeamTexture();
const foliageTex = makeFoliageTexture();

const sharedBox = new T.BoxGeometry();
const sharedCyl = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const sharedIco = new T.IcosahedronGeometry(1, 1);
const sharedFoliagePlane = new T.PlaneGeometry(1, 1);

let currentTrackId = null;
let trackLength = 2100;
let path = [];
let angle = [];
let trackGroup = null;
let safetyTruckTemplate = null;
let safetyTruckSpots = [];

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

function disposeGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (
      obj.geometry &&
      obj.geometry !== sharedBox &&
      obj.geometry !== sharedCyl &&
      obj.geometry !== sharedIco &&
      obj.geometry !== sharedFoliagePlane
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

// Persistent skid mark ribbon system (ring buffer of 1200 asphalt tire quads)
const MAX_SKIDS = 1200;
let skidCursor = 0;
const skidPos = new Float32Array(MAX_SKIDS * 6 * 3);
const skidGeo = new T.BufferGeometry();
skidGeo.setAttribute("position", new T.BufferAttribute(skidPos, 3));
const skidMat = new T.MeshBasicMaterial({
  color: 0x07090d,
  transparent: true,
  opacity: 0.68,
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

function addSkidQuad(d, x, a, len = 1.45) {
  const hw = 0.22;
  const p0 = point(d - len * 0.5, x - hw, 0.025);
  const p1 = point(d - len * 0.5, x + hw, 0.025);
  const p2 = point(d + len * 0.5, x - hw, 0.025);
  const p3 = point(d + len * 0.5, x + hw, 0.025);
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

// Tyre smoke & off-track dust particle pool
const MAX_PARTICLES = 140;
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
  particles.push({
    spr,
    age: 99,
    life: 1,
    vx: 0,
    vy: 0,
    vz: 0,
    baseScale: 0.6,
  });
}
let particleCursor = 0;

function spawnSmoke(pos, isDust, intensity) {
  const p = particles[particleCursor];
  particleCursor = (particleCursor + 1) % MAX_PARTICLES;
  p.spr.visible = true;
  p.spr.material.map = isDust ? dustTex : smokeTex;
  p.spr.position.copy(pos);
  p.age = 0;
  p.life = 0.55 + Math.random() * 0.45;
  p.vx = (Math.random() - 0.5) * 1.4;
  p.vy = 0.65 + Math.random() * 0.85;
  p.vz = (Math.random() - 0.5) * 1.4;
  p.baseScale = 0.72 + intensity * 0.68;
  p.spr.scale.setScalar(p.baseScale);
  p.spr.material.rotation = Math.random() * Math.PI * 2;
  p.spr.material.opacity = Math.min(0.46, 0.22 + intensity * 0.24);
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
    const sc = p.baseScale * (1 + t * 2.6);
    p.spr.scale.setScalar(sc);
    p.spr.material.opacity = Math.max(0, (1 - t) * 0.38);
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

export function setTrack(trackId = "bayside") {
  const track = getTrack(trackId);
  if (currentTrackId === track.id && trackGroup) return;
  currentTrackId = track.id;
  trackLength = track.length;
  const isNight = track.lighting === "night";

  clearSkidMarks();
  buildEnvironment(isNight);

  if (isNight) {
    scene.fog = new T.FogExp2(0x0b1018, 0.0024);
    hemiLight.color.setHex(0x88aad4);
    hemiLight.groundColor.setHex(0x221b15);
    hemiLight.intensity = 1.15;
    sunLight.color.setHex(0xc8deff);
    sunLight.intensity = 1.4;
    fillLight.color.setHex(0xffa44c);
    fillLight.intensity = 0.85;
    skyUniforms.sunDir.value.set(0.35, 0.32, -0.88).normalize();
    skyUniforms.zenith.value.setHex(0x050911);
    skyUniforms.midSky.value.setHex(0x0e1828);
    skyUniforms.horizon.value.setHex(0x2a2420);
    skyUniforms.sunTint.value.setHex(0xbfd8ff);
    skyUniforms.sunPower.value = 0.45;
    renderer.toneMappingExposure = 1.12;
  } else {
    // Bayside Street Circuit — Balanced Golden-Hour Dusk lighting (rich metallic orange without glare blowout)
    scene.fog = new T.FogExp2(0x7c695b, 0.00115);
    hemiLight.color.setHex(0xffe0bc);
    hemiLight.groundColor.setHex(0x28313e);
    hemiLight.intensity = 1.02;
    sunLight.color.setHex(0xffbe7a);
    sunLight.intensity = 2.0;
    fillLight.color.setHex(0x6e98c8);
    fillLight.intensity = 0.72;
    skyUniforms.sunDir.value.set(0.56, 0.21, -0.8).normalize();
    skyUniforms.zenith.value.setHex(0x162f4e);
    skyUniforms.midSky.value.setHex(0x4b6a8a);
    skyUniforms.horizon.value.setHex(0xe09456);
    skyUniforms.sunTint.value.setHex(0xffd791);
    skyUniforms.sunPower.value = 1.0;
    renderer.toneMappingExposure = 0.95;
  }

  disposeGroup(trackGroup);
  trackGroup = new T.Group();
  scene.add(trackGroup);
  safetyTruckSpots = [];

  path = [V()];
  angle = [0];
  for (let i = 0; i < trackLength; i++) {
    const a = angle[i] + (track.bend(i) * 2 * Math.PI) / trackLength;
    path.push(path[i].clone().add(V(Math.sin(a), 0, -Math.cos(a))));
    angle.push(a);
  }

  let seed = track.id === "bayside" ? 311 : 137;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // 1. PBR Textured Weathered Asphalt Road Mesh (with receiveShadow & UV mapping!)
  const rHalf = track.roadHalf;
  const wHalf = track.wallHalf;
  {
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= trackLength; i++) {
      const pL = point(i, -rHalf - 0.15, 0);
      const pR = point(i, rHalf + 0.15, 0);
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
    const roadMat = new T.MeshStandardMaterial({
      map: asphaltTex.map,
      roughnessMap: asphaltTex.roughnessMap,
      bumpMap: asphaltTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.12,
      envMapIntensity: isNight ? 1.35 : 1.15,
    });
    const roadMesh = new T.Mesh(geo, roadMat);
    roadMesh.receiveShadow = true;
    trackGroup.add(roadMesh);
  }

  // Run-off gravel / grass verges outside asphalt
  function buildStrip(left, right, y, color, roughness = 0.92) {
    const pos = [];
    const col = [];
    const idx = [];
    for (let i = 0; i <= trackLength; i++) {
      for (const x of [left, right]) {
        pos.push(...point(i, x, y).toArray());
        col.push(
          ...new T.Color(typeof color === "function" ? color(i) : color).toArray(),
        );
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
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness: 0.04,
      }),
    );
    m.receiveShadow = true;
    trackGroup.add(m);
  }

  const vergeColor = isNight ? "#242b35" : "#4e5642";
  const gravelColor = isNight ? "#2a313d" : "#6c675b";
  buildStrip(-wHalf - 0.6, -rHalf - 0.1, -0.02, gravelColor, 0.96);
  buildStrip(rHalf + 0.1, wHalf + 0.6, -0.02, gravelColor, 0.96);
  buildStrip(-wHalf - 12, -wHalf - 0.5, -0.08, vergeColor, 0.98);
  buildStrip(wHalf + 0.5, wHalf + 12, -0.08, vergeColor, 0.98);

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

  // Raised 3D FIA rumble curbs, concrete K-rail barriers & steel catch fencing
  for (const s of [-1, 1]) {
    for (let i = 0; i < trackLength; i += 4) {
      const a = yaw(i);
      const b = Math.abs(track.bend(i));
      // Raised 3D FIA red/white curbs on corners & pit straight
      if (b > 1.1 || i < 90 || i > trackLength - 60) {
        put(
          sharedBox,
          i % 8 < 4 ? 0xd92d26 : 0xf0ede6,
          point(i, s * (rHalf + 0.5), 0.03),
          0.92,
          0.07,
          4.05,
          a,
        );
      }

      // Concrete Jersey K-rail barrier + scuff strip
      put(sharedBox, isNight ? 0x3b4452 : 0x7f8285, point(i, s * (wHalf + 0.25), 0.48), 0.52, 0.96, 4.12, a);
      put(sharedBox, isNight ? 0x262d38 : 0x565a5e, point(i, s * (wHalf + 0.2), 0.14), 0.64, 0.26, 4.12, a);

      // Steel debris catch-fence posts every 12m + upper horizontal safety rails
      if (i % 12 === 0) {
        put(sharedBox, 0x454e5c, point(i, s * (wHalf + 0.48), 1.85), 0.12, 2.9, 0.12, a);
      }
      if (i % 4 === 0) {
        put(sharedBox, 0x5f6b7d, point(i, s * (wHalf + 0.44), 2.9), 0.06, 0.07, 4.1, a);
        put(sharedBox, 0x5f6b7d, point(i, s * (wHalf + 0.44), 1.85), 0.05, 0.05, 4.1, a);
      }

      // Tire wall stacks on heavy outside braking zones
      if (b > 1.65 && i % 8 === 0) {
        const outSide = track.bend(i) > 0 ? -1 : 1;
        if (s === outSide) {
          put(sharedCyl, i % 16 === 0 ? 0xd92d26 : 0x1e2228, point(i, s * (wHalf - 0.38), 0.42), 0.85, 0.84, 0.85, a);
        }
      }
    }
  }

  // Checkered start/finish line + starting grid boxes + overhead steel timing gantry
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
  // White painted grid slots for 6 cars
  for (let slot = 0; slot < GRID_SIZE; slot++) {
    const gd = -(slot >> 1) * 8.5 - (slot % 2 ? 2.5 : 0);
    const gx = slot % 2 ? 2.8 : -2.8;
    const ga = yaw(gd);
    put(sharedBox, 0xeae7e0, point(gd + 2.4, gx, 0.02), 2.3, 0.01, 0.14, ga);
    put(sharedBox, 0xeae7e0, point(gd + 1.4, gx - 1.15, 0.02), 0.14, 0.01, 2.0, ga);
    put(sharedBox, 0xeae7e0, point(gd + 1.4, gx + 1.15, 0.02), 0.14, 0.01, 2.0, ga);
  }

  // Overhead steel motorsport start/finish timing bridge
  for (const s of [-1, 1]) {
    put(sharedBox, 0x29323f, point(0, s * (wHalf + 0.9), 3.9), 0.65, 7.8, 0.65, yaw(0));
  }
  put(sharedBox, 0x1a212c, point(0, 0, 7.3), wHalf * 2 + 2.8, 1.45, 1.1, yaw(0));
  // 5 FIA-style start lights mounted under bridge
  for (let l = -2; l <= 2; l++) {
    put(sharedBox, 0xff3b30, point(-0.6, l * 1.1, 6.65), 0.36, 0.36, 0.2, yaw(0), 0, true);
  }

  // 150m / 100m / 50m corner brake marker boards ahead of every major corner peak!
  let lastBoardD = -200;
  for (let i = 180; i < trackLength - 100; i += 10) {
    const bNow = Math.abs(track.bend(i));
    const bPrev = Math.abs(track.bend(i - 10));
    const bNext = Math.abs(track.bend(i + 10));
    if (bNow > 1.55 && bNow >= bPrev && bNow >= bNext && i - lastBoardD > 260) {
      lastBoardD = i;
      const outSide = track.bend(i) > 0 ? -1 : 1;
      for (const dist of [150, 100, 50]) {
        const bd = wrap(i - dist);
        const ba = yaw(bd);
        const boardMesh = new T.Mesh(
          new T.BoxGeometry(1.45, 0.92, 0.08),
          new T.MeshStandardMaterial({
            map: brakeBoardTex[dist],
            roughness: 0.4,
            metalness: 0.1,
          }),
        );
        boardMesh.position.copy(point(bd, outSide * (wHalf + 0.8), 1.45));
        boardMesh.rotation.y = -ba;
        trackGroup.add(boardMesh);
        put(sharedBox, 0x3b4452, point(bd, outSide * (wHalf + 0.8), 0.6), 0.1, 1.2, 0.1, ba);
      }
    }
  }

  // Ground plane + rippling dark harbor bay water + distant coastal hillside & skyline ridge ring
  const waterMesh = new T.Mesh(
    new T.PlaneGeometry(3600, 3600),
    new T.MeshStandardMaterial({
      color: isNight ? 0x07111e : 0x162d42,
      roughness: 0.24,
      metalness: 0.55,
      envMapIntensity: 1.15,
    }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = isNight ? -8.5 : -2.2;
  trackGroup.add(waterMesh);

  // Surrounding distant coastal hills & harbor seawall skyline so horizon never looks bare
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const dist = 560 + rand() * 340;
    const h = 34 + rand() * 78;
    const w = 95 + rand() * 110;
    put(
      sharedIco,
      isNight ? 0x101824 : 0x2a3946,
      V(Math.sin(a) * dist + 140, h * 0.26 - 10, Math.cos(a) * dist - 220),
      w,
      h,
      w * 0.75,
      a,
    );
  }

  // Trackside buildings with realistic PBR window facades + rooftop penthouses/parapets
  const bldgMat = new T.MeshStandardMaterial({
    map: bldgTex.map,
    emissive: new T.Color(0xffd296),
    emissiveMap: bldgTex.emissiveMap,
    emissiveIntensity: isNight ? 1.45 : 0.42,
    roughness: 0.68,
    metalness: 0.26,
  });
  const bldgMatrices = [];
  const bldgColors = [];

  for (let i = 0; i < trackLength; i += 22) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      if (!isNight && s === 1 && rand() < 0.45) continue;
      if (rand() < 0.16) continue;
      const dist = wHalf + 15 + rand() * 36;
      const w = 12 + rand() * 15;
      const h = isNight ? 28 + rand() * 78 : 14 + rand() * 48;
      const d = 12 + rand() * 16;
      const basePos = point(i, s * dist, h * 0.5 - 2);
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
            : rand() > 0.6
              ? 0xb2957e
              : rand() > 0.3
                ? 0x748496
                : 0x908a84,
        ),
      );
      // Rooftop mechanical penthouse & parapet ledge for real architectural silhouette
      put(
        sharedBox,
        isNight ? 0x262f3d : 0x4a515c,
        point(i, s * dist, h - 1.6),
        w + 0.6,
        0.9,
        d + 0.6,
        a,
      );
      if (rand() > 0.35) {
        put(
          sharedBox,
          isNight ? 0x1d2532 : 0x5c6470,
          point(i, s * dist, h + 1.2),
          w * 0.46,
          3.4 + rand() * 3.5,
          d * 0.46,
          a,
        );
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

  // Layered Organic Leaf-Card Trees & Overhanging Roadside Canopy (replaces sphere blobs!)
  const foliageMatrices = [];
  const foliageColors = [];
  for (let i = 10; i < trackLength; i += 14) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      if (rand() < (isNight ? 0.72 : 0.2)) continue;
      const dist = wHalf + 3.0 + rand() * 7.8;
      const trunkH = 3.8 + rand() * 3.4;
      const base = point(i, s * dist, 0);
      put(sharedCyl, 0x3b2d22, base.clone().add(V(0, trunkH * 0.5, 0)), 0.38, trunkH, 0.38, a);
      const crownSize = 5.4 + rand() * 3.4;
      const tint = new T.Color(
        isNight ? 0x3a5248 : rand() > 0.45 ? 0xd9e0c8 : 0xe8d9b8,
      );
      // 3 crossed + layered alpha-cutout leaf cards per tree crown for natural silhouette from all angles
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
          (rand() - 0.5) * 0.22,
          a + (k * Math.PI) / 3 + rand() * 0.4,
          (rand() - 0.5) * 0.18,
        );
        const sc = crownSize * (1.05 - k * 0.12);
        dummy.scale.set(sc, sc * 0.92, 1);
        dummy.updateMatrix();
        foliageMatrices.push(dummy.matrix.clone());
        foliageColors.push(tint);
      }
    }
  }
  if (foliageMatrices.length) {
    const fMat = new T.MeshStandardMaterial({
      map: foliageTex,
      alphaTest: 0.42,
      roughness: 0.88,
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

  // Streetlamps, overhead race gantries, feathered volumetric golden sunbeams & safety-truck spots
  for (let i = 20; i < trackLength; i += 32) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      put(sharedBox, 0x3d4654, point(i, s * (wHalf + 0.9), 4.2), 0.18, 8.4, 0.18, a);
      put(sharedBox, 0x3d4654, point(i, s * (wHalf - 0.4), 8.25), 2.5, 0.14, 0.18, a);
      put(
        sharedBox,
        isNight ? 0xffc670 : 0xfff0d4,
        point(i, s * (wHalf - 1.4), 8.1),
        0.95,
        0.12,
        0.34,
        a,
        0,
        true,
      );
    }
  }

  // Overhead highway / sector gantries
  for (let i = 340; i < trackLength; i += 440) {
    const a = yaw(i);
    for (const s of [-1, 1]) {
      put(sharedBox, 0x313a47, point(i, s * (wHalf + 1.0), 4.1), 0.48, 8.2, 0.48, a);
    }
    put(sharedBox, 0x222936, point(i, 0, 7.6), wHalf * 2 + 2.8, 1.1, 0.6, a);
    put(sharedBox, isNight ? 0x0f6b4e : 0x1a2638, point(i, 0, 7.6), 9.4, 0.85, 0.68, a);
    put(sharedBox, 0xff9e2c, point(i, 0, 7.18), 9.2, 0.12, 0.72, a, 0, true);
  }

  // Soft feathered volumetric golden sunbeam shafts (zero hard polygon edges!)
  if (!isNight) {
    const beamMat = new T.MeshBasicMaterial({
      map: sunbeamTex,
      transparent: true,
      opacity: 0.22,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    for (let i = 110; i < trackLength; i += 240) {
      const beam = new T.Mesh(new T.PlaneGeometry(18, 38), beamMat);
      beam.position.copy(point(i, 6, 11));
      beam.rotation.set(0.18, -yaw(i) + 0.45, 0.58);
      trackGroup.add(beam);
    }
  }

  // Park Forge safety trucks cleanly in pit / marshal turnout bays
  for (const dSpot of [42, 680, 1340]) {
    if (dSpot < trackLength) {
      safetyTruckSpots.push({
        pos: point(dSpot, -(wHalf + 3.2), 0),
        rotY: -yaw(dSpot) + 0.15,
      });
    }
  }
  attachSafetyTrucks();

  // Flush PBR (with weathered concrete grain on box barriers/structures) and Emissive instanced meshes
  for (const [geometry, items] of pbrBatches) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshStandardMaterial({
        map: geometry === sharedBox ? concreteTex : null,
        roughness: 0.82,
        metalness: 0.12,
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
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial(),
      items.length,
    );
    items.forEach(([matrix, color], idx) => {
      m.setMatrixAt(idx, matrix);
      m.setColorAt(idx, color);
    });
    trackGroup.add(m);
  }
}

// =========================================================================
// SUPERCAR RIGGING: Forge 2022 McLaren 765LT GLB + 6 Metallic Liveries +
// 4 Articulated Spinning/Steering/Suspension Wheels + Working LED Lights
// =========================================================================

let supercarTemplate = null;
const liveryTextureCache = new Map();

function buildRecoloredTexture(baseTex, targetHex) {
  if (!baseTex?.image) return baseTex;
  if (liveryTextureCache.has(targetHex)) return liveryTextureCache.get(targetHex);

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
    // Identify orange painted bodywork pixels while keeping carbon/glass/tires untouched
    if (r > 88 && r > b * 1.45 && r - b > 34) {
      const lum = Math.min(1.28, (0.58 * r + 0.34 * g + 0.08 * b) / 178);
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
  liveryTextureCache.set(targetHex, tex);
  return tex;
}

// Precision 10-spoke forged alloy wheel + rubber tire + ventilated steel brake rotor + painted caliper
function buildWheelAssembly(caliperHex, isLeft) {
  const knuckle = new T.Group();
  const spinGroup = new T.Group();
  knuckle.add(spinGroup);

  const sideSign = isLeft ? -1 : 1;

  // Rubber tire barrel
  const tire = new T.Mesh(
    new T.CylinderGeometry(0.335, 0.335, 0.26, 24),
    new T.MeshStandardMaterial({ color: 0x15171c, roughness: 0.84, metalness: 0.06 }),
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  // Satin dark-forged rim inner barrel
  const rim = new T.Mesh(
    new T.CylinderGeometry(0.24, 0.24, 0.265, 20),
    new T.MeshStandardMaterial({ color: 0x252a33, roughness: 0.28, metalness: 0.85 }),
  );
  rim.rotation.z = Math.PI / 2;
  spinGroup.add(rim);

  // 5 twin-spokes (10-spoke forged supercar wheel)
  const spokeMat = new T.MeshStandardMaterial({
    color: 0x8f9aaa,
    roughness: 0.24,
    metalness: 0.88,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new T.Mesh(new T.BoxGeometry(0.028, 0.43, 0.04), spokeMat);
    spoke.position.x = sideSign * 0.125;
    spoke.rotation.x = a;
    spinGroup.add(spoke);
  }

  // Center-lock hub nut
  const hub = new T.Mesh(
    new T.CylinderGeometry(0.052, 0.052, 0.28, 12),
    new T.MeshStandardMaterial({ color: 0xd92323, roughness: 0.3, metalness: 0.8 }),
  );
  hub.rotation.z = Math.PI / 2;
  spinGroup.add(hub);

  // Ventilated carbon-ceramic brake disc (inside rim, rotates)
  const disc = new T.Mesh(
    new T.CylinderGeometry(0.19, 0.19, 0.04, 18),
    new T.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.35, metalness: 0.88 }),
  );
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sideSign * 0.05;
  spinGroup.add(disc);

  // Fixed painted brake caliper (attached to knuckle, does NOT spin with wheel!)
  const caliper = new T.Mesh(
    new T.BoxGeometry(0.09, 0.14, 0.085),
    new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.26, metalness: 0.55 }),
  );
  caliper.position.set(sideSign * 0.07, 0.06, 0.14);
  knuckle.add(caliper);

  return { knuckle, spinGroup };
}

// Smooth curved sculpted fallback supercar body (used only while supercar.glb streams in or offline)
function buildSculptedFallbackBody(liveryHex) {
  const g = new T.Group();
  const paint = new T.MeshPhysicalMaterial({
    color: liveryHex,
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.6,
  });
  const carbon = new T.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.42,
    metalness: 0.4,
  });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1.0,
    envMapIntensity: 2.0,
  });

  // Smooth aerodynamic side-profile extrusion (curved nose, teardrop cockpit, tapered longtail)
  const profile = new T.Shape();
  profile.moveTo(-2.28, 0.22);
  profile.quadraticCurveTo(-2.15, 0.48, -1.55, 0.62);
  profile.quadraticCurveTo(-0.78, 0.74, -0.35, 1.08);
  profile.quadraticCurveTo(0.25, 1.18, 0.95, 0.98);
  profile.quadraticCurveTo(1.72, 0.84, 2.26, 0.72);
  profile.lineTo(2.22, 0.24);
  profile.lineTo(-2.28, 0.22);

  const bodyGeo = new T.ExtrudeGeometry(profile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.12,
  });
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(-Math.PI / 2);
  const body = new T.Mesh(bodyGeo, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Teardrop dark glass canopy
  const canopyGeo = new T.SphereGeometry(0.84, 24, 16);
  canopyGeo.scale(0.82, 0.44, 1.38);
  const canopy = new T.Mesh(canopyGeo, glass);
  canopy.position.set(0, 0.92, -0.05);
  g.add(canopy);

  // Carbon front splitter, side skirts & active rear Longtail wing
  const splitter = new T.Mesh(new T.BoxGeometry(1.96, 0.08, 0.72), carbon);
  splitter.position.set(0, 0.18, -1.98);
  g.add(splitter);

  const wing = new T.Mesh(new T.BoxGeometry(1.88, 0.06, 0.36), carbon);
  wing.position.set(0, 0.98, 2.02);
  wing.rotation.x = 0.08;
  g.add(wing);

  for (const s of [-1, 1]) {
    const strut = new T.Mesh(new T.BoxGeometry(0.06, 0.28, 0.18), carbon);
    strut.position.set(s * 0.56, 0.84, 2.0);
    g.add(strut);
  }
  return g;
}

function buildCarRig(liveryIndex) {
  const livery = getLivery(liveryIndex);
  const root = new T.Group();
  const chassis = new T.Group();
  root.add(chassis);

  // Grounded AO contact shadow hugging the asphalt
  const shadowDecal = new T.Mesh(
    new T.PlaneGeometry(2.65, 5.1),
    new T.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.y = 0.022;
  root.add(shadowDecal);

  // Body container (swaps seamlessly to Forge 765LT GLB as soon as decoded!)
  const bodyHolder = new T.Group();
  chassis.add(bodyHolder);

  function mountBodyMesh() {
    bodyHolder.clear();
    if (supercarTemplate) {
      const clone = supercarTemplate.clone(true);
      clone.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        const srcMat = node.material;
        const recolored =
          liveryIndex === 0
            ? srcMat.map
            : buildRecoloredTexture(srcMat.map, livery.hex);
        node.material = new T.MeshPhysicalMaterial({
          map: recolored || null,
          normalMap: srcMat.normalMap || null,
          roughnessMap: srcMat.roughnessMap || null,
          metalnessMap: srcMat.metalnessMap || null,
          color: new T.Color(0xffffff),
          metalness: 0.44,
          roughness: 0.28,
          clearcoat: 0.82,
          clearcoatRoughness: 0.12,
          envMapIntensity: 0.88,
        });
      });
      bodyHolder.add(clone);
    } else {
      bodyHolder.add(buildSculptedFallbackBody(livery.hex));
    }
  }
  mountBodyMesh();

  // 4 Articulated Wheel, Brake & Suspension Rigs (flush inside McLaren 765LT fenders)
  const wheelDefs = [
    { name: "FL", x: -0.84, y: 0.335, z: -1.36, front: true, left: true },
    { name: "FR", x: 0.84, y: 0.335, z: -1.36, front: true, left: false },
    { name: "RL", x: -0.86, y: 0.34, z: 1.31, front: false, left: true },
    { name: "RR", x: 0.86, y: 0.34, z: 1.31, front: false, left: false },
  ];
  const wheels = wheelDefs.map((w) => {
    const rig = buildWheelAssembly(livery.caliper, w.left);
    rig.knuckle.position.set(w.x, w.y, w.z);
    root.add(rig.knuckle);
    return { ...w, ...rig };
  });

  // Recessed sleek McLaren LED Headlight blades & Crimson Brake Light strips (flush within rear louver recess)
  const drlMat = new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.08, 1.85) });
  const brakeMat = new T.MeshBasicMaterial({ color: new T.Color(1.0, 0.04, 0.03) });
  const exhaustMat = new T.MeshBasicMaterial({
    color: new T.Color(3.4, 1.6, 0.42),
    transparent: true,
    opacity: 0,
  });

  for (const s of [-1, 1]) {
    const headBlade = new T.Mesh(new T.BoxGeometry(0.32, 0.035, 0.1), drlMat);
    headBlade.position.set(s * 0.66, 0.5, -2.06);
    headBlade.rotation.y = s * -0.26;
    chassis.add(headBlade);

    const tailBlade = new T.Mesh(new T.BoxGeometry(0.34, 0.026, 0.04), brakeMat);
    tailBlade.position.set(s * 0.5, 0.665, 2.13);
    tailBlade.rotation.y = s * 0.24;
    chassis.add(tailBlade);

    const flame = new T.Mesh(new T.ConeGeometry(0.065, 0.55, 8), exhaustMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(s * 0.16, 0.72, 2.34);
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
    liveryIndex,
  };
}

const slotPool = Array.from({ length: GRID_SIZE }, () => ({
  livery: -1,
  rig: null,
}));

function ensureVehicle(slotId, liveryIndex) {
  const entry = slotPool[slotId];
  if (entry.rig && entry.livery === liveryIndex) return entry.rig;
  if (entry.rig) {
    scene.remove(entry.rig.root);
  }
  const rig = buildCarRig(liveryIndex);
  scene.add(rig.root);
  entry.livery = liveryIndex;
  entry.rig = rig;
  return rig;
}

// Load Forge GLB assets asynchronously (skipped gracefully under file:// offline mode)
if (location.protocol !== "file:") {
  const gltfLoader = new GLTFLoader();

  gltfLoader.load(
    "/assets/models/supercar.glb",
    (gltf) => {
      const model = gltf.scene;
      // Rotate -90 deg around Y so -X nose faces -Z forward down the circuit
      model.rotation.y = -Math.PI / 2;
      model.updateMatrixWorld(true);

      const box = new T.Box3().setFromObject(model);
      const size = box.getSize(new T.Vector3());
      const scale = 4.6 / Math.max(0.001, size.z);
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);

      const box2 = new T.Box3().setFromObject(model);
      const center = box2.getCenter(new T.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box2.min.y - 0.04;
      model.updateMatrixWorld(true);

      // Tuck static baked tire vertices slightly inward inside the 4 wheel wells
      // so our 4 rigged spinning & steering alloy wheels sit cleanly in the arches!
      const tmp = new T.Vector3();
      const invMat = new T.Matrix4();
      model.traverse((node) => {
        if (!node.isMesh || !node.geometry?.attributes?.position) return;
        const pos = node.geometry.attributes.position;
        node.updateWorldMatrix(true, false);
        invMat.copy(node.matrixWorld).invert();
        for (let i = 0; i < pos.count; i++) {
          tmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          const inFrontArch = Math.abs(tmp.z - -1.36) < 0.43;
          const inRearArch = Math.abs(tmp.z - 1.31) < 0.44;
          if (Math.abs(tmp.x) > 0.6 && tmp.y < 0.69 && (inFrontArch || inRearArch)) {
            tmp.x *= 0.66;
            tmp.y = Math.max(tmp.y, 0.28);
            tmp.applyMatrix4(invMat);
            pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
          }
        }
        pos.needsUpdate = true;
        node.geometry.computeVertexNormals();
      });

      supercarTemplate = model;
      slotPool.forEach((s) => s.rig?.mountBodyMesh());
    },
    undefined,
    () => {
      // Fallback sculpted 765LT mesh already active
    },
  );

  gltfLoader.load(
    "/assets/models/safety-truck.glb",
    (gltf) => {
      const truck = gltf.scene;
      truck.rotation.y = Math.PI / 2;
      truck.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(truck);
      const size = box.getSize(new T.Vector3());
      const sc = 5.3 / Math.max(0.001, size.z);
      truck.scale.setScalar(sc);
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

setTrack("bayside");

let lastDrawTime = 0;
let camLatSmooth = 0;
let camRollSmooth = 0;

export function draw(
  cars,
  myId,
  menu,
  time,
  trackId = "bayside",
  cameraMode = "chase",
) {
  setTrack(trackId);
  const dt = Math.min(0.05, Math.max(0.001, time - lastDrawTime));
  lastDrawTime = time;
  const isNight = getTrack(trackId).lighting === "night";

  slotPool.forEach((s) => {
    if (s.rig) s.rig.root.visible = false;
  });

  for (const c of cars) {
    const slot = c.id % GRID_SIZE;
    const rig = ensureVehicle(slot, c.livery ?? slot);
    rig.root.visible = true;

    const a = yaw(c.d);
    const carPos = point(c.d, c.x, 0);
    rig.root.position.copy(carPos);
    rig.root.rotation.y = -a - (c.dx || 0) * 0.014;

    // Suspension bounce on off-track gravel & curbs + weight transfer pitch/roll
    const bump =
      c.offTrack && c.v > 4
        ? Math.sin(time * 42 + c.id) * 0.025
        : Math.sin(time * 18 + c.d * 0.5) * (c.v / 90) * 0.006;
    rig.chassis.position.y = bump;
    rig.chassis.rotation.x = -(c.pitch || 0);
    rig.chassis.rotation.z = c.roll || 0;

    // Wheel spin & front knuckle steering
    rig.wheelAngle -= ((c.v || 0) / 0.345) * dt;
    for (const w of rig.wheels) {
      w.spinGroup.rotation.x = rig.wheelAngle;
      if (w.front) {
        w.knuckle.rotation.y = -(c.steerAngle || 0);
      }
    }

    // Working HDR brake lamps (crisp crimson bloom on brake, subtle ruby at cruise) & shift/boost exhaust flash
    if (c.braking) {
      rig.brakeMat.color.setRGB(3.6, 0.07, 0.04);
    } else {
      rig.brakeMat.color.setRGB(0.95, 0.04, 0.03);
    }
    const exhaustOn = c.boost || (c.shiftTimer && c.shiftTimer > 0.02);
    rig.exhaustMat.opacity = exhaustOn ? 0.72 + Math.sin(time * 65) * 0.2 : 0;

    // Emit persistent skid marks & tyre smoke / gravel dust during slip or heavy braking
    if (!menu && c.v > 12) {
      const skidding = (c.slip || 0) > 0.5 || (c.braking && c.v > 32);
      if (skidding && !c.offTrack) {
        addSkidQuad(c.d - 1.3, c.x - 0.88, a);
        addSkidQuad(c.d - 1.3, c.x + 0.88, a);
      }
      if ((skidding || c.offTrack) && Math.random() < (c.offTrack ? 0.55 : 0.72)) {
        for (const side of [-0.9, 0.9]) {
          spawnSmoke(
            point(c.d - 1.35, c.x + side, 0.22),
            !!c.offTrack,
            Math.min(1, (c.slip || 0.4) + (c.braking ? 0.35 : 0)),
          );
        }
      }
    }
  }

  stepParticles(dt);

  const player = cars.find((v) => v.id === myId) || cars[0];
  const playerPos = point(player.d, player.x, 0);

  // Move directional sun shadow camera smoothly with player so crisp shadows cover the pack
  const sunVec = skyUniforms.sunDir.value.clone().multiplyScalar(85);
  sunLight.position.copy(playerPos).add(sunVec);
  sunLight.target.position.copy(playerPos);
  sunLight.target.updateMatrixWorld();

  // Player dynamic headlight SpotLight (stronger on Tokyo Night, subtle DRL projection at Dusk)
  headSpot.intensity = isNight ? 18 : 3.5;
  headSpot.position.copy(point(player.d + 1.8, player.x, 0.75));
  headSpot.target.position.copy(point(player.d + 22, player.x, 0.1));
  headSpot.target.updateMatrixWorld();

  if (menu) {
    const narrow = cam.aspect < 1.0;
    const orbit = Math.sin(time * 0.32) * 0.65;
    if (narrow) {
      cam.position.copy(point(player.d - 6.8, player.x + 0.35 + orbit * 0.35, 2.05));
      cam.lookAt(point(player.d + 1.2, player.x + 0.2, -1.25));
    } else {
      // Hero 3/4 rear-quarter showcase on the grid showing sculpted flanks, wing & golden horizon
      cam.position.copy(
        point(player.d - 5.9, player.x - 2.35 + orbit * 0.35, 1.55 + Math.sin(time * 0.5) * 0.06),
      );
      cam.lookAt(point(player.d + 1.0, player.x - 1.15, 0.72));
    }
    cam.fov = 44;
    cam.rotation.z = 0;
  } else if (cameraMode === "hood") {
    // Hood / Bonnet camera mounted cleanly forward of windshield looking over glossy front hood & fenders
    const shake =
      (player.offTrack ? 0.028 : Math.max(0, player.v - 55) * 0.00035) *
      Math.sin(time * 58);
    cam.position.copy(
      point(player.d + 0.85, player.x + shake * 0.4, 0.96 + shake),
    );
    cam.lookAt(point(player.d + 30, player.x * 0.96, 0.82 - (player.pitch || 0) * 5));
    cam.fov = 62 + (player.v / 86) * 10 + (player.boost ? 3.5 : 0);
  } else {
    // Dynamic Low Motorsport Chase Camera (banks subtly into corners, lags laterally, reacts to braking)
    camLatSmooth += ((player.dx || 0) * 0.08 - camLatSmooth) * Math.min(1, dt * 6);
    camRollSmooth += (-(player.roll || 0) * 0.38 - camRollSmooth) * Math.min(1, dt * 6);

    const speedPull = (player.v / 86) * 0.65 - (player.braking ? 0.45 : 0);
    const shake =
      (player.offTrack ? 0.045 : Math.max(0, player.v - 60) * 0.0005) *
      Math.sin(time * 54);
    const distBack = 5.45 + speedPull;
    cam.position.copy(
      point(
        player.d - distBack,
        player.x * 0.92 - camLatSmooth + shake * 0.5,
        1.78 + shake,
      ),
    );
    cam.lookAt(point(player.d + 11, player.x * 0.85, 0.96));
    cam.rotateZ(camRollSmooth);
    cam.fov = 54 + (player.v / 86) * 11 + (player.boost ? 4.5 : 0);
  }

  cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  composer.render();
}
