import * as T from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { EffectComposer } from "./vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/postprocessing/OutputPass.js";
import {
  BOOSTERS,
  CALIPER_COLORS,
  CHECKPOINTS_PER_LAP,
  COLLIDER_CAT,
  FINISHES,
  GRID_SIZE,
  RIM_COLORS,
  STANCES,
  compileTrackNetwork,
  driftZoneAt,
  encodeCarConfig,
  getBooster,
  getLivery,
  getTrack,
  getVehicle,
  hasGuardrail,
  inPlazaThroat,
  inTunnel,
  isInPlaza,
  normalizeCarConfig,
  normalizeWeather,
  onBridge,
  projectWorldToTrack,
  queryColliderGrid,
  roadHalfAt,
  sampleTrackWorld,
  wrapAngle,
} from "./race.js";

const V = (...v) => new T.Vector3(...v);

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(54, 1, 0.15, 2600);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.setClearColor(0x0b0e13, 1);
document.body.prepend(renderer.domElement);

let graphicsQuality = "ultra";
let adaptiveDprScale = 1.0;
let emaFrameDt = 0.016;
let slowFrameStreak = 0;
let brakingLineEnabled = false;
let weatherMode = "clear"; // "clear" | "wet" | "overcast"
let garageFocus = "overview"; // "overview" | "wheels" | "booster" | "circuit"
let boosterPreviewUntil = 0;
let showroomOrbitYaw = 0;
let showroomOrbitPitch = 0;

function detectAutoGraphicsQuality() {
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "") || innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  if (isMobile && (cores <= 4 || mem <= 4)) return "low";
  if (isMobile) return "medium";
  if (cores <= 4 || mem <= 4) return "medium";
  return "high";
}

function getDprCap() {
  const q = graphicsQuality === "auto" ? detectAutoGraphicsQuality() : graphicsQuality;
  const base =
    q === "performance"
      ? 0.78
      : q === "low"
        ? 0.88
        : q === "medium"
          ? 1.0
          : q === "high"
            ? 1.15
            : q === "cinematic"
              ? 1.5
              : 1.35;
  return Math.max(0.7, base * adaptiveDprScale);
}

let composer = null;
let bloomPass = null;
let studioStageActive = false;

function initPostProcessing() {
  if (composer) return;
  try {
    const rt = new T.WebGLRenderTarget(Math.max(1, innerWidth), Math.max(1, innerHeight), {
      type: T.HalfFloatType,
      samples: 0,
    });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, cam));
    // Half-resolution HDR bloom mip chain calibrated strictly to emissive highlights (never white clearcoat paint!)
    bloomPass = new UnrealBloomPass(
      new T.Vector2(Math.max(1, Math.floor(innerWidth * 0.5)), Math.max(1, Math.floor(innerHeight * 0.5))),
      0.11,
      0.24,
      1.78,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
    bloomPass = null;
  }
}

function shouldUseBloom() {
  const eff = graphicsQuality === "auto" ? detectAutoGraphicsQuality() : graphicsQuality;
  return !!composer && (eff === "ultra" || eff === "cinematic" || photoState.active || studioStageActive);
}

export function resizeViewport() {
  const vv = window.visualViewport;
  const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
  const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
  const dpr = Math.min(devicePixelRatio || 1, getDprCap());
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = `${w}px`;
  renderer.domElement.style.height = `${h}px`;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    if (bloomPass) {
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
  }
}
const resize = resizeViewport;
initPostProcessing();
window.addEventListener("resize", resizeViewport, { passive: true });
window.addEventListener("orientationchange", () => {
  resizeViewport();
  setTimeout(resizeViewport, 160);
}, { passive: true });
document.addEventListener("fullscreenchange", () => {
  resizeViewport();
  setTimeout(resizeViewport, 120);
});
document.addEventListener("webkitfullscreenchange", () => {
  resizeViewport();
  setTimeout(resizeViewport, 120);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", resizeViewport, { passive: true });
}
resizeViewport();

// Lights (configured per season/circuit & weather)
const hemiLight = new T.HemisphereLight(0xdff1ff, 0x3b4836, 1.38);
scene.add(hemiLight);

const sunLight = new T.DirectionalLight(0xfff1d6, 2.45);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 220;
const shSize = 36;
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

const headSpot = new T.SpotLight(0xfff4df, 0, 74, Math.PI * 0.22, 0.82, 1.85);
scene.add(headSpot);
scene.add(headSpot.target);

// Procedural Atmospheric Sky Dome Shader (Clear Sun, After-Rain Overcast, Tokyo Night, Alpine Winter)
const skyUniforms = {
  sunDir: { value: V(0.55, 0.42, -0.72).normalize() },
  zenith: { value: new T.Color(0x1a4f8f) },
  midSky: { value: new T.Color(0x63a4de) },
  horizon: { value: new T.Color(0xe6f0fa) },
  sunTint: { value: new T.Color(0xfff0c8) },
  cloudColor: { value: new T.Color(0xffffff) },
  sunPower: { value: 1.0 },
  cloudPower: { value: 0.72 },
};

const sky = new T.Mesh(
  new T.SphereGeometry(2100, 44, 28),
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
    float mask=smoothstep(0.42,0.76,cl)*smoothstep(0.03,0.18,n.y)*smoothstep(0.92,0.22,n.y);
    float sunLit=0.78+0.22*max(0.,dot(n,sunDir));
    c=mix(c,cloudColor*sunLit,mask*cloudPower);
  }
  float sd=max(0.,dot(n,sunDir));
  c+=sunTint*pow(sd,10.0)*0.34*sunPower;
  c+=sunTint*pow(sd,120.0)*1.3*sunPower;
  if(sd>0.9993) c=vec3(2.0,1.9,1.7)*sunPower + c*(1.0-sunPower);
  gl_FragColor=vec4(c,1.);
}`,
  }),
);
scene.add(sky);

// Seasonal HDR PMREM Reflection Map
const pmrem = new T.PMREMGenerator(renderer);
let envRT = null;
let envTex = null;
let envCacheKey = "";

function buildEnvironment(season, isWet) {
  const key = `${season}:${isWet ? 1 : 0}`;
  if (envCacheKey === key && envTex) {
    scene.environment = envTex;
    return;
  }
  envCacheKey = key;
  if (envRT) {
    envRT.dispose();
    envRT = null;
  }
  envTex = null;
  const envScene = new T.Scene();
  const isStudio = season === "studio";
  const palette = isStudio
    ? { top: 0x0b0e14, hor: 0x1e2430, bot: 0x080a0e, card: new T.Color(1.85, 1.80, 1.72) }
    : season === "shuto-night"
      ? { top: 0x0a1424, hor: 0x2c3c4f, bot: 0x12161e, card: new T.Color(1.58, 1.15, 0.74) }
      : isWet
        ? { top: 0x4b6378, hor: 0xc8d8e6, bot: 0x242c34, card: new T.Color(1.28, 1.32, 1.38) }
        : season === "desert-canyon"
          ? { top: 0x225a94, hor: 0xf4c895, bot: 0x8e5232, card: new T.Color(1.62, 1.36, 1.02) }
          : season === "winter-snow"
            ? { top: 0x3870a8, hor: 0xe6f2ff, bot: 0xb7cadb, card: new T.Color(1.48, 1.46, 1.44) }
            : season === "golden-sunset"
              ? { top: 0x2a527a, hor: 0xffc07a, bot: 0x222830, card: new T.Color(1.62, 1.18, 0.76) }
              : season === "sakura-day"
                ? { top: 0x2462b0, hor: 0xf8e9ee, bot: 0x3c4b39, card: new T.Color(1.54, 1.46, 1.38) }
                : { top: 0x265ea6, hor: 0xd9ecff, bot: 0x344632, card: new T.Color(1.52, 1.46, 1.38) };

  const dome = new T.Mesh(
    new T.SphereGeometry(60, 28, 18),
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

  if (isStudio) {
    // Gran Turismo Architectural Linear Softbox Overhead & Flank Highlight Strips
    for (const [px, py, pz, w, h, col] of [
      [0, 24, 0, 28, 5.5, new T.Color(2.9, 2.86, 2.78)],
      [-22, 16, 0, 26, 3.2, new T.Color(2.1, 2.22, 2.45)],
      [22, 16, 0, 26, 3.2, new T.Color(2.45, 2.15, 1.88)],
      [0, 12, -26, 22, 2.8, new T.Color(1.8, 1.88, 2.0)],
      [0, 12, 26, 22, 2.8, new T.Color(2.0, 1.85, 1.7)],
    ]) {
      const box = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }),
      );
      box.position.set(px, py, pz);
      box.lookAt(0, 0, 0);
      envScene.add(box);
    }
  } else {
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
        new T.PlaneGeometry(14, 3.4),
        new T.MeshBasicMaterial({
          color:
            season === "shuto-night"
              ? i % 2
                ? new T.Color(1.6, 1.05, 0.72)
                : new T.Color(0.85, 1.3, 1.85)
              : new T.Color(1.08, 1.12, 1.18),
          side: T.DoubleSide,
        }),
      );
      strip.position.set(Math.cos(a) * 34, 14 + (i % 2) * 8, Math.sin(a) * 34);
      strip.lookAt(0, 0, 0);
      envScene.add(strip);
    }
  }

  envRT = pmrem.fromScene(envScene, 0.025);
  envTex = envRT.texture;
  scene.environment = envTex;
  // Dispose every temporary envScene geometry & material so track/weather switches leak 0 GPU objects!
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

// Gran Turismo Architectural Dark Showroom Studio Stage (activated cleanly inside Garage!)
const studioStageGroup = (() => {
  const g = new T.Group();
  g.visible = false;

  // Radial honed obsidian-concrete studio floor texture with subtle architectural joint rings
  const fc = document.createElement("canvas");
  fc.width = fc.height = 512;
  const fctx = fc.getContext("2d");
  const fgrad = fctx.createRadialGradient(256, 256, 18, 256, 256, 256);
  fgrad.addColorStop(0, "#242833");
  fgrad.addColorStop(0.45, "#14171f");
  fgrad.addColorStop(1, "#0a0c10");
  fctx.fillStyle = fgrad;
  fctx.fillRect(0, 0, 512, 512);
  fctx.strokeStyle = "rgba(210,190,150,0.14)";
  fctx.lineWidth = 2;
  for (const r of [92, 146, 208]) {
    fctx.beginPath();
    fctx.arc(256, 256, r, 0, Math.PI * 2);
    fctx.stroke();
  }
  const floorTex = new T.CanvasTexture(fc);
  floorTex.colorSpace = T.SRGBColorSpace;

  const floor = new T.Mesh(
    new T.CircleGeometry(24, 56),
    new T.MeshPhysicalMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.14,
      clearcoat: 0.08,
      clearcoatRoughness: 0.52,
      envMapIntensity: 0.72,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  floor.receiveShadow = true;
  g.add(floor);

  // Curved matte dark architectural cyclorama enclosure blocking track clutter
  const cycWall = new T.Mesh(
    new T.CylinderGeometry(22, 22, 18, 48, 1, true),
    new T.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.92, metalness: 0.08, side: T.BackSide }),
  );
  cycWall.position.y = 8.8;
  g.add(cycWall);
  const cycCeil = new T.Mesh(
    new T.CircleGeometry(22, 48),
    new T.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.94, side: T.BackSide }),
  );
  cycCeil.rotation.x = -Math.PI / 2;
  cycCeil.position.y = 17.8;
  g.add(cycCeil);

  // 3 Overhead Architectural Linear Softbox Light Banks (crisp studio car reflections without white floor blowout)
  const trussMat = new T.MeshStandardMaterial({ color: 0x161920, roughness: 0.5, metalness: 0.6 });
  const softboxMat = new T.MeshBasicMaterial({ color: new T.Color(1.36, 1.34, 1.28) });
  for (const sx of [-3.1, 0, 3.1]) {
    const housing = new T.Mesh(new T.BoxGeometry(0.92, 0.14, 7.6), trussMat);
    housing.position.set(sx, 4.55, 0);
    g.add(housing);
    const panel = new T.Mesh(new T.PlaneGeometry(0.78, 7.3), softboxMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(sx, 4.47, 0);
    g.add(panel);
  }
  // Subtle champagne accent trim ring on turntable pedestal
  const ring = new T.Mesh(
    new T.RingGeometry(3.15, 3.24, 64),
    new T.MeshBasicMaterial({ color: new T.Color(1.06, 0.94, 0.74), transparent: true, opacity: 0.72, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.006;
  g.add(ring);

  scene.add(g);
  return g;
})();

export function setStudioStageMode(active) {
  const next = !!active;
  if (studioStageActive === next) return;
  studioStageActive = next;
  studioStageGroup.visible = next;
  if (trackGroup) trackGroup.visible = !next;
  sky.visible = !next;
  if (next) {
    scene.fog = new T.FogExp2(0x0b0d12, 0.022);
    buildEnvironment("studio", false);
    hemiLight.color.setHex(0xdde6f2);
    hemiLight.groundColor.setHex(0x14171f);
    hemiLight.intensity = 1.38;
    sunLight.color.setHex(0xfff5e8);
    sunLight.intensity = 1.65;
    fillLight.color.setHex(0x9bc4f0);
    fillLight.intensity = 0.98;
    renderer.toneMappingExposure = 1.02;
    if (bloomPass) {
      bloomPass.strength = 0.09;
      bloomPass.radius = 0.22;
      bloomPass.threshold = 1.68;
    }
  } else if (currentTrackId) {
    applyLightingAndRoadSurface(getTrack(currentTrackId));
  }
}

// =========================================================================
// PROCEDURAL PBR TEXTURES (Fine-Grain Asphalt, Organic Wet After-Rain Puddles,
// Mixed Eifel Forest Foliage, Grass Tufts, Booster Plasma & Driver Plate)
// =========================================================================

function makeAsphaltTextures(mode = "dry") {
  const winter = mode === "winter";
  const wet = mode === "wet";
  const sakuraRoad = mode === "sakura";
  const size = 1024;
  const cAlb = document.createElement("canvas");
  const cRough = document.createElement("canvas");
  const cNorm = document.createElement("canvas");
  cAlb.width = cRough.width = cNorm.width = size;
  cAlb.height = cRough.height = cNorm.height = size;
  const aCtx = cAlb.getContext("2d");
  const rCtx = cRough.getContext("2d");
  const nCtx = cNorm.getContext("2d");

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  let s = winter ? 441923 : wet ? 228917 : sakuraRoad ? 771829 : 918273;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  // Dual-scale stone aggregate: coarse gravel + fine mineral speckle + racing-line rubber + organic FBM puddles
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const i2 = y * size + x;
      const idx = i2 * 4;
      const u = x / size;
      const fineGrain = (rnd() - 0.5) * 32;
      const coarse =
        Math.sin(u * 62.83 + Math.cos(v * 50.26) * 1.4) * 6.2 +
        Math.cos(v * 94.24 + u * 31.41) * 4.5 +
        Math.sin((u + v) * 125.66) * 2.8;
      // Longitudinal asphalt paver joint seams at lane center & quarter edges
      const seamCenter = Math.exp(-(((u - 0.50) / 0.0045) ** 2));
      const seamQ =
        Math.exp(-(((u - 0.25) / 0.0032) ** 2)) +
        Math.exp(-(((u - 0.75) / 0.0032) ** 2));
      const seamDip = seamCenter * 5.2 + seamQ * 2.4;
      heights[i2] = fineGrain * 0.19 + coarse * 0.44 - seamDip;

      // Dual tyre-track rubber deposits along left & right racing lanes (specular polished tarmac!)
      const groove =
        Math.exp(-(((u - 0.27) / 0.095) ** 2)) +
        Math.exp(-(((u - 0.73) / 0.095) ** 2));

      // Multi-octave organic irregular puddles for Wet After-Rain mode (never circular or uniform mirror!)
      const p1 = Math.sin(u * 12.56 + 0.7) * Math.cos(v * 12.56 - 0.4);
      const p2 = 0.55 * Math.sin((u * 2 - v) * 18.84 + 1.2);
      const p3 = 0.32 * Math.cos((u + v * 2) * 25.12 + 0.6);
      const p4 = 0.18 * Math.sin((u * 3 + v * 2) * 31.4);
      const puddleNoise = p1 + p2 + p3 + p4;
      const puddleDepth = wet
        ? Math.max(0, Math.min(1, (puddleNoise - 0.14) / 0.85))
        : 0;

      const quartzSpark = rnd() > 0.988 ? 8 : 0;
      const base =
        (winter ? 56 : wet ? 27 : 44) +
        fineGrain * 0.32 +
        coarse * 0.42 +
        quartzSpark -
        groove * 14.0 -
        seamCenter * 10.0 -
        seamQ * 5.0;
      const edgeFrost = winter
        ? Math.max(0, 1 - Math.min(u, 1 - u) / 0.13) * (0.76 + rnd() * 0.24)
        : 0;

      let r = Math.max(14, Math.min(104, base - puddleDepth * 14));
      let g = r + (winter ? 4 : wet ? 3 : 2);
      let b = r + (winter ? 10 : wet ? 8 : 5);
      if (edgeFrost > 0.01) {
        r = r * (1 - edgeFrost) + 236 * edgeFrost;
        g = g * (1 - edgeFrost) + 244 * edgeFrost;
        b = b * (1 - edgeFrost) + 252 * edgeFrost;
      }

      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      // Balanced specular contrast: subtle tire-polished sheen without washing out lane lines in direct sun!
      const roughVal = wet
        ? Math.max(42, Math.min(200, 168 - puddleDepth * 124 - groove * 24 + fineGrain * 0.45))
        : Math.max(158, Math.min(242, (winter ? 214 : 226) - groove * 50 - seamCenter * 14 + fineGrain * 0.45));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xm] - heights[y * size + xp]) * 0.30;
      const dy = (heights[ym * size + x] - heights[yp * size + x]) * 0.30;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  // Realistic asphalt repair patches & rubber braking smudges breaking up repetition
  for (let p = 0; p < 8; p++) {
    const px = 80 + rnd() * (size - 280);
    const py = rnd() * (size - 220);
    const pw = 90 + rnd() * 165;
    const ph = 70 + rnd() * 175;
    aCtx.fillStyle = wet ? "rgba(18,22,28,0.26)" : "rgba(56,60,68,0.20)";
    aCtx.fillRect(px, py, pw, ph);
    rCtx.fillStyle = wet ? "rgba(62,62,62,0.24)" : "rgba(176,176,176,0.22)";
    rCtx.fillRect(px, py, pw, ph);
  }
  // Meandering tar-sealed longitudinal & transverse crack repairs
  aCtx.strokeStyle = "rgba(10,12,16,0.48)";
  aCtx.lineWidth = 2.4;
  for (let cr = 0; cr < 12; cr++) {
    let cx0 = 72 + rnd() * (size - 144);
    let cy0 = rnd() * size;
    aCtx.beginPath();
    aCtx.moveTo(cx0, cy0);
    for (let seg = 0; seg < 7; seg++) {
      cx0 += (rnd() - 0.5) * 58;
      cy0 += 20 + rnd() * 44;
      aCtx.lineTo(cx0, cy0);
    }
    aCtx.stroke();
  }

  // Weathered motorsport edge lines & dashed lane markers (high-contrast thermoplastic paint!)
  aCtx.fillStyle = "rgba(248, 248, 244, 0.95)";
  aCtx.fillRect(18, 0, 20, size);
  aCtx.fillRect(size - 38, 0, 20, size);
  // Subtle dark tar curb-edge seal right beside outer lines
  aCtx.fillStyle = "rgba(18, 20, 24, 0.42)";
  aCtx.fillRect(8, 0, 10, size);
  aCtx.fillRect(size - 18, 0, 10, size);
  for (let chip = 0; chip < 28; chip++) {
    aCtx.fillStyle = "rgba(38,42,48,0.42)";
    aCtx.fillRect(18, rnd() * size, 20, 3 + rnd() * 10);
    aCtx.fillRect(size - 38, rnd() * size, 20, 3 + rnd() * 10);
  }
  // Longitudinal rubber braking-marbles streaks inside racing lines
  aCtx.fillStyle = "rgba(16, 18, 22, 0.18)";
  for (let st = 0; st < 18; st++) {
    const sx = (st % 2 === 0 ? 0.24 : 0.70) * size + (rnd() - 0.5) * 70;
    aCtx.fillRect(sx, rnd() * size, 6 + rnd() * 14, 70 + rnd() * 160);
  }

  aCtx.fillStyle = winter ? "rgba(235, 244, 255, 0.78)" : "rgba(255, 198, 92, 0.76)";
  for (let y = 32; y < size; y += 192) {
    aCtx.fillRect(size / 2 - 5, y, 10, 92);
  }

  // Scattered fallen pink cherry blossom petals along Sakura Summit shoulders & asphalt!
  if (sakuraRoad) {
    for (let pt = 0; pt < 140; pt++) {
      const edgeBias = rnd() > 0.35 ? (rnd() > 0.5 ? rnd() * 210 : size - rnd() * 210) : rnd() * size;
      const py = rnd() * size;
      aCtx.save();
      aCtx.translate(edgeBias, py);
      aCtx.rotate(rnd() * Math.PI);
      aCtx.fillStyle = rnd() > 0.4 ? "rgba(255,196,214,0.82)" : "rgba(255,224,234,0.75)";
      aCtx.beginPath();
      aCtx.ellipse(0, 0, 4.5 + rnd() * 4.5, 2.5 + rnd() * 2.5, 0, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }
  }

  const cfg = (c, srgb = false) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = T.RepeatWrapping;
    t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  return {
    map: cfg(cAlb, true),
    roughnessMap: cfg(cRough, false),
    normalMap: cfg(cNorm, false),
  };
}

function makeTerrainDetailTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c8cec2";
  ctx.fillRect(0, 0, 512, 512);
  let s = 3191;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // Layered soil mottling, wildflower/moss patches & fine grass blade strokes
  for (let i = 0; i < 480; i++) {
    const v = Math.round(150 + rnd() * 88);
    ctx.fillStyle = `rgba(${v},${Math.min(255, v + 8)},${Math.max(100, v - 14)},0.22)`;
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, rnd() * 512, 10 + rnd() * 28, 8 + rnd() * 22, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 5200; i++) {
    const v = Math.round(135 + rnd() * 105);
    ctx.fillStyle = `rgba(${v - 10},${Math.min(255, v + 12)},${v - 18},0.34)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 4, 4 + rnd() * 10);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(96, 96);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeBarkTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3f3026";
  ctx.fillRect(0, 0, 256, 256);
  let s = 5581;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 380; i++) {
    const x = rnd() * 256;
    const w = 2 + rnd() * 6;
    const shade = Math.round(32 + rnd() * 58);
    ctx.fillStyle = `rgb(${shade + 16},${shade + 6},${shade})`;
    ctx.fillRect(x, rnd() * 256, w, 24 + rnd() * 72);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(1, 3);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeRockTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a8f96";
  ctx.fillRect(0, 0, 256, 256);
  let s = 9187;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 256; y += 8) {
    const v = Math.round(98 + rnd() * 74);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.42)`;
    ctx.fillRect(0, y, 256, 6 + rnd() * 10);
  }
  for (let i = 0; i < 900; i++) {
    const v = Math.round(70 + rnd() * 130);
    ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 12, 2 + rnd() * 5);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeGantrySignTexture(title, sub, bgHex, accentHex) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#f4f1ea";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 14, 12, 100);
  ctx.fillStyle = "#f4f1ea";
  ctx.font = "700 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 260, 50);
  ctx.fillStyle = "#dbe4ee";
  ctx.font = "600 20px monospace";
  ctx.fillText(sub, 260, 92);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeBuildingTextures() {
  const cAlb = document.createElement("canvas");
  const cEmi = document.createElement("canvas");
  cAlb.width = cEmi.width = 256;
  cAlb.height = cEmi.height = 512;
  const aCtx = cAlb.getContext("2d");
  const eCtx = cEmi.getContext("2d");
  aCtx.fillStyle = "#3c4554";
  aCtx.fillRect(0, 0, 256, 512);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, 256, 512);
  let s = 88123;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 7; col++) {
      const x = 14 + col * 34;
      const y = 14 + row * 24;
      const lit = rnd() > 0.42;
      aCtx.fillStyle = lit ? "#8fa2b8" : "#1c232e";
      aCtx.fillRect(x, y, 22, 15);
      if (lit) {
        const warm = rnd() > 0.35;
        eCtx.fillStyle = warm ? "#ffcf8c" : "#8fd0ff";
        eCtx.fillRect(x, y, 22, 15);
      }
    }
  }
  const map = new T.CanvasTexture(cAlb);
  const emissiveMap = new T.CanvasTexture(cEmi);
  map.wrapS = map.wrapT = emissiveMap.wrapS = emissiveMap.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  emissiveMap.colorSpace = T.SRGBColorSpace;
  return { map, emissiveMap };
}

function makeBrakeBoardTexture(label) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = "#161b24";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = "#11151d";
  ctx.font = "700 84px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 128, 84);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeChevronTexture(turnRight) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f5b800";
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

function makeFoliageTexture(style = "green") {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 512);
  let s =
    style === "sakura"
      ? 8821
      : style === "maple"
        ? 5519
        : style === "spruce"
          ? 3391
          : style === "eifel"
            ? 4421
            : style === "winter"
              ? 9923
              : style === "autumn"
                ? 6311
                : 7719;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  // Draw forked woody sub-branches radiating from twig stem
  ctx.strokeStyle = style === "sakura" ? "#3c2724" : "#2e231a";
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const ang = -Math.PI * 0.85 + (i / 7) * Math.PI * 0.7;
    const bx = 256 + Math.cos(ang) * (150 + rnd() * 70);
    const by = 450 + Math.sin(ang) * (240 + rnd() * 140);
    ctx.lineWidth = 6 - (i % 3);
    ctx.beginPath();
    ctx.moveTo(256, 468);
    ctx.quadraticCurveTo(256 + (bx - 256) * 0.45, 340, bx, by);
    ctx.stroke();
  }

  const isNeedle = style === "spruce" || style === "winter";
  const count = isNeedle ? 720 : 580;
  for (let i = 0; i < count; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.58) * 204;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 248 + Math.sin(ang) * rad * 0.9;
    const rx = isNeedle ? 14 + rnd() * 18 : 9 + rnd() * 14;
    const ry = isNeedle ? 3 + rnd() * 3.5 : 6 + rnd() * 8;
    const shade = rnd();
    const topLight = Math.max(0, Math.min(1, 1 - ly / 460));
    let r, g, b;
    if (style === "sakura") {
      r = 244 + shade * 11;
      g = 158 + shade * 74 + topLight * 18;
      b = 180 + shade * 58 + topLight * 14;
    } else if (style === "maple") {
      r = 165 + shade * 72 + topLight * 16;
      g = 38 + shade * 56;
      b = 26 + shade * 24;
    } else if (style === "spruce") {
      r = 20 + shade * 28 + topLight * 14;
      g = 52 + shade * 54 + topLight * 24;
      b = 30 + shade * 26 + topLight * 10;
    } else if (style === "eifel") {
      r = 32 + shade * 56 + topLight * 22;
      g = 72 + shade * 82 + topLight * 26;
      b = 24 + shade * 30;
    } else if (style === "winter") {
      if (ly < 235 && shade > 0.36) {
        r = 224 + shade * 28;
        g = 236 + shade * 18;
        b = 248 + shade * 7;
      } else {
        r = 24 + shade * 28;
        g = 50 + shade * 42;
        b = 40 + shade * 28;
      }
    } else if (style === "autumn") {
      r = shade > 0.44 ? 175 + shade * 68 : 42 + shade * 64;
      g = shade > 0.44 ? 96 + shade * 68 : 74 + shade * 78;
      b = 22 + shade * 28;
    } else {
      r = 34 + shade * 52 + topLight * 18;
      g = 68 + shade * 78 + topLight * 22;
      b = 26 + shade * 30;
    }
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = `rgb(${Math.min(255, Math.round(r))},${Math.min(255, Math.round(g))},${Math.min(255, Math.round(b))})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeGrassTuftTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);
  let s = 3371;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 28; i++) {
    const bx = 18 + rnd() * 92;
    const h = 42 + rnd() * 72;
    const lean = (rnd() - 0.5) * 42;
    const g = Math.round(78 + rnd() * 68);
    ctx.strokeStyle = `rgb(${Math.round(38 + rnd() * 32)},${g},${Math.round(24 + rnd() * 20)})`;
    ctx.lineWidth = 3 + rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(bx, 126);
    ctx.quadraticCurveTo(bx + lean * 0.4, 126 - h * 0.55, bx + lean, 126 - h);
    ctx.stroke();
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
    [64, 64, 42, 0.30],
    [54, 60, 30, 0.22],
    [74, 62, 28, 0.22],
    [62, 52, 26, 0.20],
    [66, 74, 26, 0.18],
  ];
  for (const [x, y, rad, a] of lobes) {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${a * 0.42})`);
    grad.addColorStop(0.85, `rgba(${r},${g},${b},${a * 0.08})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Guarantee pure circular alpha falloff to 0 well before texture boundary (zero square sprite edges)
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(64, 64, 10, 64, 64, 56);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.68, "rgba(255,255,255,0.65)");
  mask.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalCompositeOperation = "source-over";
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
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeWeatherSpriteTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 29);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.48, "rgba(255,255,255,0.82)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makePlasmaJetTexture(r0, g0, b0, r1, g1, b1) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 192);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const cy = 26 + t * 124;
    const rx = (22 - t * 15) * (i === 0 ? 0.85 : 1);
    const ry = 28 + t * 24;
    const alpha = (1 - t * 0.7) * 0.82;
    const grad = ctx.createRadialGradient(32, cy, 2, 32, cy, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(${r0},${g0},${b0},${alpha})`);
    grad.addColorStop(0.45, `rgba(${r1},${g1},${b1},${alpha * 0.65})`);
    grad.addColorStop(1, `rgba(${r1},${g1},${b1},0)`);
    ctx.save();
    ctx.translate(32, cy);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.translate(-32, -cy);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(32, cy, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Dynamic 3D Driver License / Number Plate Texture
const plateCanvas = document.createElement("canvas");
plateCanvas.width = 256;
plateCanvas.height = 64;
const plateTex = new T.CanvasTexture(plateCanvas);
plateTex.colorSpace = T.SRGBColorSpace;

export function setDriverPlate(num = "04", name = "DRIVER") {
  const ctx = plateCanvas.getContext("2d");
  ctx.fillStyle = "#f4f4f2";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#ff4938";
  ctx.fillRect(0, 0, 62, 64);
  ctx.strokeStyle = "#101114";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = "#f4f4f2";
  ctx.font = "700 32px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(num || "04").slice(0, 2), 31, 34);
  ctx.fillStyle = "#101114";
  ctx.font = "700 26px sans-serif";
  ctx.fillText(String(name || "DRIVER").toUpperCase().slice(0, 12), 158, 34);
  plateTex.needsUpdate = true;
}
setDriverPlate("04", "DRIVER");

function makeCarbonTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#161920";
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? "#252a34" : "#111319";
      ctx.fillRect(x, y, 4, 4);
      ctx.fillStyle = diag ? "#111319" : "#252a34";
      ctx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(8, 8);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

const carbonWeaveTex = makeCarbonTexture();
const asphaltDry = makeAsphaltTextures("dry");
const asphaltSakura = makeAsphaltTextures("sakura");
const asphaltWinter = makeAsphaltTextures("winter");
const asphaltWet = makeAsphaltTextures("wet");
const terrainDetailTex = makeTerrainDetailTexture();
const barkTex = makeBarkTexture();
const rockTex = makeRockTexture();
const bldgTex = makeBuildingTextures();
const concreteTex = makeConcreteTexture();
const foliageGreen = makeFoliageTexture("green");
const foliageEifel = makeFoliageTexture("eifel");
const foliageSpruce = makeFoliageTexture("spruce");
const foliageAutumn = makeFoliageTexture("autumn");
const foliageWinter = makeFoliageTexture("winter");
const foliageSakura = makeFoliageTexture("sakura");
const foliageMaple = makeFoliageTexture("maple");
const grassTuftTex = makeGrassTuftTexture();
const smokeTex = makeSmokeCloudTexture(236, 238, 242);
const waterSprayTex = makeSmokeCloudTexture(216, 232, 246);
const snowSprayTex = makeSmokeCloudTexture(244, 249, 255);
const dustTex = makeSmokeCloudTexture(178, 152, 114);
const contactShadowTex = makeSoftCircleTexture(0, 0, 0);
const weatherSpriteTex = makeWeatherSpriteTex();

// 4 Distinct Booster Plasma Flame Texture Pairs
const boosterFlameTextures = [
  { outer: makePlasmaJetTexture(255, 225, 130, 56, 189, 248), core: makePlasmaJetTexture(235, 252, 255, 56, 189, 248) }, // 0: Twin-N2O Cyan
  { outer: makePlasmaJetTexture(220, 255, 240, 20, 216, 180), core: makePlasmaJetTexture(245, 255, 252, 16, 185, 129) }, // 1: Hybrid ERS-K Emerald
  { outer: makePlasmaJetTexture(255, 210, 90, 230, 51, 41), core: makePlasmaJetTexture(255, 242, 190, 255, 140, 26) }, // 2: Anti-Lag Crimson-Gold
  { outer: makePlasmaJetTexture(240, 248, 255, 96, 165, 250), core: makePlasmaJetTexture(255, 255, 255, 191, 219, 254) }, // 3: Mach Overdrive White-Cobalt
];

const nurbSignTex = makeGantrySignTexture("APEX CIRCUIT", "EIFEL FOREST · SECTOR GP", "#101114", "#ff4938");
const tokyoSignTex = makeGantrySignTexture("NEON DISTRICT", "BAYSHORE NIGHT EXPRESSWAY", "#101522", "#55dfff");
const festivalSignTex = makeGantrySignTexture("TOP RACING", "HORIZON CHAMPIONSHIP", "#101114", "#ff4938");
const desertSignTex = makeGantrySignTexture("DESERT MIRAGE", "RED ROCK CANYON RUN", "#281812", "#ff7a38");
const checkpointSignTex = makeGantrySignTexture("CHECKPOINT", "SECTOR TIMING GATE", "#101114", "#55dfff");
const brakeBoardTex = {
  150: makeBrakeBoardTexture("150"),
  100: makeBrakeBoardTexture("100"),
  50: makeBrakeBoardTexture("50"),
};
const chevronRightTex = makeChevronTexture(true);
const chevronLeftTex = makeChevronTexture(false);

// =========================================================================
// FAST 2D NOISE FOR SCULPTED 3D HEIGHTMAP TERRAIN
// =========================================================================

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedFbm(x, z) {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    const n = noise2(x * freq, z * freq);
    const r = 1 - Math.abs(n * 2 - 1);
    v += r * r * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// =========================================================================
// TRACK SPLINE WITH 3D ELEVATION, CORNER BANKING & O(1) SPATIAL HASH
// =========================================================================

let currentTrackId = "";
let trackLength = 2350;
let path = [V()];
let angle = [0];
let elevArr = [0];
let bankArr = [0];
let roadHalfArr = [10.5];
let activeTrackNet = null;
let trackGroup = null;
let roadMeshRef = null;
let plazaMeshRefs = [];
let brakingLineMesh = null;
let festivalFlags = [];
let breakawayProps = new Map();
let canopyShadowMeshes = [];
let startLightMeshes = [];
let paddockSpots = [];
let spatialGrid = new Map();
const CELL_SIZE = 28;
const WORLD_CHUNKS = 8;
let chunkGroups = [];
let chunkLoaded = [];
let pendingChunkQueue = [];
let chunkBuilderFn = null;
let activeTrackTerrainParams = null;
let activeTerrainGrid = null;
const windUniform = { value: 0 };

function isNearAnyPlaza(wx, wz, margin = 6.0) {
  const net = activeTrackNet;
  if (!net || !net.plazas || !net.plazas.length) return false;
  for (let i = 0; i < net.plazas.length; i++) {
    const pl = net.plazas[i];
    const dx = wx - pl.cx;
    const dz = wz - pl.cz;
    const lx = dx * pl.cosA + dz * pl.sinA;
    const lz = -dx * pl.sinA + dz * pl.cosA;
    if (Math.abs(lx) <= pl.rx + margin && Math.abs(lz) <= pl.rz + margin) return true;
  }
  return false;
}

function evalTerrainHeight(wx, wz) {
  const tp = activeTrackTerrainParams;
  if (!tp) return 0;
  // Smoothly flatten terrain across every Open Asphalt Drift Plaza footprint (zero hillside clipping or floating tarmac!)
  let plazaBlend = 0;
  let plazaElev = 0;
  if (tp.plazas && tp.plazas.length) {
    for (let i = 0; i < tp.plazas.length; i++) {
      const pl = tp.plazas[i];
      const dx = wx - pl.cx;
      const dz = wz - pl.cz;
      const lx = dx * pl.cosA + dz * pl.sinA;
      const lz = -dx * pl.sinA + dz * pl.cosA;
      const ox = Math.max(0, Math.abs(lx) - (pl.rx + 14.0));
      const oz = Math.max(0, Math.abs(lz) - (pl.rz + 14.0));
      const dOut = Math.hypot(ox, oz);
      if (dOut <= 0.001) return pl.elev - 0.14;
      if (dOut < 32.0) {
        const b = 1.0 - smoothstep(0.0, 32.0, dOut);
        if (b > plazaBlend) {
          plazaBlend = b;
          plazaElev = pl.elev - 0.14;
        }
      }
    }
  }
  const near = nearestTrackSample(wx, wz);
  const dRoad = near.dist;
  const baseE = near.elev - 0.35;
  if (dRoad <= tp.wHalf + 18) {
    return plazaBlend > 0 ? baseE * (1 - plazaBlend) + plazaElev * plazaBlend : baseE;
  }
  const distCtr = Math.hypot(wx - tp.cx, wz - tp.cz);
  const nearBlend = smoothstep(tp.wHalf + 18, tp.wHalf + 115, dRoad);
  const farBlend = smoothstep(tp.rMax + 65, tp.rMax + 340, distCtr);
  const ridge = ridgedFbm(wx * 0.0024 + tp.seed * 0.01, wz * 0.0024);
  const detail = noise2(wx * 0.011, wz * 0.011);

  let y;
  if (tp.isNight) {
    y = baseE + smoothstep(tp.rMax + 260, tp.rMax + 620, distCtr) * (ridge * 95);
  } else if (tp.trackId === "bayside") {
    const inlandMask = smoothstep(tp.minX - 65, tp.minX + 40, wx);
    y = baseE + inlandMask * (nearBlend * (detail * 12) + farBlend * (ridge * 125));
  } else if (tp.isDesert) {
    // Stratified red-rock canyon mesas (stepped sandstone plateaus!)
    const rawMesa = ridge * 150;
    const mesa = Math.floor(rawMesa / 18) * 18 + smoothstep(4, 14, rawMesa % 18) * 18;
    y = baseE + nearBlend * (detail * 10 + ridge * 14) + farBlend * mesa;
  } else {
    const peakScale = tp.isWinter ? 185 : tp.isSakura ? 165 : tp.isEifel ? 135 : 145;
    y = baseE + nearBlend * (detail * 14 + ridge * 16) + farBlend * (ridge * peakScale);
    if (tp.isSakura) {
      // Open natural valley sightline from start straight toward Torii, 5-tier Pagoda & snow-capped Mt. Fuji
      const fDen = Math.max(1, tp.fujiX * tp.fujiX + tp.fujiZ * tp.fujiZ);
      const tLine = Math.max(0, Math.min(1, (wx * tp.fujiX + wz * tp.fujiZ) / fDen));
      const perp = Math.hypot(wx - tp.fujiX * tLine, wz - tp.fujiZ * tLine);
      if (tLine > 0.04 && tLine < 0.72 && wz < -30) {
        const saddle = 0.28 + 0.72 * smoothstep(75, 280, perp);
        y = baseE + (y - baseE) * saddle;
      }
      const dFuji = Math.hypot(wx - tp.fujiX, wz - tp.fujiZ);
      if (dFuji < 660) {
        const cone = Math.max(0, 1 - dFuji / 660);
        const fujiMask = smoothstep(tp.wHalf + 32, tp.wHalf + 185, dRoad);
        const fujiH = Math.min(255, Math.pow(cone, 1.38) * 285) * fujiMask;
        y = Math.max(y, baseE + fujiH + detail * 4 * fujiMask);
      }
    }
  }
  return plazaBlend > 0 ? y * (1 - plazaBlend) + plazaElev * plazaBlend : y;
}

function sampleTerrainMeshHeight(wx, wz) {
  const g = activeTerrainGrid;
  if (!g) return evalTerrainHeight(wx, wz);
  const gx = ((wx - g.minX) / g.tSize) * g.segs;
  const gz = ((wz - g.minZ) / g.tSize) * g.segs;
  if (gx < 0 || gz < 0 || gx >= g.segs || gz >= g.segs) return evalTerrainHeight(wx, wz);
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const stride = g.segs + 1;
  const h = g.heights;
  const y00 = h[iz * stride + ix];
  const y10 = h[iz * stride + ix + 1];
  const y01 = h[(iz + 1) * stride + ix];
  const y11 = h[(iz + 1) * stride + ix + 1];
  // Exact barycentric interpolation matching PlaneGeometry's (0,1)-(1,0) diagonal split
  if (fx + fz <= 1) {
    return y00 + fx * (y10 - y00) + fz * (y01 - y00);
  }
  return y11 + (1 - fx) * (y01 - y11) + (1 - fz) * (y10 - y11);
}

function groundHeightAtWorld(wx, wz, track, projOverride = null) {
  const net = activeTrackNet || compileTrackNetwork(track);
  const proj = projOverride || projectWorldToTrack(net, wx, wz);
  if (proj.plaza) return proj.plaza.elev + 0.018;
  const rH = proj.roadHalf || track.roadHalf;
  const roadY = proj.elev - proj.x * Math.sin(proj.bank || 0);
  if (Math.abs(proj.x) <= rH + 1.5 || onBridge(track, proj.d) || inTunnel(track, proj.d)) {
    return roadY;
  }
  const terrY = Math.max(evalTerrainHeight(wx, wz), sampleTerrainMeshHeight(wx, wz)) + 0.02;
  const blend = smoothstep(rH + 1.5, rH + 14.0, Math.abs(proj.x));
  return roadY * (1 - blend) + terrY * blend;
}

export function groundHeightAt(d, x) {
  const track = getTrack(currentTrackId || "nurburgring");
  const { p, a, e, bk, rh } = sampleTrack(d);
  const wx = p.x + Math.cos(a) * x;
  const wz = p.z + Math.sin(a) * x;
  const pl = activeTrackNet ? isInPlaza(activeTrackNet, wx, wz) : null;
  if (pl) return pl.elev + 0.018;
  const roadY = e - x * Math.sin(bk);
  if (Math.abs(x) <= rh + 1.5 || onBridge(track, d) || inTunnel(track, d)) {
    return roadY;
  }
  const terrY = Math.max(evalTerrainHeight(wx, wz), sampleTerrainMeshHeight(wx, wz)) + 0.02;
  const blend = smoothstep(rh + 1.5, rh + 14.0, Math.abs(x));
  return roadY * (1 - blend) + terrY * blend;
}

function pointOnGround(d, x = 0, y = 0) {
  const { p, a, bk } = sampleTrack(d);
  const cosB = Math.cos(bk);
  const gy = groundHeightAt(d, x);
  return V(p.x + Math.cos(a) * x * cosB, gy + y * cosB, p.z + Math.sin(a) * x * cosB);
}

const wrap = (d) => ((d % trackLength) + trackLength) % trackLength;

function buildSpatialGrid() {
  spatialGrid = new Map();
  for (let i = 0; i < trackLength; i += 2) {
    const gx = Math.floor(path[i].x / CELL_SIZE);
    const gz = Math.floor(path[i].z / CELL_SIZE);
    const key = `${gx},${gz}`;
    let arr = spatialGrid.get(key);
    if (!arr) {
      arr = [];
      spatialGrid.set(key, arr);
    }
    arr.push(i);
  }
}

function nearestTrackSample(wx, wz) {
  const gx = Math.floor(wx / CELL_SIZE);
  const gz = Math.floor(wz / CELL_SIZE);
  let bestSq = Infinity;
  let bestIdx = 0;
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      const bucket = spatialGrid.get(`${gx + dx},${gz + dz}`);
      if (!bucket) continue;
      for (const idx of bucket) {
        const px = path[idx].x - wx;
        const pz = path[idx].z - wz;
        const dSq = px * px + pz * pz;
        if (dSq < bestSq) {
          bestSq = dSq;
          bestIdx = idx;
        }
      }
    }
  }
  if (bestSq < Infinity) {
    return { dist: Math.sqrt(bestSq), idx: bestIdx, elev: elevArr[bestIdx] || 0 };
  }
  for (let i = 0; i < trackLength; i += 8) {
    const px = path[i].x - wx;
    const pz = path[i].z - wz;
    const dSq = px * px + pz * pz;
    if (dSq < bestSq) {
      bestSq = dSq;
      bestIdx = i;
    }
  }
  return { dist: Math.sqrt(bestSq), idx: bestIdx, elev: elevArr[bestIdx] || 0 };
}

function minDistToTrackFast(wx, wz) {
  return nearestTrackSample(wx, wz).dist;
}

function sampleTrack(d) {
  const u = wrap(d);
  const i = Math.floor(u);
  const f = u - i;
  const i2 = (i + 1) % trackLength;
  const p = path[i].clone().lerp(path[i + 1], f);
  const a = angle[i] + wrapAngle(angle[i2] - angle[i]) * f;
  const e = elevArr[i] + (elevArr[i2] - elevArr[i]) * f;
  const bk = bankArr[i] + (bankArr[i2] - bankArr[i]) * f;
  const rh = (roadHalfArr[i] || 10.5) + ((roadHalfArr[i2] || 10.5) - (roadHalfArr[i] || 10.5)) * f;
  return { p, a, e, bk, rh };
}

function point(d, x = 0, y = 0) {
  const { p, a, e, bk } = sampleTrack(d);
  const cosB = Math.cos(bk);
  const sinB = Math.sin(bk);
  return V(
    p.x + Math.cos(a) * x * cosB,
    e - x * sinB + y * cosB,
    p.z + Math.sin(a) * x * cosB,
  );
}

function yaw(d) {
  const u = wrap(d);
  const i = Math.floor(u);
  const i2 = (i + 1) % trackLength;
  return angle[i] + wrapAngle(angle[i2] - angle[i]) * (u - i);
}

function elevAt(d) {
  const u = wrap(d);
  const i = Math.floor(u);
  const i2 = (i + 1) % trackLength;
  return elevArr[i] + (elevArr[i2] - elevArr[i]) * (u - i);
}

function bankAt(d) {
  const u = wrap(d);
  const i = Math.floor(u);
  const i2 = (i + 1) % trackLength;
  return bankArr[i] + (bankArr[i2] - bankArr[i]) * (u - i);
}

const mapCache = new Map();
export function getTrackMapPoints(trackId = "nurburgring") {
  const track = getTrack(trackId);
  if (mapCache.has(track.id)) return mapCache.get(track.id);
  const net = compileTrackNetwork(track);
  const L = net.length;
  let minX = net.minX;
  let maxX = net.maxX;
  let minZ = net.minZ;
  let maxZ = net.maxZ;
  for (const pl of net.plazas || []) {
    const rad = Math.max(pl.rx, pl.rz) + 6;
    if (pl.cx - rad < minX) minX = pl.cx - rad;
    if (pl.cx + rad > maxX) maxX = pl.cx + rad;
    if (pl.cz - rad < minZ) minZ = pl.cz - rad;
    if (pl.cz + rad > maxZ) maxZ = pl.cz + rad;
  }
  const span = Math.max(maxX - minX, maxZ - minZ, 1);
  const ox = (span - (maxX - minX)) * 0.5;
  const oz = (span - (maxZ - minZ)) * 0.5;
  const poly = [];
  for (let i = 0; i < L; i += 8) {
    poly.push([(net.ptsX[i] - minX + ox) / span, (net.ptsZ[i] - minZ + oz) / span]);
  }
  const plazas = (net.plazas || []).map((pl) => ({
    nx: (pl.cx - minX + ox) / span,
    ny: (pl.cz - minZ + oz) / span,
    rx: pl.rx / span,
    rz: pl.rz / span,
    yaw: pl.yaw,
  }));
  const driftZones = (net.driftZones || []).map((dz) => {
    const pts = [];
    const stepD = 6;
    const endD = Math.min(L - 1, dz.endD);
    for (let d = Math.max(0, dz.startD); d <= endD; d += stepD) {
      pts.push([(net.ptsX[d] - minX + ox) / span, (net.ptsZ[d] - minZ + oz) / span]);
    }
    if (endD > dz.startD) {
      pts.push([(net.ptsX[endD] - minX + ox) / span, (net.ptsZ[endD] - minZ + oz) / span]);
    }
    return { id: dz.id, name: dz.name, pts };
  });
  const entry = {
    poly,
    plazas,
    driftZones,
    projectWorld(wx, wz, psi = 0) {
      return {
        nx: (wx - minX + ox) / span,
        ny: (wz - minZ + oz) / span,
        heading: psi,
      };
    },
    project(d, xOffset = 0) {
      const s = sampleTrackWorld(net, d);
      const wx = s.wx + s.rightX * xOffset;
      const wz = s.wz + s.rightZ * xOffset;
      return {
        nx: (wx - minX + ox) / span,
        ny: (wz - minZ + oz) / span,
        heading: s.yaw,
      };
    },
  };
  mapCache.set(track.id, entry);
  return entry;
}

// =========================================================================
// SHARED GEOMETRIES, 3D BRANCHING BOTANICAL TREES, SKID MARKS & VFX
// =========================================================================

function mergeStaticGeos(geos) {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  let hasColor = false;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
    if (g.attributes.color) hasColor = true;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = hasColor ? new Float32Array(totalVerts * 3) : null;
  let vOff = 0;
  for (const g of nonIndexed) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vOff * 3);
    if (g.attributes.normal) norm.set(g.attributes.normal.array, vOff * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vOff * 2);
    if (col) {
      if (g.attributes.color) col.set(g.attributes.color.array, vOff * 3);
      else col.fill(1.0, vOff * 3, (vOff + n) * 3);
    }
    vOff += n;
    if (g !== geos[0]) g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.BufferAttribute(norm, 3));
  out.setAttribute("uv", new T.BufferAttribute(uv, 2));
  if (col) out.setAttribute("color", new T.BufferAttribute(col, 3));
  return out;
}

function makeBentFoliageCard(w, h, bend = 0.24) {
  const g = new T.PlaneGeometry(w, h, 2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const r2 = (x / Math.max(0.01, w * 0.5)) ** 2 + (y / Math.max(0.01, h * 0.5)) ** 2;
    p.setZ(i, -r2 * bend);
  }
  g.computeVertexNormals();
  return g;
}

function applyHemisphereCrownNormals(geo, centerY, radius) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const cols = new Float32Array(p.count * 3);
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i) - centerY, p.getZ(i));
    const dist = v.length();
    // Hemisphere-bent outward normals give lush volumetric canopy shading with soft core AO!
    const ao = Math.max(0.54, Math.min(1.04, 0.54 + (dist / Math.max(0.5, radius)) * 0.42 + (v.y > 0 ? 0.14 : -0.06)));
    if (dist > 1e-4) {
      v.normalize();
      n.setXYZ(i, v.x, Math.max(0.18, v.y + 0.35), v.z);
    }
    cols[i * 3] = ao;
    cols[i * 3 + 1] = ao;
    cols[i * 3 + 2] = ao;
  }
  geo.setAttribute("color", new T.BufferAttribute(cols, 3));
  return geo;
}

// 3D Branching Broadleaf Tree (Sakura, Maple, Beech, Oak — ZERO lollipop spheres!)
const branchingBroadleaf = (() => {
  const woodParts = [];
  const crownParts = [];
  // Tapered main trunk
  const trunk = new T.CylinderGeometry(0.18, 0.36, 3.8, 7);
  trunk.translate(0, 1.9, 0);
  woodParts.push(trunk);

  // 6 diverging ascending primary limbs + outer foliage twig crowns
  const limbAngles = [0.2, 1.25, 2.35, 3.4, 4.5, 5.55];
  for (let i = 0; i < limbAngles.length; i++) {
    const a = limbAngles[i];
    const tilt = 0.52 + (i % 2) * 0.18;
    const len = 2.5 + (i % 3) * 0.45;
    const baseY = 2.5 + (i % 2) * 0.65;
    const limb = new T.CylinderGeometry(0.06, 0.15, len, 5);
    limb.translate(0, len * 0.5, 0);
    limb.rotateZ(tilt);
    limb.rotateY(a);
    limb.translate(0, baseY, 0);
    woodParts.push(limb);

    const tipR = Math.sin(tilt) * len;
    const tipX = Math.cos(-a) * tipR;
    const tipZ = Math.sin(-a) * tipR;
    const tipY = baseY + Math.cos(tilt) * len;
    // 2 crossed bent foliage clusters at each limb tip
    for (let k = 0; k < 2; k++) {
      const card = makeBentFoliageCard(3.6, 3.1, 0.38);
      card.rotateX((k === 0 ? 0.25 : -0.22));
      card.rotateY(a + k * (Math.PI * 0.48));
      card.translate(tipX * 0.92, tipY + 0.35 + k * 0.25, tipZ * 0.92);
      crownParts.push(card);
    }
  }
  // Upper crown apex clusters
  for (let k = 0; k < 3; k++) {
    const topCard = makeBentFoliageCard(4.1, 3.4, 0.42);
    topCard.rotateX(0.38);
    topCard.rotateY((k * Math.PI) / 1.5);
    topCard.translate(Math.cos(k * 2.1) * 0.6, 5.9 + k * 0.22, Math.sin(k * 2.1) * 0.6);
    crownParts.push(topCard);
  }
  const woodGeo = mergeStaticGeos(woodParts);
  const crownGeo = applyHemisphereCrownNormals(mergeStaticGeos(crownParts), 4.9, 3.8);
  return { woodGeo, crownGeo };
})();

// 3D Branching Conifer / Alpine Spruce / Hinoki Cedar (ZERO ConeGeometry triangles!)
const branchingConifer = (() => {
  const woodParts = [];
  const crownParts = [];
  const trunk = new T.CylinderGeometry(0.08, 0.32, 9.2, 7);
  trunk.translate(0, 4.6, 0);
  woodParts.push(trunk);

  // 5 irregular layered bough tiers tapering organically toward the spire
  const tiers = [
    { y: 2.6, r: 2.6, cardW: 3.4, cardH: 2.0, n: 4 },
    { y: 4.1, r: 2.15, cardW: 3.0, cardH: 1.9, n: 4 },
    { y: 5.5, r: 1.65, cardW: 2.5, cardH: 1.7, n: 4 },
    { y: 6.9, r: 1.15, cardW: 2.0, cardH: 1.5, n: 3 },
    { y: 8.2, r: 0.6, cardW: 1.5, cardH: 1.6, n: 3 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    for (let j = 0; j < t.n; j++) {
      const a = (j / t.n) * Math.PI * 2 + ti * 0.75;
      const limb = new T.CylinderGeometry(0.03, 0.08, t.r, 4);
      limb.translate(0, t.r * 0.5, 0);
      limb.rotateZ(1.38);
      limb.rotateY(a);
      limb.translate(0, t.y, 0);
      woodParts.push(limb);

      const bough = makeBentFoliageCard(t.cardW, t.cardH, 0.34);
      bough.rotateX(0.68);
      bough.rotateY(a + 0.3);
      bough.translate(Math.cos(-a) * (t.r * 0.65), t.y - 0.15, Math.sin(-a) * (t.r * 0.65));
      crownParts.push(bough);
    }
  }
  const spire = makeBentFoliageCard(1.4, 2.0, 0.22);
  spire.translate(0, 9.2, 0);
  crownParts.push(spire);

  const woodGeo = mergeStaticGeos(woodParts);
  const crownGeo = applyHemisphereCrownNormals(mergeStaticGeos(crownParts), 5.2, 3.6);
  return { woodGeo, crownGeo };
})();

// 3D Multi-Frond Roadside Shrub / Hazel Bush / Fern Rosette
const branchingBushGeo = (() => {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const card = makeBentFoliageCard(2.1, 1.5, 0.26);
    card.rotateX(0.32);
    card.rotateY(a);
    card.translate(Math.cos(a) * 0.28, 0.72, Math.sin(a) * 0.28);
    parts.push(card);
  }
  return applyHemisphereCrownNormals(mergeStaticGeos(parts), 0.75, 1.4);
})();

const sharedBox = new T.BoxGeometry(1, 1, 1);
const sharedCyl = new T.CylinderGeometry(0.5, 0.5, 1, 10);
const sharedCone = new T.ConeGeometry(0.5, 1, 7);
// Stratified sculpted cliff boulder (displaced irregular facets instead of smooth primitive)
const sharedRock = (() => {
  const g = new T.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = 0.78 + 0.34 * Math.sin(x * 3.7 + y * 2.3) * Math.cos(z * 4.1 - x * 1.9);
    const strata = 1.0 + 0.12 * Math.sin(y * 8.0);
    p.setXYZ(i, x * n * strata, y * (0.72 + 0.26 * n), z * n * strata);
  }
  g.computeVertexNormals();
  return g;
})();
const sharedFoliagePlane = new T.PlaneGeometry(1, 1);
const sharedStaticGeos = new Set([
  sharedBox,
  sharedCyl,
  sharedCone,
  sharedRock,
  sharedFoliagePlane,
  branchingBroadleaf.woodGeo,
  branchingBroadleaf.crownGeo,
  branchingConifer.woodGeo,
  branchingConifer.crownGeo,
  branchingBushGeo,
]);
const sharedArrowGeo = (() => {
  const shape = new T.Shape();
  shape.moveTo(0, 1.5);
  shape.lineTo(1.25, -0.5);
  shape.lineTo(0.65, -0.5);
  shape.lineTo(0, 0.55);
  shape.lineTo(-0.65, -0.5);
  shape.lineTo(-1.25, -0.5);
  shape.closePath();
  const g = new T.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  return g;
})();

const MAX_SKIDS = 520;
const skidPos = new Float32Array(MAX_SKIDS * 6 * 3);
const skidGeo = new T.BufferGeometry();
skidGeo.setAttribute("position", new T.BufferAttribute(skidPos, 3));
const skidMesh = new T.Mesh(
  skidGeo,
  new T.MeshBasicMaterial({
    color: 0x0b0c10,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
skidMesh.frustumCulled = false;
scene.add(skidMesh);
let skidHead = 0;

export function clearSkidMarks() {
  skidPos.fill(0);
  skidHead = 0;
  skidGeo.attributes.position.needsUpdate = true;
}

function addSkidQuadWorld(wPos, dirX, dirZ) {
  const base = skidHead * 18;
  skidHead = (skidHead + 1) % MAX_SKIDS;
  const rx = -dirZ * 0.145;
  const rz = dirX * 0.145;
  const fx = dirX * 0.56;
  const fz = dirZ * 0.56;
  const y = wPos.y + 0.046;
  const verts = [
    [wPos.x - fx - rx, y, wPos.z - fz - rz],
    [wPos.x - fx + rx, y, wPos.z - fz + rz],
    [wPos.x + fx - rx, y, wPos.z + fz - rz],
    [wPos.x - fx + rx, y, wPos.z - fz + rz],
    [wPos.x + fx + rx, y, wPos.z + fz + rz],
    [wPos.x + fx - rx, y, wPos.z + fz - rz],
  ];
  for (let i = 0; i < 6; i++) {
    skidPos[base + i * 3] = verts[i][0];
    skidPos[base + i * 3 + 1] = verts[i][1];
    skidPos[base + i * 3 + 2] = verts[i][2];
  }
  skidGeo.attributes.position.needsUpdate = true;
}

const _tmpWheelWorld = new T.Vector3();

const particles = [];
for (let i = 0; i < 110; i++) {
  const mat = new T.SpriteMaterial({
    map: smokeTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const spr = new T.Sprite(mat);
  spr.visible = false;
  scene.add(spr);
  particles.push({ spr, age: 99, life: 1, vx: 0, vy: 0, vz: 0, baseScale: 1 });
}
let pHead = 0;

function spawnSmoke(pos, surface, intensity = 0.6, vxBias = 0, vzBias = 0) {
  const p = particles[pHead];
  pHead = (pHead + 1) % particles.length;
  p.spr.visible = true;
  p.spr.material.map =
    surface === "wet"
      ? waterSprayTex
      : surface === "snow"
        ? snowSprayTex
        : surface === "gravel"
          ? dustTex
          : smokeTex;
  p.spr.position.copy(pos);
  p.age = 0;
  p.life = surface === "wet" ? 0.42 + Math.random() * 0.25 : 0.62 + Math.random() * 0.42;
  p.vx = vxBias + (Math.random() - 0.5) * 1.35;
  p.vy = (surface === "wet" ? 0.48 : 0.76) + Math.random() * 0.78;
  p.vz = vzBias + (Math.random() - 0.5) * 1.35;
  p.baseScale = (surface === "wet" ? 0.85 : 0.74) + intensity * 0.68;
  p.spr.scale.setScalar(p.baseScale);
  p.spr.material.rotation = Math.random() * Math.PI * 2;
  p.spr.material.opacity = Math.min(0.5, 0.24 + intensity * 0.24);
}

function stepParticles(dt) {
  const drag = Math.max(0, 1 - dt * 1.65);
  for (const p of particles) {
    if (p.age >= p.life) {
      p.spr.visible = false;
      continue;
    }
    p.age += dt;
    const t = p.age / p.life;
    p.vx *= drag;
    p.vz *= drag;
    p.spr.position.x += p.vx * dt;
    p.spr.position.y += p.vy * dt;
    p.spr.position.z += p.vz * dt;
    p.spr.material.rotation += dt * 0.45;
    p.spr.scale.setScalar(p.baseScale * (1 + t * 2.4));
    p.spr.material.opacity = Math.max(0, (1 - t) * 0.38);
  }
}

// =========================================================================
// GPU INSTANCED TITANIUM SPARKS (1 DRAW CALL), AERO WIND RIBBONS & SONIC RING
// =========================================================================

const SPARK_COUNT = 64;
const sparkGeo = new T.BoxGeometry(0.026, 0.026, 0.56);
const sparkMat = new T.MeshBasicMaterial({
  color: new T.Color(2.6, 0.78, 0.06),
  transparent: true,
  opacity: 0.96,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const sparkMesh = new T.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
sparkMesh.frustumCulled = false;
sparkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(sparkMesh);

const sparks = Array.from({ length: SPARK_COUNT }, () => ({
  age: 99,
  life: 0.4,
  x: 0,
  y: -50,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  floorY: 0.04,
}));
let sparkHead = 0;
const sparkDummy = new T.Object3D();
const sparkZeroMat = new T.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < SPARK_COUNT; i++) sparkMesh.setMatrixAt(i, sparkZeroMat);

const impactLight = new T.PointLight(0xff9430, 0, 16);
scene.add(impactLight);
let impactLightDecay = 0;

function spawnSparks(pos, backX, backZ, sideX, sideZ, power = 0.7, count = 6) {
  const n = Math.min(14, Math.max(2, Math.round(count * power)));
  for (let i = 0; i < n; i++) {
    const sp = sparks[sparkHead];
    sparkHead = (sparkHead + 1) % SPARK_COUNT;
    sp.age = 0;
    sp.life = 0.24 + Math.random() * 0.34;
    sp.x = pos.x + (Math.random() - 0.5) * 0.28;
    sp.y = pos.y + (Math.random() - 0.3) * 0.25;
    sp.z = pos.z + (Math.random() - 0.5) * 0.28;
    sp.floorY = Math.max(0.03, pos.y - 0.38);
    const spd = 12 + Math.random() * 18 * power;
    const spread = (Math.random() - 0.5) * 8;
    sp.vx = backX * spd + sideX * (3.5 + Math.random() * 7) + spread * 0.5;
    sp.vy = 2.2 + Math.random() * 5.2 * power;
    sp.vz = backZ * spd + sideZ * (3.5 + Math.random() * 7) + spread * 0.5;
  }
  impactLight.position.set(pos.x, pos.y + 0.35, pos.z);
  impactLightDecay = Math.max(impactLightDecay, Math.min(1, power));
}

function stepSparks(dt) {
  let anyActive = false;
  for (let i = 0; i < SPARK_COUNT; i++) {
    const sp = sparks[i];
    if (sp.age >= sp.life) {
      sparkMesh.setMatrixAt(i, sparkZeroMat);
      continue;
    }
    anyActive = true;
    sp.age += dt;
    sp.vy -= 18 * dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.z += sp.vz * dt;
    if (sp.y < sp.floorY) {
      sp.y = sp.floorY;
      sp.vy = Math.abs(sp.vy) * 0.42;
      sp.vx *= 0.82;
      sp.vz *= 0.82;
    }
    const remain = Math.max(0.05, 1 - sp.age / sp.life);
    sparkDummy.position.set(sp.x, sp.y, sp.z);
    sparkDummy.lookAt(sp.x + sp.vx, sp.y + sp.vy, sp.z + sp.vz);
    sparkDummy.scale.set(remain, remain, remain * (0.8 + Math.hypot(sp.vx, sp.vz) * 0.04));
    sparkDummy.updateMatrix();
    sparkMesh.setMatrixAt(i, sparkDummy.matrix);
  }
  sparkMesh.visible = anyActive;
  if (anyActive) sparkMesh.instanceMatrix.needsUpdate = true;
  if (impactLightDecay > 0.01) {
    impactLightDecay = Math.max(0, impactLightDecay - dt * 6.5);
    impactLight.intensity = impactLightDecay * 9.5;
  } else {
    impactLight.intensity = 0;
  }
}

// High-speed Aero Wind / Slipstream Vortex Streaks (1 draw call)
const AERO_COUNT = 28;
const aeroGeo = new T.BoxGeometry(0.022, 0.022, 2.2);
const aeroMat = new T.MeshBasicMaterial({
  color: 0xdcf4ff,
  transparent: true,
  opacity: 0.28,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const aeroMesh = new T.InstancedMesh(aeroGeo, aeroMat, AERO_COUNT);
aeroMesh.frustumCulled = false;
aeroMesh.visible = false;
scene.add(aeroMesh);
const aeroSeeds = Array.from({ length: AERO_COUNT }, (_, i) => ({
  side: i % 2 === 0 ? -1 : 1,
  lat: 3.1 + (i % 5) * 0.95,
  height: 0.65 + ((i * 37) % 10) * 0.24,
  phase: (i / AERO_COUNT) * 32,
}));
const aeroDummy = new T.Object3D();

// Booster Exhaust Sonic Shock-Ring Pulse
const boostRingMesh = new T.Mesh(
  new T.RingGeometry(0.24, 0.42, 24),
  new T.MeshBasicMaterial({
    color: new T.Color(1.4, 2.2, 2.8),
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
boostRingMesh.visible = false;
scene.add(boostRingMesh);
let boostRingAge = 99;
let prevPlayerBoost = false;

function stepAeroAndRing(dt, player, menu, time) {
  const showAero = !menu && player && (player.v > 82 || player.boost || player.drafting);
  aeroMesh.visible = showAero && graphicsQuality !== "performance";
  if (aeroMesh.visible) {
    const intensity = Math.min(1, Math.max(0, (player.v - 80) / 34) + (player.boost ? 0.5 : player.drafting ? 0.3 : 0));
    aeroMat.opacity = 0.05 + intensity * 0.12;
    aeroMat.color.setHex(player.boost ? 0x7dd3fc : 0xe2f1ff);
    const a = yaw(player.d);
    const slope = Math.atan2(elevAt(player.d + 1.5) - elevAt(player.d - 1.5), 3.0);
    for (let i = 0; i < AERO_COUNT; i++) {
      const sd = aeroSeeds[i];
      const offsetD = ((sd.phase - time * (player.v * 0.65)) % 28 + 28) % 28 - 10;
      const p = point(player.d + offsetD, player.x + sd.side * sd.lat, sd.height);
      aeroDummy.position.copy(p);
      aeroDummy.rotation.set(slope, -a, 0, "YXZ");
      aeroDummy.scale.set(0.55, 0.55, 0.5 + intensity * 0.65);
      aeroDummy.updateMatrix();
      aeroMesh.setMatrixAt(i, aeroDummy.matrix);
    }
    aeroMesh.instanceMatrix.needsUpdate = true;
  }

  if (!menu && player) {
    if (player.boost && !prevPlayerBoost) {
      boostRingAge = 0;
      const bHex = getBooster(player.cfg?.booster || 0).hex;
      boostRingMesh.material.color.set(bHex).multiplyScalar(1.8);
    }
    prevPlayerBoost = !!player.boost;
  } else {
    prevPlayerBoost = false;
  }

  if (boostRingAge < 0.34 && !menu && player) {
    boostRingAge += dt;
    const t = boostRingAge / 0.34;
    boostRingMesh.visible = true;
    boostRingMesh.position.copy(point(player.d - 2.35 - t * 2.2, player.x, 0.65));
    boostRingMesh.rotation.set(0, -yaw(player.d), 0, "YXZ");
    boostRingMesh.scale.setScalar(0.8 + t * 4.6);
    boostRingMesh.material.opacity = Math.max(0, (1 - t) * 0.72);
  } else {
    boostRingMesh.visible = false;
  }
}

// Falling Snowflakes (Frozen Horizon) & Drifting Sakura Petals (Hakone)
const WEATHER_COUNT = 220;
const weatherGeo = new T.BufferGeometry();
const weatherPos = new Float32Array(WEATHER_COUNT * 3);
const weatherVel = new Float32Array(WEATHER_COUNT * 3);
for (let i = 0; i < WEATHER_COUNT; i++) {
  weatherPos[i * 3] = (Math.random() - 0.5) * 65;
  weatherPos[i * 3 + 1] = Math.random() * 26;
  weatherPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
  weatherVel[i * 3] = (Math.random() - 0.5) * 2.4;
  weatherVel[i * 3 + 1] = -(1.4 + Math.random() * 2.8);
  weatherVel[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
}
weatherGeo.setAttribute("position", new T.BufferAttribute(weatherPos, 3));
const weatherMat = new T.PointsMaterial({
  color: 0xffffff,
  map: weatherSpriteTex,
  size: 0.34,
  transparent: true,
  alphaTest: 0.04,
  opacity: 0.88,
  depthWrite: false,
});
const weatherPoints = new T.Points(weatherGeo, weatherMat);
weatherPoints.frustumCulled = false;
weatherPoints.visible = false;
scene.add(weatherPoints);

function stepWeather(dt, anchorPos, season) {
  const w = normalizeWeather(weatherMode);
  const isRain = w === "rain";
  const isSnow = w === "snow" || (season === "winter-snow" && w === "clear");
  const isSakura = season === "sakura-day" && !isRain && !isSnow;
  const lowPower = graphicsQuality === "battery" || graphicsQuality === "performance";
  weatherPoints.visible = (isRain || isSnow || isSakura) && !lowPower;
  if (!weatherPoints.visible) return;
  weatherMat.color.setHex(isRain ? 0xcce2f6 : isSakura ? 0xffc6d4 : 0xf4f9ff);
  weatherMat.size = isRain ? 0.24 : isSakura ? 0.34 : 0.3;
  weatherMat.opacity = isRain ? 0.65 : 0.88;
  const speedY = isRain ? 7.8 : isSakura ? 0.55 : 1.25;
  const speedXZ = isRain ? 0.5 : isSakura ? 0.65 : 1.1;
  for (let i = 0; i < WEATHER_COUNT; i++) {
    const ix = i * 3;
    weatherPos[ix] += weatherVel[ix] * dt * speedXZ;
    weatherPos[ix + 1] += weatherVel[ix + 1] * dt * speedY;
    weatherPos[ix + 2] += weatherVel[ix + 2] * dt * speedXZ;
    if (weatherPos[ix + 1] < anchorPos.y + 0.2) weatherPos[ix + 1] = anchorPos.y + 22 + Math.random() * 4;
    if (weatherPos[ix] - anchorPos.x > 34) weatherPos[ix] -= 68;
    if (weatherPos[ix] - anchorPos.x < -34) weatherPos[ix] += 68;
    if (weatherPos[ix + 2] - anchorPos.z > 34) weatherPos[ix + 2] -= 68;
    if (weatherPos[ix + 2] - anchorPos.z < -34) weatherPos[ix + 2] += 68;
  }
  weatherGeo.attributes.position.needsUpdate = true;
}

function attachPaddockVehicles() {
  if (!trackGroup || !paddockSpots.length) return;
  for (const spot of paddockSpots) {
    if (spot.attached) continue;
    const tpl = spot.kind === "truck" ? safetyTruckTemplate : trafficSedanTemplate;
    if (!tpl) continue;
    spot.attached = true;
    const obj = tpl.clone(true);
    obj.traverse((ch) => {
      ch.userData.sharedTemplate = true;
    });
    obj.position.copy(spot.pos);
    obj.rotation.y = spot.rotY;
    trackGroup.add(obj);
  }
}

export function setBrakingLineVisible(visible) {
  brakingLineEnabled = !!visible;
  if (brakingLineMesh) brakingLineMesh.visible = brakingLineEnabled;
}

export function setGraphicsQuality(quality = "ultra") {
  const mapOld = { battery: "performance" };
  const norm = mapOld[quality] || quality;
  graphicsQuality = ["performance", "low", "medium", "high", "ultra", "cinematic", "auto"].includes(norm)
    ? norm
    : "ultra";
  const eff = graphicsQuality === "auto" ? detectAutoGraphicsQuality() : graphicsQuality;
  const tiers = {
    performance: { shadows: false, map: 512, frustum: 42, soft: false, canopyShadows: false },
    low: { shadows: true, map: 512, frustum: 42, soft: false, canopyShadows: false },
    medium: { shadows: true, map: 1024, frustum: 38, soft: false, canopyShadows: false },
    high: { shadows: true, map: 1024, frustum: 36, soft: true, canopyShadows: false },
    ultra: { shadows: true, map: 1536, frustum: 34, soft: true, canopyShadows: true },
    cinematic: { shadows: true, map: 2048, frustum: 30, soft: true, canopyShadows: true },
  };
  const tier = tiers[eff] || tiers.ultra;
  sunLight.castShadow = tier.shadows;
  const wantType = tier.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
  const typeChanged = renderer.shadowMap.type !== wantType;
  if (typeChanged) renderer.shadowMap.type = wantType;
  sunLight.shadow.camera.left = -tier.frustum;
  sunLight.shadow.camera.right = tier.frustum;
  sunLight.shadow.camera.top = tier.frustum;
  sunLight.shadow.camera.bottom = -tier.frustum;
  sunLight.shadow.camera.updateProjectionMatrix();
  if (sunLight.shadow.mapSize.x !== tier.map || typeChanged) {
    sunLight.shadow.mapSize.set(tier.map, tier.map);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  for (let ci = 0; ci < canopyShadowMeshes.length; ci++) {
    canopyShadowMeshes[ci].castShadow = tier.canopyShadows;
  }
  resize();
}

export function setShowroomOrbit(yawRad = 0, pitchRad = 0) {
  showroomOrbitYaw = yawRad;
  showroomOrbitPitch = Math.max(-0.22, Math.min(0.42, pitchRad));
}

export function setGarageFocus(focus = "overview") {
  garageFocus = ["overview", "wheels", "booster", "circuit"].includes(focus) ? focus : "overview";
}

export function triggerBoosterPreview() {
  boosterPreviewUntil = performance.now() + 1800;
}

function applyLightingAndRoadSurface(track) {
  const w = normalizeWeather(weatherMode);
  const isEifel = track.season === "eifel-forest";
  const isSakura = track.season === "sakura-day";
  const isNight = w === "night" || (track.season === "shuto-night" && w === "clear");
  const isWinter = w === "snow" || track.season === "winter-snow";
  const isDay = track.season === "horizon-day";
  const isWet = w === "rain";
  const isFog = w === "fog";
  const isOvercast = w === "overcast" || isWet;
  const isGolden = w === "golden";
  const isSunrise = w === "sunrise";
  const isSunset = w === "sunset";

  const envSeason = isNight
    ? "shuto-night"
    : isGolden || isSunset || isSunrise
      ? "golden-sunset"
      : isWinter
        ? "winter-snow"
        : track.season;
  buildEnvironment(envSeason, isWet || isFog);

  if (isNight) {
    scene.fog = new T.FogExp2(0x0c1422, 0.00084);
    hemiLight.color.setHex(0x94b8e2);
    hemiLight.groundColor.setHex(0x28211b);
    hemiLight.intensity = 1.32;
    sunLight.color.setHex(0xd0e2ff);
    sunLight.intensity = 1.05;
    fillLight.color.setHex(0xffab56);
    fillLight.intensity = 0.96;
    skyUniforms.sunDir.value.set(0.35, 0.34, -0.87).normalize();
    skyUniforms.zenith.value.setHex(0x050a14);
    skyUniforms.midSky.value.setHex(0x101e34);
    skyUniforms.horizon.value.setHex(0x362d26);
    skyUniforms.sunTint.value.setHex(0xc8deff);
    skyUniforms.cloudColor.value.setHex(0x2c3b52);
    skyUniforms.sunPower.value = 0.4;
    skyUniforms.cloudPower.value = 0.28;
    renderer.toneMappingExposure = 1.14;
  } else if (isFog) {
    scene.fog = new T.FogExp2(0xc4d0dc, 0.0021);
    hemiLight.color.setHex(0xe2ebf2);
    hemiLight.groundColor.setHex(0x525c64);
    hemiLight.intensity = 1.65;
    sunLight.color.setHex(0xf2f6fa);
    sunLight.intensity = 1.25;
    fillLight.color.setHex(0xb8c8d8);
    fillLight.intensity = 1.0;
    skyUniforms.sunDir.value.set(0.42, 0.38, -0.82).normalize();
    skyUniforms.zenith.value.setHex(0x7c8fa0);
    skyUniforms.midSky.value.setHex(0xb2c1ce);
    skyUniforms.horizon.value.setHex(0xd4dfe8);
    skyUniforms.sunTint.value.setHex(0xedf4fa);
    skyUniforms.cloudColor.value.setHex(0xdde6ee);
    skyUniforms.sunPower.value = 0.18;
    skyUniforms.cloudPower.value = 0.95;
    renderer.toneMappingExposure = 0.98;
  } else if (isSunrise) {
    scene.fog = new T.FogExp2(0xdca898, 0.00046);
    hemiLight.color.setHex(0xffe0cf);
    hemiLight.groundColor.setHex(0x3b3540);
    hemiLight.intensity = 1.32;
    sunLight.color.setHex(0xffb48a);
    sunLight.intensity = 2.25;
    fillLight.color.setHex(0x9abce8);
    fillLight.intensity = 0.9;
    skyUniforms.sunDir.value.set(-0.62, 0.16, -0.76).normalize();
    skyUniforms.zenith.value.setHex(0x1f3a66);
    skyUniforms.midSky.value.setHex(0x8a7496);
    skyUniforms.horizon.value.setHex(0xffb388);
    skyUniforms.sunTint.value.setHex(0xffd2a6);
    skyUniforms.cloudColor.value.setHex(0xffd8c2);
    skyUniforms.sunPower.value = 1.05;
    skyUniforms.cloudPower.value = 0.56;
    renderer.toneMappingExposure = 1.02;
  } else if (isGolden || isSunset) {
    scene.fog = new T.FogExp2(isSunset ? 0xb4725a : 0xd2a274, 0.00044);
    hemiLight.color.setHex(0xffe4be);
    hemiLight.groundColor.setHex(0x3d383c);
    hemiLight.intensity = 1.3;
    sunLight.color.setHex(isSunset ? 0xff985a : 0xffcb82);
    sunLight.intensity = 2.38;
    fillLight.color.setHex(0x88b4e6);
    fillLight.intensity = 0.86;
    skyUniforms.sunDir.value.set(0.62, isSunset ? 0.14 : 0.24, -0.76).normalize();
    skyUniforms.zenith.value.setHex(isSunset ? 0x162b4f : 0x1d426e);
    skyUniforms.midSky.value.setHex(isSunset ? 0x6f5b72 : 0x6888a8);
    skyUniforms.horizon.value.setHex(isSunset ? 0xff8b55 : 0xf4b672);
    skyUniforms.sunTint.value.setHex(0xffd699);
    skyUniforms.cloudColor.value.setHex(0xffe0b8);
    skyUniforms.sunPower.value = 1.08;
    skyUniforms.cloudPower.value = 0.52;
    renderer.toneMappingExposure = 1.01;
  } else if (isOvercast) {
    // Soft luminous post-rain overcast lighting
    scene.fog = new T.FogExp2(isWinter ? 0xd2e1ee : 0xb8c8d6, 0.00048);
    hemiLight.color.setHex(0xd8e5f2);
    hemiLight.groundColor.setHex(0x3c454a);
    hemiLight.intensity = 1.62;
    sunLight.color.setHex(0xedf4ff);
    sunLight.intensity = 1.75;
    fillLight.color.setHex(0x9ab8d4);
    fillLight.intensity = 1.05;
    skyUniforms.sunDir.value.set(0.45, 0.48, -0.75).normalize();
    skyUniforms.zenith.value.setHex(0x4b6378);
    skyUniforms.midSky.value.setHex(0x8fa6ba);
    skyUniforms.horizon.value.setHex(0xcfdbe6);
    skyUniforms.sunTint.value.setHex(0xe8f0f8);
    skyUniforms.cloudColor.value.setHex(0xdfe8f0);
    skyUniforms.sunPower.value = 0.32;
    skyUniforms.cloudPower.value = 0.92;
    renderer.toneMappingExposure = 1.02;
  } else if (track.season === "desert-canyon") {
    scene.fog = new T.FogExp2(0xe2b88d, 0.00032);
    hemiLight.color.setHex(0xfff1dc);
    hemiLight.groundColor.setHex(0x7c4a2e);
    hemiLight.intensity = 1.46;
    sunLight.color.setHex(0xffe7bd);
    sunLight.intensity = 2.65;
    fillLight.color.setHex(0x9bc4e8);
    fillLight.intensity = 0.85;
    skyUniforms.sunDir.value.set(0.58, 0.42, -0.69).normalize();
    skyUniforms.zenith.value.setHex(0x1f528c);
    skyUniforms.midSky.value.setHex(0x78a8cc);
    skyUniforms.horizon.value.setHex(0xf4cfa0);
    skyUniforms.sunTint.value.setHex(0xffe7b3);
    skyUniforms.cloudColor.value.setHex(0xfff2e0);
    skyUniforms.sunPower.value = 1.0;
    skyUniforms.cloudPower.value = 0.36;
    renderer.toneMappingExposure = 1.02;
  } else if (isEifel) {
    scene.fog = new T.FogExp2(0xc4d8e8, 0.00028);
    hemiLight.color.setHex(0xe6f2ff);
    hemiLight.groundColor.setHex(0x3d4f38);
    hemiLight.intensity = 1.44;
    sunLight.color.setHex(0xfff3db);
    sunLight.intensity = 2.5;
    fillLight.color.setHex(0x9cc7f2);
    fillLight.intensity = 0.9;
    skyUniforms.sunDir.value.set(0.52, 0.46, -0.72).normalize();
    skyUniforms.zenith.value.setHex(0x1b4e8d);
    skyUniforms.midSky.value.setHex(0x639fd4);
    skyUniforms.horizon.value.setHex(0xdbe9f5);
    skyUniforms.sunTint.value.setHex(0xfff2d2);
    skyUniforms.cloudColor.value.setHex(0xf8fafc);
    skyUniforms.sunPower.value = 0.94;
    skyUniforms.cloudPower.value = 0.72;
    renderer.toneMappingExposure = 1.04;
  } else if (isSakura) {
    scene.fog = new T.FogExp2(0xd8e6f4, 0.00028);
    hemiLight.color.setHex(0xedf5ff);
    hemiLight.groundColor.setHex(0x4b5941);
    hemiLight.intensity = 1.44;
    sunLight.color.setHex(0xfff1d6);
    sunLight.intensity = 2.52;
    fillLight.color.setHex(0xa8d1fc);
    fillLight.intensity = 0.92;
    skyUniforms.sunDir.value.set(0.5, 0.46, -0.73).normalize();
    skyUniforms.zenith.value.setHex(0x185094);
    skyUniforms.midSky.value.setHex(0x63a6e0);
    skyUniforms.horizon.value.setHex(0xf2e8ec);
    skyUniforms.sunTint.value.setHex(0xfff1cc);
    skyUniforms.cloudColor.value.setHex(0xffffff);
    skyUniforms.sunPower.value = 0.95;
    skyUniforms.cloudPower.value = 0.68;
    renderer.toneMappingExposure = 1.04;
  } else if (isWinter) {
    scene.fog = new T.FogExp2(0xdcebf8, 0.00034);
    hemiLight.color.setHex(0xe8f4ff);
    hemiLight.groundColor.setHex(0x99b3cc);
    hemiLight.intensity = 1.48;
    sunLight.color.setHex(0xfff4e0);
    sunLight.intensity = 2.35;
    fillLight.color.setHex(0x9ec5eb);
    fillLight.intensity = 0.92;
    skyUniforms.sunDir.value.set(0.48, 0.34, -0.81).normalize();
    skyUniforms.zenith.value.setHex(0x1f4b7e);
    skyUniforms.midSky.value.setHex(0x7aa9d6);
    skyUniforms.horizon.value.setHex(0xeaf5ff);
    skyUniforms.sunTint.value.setHex(0xfff0d4);
    skyUniforms.cloudColor.value.setHex(0xffffff);
    skyUniforms.sunPower.value = 0.92;
    skyUniforms.cloudPower.value = 0.62;
    renderer.toneMappingExposure = 1.0;
  } else if (isDay) {
    scene.fog = new T.FogExp2(0xc8dff2, 0.0003);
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
  } else {
    scene.fog = new T.FogExp2(0x9e826c, 0.00042);
    hemiLight.color.setHex(0xffe7c9);
    hemiLight.groundColor.setHex(0x3a4350);
    hemiLight.intensity = 1.26;
    sunLight.color.setHex(0xffc98a);
    sunLight.intensity = 2.25;
    fillLight.color.setHex(0x82b0e0);
    fillLight.intensity = 0.85;
    skyUniforms.sunDir.value.set(0.56, 0.25, -0.79).normalize();
    skyUniforms.zenith.value.setHex(0x1a3b61);
    skyUniforms.midSky.value.setHex(0x5b7ea0);
    skyUniforms.horizon.value.setHex(0xeaa465);
    skyUniforms.sunTint.value.setHex(0xffdf9e);
    skyUniforms.cloudColor.value.setHex(0xffe4c4);
    skyUniforms.sunPower.value = 1.0;
    skyUniforms.cloudPower.value = 0.5;
    renderer.toneMappingExposure = 0.99;
  }

  if (bloomPass && !studioStageActive) {
    if (isNight) {
      bloomPass.threshold = 1.65;
      bloomPass.strength = 0.11;
      bloomPass.radius = 0.22;
    } else {
      bloomPass.threshold = 3.25;
      bloomPass.strength = 0.04;
      bloomPass.radius = 0.16;
    }
  }

  if (roadMeshRef) {
    const roadTex =
      isWet || isNight
        ? asphaltWet
        : isWinter
          ? asphaltWinter
          : track.season === "sakura-day"
            ? asphaltSakura
            : asphaltDry;
    const roadMat = roadMeshRef.material;
    if (roadMat) {
      roadMat.map = roadTex.map;
      roadMat.roughnessMap = roadTex.roughnessMap;
      roadMat.normalMap = roadTex.normalMap;
      roadMat.normalScale.set(0.34, 0.34);
      roadMat.roughness = isWet ? 0.38 : isNight ? 0.56 : isWinter ? 0.80 : 0.80;
      roadMat.metalness = isWet ? 0.24 : isNight ? 0.14 : 0.04;
      roadMat.envMapIntensity = isWet ? 1.42 : isNight ? 1.08 : 0.58;
      roadMat.needsUpdate = true;
    }
    for (const pm of plazaMeshRefs) {
      const mat = pm?.material;
      if (!mat) continue;
      mat.roughness = isWet ? 0.40 : isNight ? 0.54 : isWinter ? 0.84 : 0.88;
      mat.metalness = isWet ? 0.22 : isNight ? 0.14 : 0.05;
      mat.envMapIntensity = isWet ? 1.36 : isNight ? 1.04 : 0.54;
      mat.color.setHex(isWinter ? 0x606b78 : isWet ? 0x262b34 : 0x343a44);
      mat.needsUpdate = true;
    }
  }
}

export function setWeather(nextWeather = "clear") {
  const valid = normalizeWeather(nextWeather);
  if (weatherMode === valid) return;
  weatherMode = valid;
  if (currentTrackId && !studioStageActive) applyLightingAndRoadSurface(getTrack(currentTrackId));
}

function buildTokyoTower(pos) {
  const g = new T.Group();
  g.position.copy(pos);
  const redMat = new T.MeshStandardMaterial({
    color: 0xe63329,
    emissive: 0xff3b2f,
    emissiveIntensity: 0.72,
    roughness: 0.4,
    metalness: 0.5,
  });
  const whiteMat = new T.MeshStandardMaterial({
    color: 0xf4f1ea,
    emissive: 0xffdfba,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.4,
  });
  const deckGlow = new T.MeshBasicMaterial({ color: new T.Color(2.0, 1.5, 0.8) });

  const tiers = [
    [0, 56, 36, 17, redMat],
    [56, 98, 17, 11, whiteMat],
    [98, 146, 11, 6.8, redMat],
    [146, 188, 6.8, 3.8, whiteMat],
    [188, 224, 3.8, 1.4, redMat],
    [224, 256, 1.4, 0.4, whiteMat],
  ];
  for (const [y0, y1, r0, r1, mat] of tiers) {
    const h = y1 - y0;
    const mesh = new T.Mesh(new T.CylinderGeometry(r1, r0, h, 4, 1, true), mat);
    mesh.position.y = y0 + h * 0.5;
    mesh.rotation.y = Math.PI / 4;
    g.add(mesh);
  }
  const mainDeck = new T.Mesh(new T.BoxGeometry(20, 12, 20), deckGlow);
  mainDeck.position.y = 104;
  g.add(mainDeck);
  const topDeck = new T.Mesh(new T.BoxGeometry(10, 7, 10), deckGlow);
  topDeck.position.y = 186;
  g.add(topDeck);
  return g;
}

function buildPagodaLandmark(basePos) {
  // Iconic 5-tier Vermilion Japanese Pagoda overlooking Sakura Summit valley
  const g = new T.Group();
  g.position.copy(basePos);
  const redCol = new T.MeshStandardMaterial({ color: 0xc8241b, roughness: 0.48, metalness: 0.1 });
  const plaster = new T.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.72, metalness: 0.04 });
  const roofSlate = new T.MeshStandardMaterial({ color: 0x202730, roughness: 0.52, metalness: 0.22 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.24, metalness: 0.88 });
  const lanternGlow = new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.55, 0.7) });

  // Stone terraced foundation
  const base = new T.Mesh(new T.BoxGeometry(14.5, 3.2, 14.5), new T.MeshStandardMaterial({ map: rockTex, color: 0x6b7078, roughness: 0.9 }));
  base.position.y = 1.6;
  g.add(base);

  let yCur = 3.2;
  for (let tier = 0; tier < 5; tier++) {
    const coreW = 9.4 - tier * 1.15;
    const h = 4.2 - tier * 0.22;
    const core = new T.Mesh(new T.BoxGeometry(coreW, h, coreW), tier === 0 ? redCol : plaster);
    core.position.y = yCur + h * 0.5;
    core.castShadow = true;
    g.add(core);

    // Corner vermilion pillars + warm glowing shoji panels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new T.Mesh(new T.BoxGeometry(0.42, h + 0.1, 0.42), redCol);
        col.position.set(sx * (coreW * 0.5 + 0.05), yCur + h * 0.5, sz * (coreW * 0.5 + 0.05));
        g.add(col);
      }
    }
    const win = new T.Mesh(new T.BoxGeometry(coreW * 0.55, h * 0.45, coreW + 0.12), lanternGlow);
    win.position.y = yCur + h * 0.5;
    g.add(win);

    // Swept overhanging eaves roof
    const eaveW = coreW + 4.4 - tier * 0.32;
    const roof = new T.Mesh(new T.CylinderGeometry(coreW * 0.58, eaveW * 0.72, 1.35, 4), roofSlate);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = yCur + h + 0.45;
    roof.castShadow = true;
    g.add(roof);
    const eaveTrim = new T.Mesh(new T.BoxGeometry(eaveW, 0.24, eaveW), redCol);
    eaveTrim.position.y = yCur + h - 0.18;
    g.add(eaveTrim);
    yCur += h + 0.9;
  }
  // Golden Sorin spire finial
  const spire = new T.Mesh(new T.CylinderGeometry(0.08, 0.24, 6.2, 8), goldMat);
  spire.position.y = yCur + 3.0;
  g.add(spire);
  return g;
}

function buildLighthouseLandmark(basePos) {
  // Coastal Pacific Run striped limestone lighthouse + glowing beacon
  const g = new T.Group();
  g.position.copy(basePos);
  const whiteM = new T.MeshStandardMaterial({ color: 0xf1f0eb, roughness: 0.72 });
  const redM = new T.MeshStandardMaterial({ color: 0xc8241b, roughness: 0.58 });
  for (let i = 0; i < 4; i++) {
    const seg = new T.Mesh(new T.CylinderGeometry(3.2 - i * 0.35, 3.6 - i * 0.35, 6.5, 16), i % 2 === 0 ? whiteM : redM);
    seg.position.y = 3.25 + i * 6.5;
    seg.castShadow = true;
    g.add(seg);
  }
  const lantern = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 3.2, 12), new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.2, 1.6) }));
  lantern.position.y = 27.6;
  g.add(lantern);
  const cap = new T.Mesh(new T.ConeGeometry(2.3, 2.4, 12), redM);
  cap.position.y = 30.4;
  g.add(cap);
  return g;
}

function disposeNodeResources(obj) {
  if (obj.userData?.sharedTemplate) return;
  if (
    obj.geometry &&
    !obj.geometry.userData?.sharedCachedGeo &&
    !sharedStaticGeos.has(obj.geometry) &&
    obj.geometry !== sharedArrowGeo
  ) {
    obj.geometry.dispose?.();
  }
  if (obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !m.userData?.sharedCachedMat) m.dispose?.();
    }
  }
}

function disposeChildren(holder) {
  if (!holder) return;
  for (const child of [...holder.children]) {
    child.traverse(disposeNodeResources);
  }
  holder.clear();
}

function disposeGroup(group) {
  if (!group) return;
  scene.remove(group);
  group.traverse(disposeNodeResources);
}

export function setTrack(trackId = "nurburgring") {
  const track = getTrack(trackId);
  if (currentTrackId === track.id && trackGroup) return;
  currentTrackId = track.id;
  trackLength = track.length;

  const isEifel = track.season === "eifel-forest";
  const isSakura = track.season === "sakura-day";
  const isNight = track.season === "shuto-night";
  const isWinter = track.season === "winter-snow";
  const isDay = track.season === "horizon-day";
  const isDesert = track.season === "desert-canyon";
  const isSunset = track.season === "golden-sunset";

  clearSkidMarks();
  disposeGroup(trackGroup);
  trackGroup = new T.Group();
  trackGroup.visible = !studioStageActive;
  scene.add(trackGroup);
  roadMeshRef = null;
  plazaMeshRefs = [];
  brakingLineMesh = null;
  festivalFlags = [];
  breakawayProps = new Map();
  canopyShadowMeshes = [];
  startLightMeshes = [];
  paddockSpots = [];
  chunkGroups = Array.from({ length: WORLD_CHUNKS }, () => {
    const cg = new T.Group();
    trackGroup.add(cg);
    return cg;
  });
  chunkLoaded = Array(WORLD_CHUNKS).fill(false);
  pendingChunkQueue = [];
  chunkBuilderFn = null;

  // Unify 100% of world geometry directly with race.js's compiled 2D Catmull-Rom road network!
  const net = compileTrackNetwork(track);
  activeTrackNet = net;
  trackLength = net.length;
  path = [];
  angle = [];
  elevArr = [];
  bankArr = [];
  roadHalfArr = [];
  for (let i = 0; i <= trackLength; i++) {
    path.push(V(net.ptsX[i], 0, net.ptsZ[i]));
    angle.push(net.yaws[i]);
    elevArr.push(net.elevs[i]);
    bankArr.push(net.banks[i]);
    roadHalfArr.push(net.roadHalfs[i]);
  }
  const minX = net.minX;
  const maxX = net.maxX;
  const minZ = net.minZ;
  const maxZ = net.maxZ;
  buildSpatialGrid();

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  let rMax = 0;
  for (let i = 0; i < trackLength; i += 4) {
    const d = Math.hypot(path[i].x - cx, path[i].z - cz);
    if (d > rMax) rMax = d;
  }

  const rHalf = track.roadHalf;
  const wHalf = track.wallHalf;
  let seed =
    track.id === "nurburgring"
      ? 929
      : track.id === "hakone"
        ? 809
        : track.id === "derwent"
          ? 509
          : track.id === "frozen"
            ? 733
            : track.id === "desert"
              ? 617
              : track.id === "bayside"
                ? 311
                : 137;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // 1. SCULPTED 3D ELEVATION-BLENDED HEIGHTMAP TERRAIN (Coupled to off-road driving physics & flush Drift Plazas!)
  const fujiX = isSakura ? path[0].x + 95 : cx + rMax + 340;
  const fujiZ = isSakura ? path[0].z - 1060 : cz - rMax - 380;
  activeTrackTerrainParams = {
    trackId: track.id,
    cx,
    cz,
    rMax,
    minX,
    wHalf,
    seed,
    isNight,
    isWinter,
    isSakura,
    isEifel,
    isDesert,
    fujiX,
    fujiZ,
    plazas: net.plazas || [],
  };
  {
    const tSize = 3000;
    const segs = 192;
    const tGeo = new T.PlaneGeometry(tSize, tSize, segs, segs);
    tGeo.rotateX(-Math.PI / 2);
    const posAttr = tGeo.attributes.position;
    const vCount = posAttr.count;
    const heights = new Float32Array(vCount);

    for (let i = 0; i < vCount; i++) {
      const wx = posAttr.getX(i) + cx;
      const wz = posAttr.getZ(i) + cz;
      const wy = evalTerrainHeight(wx, wz);
      posAttr.setX(i, wx);
      posAttr.setZ(i, wz);
      posAttr.setY(i, wy);
      heights[i] = wy;
    }
    activeTerrainGrid = {
      heights,
      segs,
      tSize,
      minX: cx - tSize * 0.5,
      minZ: cz - tSize * 0.5,
    };

    tGeo.computeVertexNormals();
    const normAttr = tGeo.attributes.normal;
    const colors = new Float32Array(vCount * 3);
    const cLow = new T.Color(
      isWinter
        ? 0xe5eff8
        : isDesert
          ? 0xd6a674
          : isNight
            ? 0x1d232d
            : isEifel
              ? 0x3b5c31
              : isSakura
                ? 0x51703e
                : isDay
                  ? 0x4d6639
                  : 0x56614d,
    );
    const cMid = new T.Color(
      isWinter
        ? 0xd0e2f2
        : isDesert
          ? 0xb5643c
          : isNight
            ? 0x262e3c
            : isEifel
              ? 0x2e4a28
              : isSakura
                ? 0x2f4d2e
                : isDay
                  ? 0x6f6845
                  : 0x676554,
    );
    const cRock = new T.Color(
      isWinter ? 0x667486 : isDesert ? 0x7a3b24 : isNight ? 0x1c2430 : isSakura ? 0x5a5550 : 0x525962,
    );
    const cSnow = new T.Color(0xf4f9ff);
    const tmpC = new T.Color();
    const strataC = new T.Color();

    for (let i = 0; i < vCount; i++) {
      const y = posAttr.getY(i);
      const ny = normAttr.getY(i);
      const altT = smoothstep(5, 65, y);
      tmpC.copy(cLow).lerp(cMid, altT);
      const rockT = smoothstep(0.88, isSakura ? 0.58 : 0.62, ny);
      if (isSakura && rockT > 0.01) {
        const strata = 0.9 + 0.1 * Math.sin(y * 0.55);
        strataC.copy(cRock).multiplyScalar(strata);
        tmpC.lerp(strataC, rockT * 0.86);
      } else {
        tmpC.lerp(cRock, rockT * (isNight ? 0.45 : 0.84));
      }

      if (isWinter) {
        tmpC.lerp(cSnow, smoothstep(0.55, 0.86, ny) * 0.85);
      } else if (isSakura && y > 108) {
        tmpC.lerp(cSnow, smoothstep(108, 162, y));
      } else if (isDay && y > 125) {
        tmpC.lerp(cRock, smoothstep(125, 165, y) * 0.55);
      }
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }
    tGeo.setAttribute("color", new T.BufferAttribute(colors, 3));

    const terrainMesh = new T.Mesh(
      tGeo,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: terrainDetailTex,
        roughness: isWinter ? 0.74 : isDesert ? 0.94 : 0.92,
        metalness: 0.04,
      }),
    );
    terrainMesh.receiveShadow = true;
    trackGroup.add(terrainMesh);
  }

  // Coastal Ocean / Glacial Lake / Valley River Water Bodies
  if (!isNight && !isEifel && !isDesert) {
    const waterMesh = new T.Mesh(
      new T.PlaneGeometry(2400, 4800),
      new T.MeshStandardMaterial({
        color: isWinter ? 0x9ec5e6 : isSakura ? 0x266c96 : isSunset ? 0x1d4d6e : isDay ? 0x26648e : 0x1b4c6e,
        roughness: 0.18,
        metalness: 0.56,
        envMapIntensity: 1.15,
      }),
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(minX - 1340, isSunset ? -8.5 : -14, cz);
    trackGroup.add(waterMesh);
    if (isSunset) {
      // Golden Pacific ocean horizon visible along the seaward coastal cliffs!
      const coastalBay = new T.Mesh(
        new T.PlaneGeometry(2200, 4200),
        new T.MeshStandardMaterial({
          color: 0x1b5274,
          roughness: 0.16,
          metalness: 0.62,
          envMapIntensity: 1.25,
        }),
      );
      coastalBay.rotation.x = -Math.PI / 2;
      coastalBay.position.set(minX - 1155, -7.8, cz - 120);
      trackGroup.add(coastalBay);
    }
  }

  // 2. VARIABLE-WIDTH BANKED & ELEVATED MICRO-AGGREGATE ASPHALT ROAD MESH + MACRO ANTI-TILING WEAR
  const isWetNow = weatherMode === "rain" || weatherMode === "wet";
  const roadTex = isWetNow || isNight ? asphaltWet : isWinter ? asphaltWinter : isSakura ? asphaltSakura : asphaltDry;
  function applyAsphaltMacroBreakup(mat) {
    mat.customProgramCacheKey = () => "topracing_asphalt_v5_macro";
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRoadWPos;")
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvRoadWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRoadWPos;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float wMacro = sin(vRoadWPos.x * 0.047 + sin(vRoadWPos.z * 0.031)) * cos(vRoadWPos.z * 0.053 - vRoadWPos.x * 0.023);
          float wMicro = sin(vRoadWPos.x * 0.37) * cos(vRoadWPos.z * 0.41);
          diffuseColor.rgb *= (0.955 + 0.065 * wMacro + 0.022 * wMicro);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          float rPatch = 0.5 + 0.5 * sin(vRoadWPos.x * 0.075 + vRoadWPos.z * 0.062) * cos(vRoadWPos.z * 0.09 - vRoadWPos.x * 0.05);
          roughnessFactor = clamp(roughnessFactor * (0.86 + 0.24 * rPatch), 0.14, 0.98);`,
        );
    };
  }
  {
    // 7-Vertex Crowned 3D Motorsport Road + Paved Shoulder Apron (realistic camber, specular roll-off & shoulder blend!)
    const pos = [];
    const uv = [];
    const col = [];
    const idx = [];
    const cols = 7;
    const cAsph = new T.Color(0xffffff);
    const cApron = new T.Color(
      isWinter ? 0xd0dfee : isDesert ? 0xcda47a : isNight ? 0x5c6676 : isEifel ? 0x7b8075 : 0x84877d,
    );
    for (let i = 0; i <= trackLength; i++) {
      const rh = roadHalfArr[i] || rHalf;
      const thL = !!inPlazaThroat(track, i, -1);
      const thR = !!inPlazaThroat(track, i, 1);
      const xs = [-rh - 1.35, -rh - 0.12, -rh * 0.48, 0, rh * 0.48, rh + 0.12, rh + 1.35];
      const ys = [thL ? -0.022 : -0.048, -0.004, 0.022, 0.034, 0.022, -0.004, thR ? -0.022 : -0.048];
      const us = [-0.08, 0.0, 0.26, 0.5, 0.74, 1.0, 1.08];
      const vCoord = i / 10;
      const row = i * cols;
      for (let j = 0; j < cols; j++) {
        const pt = point(i, xs[j], ys[j]);
        pos.push(pt.x, pt.y, pt.z);
        uv.push(us[j], vCoord);
        const cV = j === 0 || j === cols - 1 ? cApron : cAsph;
        col.push(cV.r, cV.g, cV.b);
      }
      if (i < trackLength) {
        for (let j = 0; j < cols - 1; j++) {
          const a = row + j;
          const b = a + 1;
          const c = row + cols + j;
          const d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const roadMat = new T.MeshStandardMaterial({
      vertexColors: true,
      map: roadTex.map,
      roughnessMap: roadTex.roughnessMap,
      normalMap: roadTex.normalMap,
      normalScale: new T.Vector2(0.34, 0.34),
      roughness: isWetNow ? 0.38 : isNight ? 0.56 : isWinter ? 0.80 : 0.80,
      metalness: isWetNow ? 0.24 : isNight ? 0.14 : 0.04,
      envMapIntensity: isWetNow ? 1.42 : isNight ? 1.08 : 0.58,
    });
    applyAsphaltMacroBreakup(roadMat);
    roadMeshRef = new T.Mesh(geo, roadMat);
    roadMeshRef.receiveShadow = true;
    trackGroup.add(roadMeshRef);
  }

  // Clean seamless aggregate tarmac texture for Open Asphalt Drift Plazas (cached once — ZERO texture leak!)
  if (!window.__TR_PLAZA_TEX__) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#484e58";
    ctx.fillRect(0, 0, 512, 512);
    let ps = 48271;
    const pr = () => (ps = (ps * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 18000; i++) {
      const x = pr() * 512;
      const y = pr() * 512;
      const v = 54 + Math.floor(pr() * 44);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = "rgba(22, 25, 30, 0.34)";
    ctx.lineWidth = 1.5;
    for (let g = 128; g < 512; g += 128) {
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    window.__TR_PLAZA_TEX__ = tx;
  }
  const plazaTarmacTex = window.__TR_PLAZA_TEX__;

  // CONNECTED OPEN ASPHALT DRIFT PLAZAS / SKIDPADS (Seamless road throats, clean aggregate tarmac & clipping rings!)
  for (const pl of net.plazas || []) {
    const pw = pl.rx * 2 + 8;
    const pz = pl.rz * 2 + 8;
    const pGeo = new T.PlaneGeometry(pw, pz, 8, 8);
    pGeo.rotateX(-Math.PI / 2);
    const uvA = pGeo.attributes.uv;
    for (let u = 0; u < uvA.count; u++) {
      uvA.setXY(u, uvA.getX(u) * (pw / 16), uvA.getY(u) * (pz / 16));
    }
    const pMat = new T.MeshStandardMaterial({
      map: plazaTarmacTex,
      roughnessMap: roadTex.roughnessMap,
      normalMap: roadTex.normalMap,
      normalScale: new T.Vector2(0.14, 0.14),
      color: isWinter ? 0x606b78 : isWetNow ? 0x262b34 : 0x343a44,
      roughness: isWetNow ? 0.40 : isNight ? 0.54 : isWinter ? 0.84 : 0.88,
      metalness: isWetNow ? 0.22 : isNight ? 0.16 : 0.05,
      envMapIntensity: isWetNow ? 1.36 : isNight ? 1.04 : 0.54,
    });
    applyAsphaltMacroBreakup(pMat);
    const pMesh = new T.Mesh(pGeo, pMat);
    pMesh.position.set(pl.cx, pl.elev + 0.016, pl.cz);
    pMesh.rotation.y = -pl.yaw;
    pMesh.receiveShadow = true;
    trackGroup.add(pMesh);
    plazaMeshRefs.push(pMesh);

    // Paint crisp white perimeter boundary + drift clipping target rings directly onto clean tarmac!
    const ringMat = new T.MeshBasicMaterial({ color: 0xe8edf5, transparent: true, opacity: 0.72, depthWrite: false });
    const accentRingMat = new T.MeshBasicMaterial({ color: 0xff4938, transparent: true, opacity: 0.82, depthWrite: false });
    const padGroup = new T.Group();
    padGroup.position.set(pl.cx, pl.elev + 0.042, pl.cz);
    padGroup.rotation.y = -pl.yaw;
    // Outer painted safety boundary box on tarmac
    for (const endZ of [-1, 1]) {
      const stripZ = new T.Mesh(new T.PlaneGeometry(pl.rx * 2 - 2, 0.45), ringMat);
      stripZ.rotation.x = -Math.PI / 2;
      stripZ.position.z = endZ * (pl.rz - 1.2);
      padGroup.add(stripZ);
    }
    const stripOuterX = new T.Mesh(new T.PlaneGeometry(0.45, pl.rz * 2 - 2), ringMat);
    stripOuterX.rotation.x = -Math.PI / 2;
    stripOuterX.position.x = pl.side * (pl.rx - 1.2);
    padGroup.add(stripOuterX);

    if (pl.rx >= 55) {
      // Apex Central Drift Skidpad: twin figure-8 donut target rings + center skidpad bullseye
      for (const rzOff of [-22, 22]) {
        const outerR = new T.Mesh(new T.RingGeometry(19.2, 20.0, 48), ringMat);
        outerR.rotation.x = -Math.PI / 2;
        outerR.position.z = rzOff;
        padGroup.add(outerR);
        const innerR = new T.Mesh(new T.RingGeometry(7.6, 8.2, 36), accentRingMat);
        innerR.rotation.x = -Math.PI / 2;
        innerR.position.z = rzOff;
        padGroup.add(innerR);
      }
    } else {
      const rMid = Math.min(pl.rx, pl.rz) * 0.58;
      const ring = new T.Mesh(new T.RingGeometry(rMid - 0.55, rMid, 40), ringMat);
      ring.rotation.x = -Math.PI / 2;
      padGroup.add(ring);
      const bullseye = new T.Mesh(new T.RingGeometry(4.2, 4.75, 28), accentRingMat);
      bullseye.rotation.x = -Math.PI / 2;
      padGroup.add(bullseye);
    }
    trackGroup.add(padGroup);
  }

  // Wide drivable grass/verge shoulders following elevation & banking smoothly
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

  const shoulderColor = isWinter
    ? "#dbe9f7"
    : isDesert
      ? "#cfa06c"
      : isEifel
        ? "#445f36"
        : isSakura
          ? "#526f41"
          : isDay
            ? "#5b6e42"
            : isNight
              ? "#2a313d"
              : "#616852";
  const vergeColor = isWinter
    ? "#ecf4fc"
    : isDesert
      ? "#b57448"
      : isEifel
        ? "#37552e"
        : isSakura
          ? "#456337"
          : isDay
            ? "#4b6238"
            : isNight
              ? "#222933"
              : "#4f5946";
  // Continuous watertight road-shoulder + drainage ditch + outer terrain skirt (flushed around variable road widths & plazas!)
  function buildEmbankmentSkirt(side) {
    const pos = [];
    const col = [];
    const idx = [];
    const cEdge = new T.Color(isWinter ? "#d4e3f2" : isDesert ? "#cca06e" : isNight ? "#2a313c" : "#62665c");
    const cShoulder = new T.Color(shoulderColor);
    const cVerge = new T.Color(vergeColor);
    const nOff = 5;
    for (let i = 0; i <= trackLength; i += 2) {
      const rh = roadHalfArr[i] || rHalf;
      const wh = Math.max(wHalf, rh + 5.2);
      const offsets = [rh + 1.28, rh + 2.6, wh + 0.5, wh + 7.5, wh + 24.0];
      const inThroat = !!inPlazaThroat(track, i, side);
      const row = (i / 2) * nOff;
      for (let j = 0; j < nOff; j++) {
        const x = side * offsets[j];
        const pGround = j <= 1 ? point(i, x, j === 0 ? -0.048 : -0.085) : pointOnGround(i, x, j === 2 ? -0.10 : -0.04);
        pos.push(pGround.x, inThroat ? pGround.y - 0.18 : pGround.y, pGround.z);
        const cMix = j === 0 ? cEdge : j <= 2 ? cShoulder : cVerge;
        col.push(cMix.r, cMix.g, cMix.b);
      }
      if (i + 2 <= trackLength) {
        for (let j = 0; j < nOff - 1; j++) {
          const a = row + j;
          const b = row + j + 1;
          const c = row + nOff + j;
          const d = row + nOff + j + 1;
          if (side > 0) idx.push(a, b, c, b, d, c);
          else idx.push(a, c, b, b, c, d);
        }
      }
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
        map: terrainDetailTex,
        roughness: isWinter ? 0.72 : 0.94,
        metalness: 0.03,
      }),
    );
    m.receiveShadow = true;
    trackGroup.add(m);
  }
  buildEmbankmentSkirt(-1);
  buildEmbankmentSkirt(1);

  // 3. DYNAMIC RACING / BRAKING LINE (Tilted cleanly on banked road)
  {
    const arrows = [];
    const arrowColors = [];
    const dummyLine = new T.Object3D();
    for (let i = 18; i < trackLength - 10; i += 7) {
      const bNow = track.bend(i);
      const bAhead = Math.max(
        Math.abs(track.bend(i + 26)),
        Math.abs(track.bend(i + 56)),
        Math.abs(track.bend(i + 88)),
      );
      const lineX = Math.max(
        -(rHalf - 1.5),
        Math.min(rHalf - 1.5, -Math.sign(bNow) * Math.min(3.3, Math.abs(bNow) * 1.4)),
      );
      const slope = Math.atan2(elevAt(i + 2) - elevAt(i - 2), 4);
      dummyLine.position.copy(point(i, lineX, 0.048));
      dummyLine.rotation.set(slope, -yaw(i), -bankAt(i), "YXZ");
      dummyLine.scale.set(1.05, 1, 1.3);
      dummyLine.updateMatrix();
      arrows.push(dummyLine.matrix.clone());
      arrowColors.push(
        new T.Color(bAhead > 1.7 ? 0xe63329 : bAhead > 1.34 ? 0xff9e2c : 0x14d8b4),
      );
    }
    brakingLineMesh = new T.InstancedMesh(
      sharedArrowGeo,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.58, depthWrite: false }),
      arrows.length,
    );
    arrows.forEach((mtx, idx) => {
      brakingLineMesh.setMatrixAt(idx, mtx);
      brakingLineMesh.setColorAt(idx, arrowColors[idx]);
    });
    brakingLineMesh.visible = brakingLineEnabled;
    trackGroup.add(brakingLineMesh);
  }

  const pbrBatches = new Map();
  const litBatches = new Map();
  const dummy = new T.Object3D();

  function put(geo, color, pos, w, h, l, a = 0, tilt = 0, lit = false, pitchX = 0) {
    const map = lit ? litBatches : pbrBatches;
    if (!map.has(geo)) map.set(geo, []);
    dummy.position.copy(pos);
    dummy.scale.set(w, h, l);
    dummy.rotation.set(pitchX, -a, tilt, "YXZ");
    dummy.updateMatrix();
    map.get(geo).push([dummy.matrix.clone(), new T.Color(color)]);
  }

  const isNaturalRoad = isEifel || isSakura || isWinter || isDay || isDesert || isSunset;
  const archTex = isEifel
    ? nurbSignTex
    : isNight
      ? tokyoSignTex
      : isDesert
        ? desertSignTex
        : festivalSignTex;

  // 3D BRIDGES, ILLUMINATED TUNNELS, CHECKPOINT GATES & SCENIC VISTAS (1:1 synced with net.sceneryPlan!)
  const plan = net.sceneryPlan;
  const gPos = (wx, wz, yOff = 0) => V(wx, sampleTerrainMeshHeight(wx, wz) + yOff, wz);

  for (const [bStart, bEnd] of track.bridges || []) {
    const bridgeColor = isSakura ? 0xc8241b : isDay ? 0x8f887d : isDesert ? 0x9b5a3c : 0x5c6674;
    for (let d = bStart; d <= bEnd; d += 5) {
      const a = yaw(d);
      const sl = Math.atan2(elevAt(d + 2) - elevAt(d - 2), 4);
      const spanProg = (d - bStart) / Math.max(1, bEnd - bStart);
      const archH = Math.sin(spanProg * Math.PI) * (isSakura ? 11.5 : 7.5);
      const rhB = Math.max(rHalf, roadHalfArr[d % trackLength] || rHalf);
      for (const s of [-1, 1]) {
        put(sharedBox, bridgeColor, point(d, s * (rhB + 1.05), 0.72), 0.56, 1.45, 5.2, a, 0, false, sl);
        if ((d - bStart) % 15 === 0) {
          put(sharedBox, 0x3b434f, point(d, s * (rhB + 1.25), -11.5), 1.35, 24.0, 1.8, a);
        }
        if (archH > 1.2 && (d - bStart) % 10 === 0) {
          put(sharedBox, bridgeColor, point(d, s * (rhB + 1.15), archH * 0.5 + 1.0), 0.36, archH, 0.36, a);
        }
      }
      if (archH > 3.2 && (d - bStart) % 20 === 0) {
        put(sharedBox, bridgeColor, point(d, 0, archH + 1.1), rhB * 2 + 2.7, 0.45, 0.5, a);
      }
    }
  }

  for (const [tStart, tEnd] of track.tunnels || []) {
    const wallCol = isDesert ? 0x7a422b : isWinter ? 0x5b6472 : 0x262d38;
    const stripCol = isNight ? 0x55dfff : isDesert ? 0xffb86c : 0xeaf4ff;
    for (let d = tStart; d <= tEnd; d += 8) {
      const a = yaw(d);
      const sl = Math.atan2(elevAt(d + 2) - elevAt(d - 2), 4);
      const rhT = Math.max(rHalf, roadHalfArr[d % trackLength] || rHalf);
      for (const s of [-1, 1]) {
        put(sharedBox, wallCol, point(d, s * (rhT + 1.75), 3.6), 1.1, 7.6, 8.3, a, 0, false, sl);
        // Chamfered tunnel haunch ribs
        put(sharedBox, wallCol, point(d, s * (rhT + 0.3), 7.25), 3.0, 0.85, 8.3, a, s * 0.42, false, sl);
      }
      put(sharedBox, wallCol, point(d, 0, 7.95), rhT * 2 + 2.2, 0.95, 8.3, a, 0, false, sl);
      if ((d - tStart) % 16 === 0) {
        put(sharedBox, stripCol, point(d, 0, 7.4), 3.2, 0.14, 2.2, a, 0, true, sl);
      }
    }
    // Massive concrete portal lintels at tunnel entry & exit
    for (const dPort of [tStart, tEnd]) {
      const a = yaw(dPort);
      const rhP = Math.max(rHalf, roadHalfArr[dPort % trackLength] || rHalf);
      put(sharedBox, 0x3b424d, point(dPort, 0, 9.2), rhP * 2 + 6.4, 2.2, 1.4, a);
    }
  }

  // Sequential Sector Checkpoint Timing Gantries (1:1 synced with plan.checkpointGantries!)
  for (const cg of plan.checkpointGantries) {
    const dCp = cg.d;
    const a = cg.yaw;
    const rhCp = cg.rh;
    for (const s of [-1, 1]) {
      put(sharedBox, 0x20252f, point(dCp, s * (rhCp + 1.9), 3.8), 0.44, 7.6, 0.44, a);
      put(sharedBox, 0x55dfff, point(dCp, s * (rhCp + 1.65), 3.8), 0.14, 5.4, 0.14, a, 0, true);
    }
    const cpBoard = new T.Mesh(
      new T.BoxGeometry(rhCp * 2 + 4.0, 0.92, 0.42),
      new T.MeshStandardMaterial({ map: checkpointSignTex, roughness: 0.35, metalness: 0.3 }),
    );
    cpBoard.position.copy(point(dCp, 0, 7.25));
    cpBoard.rotation.y = -a;
    trackGroup.add(cpBoard);
  }

  // Scenic Viewpoint Overlook Decks & Horizon Beacons (1:1 synced with plan.vistaDecks!)
  for (const vd of plan.vistaDecks) {
    const vp = gPos(vd.wx, vd.wz, 0);
    put(sharedBox, 0x2b303a, vp.clone().add(V(0, 0.2, 0)), 8.5, 0.4, 6.0, vd.yaw);
    put(sharedBox, 0xff4938, vp.clone().add(V(0, 3.4, 0)), 0.18, 6.2, 0.18, vd.yaw, 0, true);
  }

  // Playable On-Map Drift Zone Entry/Exit Feather Flags (Breakaway 3D Groups!) & Tarmac Chevrons
  const registerBreakaway = (colId, group, wx, wz, baseRotY) => {
    const key = colId >= 0 ? colId : `p_${Math.round(wx)}_${Math.round(wz)}`;
    breakawayProps.set(key, {
      group,
      basePos: group.position.clone(),
      baseRotY,
      wx,
      wz,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      avx: 0,
      avz: 0,
      rx: 0,
      rz: 0,
      timer: 0,
    });
  };
  const poleMatShared = new T.MeshStandardMaterial({ color: 0x262e3a, roughness: 0.45, metalness: 0.55 });
  const signPostGeo = new T.BoxGeometry(0.10, 1.4, 0.10);
  const flagPoleGeo = new T.CylinderGeometry(0.055, 0.065, 6.4, 6);

  for (const df of plan.driftZoneFlags || []) {
    const bp = point(df.d, df.side * (df.rh + 1.55), 0);
    const gProp = new T.Group();
    gProp.position.copy(bp);
    gProp.rotation.y = -df.yaw;
    const pole = new T.Mesh(flagPoleGeo, poleMatShared);
    pole.position.y = 3.2;
    gProp.add(pole);
    const dzFlag = new T.Mesh(
      new T.PlaneGeometry(1.15, 3.2, 1, 4),
      new T.MeshStandardMaterial({
        color: df.isEntry ? 0xff4938 : 0xfacc15,
        emissive: df.isEntry ? 0x66120a : 0x523b04,
        emissiveIntensity: 0.45,
        roughness: 0.45,
        side: T.DoubleSide,
      }),
    );
    dzFlag.position.set(0, 5.1, 0);
    dzFlag.rotation.y = Math.PI / 2;
    dzFlag.userData.phase = df.d * 0.19 + df.side;
    gProp.add(dzFlag);
    trackGroup.add(gProp);
    festivalFlags.push(dzFlag);
    registerBreakaway(df.colId, gProp, df.wx, df.wz, -df.yaw);
  }
  for (const dz of net.driftZones || []) {
    for (const [dGate, isEntry] of [[dz.startD, true], [dz.endD, false]]) {
      const a = yaw(dGate);
      const rh = roadHalfArr[dGate % trackLength] || rHalf;
      // Crisp entry/exit tarmac stripes
      for (let k = -4; k <= 4; k++) {
        put(
          sharedBox,
          isEntry ? 0xff4938 : 0xfacc15,
          point(dGate, k * (rh * 0.21), 0.044),
          1.05,
          0.015,
          1.65,
          a,
          -bankAt(dGate),
          false,
          Math.atan2(elevAt(dGate + 2) - elevAt(dGate - 2), 4),
        );
      }
    }
  }

  // Plaza Perimeter Tire Stacks, Floodlight Masts & Outer Pavilions (1:1 synced with plan!)
  for (const ts of plan.plazaTireStacks) {
    put(sharedCyl, ts.color, V(ts.wx, ts.elev + 0.44, ts.wz), 0.92, 0.88, 0.92, ts.yaw);
  }
  for (const fm of plan.plazaMasts) {
    const mPos = V(fm.wx, fm.elev, fm.wz);
    put(sharedCyl, 0x3b4452, mPos.clone().add(V(0, 7.2, 0)), 0.28, 14.4, 0.28, fm.yaw);
    put(sharedBox, 0xfff4d6, mPos.clone().add(V(0, 14.2, 0)), 2.8, 0.72, 0.55, fm.yaw, 0, true);
  }
  for (const pv of plan.plazaPavilions) {
    const pavPos = V(pv.wx, pv.elev, pv.wz);
    put(sharedBox, isSakura ? 0x5c3c28 : 0x252c38, pavPos.clone().add(V(0, 2.6, 0)), pv.w, pv.h, pv.d, pv.yaw);
    put(sharedBox, isSakura ? 0xc8241b : 0xff4938, pavPos.clone().add(V(0, 5.6, 0)), pv.w + 1.7, 0.7, pv.d + 2.0, pv.yaw);
  }

  // 4. CONTINUOUS SPLINE-EXTRUDED 3D SERRATED FIA KERBS, CURVED W-BEAM/CONCRETE BARRIERS & CAT'S-EYE STUDS
  {
    // 4A. Single Continuous Indexed 3D Bevelled & Serrated FIA Kerb Ribbon (1 draw call, zero hairpin brick gaps!)
    const kPos = [];
    const kUv = [];
    const kCol = [];
    const kIdx = [];
    const cRed = new T.Color(isWinter ? 0x0284c7 : 0xe12d24);
    const cWhite = new T.Color(0xf0efe9);
    const cTmp = new T.Color();
    let kVertBase = 0;

    const emitKerbRun = (s, runStart, runEnd) => {
      const len = runEnd - runStart + 1;
      if (len < 2) return;
      for (let k = 0; k < len; k++) {
        const i = runStart + k;
        const dm = i % trackLength;
        const rh = roadHalfArr[dm] || rHalf;
        const bAbs = Math.abs(track.bend(dm));
        const endTaper = k === 0 || k === len - 1 ? 0.12 : 1.0;
        const serrate = k % 2 === 0 ? 0.012 : -0.006;
        const isRed = Math.floor(i / 2) % 2 === 0;
        const scuff = bAbs > 1.38 ? 0.80 : 0.94;
        const offs = [rh - 0.04, rh + 0.28, rh + 0.98, rh + 1.16];
        const ys = [0.004, (0.062 + serrate) * endTaper, (0.066 + serrate * 0.5) * endTaper, -0.044];
        const order = s > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
        for (let m = 0; m < 4; m++) {
          const oi = order[m];
          const p = point(dm, s * offs[oi], ys[oi]);
          kPos.push(p.x, p.y, p.z);
          kUv.push(oi / 3, k * 0.5);
          cTmp.copy(isRed ? cRed : cWhite);
          if (oi <= 1) cTmp.multiplyScalar(scuff);
          else if (oi === 3) cTmp.multiplyScalar(0.72);
          kCol.push(cTmp.r, cTmp.g, cTmp.b);
        }
        if (k < len - 1) {
          const r0 = kVertBase + k * 4;
          const r1 = r0 + 4;
          for (let j = 0; j < 3; j++) {
            kIdx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
          }
        }
      }
      kVertBase += len * 4;
    };

    for (const s of [-1, 1]) {
      let inRun = false;
      let runStart = 0;
      for (let i = 0; i <= trackLength; i++) {
        const dm = i % trackLength;
        const active =
          i < trackLength &&
          !inPlazaThroat(track, dm, s) &&
          (Math.abs(track.bend(dm)) > 0.94 || dm < 95 || dm > trackLength - 65);
        if (active && !inRun) {
          inRun = true;
          runStart = i;
        } else if (!active && inRun) {
          emitKerbRun(s, runStart, i - 1);
          inRun = false;
        }
      }
    }
    if (kPos.length) {
      const kGeo = new T.BufferGeometry();
      kGeo.setAttribute("position", new T.Float32BufferAttribute(kPos, 3));
      kGeo.setAttribute("uv", new T.Float32BufferAttribute(kUv, 2));
      kGeo.setAttribute("color", new T.Float32BufferAttribute(kCol, 3));
      kGeo.setIndex(kIdx);
      kGeo.computeVertexNormals();
      const kMesh = new T.Mesh(
        kGeo,
        new T.MeshStandardMaterial({
          vertexColors: true,
          map: concreteTex,
          roughness: 0.62,
          metalness: 0.05,
        }),
      );
      kMesh.receiveShadow = true;
      trackGroup.add(kMesh);
    }

    // 4B. Continuous 1m-Sampled Extruded 3D W-Beam Armco Steel / Concrete Jersey Barriers (1 draw call, zero gaps!)
    const bPos = [];
    const bUv = [];
    const bCol = [];
    const bIdx = [];
    let bVertBase = 0;
    const armcoProf = [
      [0.26, 0.78, 0.74],
      [0.14, 0.70, 1.00],
      [0.23, 0.56, 0.52],
      [0.14, 0.42, 0.96],
      [0.26, 0.34, 0.68],
    ];
    const jerseyProf = [
      [0.02, -0.04, 0.62],
      [0.14, 0.24, 0.86],
      [0.22, 0.96, 1.00],
      [0.44, 0.96, 0.94],
      [0.58, -0.04, 0.66],
    ];
    const bProf = isNaturalRoad ? armcoProf : jerseyProf;
    const pCount = bProf.length;
    const bBaseC = new T.Color(
      isNaturalRoad ? (isWinter ? 0xbecad8 : 0x9aa4b0) : isNight ? 0x525d6e : 0x8d939b,
    );
    const bVertC = new T.Color();

    const emitBarrierRun = (s, runStart, runEnd) => {
      const len = runEnd - runStart + 1;
      if (len < 2) return;
      for (let k = 0; k < len; k++) {
        const i = runStart + k;
        const dm = i % trackLength;
        const rh = roadHalfArr[dm] || rHalf;
        const wh = Math.max(wHalf, rh + 4.8);
        const boltShade = k % 3 === 0 ? 0.92 : 1.0;
        for (let m = 0; m < pCount; m++) {
          const p = point(dm, s * (wh + bProf[m][0]), bProf[m][1]);
          bPos.push(p.x, p.y, p.z);
          bUv.push(k * 0.25, m / (pCount - 1));
          bVertC.copy(bBaseC).multiplyScalar(bProf[m][2] * boltShade);
          bCol.push(bVertC.r, bVertC.g, bVertC.b);
        }
        if (k < len - 1) {
          const r0 = bVertBase + k * pCount;
          const r1 = r0 + pCount;
          for (let j = 0; j < pCount - 1; j++) {
            if (s > 0) bIdx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
            else bIdx.push(r0 + j, r1 + j, r0 + j + 1, r0 + j + 1, r1 + j, r1 + j + 1);
          }
        }
      }
      bVertBase += len * pCount;
      // Bullnose end-cap bollards at start & end of every open guardrail run (matches solid guardrail_endcap collider!)
      for (const dEnd of [runStart % trackLength, runEnd % trackLength]) {
        const rhE = roadHalfArr[dEnd] || rHalf;
        const whE = Math.max(wHalf, rhE + 4.8);
        put(
          sharedCyl,
          isNaturalRoad ? 0x9aa4b2 : 0xf5b800,
          point(dEnd, s * (whE + 0.22), 0.46),
          0.34,
          0.92,
          0.34,
          yaw(dEnd),
        );
      }
    };

    for (const s of [-1, 1]) {
      let inRun = false;
      let runStart = 0;
      for (let i = 0; i <= trackLength; i++) {
        const dm = i % trackLength;
        const active =
          i < trackLength &&
          hasGuardrail(track, dm, s) &&
          !inTunnel(track, dm) &&
          !onBridge(track, dm);
        if (active && !inRun) {
          inRun = true;
          runStart = i;
        } else if (!active && inRun) {
          emitBarrierRun(s, runStart, i - 1);
          inRun = false;
        }
      }
    }
    if (bPos.length) {
      const bGeo = new T.BufferGeometry();
      bGeo.setAttribute("position", new T.Float32BufferAttribute(bPos, 3));
      bGeo.setAttribute("uv", new T.Float32BufferAttribute(bUv, 2));
      bGeo.setAttribute("color", new T.Float32BufferAttribute(bCol, 3));
      bGeo.setIndex(bIdx);
      bGeo.computeVertexNormals();
      const bMat = isNaturalRoad
        ? new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.44,
            metalness: 0.62,
            side: T.DoubleSide,
          })
        : new T.MeshStandardMaterial({
            vertexColors: true,
            map: concreteTex,
            roughness: 0.78,
            metalness: 0.08,
            side: T.DoubleSide,
          });
      const bMesh = new T.Mesh(bGeo, bMat);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      trackGroup.add(bMesh);
    }

    // 4C. Galvanized I-Beam Guardrail Support Posts, Post Reflectors & Cat's-Eye Edge Studs
    for (const s of [-1, 1]) {
      for (let i = 0; i < trackLength; i += 3) {
        const a = yaw(i);
        const sl = Math.atan2(elevAt(i + 2) - elevAt(i - 2), 4);
        const rh = roadHalfArr[i] || rHalf;
        const wh = Math.max(wHalf, rh + 4.8);
        const b = Math.abs(track.bend(i));

        // Retroreflective cat's-eye road studs along curves, night & rain/winter edges
        if (i % 9 === 0 && !inPlazaThroat(track, i, s) && (b > 0.92 || isNight || isWetNow || isWinter)) {
          put(
            sharedBox,
            b > 1.4 ? 0xff9e2c : s > 0 ? 0xf8fafc : 0xffd166,
            point(i, s * (rh - 0.14), 0.018),
            0.14,
            0.03,
            0.22,
            a,
            -bankAt(i),
            true,
            sl,
          );
        }

        if (!hasGuardrail(track, i, s) || inTunnel(track, i) || onBridge(track, i)) continue;
        if (isNaturalRoad) {
          put(sharedBox, 0x3b434f, point(i, s * (wh + 0.36), 0.44), 0.11, 0.90, 0.12, a, 0, false, sl);
          if (isEifel && i % 12 === 0) {
            put(sharedBox, 0x47515e, point(i, s * (wh + 1.15), 1.5), 0.08, 3.0, 0.08, a);
          }
        }
        if (i % 6 === 0 && (isNight || isWinter || b > 1.25)) {
          put(
            sharedBox,
            b > 1.45 ? 0xff4938 : s > 0 ? 0x55dfff : 0xf4f4f2,
            point(i, s * (wh + 0.12), isNaturalRoad ? 0.80 : 0.98),
            0.09,
            0.12,
            0.34,
            a,
            0,
            true,
          );
        }
      }
    }

    // 4D. Outer-Bend Corner Tire Walls (1:1 synced with plan.cornerTireStacks solid colliders!)
    for (const ct of plan.cornerTireStacks || []) {
      put(sharedCyl, ct.color, point(ct.d, ct.lat, 0.42), 0.88, 0.86, 0.88, ct.yaw);
    }
  }

  // Yellow/Black Corner Chevron Signs (Breakaway 3D Groups — 1:1 synced with plan.chevronSigns!)
  for (const ch of plan.chevronSigns) {
    const gCh = new T.Group();
    gCh.position.copy(point(ch.d, ch.outSide * (wHalf + 0.65), 0));
    gCh.rotation.y = -ch.yaw;
    const chPost = new T.Mesh(signPostGeo, poleMatShared);
    chPost.position.y = 0.72;
    gCh.add(chPost);
    const chevronMesh = new T.Mesh(
      new T.BoxGeometry(2.2, 0.85, 0.08),
      new T.MeshStandardMaterial({
        map: ch.bVal > 0 ? chevronRightTex : chevronLeftTex,
        roughness: 0.35,
        metalness: 0.1,
      }),
    );
    chevronMesh.position.y = 1.55;
    gCh.add(chevronMesh);
    trackGroup.add(gCh);
    registerBreakaway(ch.colId, gCh, ch.wx, ch.wz, -ch.yaw);
  }

  // Start/Finish Checkered Line & Grid Boxes raised cleanly to crowned road y (+0.044)
  const startSlope = Math.atan2(elevAt(2) - elevAt(-2), 4);
  const startBank = -bankAt(0);
  for (let i = 0; i < 28; i++) {
    for (let j = 0; j < 3; j++) {
      put(
        sharedBox,
        (i + j) % 2 ? 0x12151c : 0xf4f1ea,
        point(j * 0.5, (i - 13.5) * 0.5, 0.044),
        0.5,
        0.014,
        0.5,
        yaw(0),
        startBank,
        false,
        startSlope,
      );
    }
  }
  for (let slot = 0; slot < GRID_SIZE; slot++) {
    const gd = -(slot >> 1) * 8.5 - (slot % 2 ? 2.5 : 0);
    const gx = slot % 2 ? 2.8 : -2.8;
    const ga = yaw(gd);
    const gs = Math.atan2(elevAt(gd + 2) - elevAt(gd - 2), 4);
    const gb = -bankAt(gd);
    put(sharedBox, 0xf2f0ea, point(gd + 2.4, gx, 0.042), 2.3, 0.01, 0.14, ga, gb, false, gs);
    put(sharedBox, 0xf2f0ea, point(gd + 1.4, gx - 1.15, 0.042), 0.14, 0.01, 2.0, ga, gb, false, gs);
    put(sharedBox, 0xf2f0ea, point(gd + 1.4, gx + 1.15, 0.042), 0.14, 0.01, 2.0, ga, gb, false, gs);
  }

  const rhStart = Math.max(rHalf, roadHalfArr[0] || rHalf);
  for (const sp of plan.startGantryPillars) {
    put(sharedBox, 0x26303d, point(0, sp.lat, 4.1), 0.68, 8.2, 0.68, sp.yaw);
  }
  const archBoard = new T.Mesh(
    new T.BoxGeometry(rhStart * 2 + 4.8, 1.7, 0.85),
    new T.MeshStandardMaterial({ map: archTex, roughness: 0.38, metalness: 0.25 }),
  );
  archBoard.position.copy(point(0, 0, 7.65));
  archBoard.rotation.y = -yaw(0);
  trackGroup.add(archBoard);
  put(sharedBox, 0x161c24, point(-0.46, 0, 6.55), 5.6, 0.62, 0.28, yaw(0));
  for (const sx of [-2.1, 2.1]) {
    put(sharedBox, 0x26303d, point(-0.46, sx, 7.0), 0.14, 0.6, 0.14, yaw(0));
  }
  const startLightGeo = new T.BoxGeometry(0.36, 0.36, 0.12);
  for (let l = -2; l <= 2; l++) {
    const lm = new T.Mesh(
      startLightGeo,
      new T.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    lm.position.copy(point(-0.63, l * 1.15, 6.55));
    lm.rotation.y = -yaw(0);
    trackGroup.add(lm);
    startLightMeshes.push(lm);
  }

  // Spectator Grandstands (1:1 synced with plan.grandstands!)
  for (const gs of plan.grandstands) {
    const dStand = gs.d;
    const a = gs.yaw;
    const gx = gs.gx;
    for (let tier = 0; tier < 4; tier++) {
      put(sharedBox, 0x2c3543, point(dStand, gx - tier * 1.15, 0.7 + tier * 0.85), 1.15, 0.75, 22, a);
      put(sharedBox, tier % 2 ? 0xff8c1a : 0x14d8b4, point(dStand, gx - tier * 1.15 + 0.15, 1.2 + tier * 0.85), 0.4, 0.38, 20.5, a);
    }
    put(sharedBox, 0x1c2430, point(dStand, gx - 2.0, 6.2), 6.2, 0.24, 23.5, a, 0.12);
    for (const ez of [-10, 0, 10]) {
      put(sharedBox, 0x455061, point(dStand + ez, gx - 4.4, 3.1), 0.22, 6.2, 0.22, a);
    }
  }

  const flagCols = [0xff8c1a, 0x14d8b4, 0xe63329, 0xfacc15];
  for (const sf of plan.startFlags || []) {
    const base = point(sf.d, sf.side * (wHalf + 1.5), 0);
    const gFlag = new T.Group();
    gFlag.position.copy(base);
    gFlag.rotation.y = -sf.yaw;
    const pole = new T.Mesh(flagPoleGeo, poleMatShared);
    pole.position.y = 3.2;
    gFlag.add(pole);
    const flag = new T.Mesh(
      new T.PlaneGeometry(0.95, 2.8, 1, 4),
      new T.MeshStandardMaterial({
        color: flagCols[Math.abs(sf.i / 15 + (sf.side > 0 ? 1 : 0)) % flagCols.length],
        roughness: 0.55,
        side: T.DoubleSide,
      }),
    );
    flag.position.set(0, 4.7, 0);
    flag.rotation.y = Math.PI / 2;
    flag.userData.phase = sf.i * 0.23 + sf.side;
    gFlag.add(flag);
    trackGroup.add(gFlag);
    festivalFlags.push(flag);
    registerBreakaway(sf.colId, gFlag, sf.wx, sf.wz, -sf.yaw);
  }

  // 5. ICONIC LANDMARKS (1:1 synced with plan!)
  if (isSakura) {
    if (plan.pagoda) {
      const pagPos = gPos(plan.pagoda.wx, plan.pagoda.wz, -0.3);
      const pag = buildPagodaLandmark(pagPos);
      pag.rotation.y = -plan.pagoda.yaw;
      trackGroup.add(pag);
    }
    if (plan.teahouse) {
      const teaPos = gPos(plan.teahouse.wx, plan.teahouse.wz, -0.1);
      const ta = plan.teahouse.yaw;
      put(sharedBox, 0x4b3526, teaPos.clone().add(V(0, 2.1, 0)), 11.5, 4.2, 7.6, ta);
      put(sharedBox, 0xf5ebd8, teaPos.clone().add(V(0, 2.1, 0)), 10.2, 3.6, 7.8, ta);
      put(sharedBox, 0xffd28a, teaPos.clone().add(V(0, 2.1, 0)), 8.2, 1.8, 7.95, ta, 0, true);
      put(sharedBox, 0x202630, teaPos.clone().add(V(0, 4.65, 0)), 14.2, 0.75, 10.2, ta);
    }
    for (const tl of plan.toroLanterns) {
      const lp = gPos(tl.wx, tl.wz, 0);
      put(sharedBox, 0x767c82, lp.clone().add(V(0, 0.85, 0)), 0.44, 1.7, 0.44, tl.yaw);
      put(sharedBox, 0xffcc72, lp.clone().add(V(0, 1.85, 0)), 0.34, 0.34, 0.34, tl.yaw, 0, true);
      put(sharedBox, 0x5c626a, lp.clone().add(V(0, 2.18, 0)), 0.78, 0.24, 0.78, tl.yaw);
    }
    for (const upRec of plan.utilityPoles) {
      const up = gPos(upRec.wx, upRec.wz, 0);
      put(sharedCyl, 0x3b2e24, up.clone().add(V(0, 4.8, 0)), 0.24, 9.6, 0.24, upRec.yaw);
      put(sharedBox, 0x4b3b2f, up.clone().add(V(0, 8.9, 0)), 2.2, 0.14, 0.14, upRec.yaw);
    }
    const brMid = point(990, 0, -14.5);
    const riverMesh = new T.Mesh(
      new T.PlaneGeometry(34, 340),
      new T.MeshStandardMaterial({ color: 0x1e6088, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.5 }),
    );
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.rotation.z = -yaw(990) + Math.PI / 2;
    riverMesh.position.copy(brMid);
    trackGroup.add(riverMesh);

    for (const tg of plan.toriiGates) {
      const dTorii = tg.d;
      const a = tg.yaw;
      const rhT = tg.rh;
      for (const s of [-1, 1]) {
        put(sharedCyl, 0xc8241b, point(dTorii, s * (rhT + 2.4), 4.8), 0.72, 9.6, 0.72, a);
        put(sharedCyl, 0x1e2228, point(dTorii, s * (rhT + 2.4), 0.85), 0.92, 1.7, 0.92, a);
      }
      put(sharedBox, 0xc8241b, point(dTorii, 0, 8.2), rhT * 2 + 6.4, 0.55, 0.55, a);
      put(sharedBox, 0xc8241b, point(dTorii, 0, 9.7), rhT * 2 + 9.0, 0.7, 0.78, a);
      put(sharedBox, 0x181c22, point(dTorii, 0, 10.12), rhT * 2 + 9.4, 0.26, 0.92, a);
      put(sharedBox, 0x181c22, point(dTorii, 0, 9.0), 1.0, 1.25, 0.65, a);
    }
  }
  if (plan.lighthouse) {
    trackGroup.add(buildLighthouseLandmark(gPos(plan.lighthouse.wx, plan.lighthouse.wz, -0.4)));
  }
  for (const sb of plan.snowBerms) {
    put(sharedRock, 0xebf4fc, gPos(sb.wx, sb.wz, 0.35), 2.2, 0.85, 6.2, sb.yaw);
  }
  for (const sw of plan.stoneWalls) {
    put(sharedBox, 0x7b7e76, gPos(sw.wx, sw.wz, 0.55), 0.65, 1.1, 9.8, sw.yaw);
  }
  if (plan.tokyoTower) {
    const tt = buildTokyoTower(V(plan.tokyoTower.wx, 0, plan.tokyoTower.wz));
    tt.scale.setScalar(1.08);
    trackGroup.add(tt);
  }
  for (const sg of plan.shutoSigns) {
    const dSign = sg.d;
    const sa = sg.yaw;
    const sRh = sg.rh;
    for (const s of [-1, 1]) {
      put(sharedBox, 0x3b4554, point(dSign, s * (sRh + 2.0), 4.0), 0.45, 8.0, 0.45, sa);
    }
    put(sharedBox, 0x2c3442, point(dSign, 0, 7.6), sRh * 2 + 4.4, 0.52, 0.52, sa);
    put(sharedBox, 0x0f6b47, point(dSign, -3.4, 7.35), 6.2, 1.55, 0.16, sa, 0, true);
    put(sharedBox, 0x0f6b47, point(dSign, 3.6, 7.35), 5.6, 1.55, 0.16, sa, 0, true);
  }
  for (const sl of plan.shutoLamps) {
    put(sharedCyl, 0x454f5e, point(sl.d, sl.side * (sl.lWh + 0.6), 4.8), 0.16, 9.6, 0.16, sl.yaw);
    put(sharedBox, 0x454f5e, point(sl.d, sl.side * (sl.lWh - 0.7), 9.4), 2.8, 0.14, 0.14, sl.yaw);
    put(sharedBox, 0xffd28a, point(sl.d, sl.side * (sl.lWh - 1.9), 9.28), 0.85, 0.12, 0.34, sl.yaw, 0, true);
  }
  for (const pg of plan.pitGarages) {
    const pp = gPos(pg.wx, pg.wz, 0);
    const pa = pg.yaw;
    put(sharedBox, 0x262c36, pp.clone().add(V(0, 3.2, 0)), 10.5, 6.4, 18.6, pa);
    put(sharedBox, 0x161a22, pp.clone().add(V(-4.8, 1.8, 0)), 1.2, 3.4, 14.5, pa);
    put(sharedBox, 0xd8dce4, pp.clone().add(V(-5.1, 4.9, 0)), 0.35, 1.4, 17.4, pa);
    put(sharedBox, 0xff4938, pp.clone().add(V(-5.3, 6.2, 0)), 0.32, 0.42, 18.8, pa, 0, true);
    put(sharedBox, 0x2e3744, pp.clone().add(V(0, 6.8, 0)), 12.4, 0.65, 19.4, pa);
  }
  if (plan.controlTower) {
    const ct = plan.controlTower;
    const ctrlPos = gPos(ct.wx, ct.wz, 0);
    put(sharedBox, 0xd4d8de, ctrlPos.clone().add(V(0, 7.5, 0)), 7.2, 15.0, 7.2, ct.yaw);
    put(sharedBox, 0x1e2c3e, ctrlPos.clone().add(V(0, 12.6, 0)), 7.6, 2.8, 7.6, ct.yaw);
    put(sharedBox, 0xff4938, ctrlPos.clone().add(V(0, 15.2, 0)), 7.8, 0.48, 7.8, ct.yaw, 0, true);
  }

  // Brake distance marker boards (Breakaway 3D Groups — 1:1 synced with plan.brakeBoards!)
  for (const bb of plan.brakeBoards) {
    const gBb = new T.Group();
    gBb.position.copy(point(bb.d, bb.outSide * (wHalf + 0.9), 0));
    gBb.rotation.y = -bb.yaw;
    const bbPost = new T.Mesh(signPostGeo, poleMatShared);
    bbPost.position.y = 0.6;
    gBb.add(bbPost);
    const boardMesh = new T.Mesh(
      new T.BoxGeometry(1.45, 0.92, 0.08),
      new T.MeshStandardMaterial({ map: brakeBoardTex[bb.dist], roughness: 0.4, metalness: 0.1 }),
    );
    boardMesh.position.y = 1.45;
    gBb.add(boardMesh);
    trackGroup.add(gBb);
    registerBreakaway(bb.colId, gBb, bb.wx, bb.wz, -bb.yaw);
  }

  // 6. TRACKSIDE ARCHITECTURE (1:1 synced with plan.buildings!)
  const bldgMat = new T.MeshStandardMaterial({
    map: bldgTex.map,
    emissive: new T.Color(0xffd296),
    emissiveMap: bldgTex.emissiveMap,
    emissiveIntensity: isNight ? 1.55 : 0.42,
    roughness: 0.66,
    metalness: 0.26,
  });
  const bldgMatrices = [];
  const bldgColors = [];
  const signPalette = [0xff8c1a, 0x38bdf8, 0x14d8b4, 0xf43f5e, 0xfacc15];

  for (const b of plan.buildings) {
    const baseY = b.elev + b.h * 0.5 - 0.14;
    const basePos = V(b.wx, baseY, b.wz);
    if (isNaturalRoad) {
      const wallHue = isEifel
        ? b.hueRand > 0.5 ? 0x2a303a : 0xd8d5ce
        : isSakura
          ? b.hueRand > 0.5 ? 0xe8dfd0 : 0x6b4c35
          : isSunset
            ? b.hueRand > 0.45 ? 0xf0e2ce : 0xe2c7a8
            : isWinter
              ? b.hueRand > 0.5 ? 0x6e533e : 0x9b8d7e
              : isDesert
                ? 0x9e6e4a
                : 0xc8bba4;
      put(sharedBox, wallHue, basePos, b.w, b.h, b.d, b.yaw);
      put(sharedBox, isSunset ? 0x9e452a : 0x1f242c, V(b.wx, b.elev + b.h + 0.35, b.wz), b.w + 1.2, 0.55, b.d + 1.2, b.yaw);
      put(
        sharedBox,
        isNight || isWinter || isSunset ? 0xffd28a : 0x3b4e63,
        point(b.i, b.side * (b.dist - b.w * 0.46), b.h * 0.55),
        0.16,
        b.h * 0.36,
        b.d * 0.68,
        b.yaw,
        0,
        isNight || isWinter || isSakura || isSunset,
      );
      if (isSakura || isWinter || isDay || isSunset) {
        const rCol1 = isWinter ? 0xedf6ff : isSunset ? 0xa8482c : 0x222933;
        const rCol2 = isWinter ? 0xe0effc : isSunset ? 0x8f3a21 : 0x1a2029;
        put(sharedBox, rCol1, V(b.wx, b.elev + b.h + 1.1, b.wz), b.w + 2.2, 0.75, b.d + 2.2, b.yaw);
        put(sharedBox, rCol2, V(b.wx, b.elev + b.h + 1.85, b.wz), b.w * 0.72, 0.75, b.d * 0.72, b.yaw);
      }
    } else {
      dummy.position.copy(basePos);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, -b.yaw, 0);
      dummy.updateMatrix();
      bldgMatrices.push(dummy.matrix.clone());
      bldgColors.push(
        new T.Color(
          isNight
            ? b.hueRand > 0.5 ? 0x4b586d : 0x394557
            : b.hueRand > 0.55 ? 0xb89c84 : 0x7c8c9e,
        ),
      );
      put(sharedBox, isNight ? 0x262f3d : 0x4a515c, V(b.wx, b.elev + b.h + 0.3, b.wz), b.w + 0.7, 0.95, b.d + 0.7, b.yaw);
      if (b.h > 42) {
        put(sharedBox, 0x222a38, V(b.wx, b.elev + b.h + 4.8, b.wz), b.w * 0.62, 8.2, b.d * 0.62, b.yaw);
        put(sharedCyl, 0x7a889c, V(b.wx, b.elev + b.h + 13.5, b.wz), 0.22, 9.0, 0.22, b.yaw);
        put(sharedBox, 0xff3b30, V(b.wx, b.elev + b.h + 18.0, b.wz), 0.45, 0.45, 0.45, b.yaw, 0, true);
      }
      if (isNight && b.signRand > 0.45) {
        put(
          sharedBox,
          signPalette[b.signColorIdx % signPalette.length],
          point(b.i, b.side * (b.dist - b.w * 0.54), b.signY),
          0.32,
          b.signH,
          2.4,
          b.yaw,
          0,
          true,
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

  // Stratified Flat-Top Red-Rock Canyon Mesas & Buttes (1:1 synced with plan.mesas!)
  for (const m of plan.mesas) {
    const mp = gPos(m.wx, m.wz, -1.2);
    put(sharedBox, 0x9c4b2c, mp.clone().add(V(0, m.mh * 0.22, 0)), m.mw * 1.24, m.mh * 0.44, m.md * 1.24, m.mRot);
    put(sharedBox, 0xb85e38, mp.clone().add(V(0, m.mh * 0.60, 0)), m.mw * 0.94, m.mh * 0.36, m.md * 0.94, m.mRot);
    put(sharedBox, 0x82371f, mp.clone().add(V(0, m.mh * 0.88, 0)), m.mw * 0.82, m.mh * 0.22, m.md * 0.82, m.mRot);
  }

  // 7. 8-SECTOR PROGRESSIVE CHUNKED SCENERY STREAMING — REAL 3D BRANCHING BOTANICAL FORESTS (ZERO CONES!)
  const chunkLen = trackLength / WORLD_CHUNKS;
  const fMatPrimary = new T.MeshStandardMaterial({
    map: isSakura
      ? foliageSakura
      : isEifel
        ? foliageEifel
        : isWinter
          ? foliageWinter
          : isDay
            ? foliageAutumn
            : foliageGreen,
    vertexColors: true,
    alphaTest: 0.38,
    roughness: 0.78,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  const fMatAccent = new T.MeshStandardMaterial({
    map: isSakura ? foliageMaple : isEifel ? foliageSpruce : isWinter ? foliageWinter : foliageGreen,
    vertexColors: true,
    alphaTest: 0.38,
    roughness: 0.78,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  const fMatConifer = new T.MeshStandardMaterial({
    map: isWinter ? foliageWinter : foliageSpruce,
    vertexColors: true,
    alphaTest: 0.36,
    roughness: 0.80,
    metalness: 0.02,
    side: T.DoubleSide,
  });
  const gMatShared = new T.MeshStandardMaterial({
    map: grassTuftTex,
    alphaTest: 0.34,
    roughness: 0.88,
    metalness: 0.0,
    side: T.DoubleSide,
  });
  const applyFoliageWindSway = (mat) => {
    mat.customProgramCacheKey = () => "topracing_foliage_wind_v5";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniform;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uWindTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float wH = clamp(position.y * 0.14, 0.0, 1.0);
          float wPhase = uWindTime * 1.45 + instanceMatrix[3][0] * 0.18 + instanceMatrix[3][2] * 0.14;
          transformed.x += sin(wPhase) * 0.14 * wH;
          transformed.z += cos(wPhase * 0.82) * 0.10 * wH;`,
        );
    };
  };
  applyFoliageWindSway(fMatPrimary);
  applyFoliageWindSway(fMatAccent);
  applyFoliageWindSway(fMatConifer);

  const rockMatShared = new T.MeshStandardMaterial({
    map: rockTex,
    color: isDesert ? 0xb85f38 : isWinter ? 0x7b8a9c : 0x6c737c,
    roughness: 0.92,
    metalness: 0.05,
  });
  const barkMatShared = new T.MeshStandardMaterial({
    map: barkTex,
    color: isSakura ? 0x695046 : 0x5c4738,
    roughness: 0.92,
    metalness: 0.03,
  });

  chunkBuilderFn = (cIdx) => {
    if (chunkLoaded[cIdx] || !chunkGroups[cIdx]) return;
    chunkLoaded[cIdx] = true;
    const cg = chunkGroups[cIdx];
    const startI = Math.floor(cIdx * chunkLen);
    const endI = Math.min(trackLength, Math.floor((cIdx + 1) * chunkLen));
    let cSeed = (seed + cIdx * 7919) % 2147483647;
    const cRand = () => (cSeed = (cSeed * 16807) % 2147483647) / 2147483647;

    const broadWoodM = [];
    const broadCrownM = [];
    const broadCrownC = [];
    const accentWoodM = [];
    const accentCrownM = [];
    const accentCrownC = [];
    const coniferWoodM = [];
    const coniferCrownM = [];
    const coniferCrownC = [];
    const bushM = [];
    const bushC = [];
    const grassMatrices = [];
    const grassColors = [];
    const rockMatrices = [];
    const rockColors = [];

    // Stratified Rock Outcrops & Rounded Boulders (1:1 synced with plan.chunks[cIdx].rocks!)
    const chunkRec = plan.chunks[cIdx] || { rocks: [], trees: [] };
    for (const r of chunkRec.rocks) {
      const ryBase = sampleTerrainMeshHeight(r.wx, r.wz);
      dummy.position.set(r.wx, ryBase + r.ry * 0.3, r.wz);
      dummy.rotation.set(r.rotX, r.rotY, r.rotZ);
      dummy.scale.set(r.rx, r.ry, r.rz);
      dummy.updateMatrix();
      rockMatrices.push(dummy.matrix.clone());
      rockColors.push(
        new T.Color(
          isDesert
            ? r.colChoice > 0.5 ? 0xc86b3f : 0x9c4b2c
            : isWinter
              ? 0x8696a8
              : 0x747c86,
        ),
      );
    }

    // Dense Real 3D Branching Forests (1:1 synced with plan.chunks[cIdx].trees — physical trunk collider at exact (wx, wz)!)
    for (const tr of chunkRec.trees) {
      const tyBase = sampleTerrainMeshHeight(tr.wx, tr.wz) - 0.22;
      dummy.position.set(tr.wx, tyBase, tr.wz);
      dummy.rotation.set(tr.rotX, tr.rotY, tr.rotZ);
      dummy.scale.set(tr.sc, tr.sy, tr.sc);
      dummy.updateMatrix();
      const mtx = dummy.matrix.clone();

      if (tr.kind === "conifer") {
        coniferWoodM.push(mtx);
        coniferCrownM.push(mtx);
        coniferCrownC.push(new T.Color(isWinter ? 0xf2f7fc : tr.shadeRoll > 0.5 ? 0xd2e4cc : 0xb8d0b6));
      } else if (tr.kind === "scrub") {
        broadWoodM.push(mtx);
        bushM.push(mtx);
        bushC.push(new T.Color(0x6d7d4d));
      } else if (tr.kind === "accent") {
        accentWoodM.push(mtx);
        accentCrownM.push(mtx);
        accentCrownC.push(new T.Color(0xffe0d6));
      } else {
        broadWoodM.push(mtx);
        broadCrownM.push(mtx);
        broadCrownC.push(
          new T.Color(
            isSakura
              ? tr.shadeRoll > 0.25 ? 0xfff2f6 : 0xffd8e4
              : isEifel
                ? tr.shadeRoll > 0.45 ? 0xe2eed0 : 0xc8dcb4
                : isNight
                  ? 0x465e54
                  : 0xeaf0d8,
          ),
        );
      }
    }

    // Undergrowth Hazel Bushes, Ferns & Roadside Grass Clusters
    if (isNaturalRoad) {
      for (let i = startI; i < endI; i += 7) {
        const a = yaw(i);
        for (const s of [-1, 1]) {
          if (cRand() < 0.25) continue;
          const bDist = wHalf + 2.2 + cRand() * 14.0;
          const bp = pointOnGround(i, s * bDist, -0.05);
          if (minDistToTrackFast(bp.x, bp.z) < wHalf + 1.8 || isNearAnyPlaza(bp.x, bp.z, 4.5)) continue;
          const bsc = 0.72 + cRand() * 0.95;
          dummy.position.copy(bp);
          dummy.rotation.set(0, cRand() * Math.PI * 2, 0);
          dummy.scale.set(bsc, bsc * (0.75 + cRand() * 0.4), bsc);
          dummy.updateMatrix();
          bushM.push(dummy.matrix.clone());
          bushC.push(
            new T.Color(
              isDesert
                ? 0xb49662
                : isWinter
                  ? 0xcad8e4
                  : isSakura && cRand() < 0.25
                    ? 0xf4c6d4
                    : cRand() > 0.5
                      ? 0xc6dcac
                      : 0xa2be8a,
            ),
          );

          // Low verge grass blades hugging the kerb/guardrail outside edge
          const gp = pointOnGround(i, s * (wHalf + 1.5 + cRand() * 5.0), 0.32);
          if (minDistToTrackFast(gp.x, gp.z) >= wHalf + 1.2) {
            const gsc = 0.9 + cRand() * 0.8;
            for (const rOff of [0, Math.PI * 0.5]) {
              dummy.position.copy(gp);
              dummy.rotation.set(0, a + rOff + cRand() * 0.5, 0);
              dummy.scale.set(gsc, gsc * 0.65, 1);
              dummy.updateMatrix();
              grassMatrices.push(dummy.matrix.clone());
              grassColors.push(new T.Color(isDesert ? 0xb89c6a : 0xc4dcac));
            }
          }
        }
      }
    }

    const effQ = graphicsQuality === "auto" ? detectAutoGraphicsQuality() : graphicsQuality;
    const canopySh = effQ === "ultra" || effQ === "cinematic";
    const addInst = (geo, mat, mats, cols, castSh = false, isCanopy = false) => {
      if (!mats.length) return;
      const im = new T.InstancedMesh(geo, mat, mats.length);
      im.castShadow = isCanopy ? canopySh : castSh;
      im.receiveShadow = !castSh && !isCanopy;
      mats.forEach((mtx, idx) => {
        im.setMatrixAt(idx, mtx);
        if (cols) im.setColorAt(idx, cols[idx]);
      });
      im.computeBoundingSphere();
      im.updateMatrix();
      im.matrixAutoUpdate = false;
      cg.add(im);
      if (isCanopy) canopyShadowMeshes.push(im);
    };

    addInst(sharedRock, rockMatShared, rockMatrices, rockColors, false);
    addInst(branchingBroadleaf.woodGeo, barkMatShared, broadWoodM, null, true, true);
    addInst(branchingBroadleaf.crownGeo, fMatPrimary, broadCrownM, broadCrownC, true, true);
    addInst(branchingBroadleaf.woodGeo, barkMatShared, accentWoodM, null, true, true);
    addInst(branchingBroadleaf.crownGeo, fMatAccent, accentCrownM, accentCrownC, true, true);
    addInst(branchingConifer.woodGeo, barkMatShared, coniferWoodM, null, true, true);
    addInst(branchingConifer.crownGeo, fMatConifer, coniferCrownM, coniferCrownC, true, true);
    addInst(branchingBushGeo, fMatAccent, bushM, bushC, false);
    addInst(sharedFoliagePlane, gMatShared, grassMatrices, grassColors, false);
  };

  // Synchronously load immediate start sector + adjacent sectors [0, 1, 7]; stream rest progressively!
  for (const firstChunk of [0, 1, WORLD_CHUNKS - 1]) {
    chunkBuilderFn(firstChunk);
  }
  for (let c = 2; c < WORLD_CHUNKS - 1; c++) {
    pendingChunkQueue.push(c);
  }

  // Streetlamps & Overhead Highway Sign Gantries (1:1 synced with solid plan.streetlamps!)
  for (const sl of plan.streetlamps) {
    const poleLat = sl.lat !== undefined ? sl.lat : sl.side * (wHalf + 1.45);
    const armLat = poleLat - sl.side * 1.30;
    const headLat = poleLat - sl.side * 2.30;
    put(sharedBox, 0x3d4654, point(sl.d, poleLat, 4.2), 0.22, 8.4, 0.22, sl.yaw);
    put(sharedBox, 0x3d4654, point(sl.d, armLat, 8.25), 2.5, 0.14, 0.18, sl.yaw);
    put(
      sharedBox,
      isNight ? 0xffcb78 : 0xfff6e5,
      point(sl.d, headLat, 8.1),
      0.95,
      0.12,
      0.34,
      sl.yaw,
      0,
      true,
    );
  }

  for (const hg of plan.highwayGantries) {
    const rhG = hg.rh;
    for (const s of [-1, 1]) {
      put(sharedBox, 0x313a47, point(hg.d, s * (rhG + 2.2), 4.1), 0.48, 8.2, 0.48, hg.yaw);
    }
    const gBoard = new T.Mesh(
      new T.BoxGeometry(11.4, 1.5, 0.5),
      new T.MeshStandardMaterial({
        map: archTex,
        emissive: isNight ? new T.Color(0x14532d) : new T.Color(0x000000),
        emissiveIntensity: isNight ? 0.55 : 0,
        roughness: 0.4,
      }),
    );
    gBoard.position.copy(point(hg.d, 0, 7.6));
    gBoard.rotation.y = -hg.yaw;
    trackGroup.add(gBoard);
    put(sharedBox, 0x202834, point(hg.d, 0, 7.6), rhG * 2 + 5.2, 0.45, 0.42, hg.yaw);
  }

  // Park Forge Safety Trucks & Sedans in paddock bays (1:1 synced with plan.paddockVehicles!)
  for (const pv of plan.paddockVehicles) {
    const sp = gPos(pv.wx, pv.wz, 0);
    paddockSpots.push({ pos: sp, rotY: pv.rotY, kind: pv.kind, attached: false });
  }
  attachPaddockVehicles();

  for (const [geometry, items] of pbrBatches) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshStandardMaterial({
        map: geometry === sharedBox ? concreteTex : null,
        roughness: isWinter && geometry === sharedCone ? 0.72 : 0.82,
        metalness: 0.12,
      }),
      items.length,
    );
    m.castShadow = geometry !== sharedBox;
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

  // Freeze static track world matrices so Three.js skips redundant per-frame matrix math!
  const animatedTrackObjs = new Set([...festivalFlags, ...startLightMeshes]);
  for (const bp of breakawayProps.values()) animatedTrackObjs.add(bp.group);
  trackGroup.traverse((obj) => {
    if (obj !== trackGroup && !animatedTrackObjs.has(obj)) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });

  if (!studioStageActive) {
    applyLightingAndRoadSurface(track);
  }
  try {
    renderer.compile(scene, cam);
  } catch {}
}

// =========================================================================
// 5 PLAYABLE FORGE 3D CARS + 5 GEOMETRIC 3D WHEEL DESIGNS + 4 BOOSTERS
// 0=gt3, 1=765lt, 2=gtr, 3=jdm, 4=hypercar
// =========================================================================

const modelTemplates = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null, 9: null };
const liveryTextureCache = new Map();

function buildRecoloredTexture(baseTex, targetHex, modelIdx) {
  if (!baseTex?.image) return baseTex;
  const cacheKey = `${modelIdx}:${targetHex}`;
  if (liveryTextureCache.has(cacheKey)) return liveryTextureCache.get(cacheKey);

  // Smooth chroma-preserving 768x768 paint recoloring strictly on the separated BodyPaint primitive
  const w = 768;
  const h = 768;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(baseTex.image, 0, 0, w, h);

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
    const cmax = Math.max(r, g, b);
    const cmin = Math.min(r, g, b);
    const lumNorm = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Soft knee mask avoids jagged pixel edges while preserving deep dark vents/seams and decals
    let blend = 0;
    if (modelIdx === 0) {
      // GT3 RS: white/silver paint with dark vents & green racing stripes preserved softly
      const neutral = 1 - Math.min(1, Math.max(0, (cmax - cmin - 18) / 42));
      const bright = Math.min(1, Math.max(0, (lumNorm - 0.34) / 0.24));
      blend = neutral * bright;
    } else if (modelIdx === 1) {
      // Vendetta V8: warm papaya mask with smooth edge rolloff
      blend = Math.min(1, Math.max(0, (r - b - 18) / 46)) * Math.min(1, Math.max(0, (r - 65) / 55));
    } else if (modelIdx === 2) {
      // Raijin GTR: blue paint mask with smooth rolloff
      blend = Math.min(1, Math.max(0, (b - r - 16) / 42)) * Math.min(1, Math.max(0, (b - 65) / 55));
    } else if (modelIdx === 3) {
      // Kitsune JDM: yellow paint mask with smooth rolloff
      blend = Math.min(1, Math.max(0, ((r + g) * 0.5 - b - 24) / 55)) * Math.min(1, Math.max(0, (lumNorm - 0.26) / 0.26));
    } else if (modelIdx === 4) {
      // Voltara Hyper: emerald-teal paint mask with smooth rolloff
      blend = Math.min(1, Math.max(0, (g - r - 10) / 36)) * Math.min(1, Math.max(0, (g - 55) / 50));
    }
    if (blend > 0.01) {
      // Preserve ambient occlusion & panel shading smoothly across recolored coachwork
      const shade = Math.min(1.18, Math.max(0.28, 0.32 + lumNorm * 0.96));
      const nr = Math.min(255, tR * shade);
      const ng = Math.min(255, tG * shade);
      const nb = Math.min(255, tB * shade);
      px[i] = r + (nr - r) * blend;
      px[i + 1] = g + (ng - g) * blend;
      px[i + 2] = b + (nb - b) * blend;
    }
  }
  ctx.putImageData(data, 0, 0);

  const tex = new T.CanvasTexture(c);
  tex.flipY = baseTex.flipY;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  liveryTextureCache.set(cacheKey, tex);
  return tex;
}

// Contoured rounded-shoulder tyre geometry + procedural rubber sidewall texture (zero glossy cylinder toys!)
const tyreSidewallTex = (() => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#16181e";
  ctx.fillRect(0, 0, 256, 256);
  // Subtle tread grooves across tread band & fine rubber micro-grain
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? "#0e1014" : "#1c1f26";
    ctx.fillRect(0, y, 256, 3);
  }
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.22)";
    ctx.fillRect(i * 6, 0, 2, 256);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
})();

const tyreGeoCache = new Map();
function getContouredTyreGeometry(outerR = 0.338, width = 0.265) {
  const key = `${outerR.toFixed(3)}:${width.toFixed(3)}`;
  if (tyreGeoCache.has(key)) return tyreGeoCache.get(key);
  const hw = width * 0.5;
  const rimR = outerR * 0.675;
  const shR = outerR * 0.945;
  // Lathe profile revolves around Y; rotated Z=90deg to align with X axle
  const pts = [
    new T.Vector2(rimR, -hw * 0.88),
    new T.Vector2(rimR + (outerR - rimR) * 0.45, -hw * 1.02),
    new T.Vector2(shR, -hw * 0.98),
    new T.Vector2(outerR, -hw * 0.80),
    new T.Vector2(outerR, hw * 0.80),
    new T.Vector2(shR, hw * 0.98),
    new T.Vector2(rimR + (outerR - rimR) * 0.45, hw * 1.02),
    new T.Vector2(rimR, hw * 0.88),
  ];
  const geo = new T.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.userData.sharedCachedGeo = true;
  tyreGeoCache.set(key, geo);
  return geo;
}

const sharedTireMat = new T.MeshStandardMaterial({
  map: tyreSidewallTex,
  color: 0x1b1e25,
  roughness: 0.82,
  metalness: 0.04,
});
sharedTireMat.userData.sharedCachedMat = true;
const sharedSuspArmMat = new T.MeshStandardMaterial({
  color: 0x2a303a,
  roughness: 0.45,
  metalness: 0.72,
});
sharedSuspArmMat.userData.sharedCachedMat = true;

// 5 REAL DISTINCT GEOMETRIC 3D WHEEL DESIGNS + Rounded Tyres + Rotating Discs + Stationary Calipers + Wishbones
function buildWheelAssembly(rimHex, caliperHex, wheelStyle, isLeft, sharedDiscMat, outerR = 0.338) {
  const knuckle = new T.Group();
  const spinGroup = new T.Group();
  knuckle.add(spinGroup);
  const sideSign = isLeft ? -1 : 1;
  const sc = outerR / 0.338;

  const tire = new T.Mesh(getContouredTyreGeometry(outerR, 0.268 * sc), sharedTireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  const barrel = new T.Mesh(
    new T.CylinderGeometry(0.232 * sc, 0.232 * sc, 0.17 * sc, 22),
    new T.MeshStandardMaterial({ color: 0x14171e, roughness: 0.36, metalness: 0.82 }),
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.x = -sideSign * 0.03 * sc;
  spinGroup.add(barrel);

  const rimMat = new T.MeshStandardMaterial({ color: rimHex, roughness: 0.18, metalness: 0.9, envMapIntensity: 1.5 });
  const detailGroup = new T.Group();
  detailGroup.scale.setScalar(sc);
  spinGroup.add(detailGroup);
  // Simplified LOD1 wheel face visible beyond 48m on rivals
  const lodDisc = new T.Mesh(
    new T.CylinderGeometry(0.228 * sc, 0.228 * sc, 0.025, 14),
    new T.MeshStandardMaterial({ color: rimHex, roughness: 0.35, metalness: 0.72 }),
  );
  lodDisc.rotation.z = Math.PI / 2;
  lodDisc.position.x = sideSign * 0.115 * sc;
  lodDisc.visible = false;
  spinGroup.add(lodDisc);

  const lip = new T.Mesh(new T.TorusGeometry(0.232, 0.017, 10, 26), rimMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = sideSign * 0.122;
  detailGroup.add(lip);

  if (wheelStyle === 0) {
    for (let i = 0; i < 5; i++) {
      const baseA = (i / 5) * Math.PI * 2;
      for (const spread of [-0.14, 0.14]) {
        const arm = new T.Mesh(new T.BoxGeometry(0.022, 0.22, 0.019), rimMat);
        const a = baseA + spread;
        arm.position.set(sideSign * 0.116, Math.cos(a) * 0.115, Math.sin(a) * 0.115);
        arm.rotation.x = a;
        detailGroup.add(arm);
      }
    }
    const centerLock = new T.Mesh(
      new T.CylinderGeometry(0.056, 0.056, 0.068, 6),
      new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.22, metalness: 0.86 }),
    );
    centerLock.rotation.z = Math.PI / 2;
    centerLock.position.x = sideSign * 0.124;
    detailGroup.add(centerLock);
  } else if (wheelStyle === 1) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ray = new T.Mesh(new T.BoxGeometry(0.028, 0.44, 0.046), rimMat);
      ray.position.x = sideSign * 0.108;
      ray.rotation.x = a;
      detailGroup.add(ray);
    }
    const hub = new T.Mesh(
      new T.CylinderGeometry(0.06, 0.06, 0.055, 16),
      new T.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.3, metalness: 0.85 }),
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * 0.114;
    detailGroup.add(hub);
  } else if (wheelStyle === 2) {
    const discCover = new T.Mesh(
      new T.CylinderGeometry(0.222, 0.222, 0.02, 24),
      new T.MeshStandardMaterial({ color: rimHex, roughness: 0.26, metalness: 0.82 }),
    );
    discCover.rotation.z = Math.PI / 2;
    discCover.position.x = sideSign * 0.118;
    detailGroup.add(discCover);
    const vaneMat = new T.MeshStandardMaterial({ color: 0x1c222c, roughness: 0.45, metalness: 0.55 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const vane = new T.Mesh(new T.BoxGeometry(0.026, 0.11, 0.016), vaneMat);
      vane.position.set(sideSign * 0.123, Math.cos(a) * 0.165, Math.sin(a) * 0.165);
      vane.rotation.x = a + 0.3;
      detailGroup.add(vane);
    }
    const lockCap = new T.Mesh(
      new T.CylinderGeometry(0.052, 0.052, 0.044, 12),
      new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.25, metalness: 0.85 }),
    );
    lockCap.rotation.z = Math.PI / 2;
    lockCap.position.x = sideSign * 0.126;
    detailGroup.add(lockCap);
  } else if (wheelStyle === 3) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const offset of [-0.022, 0.022]) {
        const blade = new T.Mesh(new T.BoxGeometry(0.024, 0.44, 0.016), rimMat);
        blade.position.set(sideSign * 0.116, Math.sin(a) * offset, -Math.cos(a) * offset);
        blade.rotation.x = a;
        detailGroup.add(blade);
      }
    }
    const hub = new T.Mesh(
      new T.CylinderGeometry(0.05, 0.05, 0.058, 14),
      new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.28, metalness: 0.82 }),
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * 0.12;
    detailGroup.add(hub);
  } else {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fin = new T.Mesh(new T.BoxGeometry(0.02, 0.44, 0.014), rimMat);
      fin.position.x = sideSign * 0.118;
      fin.rotation.x = a;
      detailGroup.add(fin);
    }
    const hub = new T.Mesh(
      new T.CylinderGeometry(0.068, 0.068, 0.054, 16),
      new T.MeshStandardMaterial({ color: rimHex, roughness: 0.25, metalness: 0.86 }),
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * 0.12;
    detailGroup.add(hub);
  }

  // Ventilated carbon-ceramic brake disc spins with wheel; caliper & wishbone arms stay on upright!
  const disc = new T.Mesh(new T.CylinderGeometry(0.188, 0.188, 0.03, 22), sharedDiscMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sideSign * 0.064;
  detailGroup.add(disc);

  const caliper = new T.Mesh(
    new T.BoxGeometry(0.076 * sc, 0.145 * sc, 0.084 * sc),
    new T.MeshStandardMaterial({ color: caliperHex, roughness: 0.22, metalness: 0.56 }),
  );
  caliper.position.set(sideSign * 0.074 * sc, 0.052 * sc, 0.128 * sc);
  knuckle.add(caliper);

  // Articulated upper & lower double-wishbone control arms pivoting at knuckle ball-joints!
  const suspArms = [];
  for (const armY of [-0.08, 0.09]) {
    const armPivot = new T.Group();
    armPivot.position.set(0, armY * sc, 0);
    const armGeo = new T.CylinderGeometry(0.014, 0.014, 0.28 * sc, 6);
    armGeo.rotateZ(Math.PI / 2);
    armGeo.translate(-sideSign * 0.14 * sc, 0, 0);
    const armMesh = new T.Mesh(armGeo, sharedSuspArmMat);
    armPivot.add(armMesh);
    knuckle.add(armPivot);
    suspArms.push(armPivot);
  }

  // Dedicated per-wheel tyre contact patch AO decal (grounds each tyre onto tarmac!)
  const contactAo = new T.Mesh(
    new T.PlaneGeometry(0.46 * sc, 0.64 * sc),
    new T.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  contactAo.rotation.x = -Math.PI / 2;
  contactAo.position.y = -outerR + 0.018;
  knuckle.add(contactAo);

  return { knuckle, spinGroup, detailGroup, lodDisc, contactAo, suspArms };
}

function applyLiveryShader(mat, pat, accentHex) {
  if (!pat || pat === 0) return;
  const col = new T.Color(accentHex);
  mat.customProgramCacheKey = () => `topracing_livery_${pat}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLiveryAccent = { value: col };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCarPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCarPos = position;");
    let snippet = "";
    if (pat === 1) {
      snippet =
        "if (vCarPos.y > 0.34 && abs(abs(vCarPos.x) - 0.15) < 0.082) { diffuseColor.rgb = mix(diffuseColor.rgb, uLiveryAccent, 0.92); }";
    } else if (pat === 2) {
      snippet =
        "if (abs(vCarPos.x) > 0.66 && vCarPos.z > -1.38 && vCarPos.z < 1.38 && abs((vCarPos.y - 0.56) - vCarPos.z * 0.16) < 0.145) { diffuseColor.rgb = mix(diffuseColor.rgb, uLiveryAccent, 0.92); }";
    } else if (pat === 3) {
      snippet =
        "if ((abs(vCarPos.x) > 0.70 && abs(vCarPos.z - 0.05) < 0.44 && vCarPos.y > 0.40 && vCarPos.y < 0.78) || (vCarPos.y > 0.98 && abs(vCarPos.z - 0.16) < 0.66 && abs(vCarPos.x) < 0.58)) { diffuseColor.rgb = mix(diffuseColor.rgb, uLiveryAccent, 0.90); }";
    } else if (pat === 4) {
      snippet =
        "if ((vCarPos.z < -0.58 && abs(vCarPos.x) < 0.68 && vCarPos.y > 0.40) || (vCarPos.y > 0.96 && abs(vCarPos.z - 0.12) < 0.72 && abs(vCarPos.x) < 0.62)) { float wv = 0.065 + 0.035 * step(0.5, fract((vCarPos.x + vCarPos.z) * 28.0)); diffuseColor.rgb = vec3(wv, wv * 1.04, wv * 1.12); }";
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCarPos;\nuniform vec3 uLiveryAccent;")
      .replace("#include <color_fragment>", `#include <color_fragment>\n${snippet}`);
  };
}

function buildLiveryOverlay() {
  // Skin-tight livery patterns are rendered directly on BodyPaint via applyLiveryShader (zero floating overlay boxes!)
  return new T.Group();
}

// Exact per-vehicle fitment specs across ALL 10 selectable cars (0-4 PBR masters, 5-9 Blender 5.2.3 rebuilt)
const CAR_FITMENT_SPECS = [
  { frontLipZ: -2.14, frontLipW: 1.88, sillY: 0.14, skirtX: 0.92, skirtLen: 2.25, deckY: 0.88, deckZ: 1.94, wingW: 1.84, plateY: 0.44, plateZ: 2.17, exX: 0.18, exY: 0.34, exZ: 2.14 }, // 0: Apex GT3 RS
  { frontLipZ: -2.14, frontLipW: 1.94, sillY: 0.13, skirtX: 0.96, skirtLen: 2.30, deckY: 0.82, deckZ: 1.96, wingW: 1.86, plateY: 0.44, plateZ: 2.17, exX: 0.18, exY: 0.72, exZ: 2.12 }, // 1: Vendetta V8 GT
  { frontLipZ: -2.12, frontLipW: 1.84, sillY: 0.15, skirtX: 0.90, skirtLen: 2.32, deckY: 0.96, deckZ: 1.94, wingW: 1.80, plateY: 0.56, plateZ: 2.18, exX: 0.48, exY: 0.34, exZ: 2.12 }, // 2: Raijin AWD-R
  { frontLipZ: -2.08, frontLipW: 1.86, sillY: 0.14, skirtX: 0.91, skirtLen: 2.20, deckY: 0.84, deckZ: 1.86, wingW: 1.80, plateY: 0.44, plateZ: 2.13, exX: 0.46, exY: 0.33, exZ: 2.06 }, // 3: Kitsune Coupe
  { frontLipZ: -2.18, frontLipW: 1.92, sillY: 0.13, skirtX: 0.94, skirtLen: 2.36, deckY: 0.82, deckZ: 1.98, wingW: 1.88, plateY: 0.56, plateZ: 2.17, exX: 0.28, exY: 0.48, exZ: 2.12 }, // 4: Voltara Hyper-EV
  { frontLipZ: -2.18, frontLipW: 1.80, sillY: 0.19, skirtX: 0.85, skirtLen: 2.26, deckY: 0.84, deckZ: 2.02, wingW: 1.72, plateY: 0.48, plateZ: 2.32, exX: 0.47, exY: 0.26, exZ: 2.31 }, // 5: Ironclad 427
  { frontLipZ: -1.96, frontLipW: 1.76, sillY: 0.22, skirtX: 0.83, skirtLen: 2.04, deckY: 1.38, deckZ: 1.56, wingW: 1.58, plateY: 0.50, plateZ: 2.02, exX: 0.17, exY: 0.30, exZ: 2.00 }, // 6: Mistral Rally RS
  { frontLipZ: -2.16, frontLipW: 1.86, sillY: 0.34, skirtX: 0.89, skirtLen: 2.26, deckY: 1.66, deckZ: 1.64, wingW: 1.66, plateY: 0.50, plateZ: 2.31, exX: 0.52, exY: 0.40, exZ: 2.29 }, // 7: Nomad Trail X
  { frontLipZ: -2.06, frontLipW: 1.70, sillY: 0.19, skirtX: 0.81, skirtLen: 2.10, deckY: 0.72, deckZ: 1.92, wingW: 1.62, plateY: 0.44, plateZ: 2.21, exX: 0.40, exY: 0.26, exZ: 2.20 }, // 8: Monza 68 Classic
  { frontLipZ: -2.16, frontLipW: 1.82, sillY: 0.15, skirtX: 0.86, skirtLen: 2.22, deckY: 0.78, deckZ: 1.98, wingW: 1.76, plateY: 0.42, plateZ: 2.30, exX: 0.14, exY: 0.50, exZ: 2.28 }, // 9: Aether Concept X
];

function buildAeroWing(wingIdx, modelIdx, aeroKit = 0) {
  const g = new T.Group();
  const fit = CAR_FITMENT_SPECS[modelIdx] || CAR_FITMENT_SPECS[0];
  const carbon = new T.MeshStandardMaterial({ map: carbonWeaveTex, roughness: 0.3, metalness: 0.48 });

  if (aeroKit) {
    const frontLip = new T.Mesh(new T.BoxGeometry(fit.frontLipW, 0.042, 0.38), carbon);
    frontLip.position.set(0, fit.sillY, fit.frontLipZ);
    g.add(frontLip);
    for (const sx of [-1, 1]) {
      const skirt = new T.Mesh(new T.BoxGeometry(0.11, 0.042, fit.skirtLen), carbon);
      skirt.position.set(sx * fit.skirtX, fit.sillY + 0.01, 0.0);
      g.add(skirt);
    }
  }

  if (wingIdx === 0) return g;
  const deckY = fit.deckY;
  const deckZ = fit.deckZ;
  const wW = fit.wingW;
  const pylonX = wW * 0.24;
  const endX = wW * 0.5;
  const isRoofMount = modelIdx === 6 || modelIdx === 7;
  const hMain = isRoofMount ? 0.14 : 0.30;
  if (wingIdx === 1 || wingIdx === 3) {
    const blade = new T.Mesh(new T.BoxGeometry(wW, 0.05, 0.32), carbon);
    blade.position.set(0, deckY + hMain, deckZ);
    blade.rotation.x = 0.12;
    g.add(blade);
    if (wingIdx === 3) {
      const blade2 = new T.Mesh(new T.BoxGeometry(wW * 0.97, 0.042, 0.22), carbon);
      blade2.position.set(0, deckY + hMain + 0.15, deckZ + 0.09);
      blade2.rotation.x = 0.22;
      g.add(blade2);
    }
    for (const s of [-1, 1]) {
      const pylon = new T.Mesh(new T.BoxGeometry(0.042, hMain + 0.04, 0.18), carbon);
      pylon.position.set(s * pylonX, deckY + hMain * 0.5, deckZ - 0.03);
      g.add(pylon);
      const endplate = new T.Mesh(new T.BoxGeometry(0.032, wingIdx === 3 ? 0.38 : 0.24, 0.40), carbon);
      endplate.position.set(s * endX, deckY + hMain + (wingIdx === 3 ? 0.05 : -0.01), deckZ);
      g.add(endplate);
    }
  } else {
    const duck = new T.Mesh(new T.BoxGeometry(wW * 0.86, 0.072, 0.24), carbon);
    duck.position.set(0, deckY + 0.06, deckZ + 0.03);
    duck.rotation.x = 0.36;
    g.add(duck);
  }
  return g;
}

function buildCarRig(cfgRaw, isPlayerSlot = false) {
  const cfg = normalizeCarConfig(cfgRaw);
  const liv = getLivery(cfg.paint);
  const fin = FINISHES[cfg.finish] || FINISHES[0];
  const rimCol = RIM_COLORS[cfg.rim]?.hex || "#c4cdd6";
  const calCol = CALIPER_COLORS[cfg.caliper]?.hex || liv.caliper;
  const stanceOffset = STANCES[cfg.stance]?.yOffset || 0;
  const modelIdx = cfg.model;
  const boosterIdx = cfg.booster || 0;

  const root = new T.Group();
  root.rotation.order = "YXZ";
  const chassis = new T.Group();
  chassis.position.y = stanceOffset;
  root.add(chassis);

  const shadowDecal = new T.Mesh(
    new T.PlaneGeometry(2.68, 5.15),
    new T.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.y = 0.024;
  root.add(shadowDecal);

  const bodyHolder = new T.Group();
  chassis.add(bodyHolder);
  const paintMats = [];
  const headLensMats = [];
  const tailLensMats = [];

  function mountBodyMesh() {
    disposeChildren(bodyHolder);
    paintMats.length = 0;
    headLensMats.length = 0;
    tailLensMats.length = 0;
    const tpl = modelTemplates[modelIdx];
    const usePhysical =
      isPlayerSlot && graphicsQuality !== "battery" && graphicsQuality !== "low" && graphicsQuality !== "performance";
    if (tpl) {
      const clone = tpl.clone(true);
      clone.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        const srcMat = node.material;
        const mName = (srcMat?.name || "").toLowerCase();

        const isSplineCar = modelIdx >= 5;
        const keepOriginal =
          !isSplineCar &&
          ((modelIdx === 0 && cfg.paint === 0) ||
            (modelIdx === 1 && cfg.paint === 1) ||
            (modelIdx === 2 && cfg.paint === 2) ||
            (modelIdx === 3 && cfg.paint === 3) ||
            (modelIdx === 4 && cfg.paint === 7));
        const sharedAtlasMap =
          !isSplineCar && srcMat?.map
            ? keepOriginal
              ? srcMat.map
              : buildRecoloredTexture(srcMat.map, liv.hex, modelIdx)
            : srcMat?.map || null;

        if (mName.includes("wheelwell")) {
          node.material = new T.MeshStandardMaterial({
            color: 0x0a0c10,
            roughness: 0.92,
            metalness: 0.04,
          });
        } else if (mName.includes("glass")) {
          // Vehicles 0-4 keep their smooth 1024px UV window seal borders (zero jagged sawtooth!) with mirror glass clearcoat;
          // Vehicles 5-9 have dedicated transparent lofted glass over visible 3D interiors.
          node.material = !isSplineCar && sharedAtlasMap
            ? new T.MeshPhysicalMaterial({
                map: sharedAtlasMap,
                color: 0xffffff,
                metalness: 0.18,
                roughness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                envMapIntensity: 2.2,
              })
            : new T.MeshPhysicalMaterial({
                color: 0x0b121c,
                metalness: 0.14,
                roughness: 0.05,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                transparent: true,
                opacity: 0.56,
                envMapIntensity: 2.0,
              });
          if (isSplineCar) node.castShadow = false;
        } else if (mName.includes("carbon")) {
          node.material = !isSplineCar && sharedAtlasMap
            ? new T.MeshStandardMaterial({
                map: sharedAtlasMap,
                color: 0xffffff,
                roughness: 0.46,
                metalness: 0.24,
                envMapIntensity: 0.85,
              })
            : new T.MeshStandardMaterial({
                map: carbonWeaveTex,
                color: 0x262b34,
                roughness: 0.44,
                metalness: 0.28,
                envMapIntensity: 0.8,
              });
        } else if (mName.includes("interior")) {
          node.material = new T.MeshStandardMaterial({
            color: 0x16181f,
            roughness: 0.88,
            metalness: 0.05,
          });
        } else if (mName.includes("chrome")) {
          node.material = new T.MeshStandardMaterial({
            color: 0xd8dfe8,
            roughness: 0.15,
            metalness: 0.94,
            envMapIntensity: 1.8,
          });
        } else if (mName.includes("headlamp")) {
          const hm = new T.MeshStandardMaterial({
            color: 0xf4f8ff,
            emissive: new T.Color(0xfff6e5),
            emissiveIntensity: 0.90,
            roughness: 0.08,
            metalness: 0.12,
          });
          node.material = hm;
          headLensMats.push(hm);
        } else if (mName.includes("taillamp")) {
          const tm = new T.MeshStandardMaterial({
            color: 0x8a0c0c,
            emissive: new T.Color(0xff1810),
            emissiveIntensity: 0.85,
            roughness: 0.12,
            metalness: 0.12,
          });
          node.material = tm;
          tailLensMats.push(tm);
        } else {
          // BodyPaint: dedicated clearcoat metallic automotive paint strictly on coachwork!
          const mapTex = sharedAtlasMap;
          const tintCol = isSplineCar ? new T.Color(liv.hex) : new T.Color(0xffffff);
          node.material = usePhysical
            ? new T.MeshPhysicalMaterial({
                map: mapTex || null,
                normalMap: srcMat.normalMap || null,
                roughnessMap: srcMat.roughnessMap || null,
                metalnessMap: srcMat.metalnessMap || null,
                color: tintCol,
                metalness: fin.metalness,
                roughness: fin.roughness,
                clearcoat: fin.clearcoat,
                clearcoatRoughness: Math.max(0.07, fin.clearcoatRoughness),
                envMapIntensity: fin.env * 0.96,
              })
            : new T.MeshStandardMaterial({
                map: mapTex || null,
                roughnessMap: srcMat.roughnessMap || null,
                color: tintCol,
                metalness: fin.metalness * 0.9,
                roughness: Math.max(0.18, fin.roughness),
                envMapIntensity: fin.env * 0.85,
              });
          const liveryAccent = cfg.paint === 1 || cfg.paint === 5 ? 0xf4f4f2 : 0xff4938;
          applyLiveryShader(node.material, cfg.pattern || 0, liveryAccent);
          paintMats.push({
            mat: node.material,
            baseRough: node.material.roughness,
            baseCoat: node.material.clearcoat || 0,
            baseColor: node.material.color.clone(),
          });
        }
      });
      bodyHolder.add(clone);
    } else if (modelLoadErrors.has(modelIdx)) {
      updateAssetStatus(`Vehicle asset failed to load (${PLAYABLE_CAR_SPECS[modelIdx]?.url || modelIdx}) — reload required`, true);
    } else {
      updateAssetStatus(`Streaming 3D vehicle chassis...`, false);
    }
    bodyHolder.add(buildLiveryOverlay(cfg));
    bodyHolder.add(buildAeroWing(cfg.wing, modelIdx, cfg.aeroKit));
  }
  mountBodyMesh();

  // Dynamic 3D Driver Number & Name Plate mounted cleanly flush on rear bumper recess (zero clipping on all 10 cars!)
  const carFit = CAR_FITMENT_SPECS[modelIdx] || CAR_FITMENT_SPECS[0];
  if (isPlayerSlot) {
    const plateMesh = new T.Mesh(
      new T.PlaneGeometry(0.46, 0.115),
      new T.MeshBasicMaterial({ map: plateTex }),
    );
    plateMesh.position.set(0, carFit.plateY, carFit.plateZ);
    chassis.add(plateMesh);
  }

  const discMat = new T.MeshStandardMaterial({
    color: 0xa2acb8,
    emissive: new T.Color(0xff4208),
    emissiveIntensity: 0,
    roughness: 0.3,
    metalness: 0.9,
  });

  // Exact per-model flush wheel track & hub centers for all 10 vehicles (0-4 PBR masters, 5-9 Blender 5.2.3 rebuilt)
  const hubSpecs = [
    { zF: -1.22, zR: 1.185, xF: 0.792, xR: 0.808, yF: 0.34, yR: 0.345 }, // 0: Apex GT3 RS
    { zF: -1.13, zR: 1.365, xF: 0.785, xR: 0.81, yF: 0.33, yR: 0.34 },   // 1: Vendetta V8 GT
    { zF: -1.31, zR: 1.2, xF: 0.725, xR: 0.745, yF: 0.335, yR: 0.34 },   // 2: Raijin AWD-R
    { zF: -1.275, zR: 1.22, xF: 0.765, xR: 0.772, yF: 0.325, yR: 0.33 }, // 3: Kitsune Coupe
    { zF: -1.24, zR: 1.48, xF: 0.8, xR: 0.8, yF: 0.335, yR: 0.345 },     // 4: Voltara Hyper-EV
    { zF: -1.32, zR: 1.32, xF: 0.83, xR: 0.85, yF: 0.35, yR: 0.355 },    // 5: Ironclad 427 Muscle
    { zF: -1.2, zR: 1.2, xF: 0.81, xR: 0.82, yF: 0.348, yR: 0.348 },     // 6: Mistral Rally RS
    { zF: -1.34, zR: 1.34, xF: 0.87, xR: 0.87, yF: 0.42, yR: 0.42 },     // 7: Nomad Trail X SUV
    { zF: -1.22, zR: 1.22, xF: 0.79, xR: 0.81, yF: 0.335, yR: 0.34 },    // 8: Monza 68 Classic
    { zF: -1.3, zR: 1.3, xF: 0.84, xR: 0.85, yF: 0.335, yR: 0.345 },     // 9: Aether Concept X
  ][modelIdx] || { zF: -1.24, zR: 1.24, xF: 0.78, xR: 0.8, yF: 0.335, yR: 0.34 };
  const wheelDefs = [
    { name: "FL", x: -hubSpecs.xF, y: hubSpecs.yF, z: hubSpecs.zF, front: true, left: true },
    { name: "FR", x: hubSpecs.xF, y: hubSpecs.yF, z: hubSpecs.zF, front: true, left: false },
    { name: "RL", x: -hubSpecs.xR, y: hubSpecs.yR, z: hubSpecs.zR, front: false, left: true },
    { name: "RR", x: hubSpecs.xR, y: hubSpecs.yR, z: hubSpecs.zR, front: false, left: false },
  ];
  const tyreOuterR = modelIdx === 7 ? 0.415 : 0.338;
  const wheels = wheelDefs.map((w) => {
    const rig = buildWheelAssembly(rimCol, calCol, cfg.wheel, w.left, discMat, tyreOuterR);
    rig.knuckle.position.set(w.x, w.y, w.z);
    root.add(rig.knuckle);
    return { ...w, ...rig, tyreOuterR };
  });

  // Working LED Headlights, Brake Lights, White Reverse Lights & Booster Plasma Jets!
  const drlMat = new T.MeshBasicMaterial({ color: new T.Color(1.36, 1.32, 1.22) });
  const brakeMat = new T.MeshBasicMaterial({ color: new T.Color(0.52, 0.02, 0.03) });
  const revMat = new T.MeshBasicMaterial({ color: new T.Color(0.18, 0.2, 0.24) });
  const flamePair = boosterFlameTextures[boosterIdx] || boosterFlameTextures[0];
  const flameOuterMat = new T.MeshBasicMaterial({
    map: flamePair.outer,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const flameCoreMat = new T.MeshBasicMaterial({
    map: flamePair.core,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });

  const outerGeo = new T.PlaneGeometry(0.3, 1.24);
  outerGeo.translate(0, -0.62, 0);
  const coreGeo = new T.PlaneGeometry(0.19, 0.94);
  coreGeo.translate(0, -0.47, 0);

  const flameMeshes = [];
  for (const s of [-1, 1]) {
    // All 10 GLBs carry molded 3D headlamp housings (HeadlampLens / UV lenses); keep zero protruding whisker boxes!
    if (modelIdx === 0) {
      // Flagship GT3 RS quad-point LED DRL ring tucked cleanly inside front headlamp housing
      const gt3Head = new T.Mesh(new T.TorusGeometry(0.040, 0.008, 8, 18), drlMat);
      gt3Head.position.set(s * 0.635, 0.565, -1.86);
      gt3Head.rotation.set(-0.38, s * -0.22, 0);
      chassis.add(gt3Head);
    }

    if (modelIdx === 2) {
      for (const offset of [0.36, 0.5]) {
        const ring = new T.Mesh(new T.TorusGeometry(0.036, 0.008, 8, 18), brakeMat);
        ring.position.set(s * offset, 0.81, 2.04);
        chassis.add(ring);
      }
    } else if (modelIdx === 0) {
      // Flush ruby LED tail bar contoured into GT3 rear fascia
      const gt3Tail = new T.Mesh(new T.BoxGeometry(0.24, 0.024, 0.024), brakeMat);
      gt3Tail.position.set(s * 0.43, 0.72, 2.03);
      gt3Tail.rotation.y = s * 0.32;
      chassis.add(gt3Tail);
    } else if (modelIdx === 3) {
      const rxTail = new T.Mesh(new T.BoxGeometry(0.38, 0.034, 0.024), brakeMat);
      rxTail.position.set(s * 0.44, 0.72, 2.05);
      chassis.add(rxTail);
    } else if (modelIdx === 4) {
      const valkTail = new T.Mesh(new T.BoxGeometry(0.22, 0.016, 0.02), brakeMat);
      valkTail.position.set(s * 0.46, 0.59, 2.06);
      valkTail.rotation.y = s * 0.22;
      chassis.add(valkTail);
    } else if (modelIdx === 1) {
      const tailBlade = new T.Mesh(new T.BoxGeometry(0.32, 0.022, 0.024), brakeMat);
      tailBlade.position.set(s * 0.5, 0.665, 2.09);
      tailBlade.rotation.y = s * 0.24;
      chassis.add(tailBlade);
    }

    const revLamp = new T.Mesh(new T.BoxGeometry(0.12, 0.02, 0.02), revMat);
    revLamp.position.set(s * 0.22, modelIdx === 7 ? 0.78 : 0.60, modelIdx === 3 ? 2.06 : 2.10);
    chassis.add(revLamp);

    const exX = s * carFit.exX;
    const exY = carFit.exY;
    const exZ = carFit.exZ;
    const jetGroup = new T.Group();
    jetGroup.position.set(exX, exY, exZ);
    jetGroup.rotation.x = -Math.PI / 2;
    for (const rotY of [0, Math.PI / 2]) {
      const oPlane = new T.Mesh(outerGeo, flameOuterMat);
      oPlane.rotation.y = rotY;
      jetGroup.add(oPlane);
      const cPlane = new T.Mesh(coreGeo, flameCoreMat);
      cPlane.rotation.y = rotY;
      jetGroup.add(cPlane);
    }
    chassis.add(jetGroup);
    flameMeshes.push(jetGroup);
  }

  return {
    root,
    chassis,
    bodyHolder,
    paintMats,
    headLensMats,
    tailLensMats,
    wheels,
    discMat,
    brakeMat,
    revMat,
    flameOuterMat,
    flameCoreMat,
    flameMeshes,
    mountBodyMesh,
    wheelAngles: [0, 0, 0, 0],
    stanceOffset,
    cfgKey: `${encodeCarConfig(cfg)}:${isPlayerSlot ? 1 : 0}`,
  };
}

function buildTrafficRig() {
  const root = new T.Group();
  root.rotation.order = "YXZ";
  const bodyHolder = new T.Group();
  root.add(bodyHolder);

  const shadowDecal = new T.Mesh(
    new T.PlaneGeometry(2.4, 4.7),
    new T.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.y = 0.022;
  root.add(shadowDecal);

  function mountMesh() {
    disposeChildren(bodyHolder);
    if (trafficSedanTemplate) {
      bodyHolder.add(trafficSedanTemplate.clone(true));
    } else {
      const box = new T.Mesh(
        new T.BoxGeometry(1.82, 1.32, 4.4),
        new T.MeshStandardMaterial({ color: 0xbac3ce, roughness: 0.35, metalness: 0.55 }),
      );
      box.position.y = 0.72;
      bodyHolder.add(box);
    }
  }
  mountMesh();

  const tHead = new T.MeshBasicMaterial({ color: new T.Color(2.0, 1.9, 1.7) });
  const tTail = new T.MeshBasicMaterial({ color: new T.Color(2.2, 0.12, 0.08) });
  for (const s of [-1, 1]) {
    const hl = new T.Mesh(new T.BoxGeometry(0.28, 0.08, 0.06), tHead);
    hl.position.set(s * 0.64, 0.64, -2.18);
    root.add(hl);
    const tl = new T.Mesh(new T.BoxGeometry(0.32, 0.08, 0.06), tTail);
    tl.position.set(s * 0.64, 0.72, 2.18);
    root.add(tl);
  }
  return { root, mountMesh };
}

const slotPool = Array.from({ length: GRID_SIZE }, () => ({ cfgKey: "", rig: null }));
const trafficPool = Array.from({ length: 8 }, () => null);

function ensureVehicle(slotId, cfgRaw, isPlayerSlot = false) {
  const cfg = normalizeCarConfig(cfgRaw);
  ensureModelLoaded(cfg.model);
  const key = `${encodeCarConfig(cfg)}:${isPlayerSlot ? 1 : 0}`;
  const entry = slotPool[slotId];
  if (entry.rig && entry.cfgKey === key) return entry.rig;
  if (entry.rig) disposeGroup(entry.rig.root);
  const rig = buildCarRig(cfg, isPlayerSlot);
  scene.add(rig.root);
  entry.rig = rig;
  entry.cfgKey = key;
  return rig;
}

function ensureTrafficRig(idx) {
  ensureTrafficSedanLoaded();
  if (!trafficPool[idx]) {
    trafficPool[idx] = buildTrafficRig();
    scene.add(trafficPool[idx].root);
  }
  return trafficPool[idx];
}

// =========================================================================
// ON-DEMAND LAZY FORGE GLB LOADING + GPU TEXTURE DOWNSAMPLING (85% LESS VRAM!)
// =========================================================================

let safetyTruckTemplate = null;
let trafficSedanTemplate = null;
const modelLoading = new Set();
const modelLoadErrors = new Set();
const vehicleAuditMap = {};
window.__TOPRACING_VEHICLE_AUDIT__ = vehicleAuditMap;

function updateAssetStatus(msg, isError = false) {
  const el = document.getElementById("asset-status");
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.classList.remove("error");
    return;
  }
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
  el.hidden = false;
}

function recordVehicleAudit(modelIdx, url, root) {
  let tris = 0;
  let meshes = 0;
  const mats = new Set();
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root);
  const sz = box.getSize(new T.Vector3());
  root.traverse((n) => {
    if (!n.isMesh) return;
    meshes++;
    const g = n.geometry;
    if (g) {
      tris += g.index ? Math.round(g.index.count / 3) : Math.round((g.attributes.position?.count || 0) / 3);
    }
    const ms = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of ms) if (m?.name) mats.add(m.name);
  });
  vehicleAuditMap[modelIdx] = {
    url,
    meshes,
    triangles: tris,
    materials: [...mats],
    bbox: { width: Number(sz.x.toFixed(3)), height: Number(sz.y.toFixed(3)), length: Number(sz.z.toFixed(3)) },
    fallbackUsed: false,
  };
}

let safetyTruckLoading = false;
let trafficSedanLoading = false;
const loader = new GLTFLoader();

const PLAYABLE_CAR_SPECS = [
  { url: "/assets/models/gt3.glb", len: 4.5, preAligned: true },
  { url: "/assets/models/supercar.glb", len: 4.48, preAligned: true },
  { url: "/assets/models/gtr.glb", len: 4.46, preAligned: true },
  { url: "/assets/models/jdm.glb", len: 4.38, preAligned: true },
  { url: "/assets/models/hypercar.glb", len: 4.54, preAligned: true },
  { url: "/assets/models/muscle.glb", len: 4.58, preAligned: true },
  { url: "/assets/models/rally.glb", len: 4.18, preAligned: true },
  { url: "/assets/models/suv.glb", len: 4.56, preAligned: true },
  { url: "/assets/models/classic.glb", len: 4.36, preAligned: true },
  { url: "/assets/models/concept.glb", len: 4.52, preAligned: true },
];

function downsampleTexture(tex, maxDim, isColor = false) {
  if (!tex?.image) return tex;
  const img = tex.image;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (!w || !h || (w <= maxDim && h <= maxDim)) return tex;
  const scale = maxDim / Math.max(w, h);
  const nw = Math.max(64, Math.round(w * scale));
  const nh = Math.max(64, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = nw;
  c.height = nh;
  const ctx2d = c.getContext("2d");
  ctx2d.drawImage(img, 0, 0, nw, nh);
  const out = new T.CanvasTexture(c);
  out.flipY = tex.flipY;
  out.wrapS = tex.wrapS;
  out.wrapT = tex.wrapT;
  out.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
  out.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.dispose();
  return out;
}

function normalizeForgeCarGlb(root, targetLen = 4.46, yLift = 0.04, maxColorDim = 1024, maxAuxDim = 512, preAligned = false) {
  const holder = new T.Group();
  if (!preAligned) {
    root.rotation.y = -Math.PI / 2;
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root);
    const sz = box.getSize(new T.Vector3());
    const scale = targetLen / Math.max(sz.x, sz.z, 0.001);
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    const box2 = new T.Box3().setFromObject(root);
    const ctr = box2.getCenter(new T.Vector3());
    root.position.set(-ctr.x, -box2.min.y + yLift, -ctr.z);
  }
  root.traverse((n) => {
    if (!n.isMesh) return;
    if (n.geometry) n.geometry.userData.sharedCachedGeo = true;
    if (!n.material) return;
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (!m) continue;
      m.userData = { ...(m.userData || {}), sharedCachedMat: true };
      if (m.map) m.map = downsampleTexture(m.map, maxColorDim, true);
      if (m.normalMap) m.normalMap = downsampleTexture(m.normalMap, maxAuxDim, false);
      if (m.roughnessMap) m.roughnessMap = downsampleTexture(m.roughnessMap, maxAuxDim, false);
      if (m.metalnessMap) m.metalnessMap = downsampleTexture(m.metalnessMap, maxAuxDim, false);
    }
  });
  holder.add(root);
  return holder;
}

function ensureModelLoaded(modelIdx) {
  if (modelTemplates[modelIdx] || modelLoading.has(modelIdx)) return;
  const spec = PLAYABLE_CAR_SPECS[modelIdx];
  if (!spec) return;
  modelLoading.add(modelIdx);
  modelLoadErrors.delete(modelIdx);
  loader.load(
    spec.url,
    (gltf) => {
      modelLoading.delete(modelIdx);
      const normalized = normalizeForgeCarGlb(gltf.scene, spec.len, 0.04, 1024, 512, !!spec.preAligned);
      modelTemplates[modelIdx] = normalized;
      recordVehicleAudit(modelIdx, spec.url, normalized);
      if (modelLoading.size === 0 && modelLoadErrors.size === 0) updateAssetStatus("");
      for (const entry of slotPool) {
        if (entry.rig) entry.rig.mountBodyMesh();
      }
    },
    undefined,
    (err) => {
      modelLoading.delete(modelIdx);
      modelLoadErrors.add(modelIdx);
      vehicleAuditMap[modelIdx] = { url: spec.url, error: String(err || "load_failed"), fallbackUsed: false };
      updateAssetStatus(`Vehicle 3D model failed to load (${spec.url}) — check connection & reload`, true);
    },
  );
}

function ensureSafetyTruckLoaded() {
  if (safetyTruckTemplate || safetyTruckLoading) return;
  safetyTruckLoading = true;
  loader.load(
    "/assets/models/safety-truck.glb",
    (gltf) => {
      const holder = normalizeForgeCarGlb(gltf.scene, 4.9, 0, 512, 256);
      holder.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = false;
          n.receiveShadow = true;
        }
      });
      safetyTruckTemplate = holder;
      attachPaddockVehicles();
    },
    undefined,
    () => {
      safetyTruckLoading = false;
    },
  );
}

function ensureTrafficSedanLoaded() {
  if (trafficSedanTemplate || trafficSedanLoading) return;
  trafficSedanLoading = true;
  loader.load(
    "/assets/models/traffic-sedan.glb",
    (gltf) => {
      const holder = normalizeForgeCarGlb(gltf.scene, 4.42, 0.02, 512, 256);
      holder.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
      trafficSedanTemplate = holder;
      attachPaddockVehicles();
      for (const tr of trafficPool) {
        if (tr) tr.mountMesh();
      }
    },
    undefined,
    () => {
      trafficSedanLoading = false;
    },
  );
}

// Lazily load paddock safety truck 2s after initial hero render so startup stays instant
setTimeout(ensureSafetyTruckLoaded, 2000);

// =========================================================================
// MAIN 60-120 FPS DIRECT MSAA RENDER LOOP + CINEMATIC CAMERAS & VFX
// =========================================================================

let lastDrawTime = 0;
let camLatSmooth = 0;
let camDriftSmooth = 0;
let camRollSmooth = 0;
let camPitchSmooth = 0;
let camHeadingSmooth = 0;
let camHeadingInit = false;
let prevCamMode = "chase";
let camBlendTimer = 0;
let camBlendFromPos = new T.Vector3();
let camBlendFromLook = new T.Vector3();
let smoothCamPos = new T.Vector3();
let smoothCamLook = new T.Vector3();
let camInitialized = false;
const scratchSunVec = new T.Vector3();
const dirtDustColor = new T.Color(0x6e5945);

// =========================================================================
// 3D FIRST-PERSON COCKPIT RIG (540-DEG STEERING WHEEL, DIGITAL DASH, WIPER)
// =========================================================================

const cockpitGroup = new T.Group();
cockpitGroup.visible = false;
scene.add(cockpitGroup);

const dashCanvas = document.createElement("canvas");
dashCanvas.width = 256;
dashCanvas.height = 96;
const dashTex = new T.CanvasTexture(dashCanvas);
dashTex.colorSpace = T.SRGBColorSpace;
let lastDashDrawAt = 0;

function updateCockpitDash(car, speedUnits) {
  const now = performance.now();
  if (now - lastDashDrawAt < 65) return;
  lastDashDrawAt = now;
  const ctx = dashCanvas.getContext("2d");
  ctx.fillStyle = "#0b0d12";
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = "#2d323e";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 92);
  // RPM shift bar across top
  const rpm = Math.max(0, Math.min(1, car.rpm || 0.16));
  const bars = Math.round(rpm * 14);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle =
      i < bars
        ? i >= 11
          ? "#ff4938"
          : i >= 7
            ? "#ffb020"
            : "#2ee59d"
        : "#1e232e";
    ctx.fillRect(12 + i * 16.6, 10, 13, 12);
  }
  const gearTxt = car.reversing || car.gear === -1 ? "R" : String(car.gear || 1);
  ctx.fillStyle = "#ff4938";
  ctx.font = "700 44px monospace";
  ctx.textAlign = "center";
  ctx.fillText(gearTxt, 56, 74);
  const spd =
    speedUnits === "mph"
      ? Math.round(Math.abs(car.v || 0) * 2.23694)
      : Math.round(Math.abs(car.v || 0) * 3.6);
  ctx.fillStyle = "#f4f4f2";
  ctx.font = "700 40px monospace";
  ctx.textAlign = "right";
  ctx.fillText(String(spd), 220, 74);
  ctx.fillStyle = "#a7abb3";
  ctx.font = "600 13px monospace";
  ctx.fillText(speedUnits === "mph" ? "MPH" : "KM/H", 244, 86);
  dashTex.needsUpdate = true;
}

const cockpitWheel = new T.Group();
const cockpitWiper = new T.Group();
(() => {
  const carbon = new T.MeshStandardMaterial({ map: carbonWeaveTex, roughness: 0.38, metalness: 0.42 });
  const alcantara = new T.MeshStandardMaterial({ color: 0x16181e, roughness: 0.92, metalness: 0.05 });
  const metal = new T.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.25, metalness: 0.85 });
  const redAccent = new T.MeshBasicMaterial({ color: 0xff4938 });
  const cyanAccent = new T.MeshBasicMaterial({ color: 0x55dfff });

  // Dashboard cowl + digital telemetry screen (positioned cleanly above steering wheel rim)
  const cowl = new T.Mesh(new T.BoxGeometry(1.55, 0.24, 0.46), alcantara);
  cowl.position.set(0, -0.35, -0.68);
  cockpitGroup.add(cowl);
  const binnacle = new T.Mesh(new T.BoxGeometry(0.36, 0.145, 0.06), carbon);
  binnacle.position.set(0, -0.125, -0.6);
  binnacle.rotation.x = -0.14;
  cockpitGroup.add(binnacle);
  const screen = new T.Mesh(new T.PlaneGeometry(0.33, 0.125), new T.MeshBasicMaterial({ map: dashTex }));
  screen.position.set(0, -0.125, -0.568);
  screen.rotation.x = -0.14;
  cockpitGroup.add(screen);

  // Subtle left & right A-pillars + top rollbar framing the sightline
  for (const s of [-1, 1]) {
    const pillar = new T.Mesh(new T.BoxGeometry(0.052, 0.94, 0.08), alcantara);
    pillar.position.set(s * 0.78, 0.12, -0.56);
    pillar.rotation.z = s * 0.18;
    cockpitGroup.add(pillar);
  }
  const topBar = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.56, 8), carbon);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.49, -0.52);
  cockpitGroup.add(topBar);

  // 540-degree GT3 Carbon Butterfly Steering Wheel (clear sightline to digital dash!)
  cockpitWheel.position.set(0, -0.305, -0.44);
  cockpitWheel.rotation.x = -0.16;
  const rimRing = new T.Mesh(new T.TorusGeometry(0.145, 0.016, 10, 28), alcantara);
  cockpitWheel.add(rimRing);
  const topStripe = new T.Mesh(new T.BoxGeometry(0.02, 0.032, 0.036), redAccent);
  topStripe.position.set(0, 0.145, 0);
  cockpitWheel.add(topStripe);
  const plate = new T.Mesh(new T.BoxGeometry(0.21, 0.068, 0.02), carbon);
  cockpitWheel.add(plate);
  for (const bx of [-0.068, 0.068]) {
    const btn = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.026, 8), bx < 0 ? redAccent : cyanAccent);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, 0.012, 0.008);
    cockpitWheel.add(btn);
  }
  const hubBoss = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.036, 14), metal);
  hubBoss.rotation.x = Math.PI / 2;
  cockpitWheel.add(hubBoss);
  cockpitGroup.add(cockpitWheel);

  // Wet-weather windscreen wiper pivot at lower cowl
  cockpitWiper.position.set(0.08, -0.23, -0.78);
  const blade = new T.Mesh(new T.BoxGeometry(0.014, 0.56, 0.012), carbon);
  blade.position.set(0, 0.28, 0);
  cockpitWiper.add(blade);
  cockpitWiper.visible = false;
  cockpitGroup.add(cockpitWiper);
})();

// =========================================================================
// TRANSLUCENT ELECTRIC CYAN GHOST CAR (PHASE 07 TIME-TRIAL / GHOST RACE)
// =========================================================================

const ghostCarGroup = new T.Group();
ghostCarGroup.rotation.order = "YXZ";
ghostCarGroup.visible = false;
(() => {
  const gMat = new T.MeshBasicMaterial({
    color: 0x55dfff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const gWire = new T.MeshBasicMaterial({
    color: 0xa5f3fc,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const gBody = new T.Mesh(new T.BoxGeometry(1.9, 0.58, 4.35), gMat);
  gBody.position.set(0, 0.56, 0);
  const gCabin = new T.Mesh(new T.BoxGeometry(1.38, 0.42, 1.8), gMat);
  gCabin.position.set(0, 0.98, 0.14);
  const gBodyW = new T.Mesh(new T.BoxGeometry(1.92, 0.6, 4.38), gWire);
  gBodyW.position.set(0, 0.56, 0);
  ghostCarGroup.add(gBody, gCabin, gBodyW);
})();
scene.add(ghostCarGroup);

// =========================================================================
// SOLO PHOTO MODE (FREE CAM, FOV, EXPOSURE, ROLL, SYNCHRONOUS PNG EXPORT)
// =========================================================================

const photoState = {
  active: false,
  yaw: 0.72,
  pitch: 0.18,
  dist: 5.6,
  panX: 0,
  panY: 0.65,
  fov: 42,
  roll: 0,
  exposure: 1.04,
  baseExposure: 1.04,
};

export function setPhotoMode(active, patch = {}) {
  const wasActive = photoState.active;
  photoState.active = !!active;
  if (photoState.active && !wasActive) {
    photoState.baseExposure = renderer.toneMappingExposure;
  }
  Object.assign(photoState, patch);
  if (photoState.active) {
    renderer.toneMappingExposure = Math.max(0.5, Math.min(1.8, Number(photoState.exposure) || 1.04));
  } else if (wasActive) {
    renderer.toneMappingExposure = photoState.baseExposure || 1.04;
  }
}

export function getPhotoState() {
  return { ...photoState };
}

export function capturePhotoPng(filename = "top-racing-photo.png") {
  return new Promise((resolve) => {
    renderer.render(scene, cam);
    renderer.domElement.toBlob((blob) => {
      if (!blob) return resolve(false);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve(true);
    }, "image/png");
  });
}

// =========================================================================
// V5.2 DEVELOPER COLLISION DEBUG OVERLAY (DISABLED BY DEFAULT, [Alt+C])
// Displays vehicle OBB bounds, nearby static/prop/trigger colliders by
// category, contact points & outward contact normal vectors.
// =========================================================================
let collisionDebugEnabled = false;
const COLL_DBG_MAX_VERTS = 16384;
const collDbgPos = new Float32Array(COLL_DBG_MAX_VERTS * 3);
const collDbgCol = new Float32Array(COLL_DBG_MAX_VERTS * 3);
const collDbgGeo = new T.BufferGeometry();
collDbgGeo.setAttribute("position", new T.BufferAttribute(collDbgPos, 3));
collDbgGeo.setAttribute("color", new T.BufferAttribute(collDbgCol, 3));
collDbgGeo.setDrawRange(0, 0);
const collDbgLines = new T.LineSegments(
  collDbgGeo,
  new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.92 }),
);
collDbgLines.frustumCulled = false;
collDbgLines.renderOrder = 999;
collDbgLines.visible = false;
scene.add(collDbgLines);

const _dbgCandBuf = [];

export function setCollisionDebug(on) {
  collisionDebugEnabled = !!on;
  collDbgLines.visible = collisionDebugEnabled;
  if (!collisionDebugEnabled) collDbgGeo.setDrawRange(0, 0);
}

function updateCollisionDebugOverlay(cars, myId, playerPos) {
  if (!collisionDebugEnabled || !activeTrackNet || !playerPos) {
    collDbgLines.visible = false;
    return;
  }
  collDbgLines.visible = true;
  let vi = 0;
  const pushSeg = (x1, y1, z1, x2, y2, z2, r, g, b) => {
    if (vi + 2 > COLL_DBG_MAX_VERTS) return;
    let p = vi * 3;
    collDbgPos[p] = x1; collDbgPos[p + 1] = y1; collDbgPos[p + 2] = z1;
    collDbgCol[p] = r;  collDbgCol[p + 1] = g;  collDbgCol[p + 2] = b;
    p += 3;
    collDbgPos[p] = x2; collDbgPos[p + 1] = y2; collDbgPos[p + 2] = z2;
    collDbgCol[p] = r;  collDbgCol[p + 1] = g;  collDbgCol[p + 2] = b;
    vi += 2;
  };
  const pushObb = (wx, wy, wz, cosA, sinA, hx, hz, hBox, r, g, b) => {
    const ux = cosA * hx, uz = sinA * hx;
    const vx = sinA * hz, vz = -cosA * hz;
    const x0 = wx - ux - vx, z0 = wz - uz - vz;
    const x1 = wx + ux - vx, z1 = wz + uz - vz;
    const x2 = wx + ux + vx, z2 = wz + uz + vz;
    const x3 = wx - ux + vx, z3 = wz - uz + vz;
    const y0 = wy + 0.12, y1 = wy + hBox;
    pushSeg(x0, y0, z0, x1, y0, z1, r, g, b);
    pushSeg(x1, y0, z1, x2, y0, z2, r, g, b);
    pushSeg(x2, y0, z2, x3, y0, z3, r, g, b);
    pushSeg(x3, y0, z3, x0, y0, z0, r, g, b);
    pushSeg(x0, y1, z0, x1, y1, z1, r, g, b);
    pushSeg(x1, y1, z1, x2, y1, z2, r, g, b);
    pushSeg(x2, y1, z2, x3, y1, z3, r, g, b);
    pushSeg(x3, y1, z3, x0, y1, z0, r, g, b);
    pushSeg(x0, y0, z0, x0, y1, z0, r, g, b);
    pushSeg(x1, y0, z1, x1, y1, z1, r, g, b);
    pushSeg(x2, y0, z2, x2, y1, z2, r, g, b);
    pushSeg(x3, y0, z3, x3, y1, z3, r, g, b);
  };
  const pushCircle = (wx, wy, wz, rad, hCyl, r, g, b) => {
    const segs = 12;
    const y0 = wy + 0.14;
    const y1 = wy + hCyl;
    for (let k = 0; k < segs; k++) {
      const a0 = (k / segs) * Math.PI * 2;
      const a1 = ((k + 1) / segs) * Math.PI * 2;
      const px0 = wx + Math.cos(a0) * rad, pz0 = wz + Math.sin(a0) * rad;
      const px1 = wx + Math.cos(a1) * rad, pz1 = wz + Math.sin(a1) * rad;
      pushSeg(px0, y0, pz0, px1, y0, pz1, r, g, b);
      pushSeg(px0, y1, pz0, px1, y1, pz1, r, g, b);
      if (k % 3 === 0) pushSeg(px0, y0, pz0, px0, y1, pz0, r, g, b);
    }
  };

  // 1. Dynamic Vehicle OBB bounds + live contact points & normals
  for (const c of cars) {
    if (!Number.isFinite(c.wx) || !Number.isFinite(c.wz)) continue;
    const veh = getVehicle(c.cfg?.model || 0);
    const isMe = c.id === myId;
    const gy = Number.isFinite(c.wy) ? c.wy : sampleTerrainMeshHeight(c.wx, c.wz);
    pushObb(
      c.wx,
      gy,
      c.wz,
      Math.cos(c.psi || 0),
      Math.sin(c.psi || 0),
      veh.hullHalfW || 0.95,
      veh.hullHalfL || 2.20,
      1.35,
      isMe ? 0.32 : 1.0,
      isMe ? 0.86 : 0.69,
      isMe ? 1.0 : 0.12,
    );
    if (c.lastContact) {
      const lc = c.lastContact;
      const cy = gy + 0.65;
      pushSeg(lc.wx - 0.35, cy, lc.wz, lc.wx + 0.35, cy, lc.wz, 1, 1, 1);
      pushSeg(lc.wx, cy, lc.wz - 0.35, lc.wx, cy, lc.wz + 0.35, 1, 1, 1);
      pushSeg(lc.wx, cy, lc.wz, lc.wx + lc.nx * 2.6, cy, lc.wz + lc.nz * 2.6, 1, 0.25, 0.95);
    }
  }

  // 2. Nearby Static & Lightweight Colliders within 95m via spatial hash broad phase
  const rSearch = 95;
  const nCand = queryColliderGrid(
    activeTrackNet,
    playerPos.x - rSearch,
    playerPos.z - rSearch,
    playerPos.x + rSearch,
    playerPos.z + rSearch,
    _dbgCandBuf,
  );
  for (let i = 0; i < nCand; i++) {
    const col = activeTrackNet.colliders[_dbgCandBuf[i]];
    if (!col) continue;
    const isLight = col.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP;
    const r = isLight ? 0.98 : 1.0;
    const g = isLight ? 0.80 : 0.28;
    const b = isLight ? 0.08 : 0.20;
    const gy = sampleTerrainMeshHeight(col.wx, col.wz);
    if (col.shape === "circle") {
      pushCircle(col.wx, gy, col.wz, col.r, isLight ? 1.8 : 2.8, r, g, b);
    } else {
      pushObb(col.wx, gy, col.wz, col.cosA, col.sinA, col.hx, col.hz, isLight ? 1.8 : 3.2, r, g, b);
    }
  }

  // 3. Nearby Non-Solid Triggers (Checkpoints & Drift Zones in Emerald Green)
  for (const tz of activeTrackNet.triggerZones || []) {
    if (Math.hypot(tz.wx - playerPos.x, tz.wz - playerPos.z) > 120) continue;
    const gy = sampleTerrainMeshHeight(tz.wx, tz.wz);
    pushObb(tz.wx, gy, tz.wz, Math.cos(tz.yaw), Math.sin(tz.yaw), tz.hx, tz.hz, 2.2, 0.18, 0.90, 0.62);
  }

  collDbgGeo.attributes.position.needsUpdate = true;
  collDbgGeo.attributes.color.needsUpdate = true;
  collDbgGeo.setDrawRange(0, vi);
}

export function draw(
  cars,
  myId,
  menu,
  time,
  trackId = "nurburgring",
  cameraMode = "chase",
  cine = null,
) {
  setTrack(trackId);
  const track = getTrack(trackId);
  const wNorm = normalizeWeather(weatherMode);
  const isNight = wNorm === "night" || (track.season === "shuto-night" && wNorm === "clear");
  const isWet = wNorm === "rain";
  const isSnowNow = wNorm === "snow" || track.season === "winter-snow";
  const rawDt = Math.min(0.05, Math.max(0.001, time - lastDrawTime));
  const timeScale = !menu && cine?.timeScale ? Math.max(0.22, Math.min(1, cine.timeScale)) : 1.0;
  const dt = rawDt;
  const vfxDt = rawDt * (0.45 + 0.55 * timeScale);
  lastDrawTime = time;

  // Automatic Adaptive FPS Governor: keeps laptops/mobile locked smoothly at 60-120 FPS!
  emaFrameDt = emaFrameDt * 0.94 + rawDt * 0.06;
  if (emaFrameDt > 0.0215) {
    slowFrameStreak++;
    if (slowFrameStreak > 45 && adaptiveDprScale > 0.85) {
      adaptiveDprScale = Math.max(0.85, adaptiveDprScale - 0.15);
      slowFrameStreak = 0;
      resize();
    }
  } else {
    slowFrameStreak = Math.max(0, slowFrameStreak - 1);
  }

  for (const flag of festivalFlags) {
    flag.rotation.z = Math.sin(time * 4.2 + flag.userData.phase) * 0.14;
  }
  windUniform.value = time;

  // Progressive 5-Light FIA Start Gantry Animation (1..5 red -> GREEN on GO!)
  if (startLightMeshes.length === 5) {
    const cClock = cine && typeof cine.clock === "number" ? cine.clock : 10;
    for (let i = 0; i < 5; i++) {
      const mat = startLightMeshes[i].material;
      if (menu) {
        mat.color.setHex(0xff3b30);
      } else if (cClock < 0) {
        const lit = cClock > -3.0 + i * 0.55;
        mat.color.setHex(lit ? 0xff2b22 : 0x261214);
      } else if (cClock < 1.3) {
        mat.color.setHex(0x22ff66);
      } else {
        mat.color.setHex(0x1f2530);
      }
    }
  }

  for (const entry of slotPool) {
    if (entry.rig) entry.rig.root.visible = false;
  }
  for (const tr of trafficPool) {
    if (tr) tr.root.visible = false;
  }

  let trafficSlot = 0;
  const nowMs = performance.now();

  for (const c of cars) {
    const slopePitch = Math.atan2(elevAt(c.d + 1.5) - elevAt(c.d - 1.5), 3.0);
    const roadBank = bankAt(c.d);
    const baseYaw = yaw(c.d);
    const wipeProg = c.wipeout > 0 ? 1 - Math.min(1, c.wipeout / 1.55) : 0;
    const wipeHop = c.wipeout > 0 ? Math.sin(Math.min(1, wipeProg * 1.8) * Math.PI) * 0.48 : 0;
    const wipeSpin = c.wipeout > 0 ? (c.wipeoutDir || 1) * wipeProg * Math.PI * 2.0 : 0;
    const wipeRoll = c.wipeout > 0 ? (c.wipeoutDir || 1) * Math.sin(wipeProg * Math.PI * 3) * 0.34 : 0;

    if (c.traffic) {
      if (trafficSlot >= trafficPool.length) continue;
      const tr = ensureTrafficRig(trafficSlot++);
      tr.root.visible = true;
      const tPos = point(c.d, c.x, wipeHop);
      tr.root.position.copy(tPos);
      tr.root.rotation.set(slopePitch, -(baseYaw + wipeSpin), -roadBank + wipeRoll, "YXZ");
      if (c.wipeout > 0.2 && Math.random() < 0.7) {
        spawnSparks(tPos, -Math.sin(baseYaw), Math.cos(baseYaw), Math.cos(baseYaw), Math.sin(baseYaw), 0.9, 5);
        spawnSmoke(tPos, "asphalt", 0.95);
      }
      continue;
    }

    const slotId = Math.max(0, Math.min(GRID_SIZE - 1, c.id % GRID_SIZE));
    const rig = ensureVehicle(slotId, c.cfg ?? c.livery ?? c.id, c.id === myId);
    // Hide player's exterior shell in first-person cockpit camera so the dedicated 3D cockpit rig never clips
    rig.root.visible = !(!menu && c.id === myId && cameraMode === "cockpit");

    const alpha = typeof c.renderAlpha === "number" ? c.renderAlpha : 1;
    const renderPitch =
      c.prevPitch !== undefined ? c.prevPitch + ((c.pitch || 0) - c.prevPitch) * alpha : c.pitch || 0;
    const renderRoll =
      c.prevRoll !== undefined ? c.prevRoll + ((c.roll || 0) - c.prevRoll) * alpha : c.roll || 0;

    let pos, heading, rSlopePitch, rRoadBank, finalD, finalX;
    if (!menu && c._worldInit && Number.isFinite(c.wx) && Number.isFinite(c.wz)) {
      const hasPrevW = Number.isFinite(c.prevWx) && Math.hypot(c.wx - c.prevWx, c.wz - c.prevWz) < 35;
      const netOffWx = c.id === myId ? c._netOffWx || 0 : 0;
      const netOffWz = c.id === myId ? c._netOffWz || 0 : 0;
      const netOffPsi = c.id === myId ? c._netOffPsi || 0 : 0;
      const renderWx = (hasPrevW ? c.prevWx + (c.wx - c.prevWx) * alpha : c.wx) + netOffWx;
      const renderWz = (hasPrevW ? c.prevWz + (c.wz - c.prevWz) * alpha : c.wz) + netOffWz;
      const renderPsi =
        (Number.isFinite(c.prevPsi) ? c.prevPsi + wrapAngle((c.psi || 0) - c.prevPsi) * alpha : c.psi || 0) +
        netOffPsi;
      const projW = projectWorldToTrack(activeTrackNet || track, renderWx, renderWz, c.d);
      finalD = projW.d;
      finalX = projW.x;
      const groundY = studioStageActive ? 0 : groundHeightAtWorld(renderWx, renderWz, track, projW);
      pos = V(renderWx, groundY + wipeHop, renderWz);
      heading = renderPsi + wipeSpin;
      if (studioStageActive || projW.plaza) {
        rSlopePitch = 0;
        rRoadBank = 0;
      } else {
        const roadSlope = Math.atan2(elevAt(finalD + 1.5) - elevAt(finalD - 1.5), 3.0);
        const roadBk = projW.bank || 0;
        const yawDiff = wrapAngle(renderPsi - projW.yaw);
        rSlopePitch = roadSlope * Math.cos(yawDiff) - roadBk * Math.sin(yawDiff);
        rRoadBank = roadBk * Math.cos(yawDiff) + roadSlope * Math.sin(yawDiff);
      }
    } else {
      const renderD =
        c.prevD !== undefined && Math.abs(c.d - c.prevD) < 35
          ? c.prevD + (c.d - c.prevD) * alpha
          : c.d;
      const renderX =
        c.prevX !== undefined && Math.abs(c.x - c.prevX) < 12
          ? c.prevX + (c.x - c.prevX) * alpha
          : c.x;
      const renderYaw =
        c.prevYaw !== undefined
          ? c.prevYaw + ((c.yawOffset || 0) - c.prevYaw) * alpha
          : c.yawOffset || c.driftAngle || 0;
      const netOffD = c.id === myId ? c._netOffD || 0 : 0;
      const netOffX = c.id === myId ? c._netOffX || 0 : 0;
      finalD = renderD + netOffD;
      finalX = renderX + netOffX;
      rSlopePitch = studioStageActive ? 0 : Math.atan2(elevAt(finalD + 1.5) - elevAt(finalD - 1.5), 3.0);
      rRoadBank = studioStageActive ? 0 : bankAt(finalD);
      pos = pointOnGround(finalD, finalX, wipeHop);
      heading = yaw(finalD) + renderYaw + wipeSpin;
    }
    const driftYaw = c.driftAngle || 0;
    rig.root.position.copy(pos);
    rig.root.rotation.set(rSlopePitch, -heading, -rRoadBank, "YXZ");

    // Subtle kerb compression, countdown rev-torque rock & wipeout impact tilt
    const kerbRoll = c.onCurb ? Math.sign(finalX) * -0.022 : 0;
    const revRock =
      !menu && cine && cine.clock < 0 && c.id === myId && cine.revving
        ? Math.sin(time * 42) * 0.018
        : 0;
    const bump = c.onCurb && c.v > 8
      ? Math.sin(time * 68 + c.id) * 0.015
      : Math.sin(time * 18 + finalD * 0.5) * (c.v / 100) * 0.004;
    rig.chassis.position.y = rig.stanceOffset + bump;
    rig.chassis.rotation.x = -renderPitch;
    rig.chassis.rotation.z = renderRoll + kerbRoll + wipeRoll + revRock;

    const camDistToCar = cam.position.distanceTo(pos);
    const useLod1 = !menu && c.id !== myId && camDistToCar > 44;
    const vehSpec = getVehicle(c.cfg?.model ?? 0);
    const ackDelta = menu && garageFocus === "wheels" ? 0 : c.steerAngle || 0;
    let ackLeft = ackDelta;
    let ackRight = ackDelta;
    if (Math.abs(ackDelta) > 0.002) {
      const Lwb = vehSpec.wheelbase || 2.55;
      const Trk = vehSpec.trackW || 1.62;
      const Rturn = Lwb / Math.tan(Math.abs(ackDelta));
      const angIn = Math.atan(Lwb / Math.max(0.45, Rturn - Trk * 0.5));
      const angOut = Math.atan(Lwb / (Rturn + Trk * 0.5));
      if (ackDelta > 0) {
        ackRight = angIn;
        ackLeft = angOut;
      } else {
        ackLeft = -angIn;
        ackRight = -angOut;
      }
    }
    for (let wi = 0; wi < rig.wheels.length; wi++) {
      const w = rig.wheels[wi];
      const suspY = c.susp ? c.susp[wi] || 0 : 0;
      const wOmega =
        menu && garageFocus === "wheels"
          ? 13.0
          : c.wheelSpin && Number.isFinite(c.wheelSpin[wi])
            ? c.wheelSpin[wi]
            : (c.v || 0) / (w.tyreOuterR || 0.34);
      rig.wheelAngles[wi] -= wOmega * vfxDt;
      w.spinGroup.rotation.x = rig.wheelAngles[wi];
      w.knuckle.position.y = w.y + suspY;
      if (w.suspArms && w.suspArms.length) {
        const armTilt = (w.left ? -1 : 1) * Math.atan2(suspY, 0.26);
        for (let ai = 0; ai < w.suspArms.length; ai++) w.suspArms[ai].rotation.z = armTilt;
      }
      if (w.contactAo) w.contactAo.position.y = -(w.tyreOuterR || 0.34) - suspY + 0.018;
      if (w.detailGroup && w.lodDisc) {
        w.detailGroup.visible = !useLod1;
        w.lodDisc.visible = useLod1;
      }
      if (w.front) {
        // True differential Ackermann front steering (inner wheel turns tighter than outer!)
        w.knuckle.rotation.y = w.left ? -ackLeft : -ackRight;
      }
    }

    rig.discMat.emissiveIntensity = (c.brakeHeat || 0) * 2.6;
    const hazardFlash = c.wipeout > 0 && Math.floor(time * 16) % 2 === 0;
    const brakeLit = c.braking || hazardFlash;
    const nightGlow = weatherMode === "night" || c.inTunnel || track.season === "shuto-night";
    if (brakeLit) rig.brakeMat.color.setRGB(3.6, 0.08, 0.05);
    else if (nightGlow) rig.brakeMat.color.setRGB(1.55, 0.07, 0.05);
    else rig.brakeMat.color.setRGB(0.88, 0.04, 0.04);
    if (rig.tailLensMats && rig.tailLensMats.length) {
      const tInt = brakeLit ? 3.6 : weatherMode === "night" || c.inTunnel ? 1.35 : 0.82;
      for (let ti = 0; ti < rig.tailLensMats.length; ti++) rig.tailLensMats[ti].emissiveIntensity = tInt;
    }
    if (rig.headLensMats && rig.headLensMats.length) {
      const hInt = weatherMode === "night" || weatherMode === "fog" || weatherMode === "rain" || c.inTunnel ? 2.2 : 0.85;
      for (let hi = 0; hi < rig.headLensMats.length; hi++) rig.headLensMats[hi].emissiveIntensity = hInt;
    }
    if (rig.revMat) {
      if (c.reversing) rig.revMat.color.setRGB(2.8, 2.9, 3.0);
      else rig.revMat.color.setRGB(0.18, 0.2, 0.24);
    }
    // Dynamic rain wetness clearcoat sheen & off-road dirt roughness/tint (zero per-frame allocations!)
    if (rig.paintMats && rig.paintMats.length) {
      const wet = c.wetness || 0;
      const dirt = c.dirtness || 0;
      for (let pi = 0; pi < rig.paintMats.length; pi++) {
        const pm = rig.paintMats[pi];
        pm.mat.roughness = Math.max(0.08, Math.min(0.92, pm.baseRough - wet * 0.1 + dirt * 0.28));
        if ("clearcoat" in pm.mat) {
          pm.mat.clearcoat = Math.max(0, Math.min(1, pm.baseCoat + wet * 0.18 - dirt * 0.35));
        }
        if (dirt > 0.02) {
          pm.mat.color.copy(pm.baseColor).lerp(dirtDustColor, dirt * 0.22);
        } else {
          pm.mat.color.copy(pm.baseColor);
        }
      }
    }

    // Booster plasma jets (fires in race on Nitro, countdown rev-pops OR live Garage preview!)
    const isPreviewBoost = menu && c.id === myId && (nowMs < boosterPreviewUntil || garageFocus === "booster");
    const isNitro = !!c.boost || isPreviewBoost;
    const isPop =
      (c.shiftTimer && c.shiftTimer > 0.015) ||
      (c.overrun && c.overrun > 0.04) ||
      (!menu && cine && cine.clock < 0 && c.id === myId && cine.revving && Math.sin(time * 28) > 0.72);
    const flicker = 0.82 + Math.sin(time * 74 + c.id) * 0.18;
    rig.flameOuterMat.opacity = isNitro ? 0.88 * flicker : isPop ? 0.42 * flicker : 0;
    rig.flameCoreMat.opacity = isNitro ? 0.96 * flicker : isPop ? 0.45 * flicker : 0;
    const flameLen = isNitro ? 1.15 + Math.sin(time * 92) * 0.2 : 0.42;
    for (const fm of rig.flameMeshes) fm.scale.set(1, flameLen, 1);

    // Titanium Side-Swipe / Guardrail / Solid-Obstacle Sparks & Natural Impact Dust/Snow Puff!
    if (!menu && (c.sparkPower > 0.16 || c.wipeout > 0.35)) {
      const spPower = Math.max(c.sparkPower || 0, c.wipeout > 0.35 ? 0.85 : 0);
      const hitKind = c.lastContact?.kind || "";
      const isNaturalHit =
        hitKind === "tree_trunk" ||
        hitKind === "rock_boulder" ||
        hitKind === "sandstone_mesa" ||
        hitKind === "snow_berm";
      if (isNaturalHit && c.collided > 0.18 && Math.random() < 0.72) {
        const hitPos = V(c.lastContact.wx, pos.y + 0.55, c.lastContact.wz);
        spawnSmoke(hitPos, hitKind === "snow_berm" ? "snow" : hitKind === "sandstone_mesa" ? "sand" : "dirt", Math.min(0.85, c.collided * 0.9));
      } else if (Math.random() < (c.wipeout > 0 ? 0.92 : 0.78)) {
        const sSide = c.sparkSide || c.wipeoutDir || 1;
        const rgtX = Math.cos(heading);
        const rgtZ = Math.sin(heading);
        const spOrigin = c.lastContact
          ? V(c.lastContact.wx, pos.y + 0.44 + wipeHop * 0.5, c.lastContact.wz)
          : V(pos.x + rgtX * sSide * 0.96, pos.y + 0.42 + wipeHop * 0.5, pos.z + rgtZ * sSide * 0.96);
        spawnSparks(
          spOrigin,
          -Math.sin(heading),
          Math.cos(heading),
          rgtX * -sSide,
          rgtZ * -sSide,
          spPower,
          c.wipeout > 0 ? 8 : 5,
        );
      }
    }

    // True 4-Wheel World-Space Slip-Gated Contact-Patch VFX (zero smoke on gripped turns!)
    const carWorldSpd = Math.hypot(c.vx || 0, c.vz || 0);
    if (!menu && carWorldSpd > 3.2 && rig.wheels && rig.wheels.length === 4) {
      const wSlip = c.wheelSlip || [0, 0, 0, 0];
      const maxRearSlip = Math.max(wSlip[2] || 0, wSlip[3] || 0);
      const maxAnySlip = Math.max(wSlip[0] || 0, wSlip[1] || 0, maxRearSlip);
      const driftingNow = maxRearSlip > 0.17 || (!!c.drifting && maxRearSlip > 0.13) || c.wipeout > 0.1;
      const skidding = driftingNow || (c.braking && carWorldSpd > 24 && maxAnySlip > 0.17);
      const wetSpray = isWet && !c.inTunnel && carWorldSpd > 16;
      const snowSpray = isSnowNow && carWorldSpd > 24;
      const offDust = c.onVerge && carWorldSpd > 14;

      if (skidding || wetSpray || snowSpray || offDust) {
        rig.root.updateMatrixWorld(true);
        const travelYaw =
          carWorldSpd > 2.2 ? Math.atan2(c.vx || 0, -(c.vz || 0)) : heading;
        const dirX = Math.sin(travelYaw);
        const dirZ = -Math.cos(travelYaw);

        // Stamp world-space dual skid-mark ribbons strictly beneath genuinely slipping tyres (> 0.17 slip)!
        if (skidding && !c.onVerge) {
          const skidIndices = c.braking && carWorldSpd > 28 ? [0, 1, 2, 3] : [2, 3];
          for (const wi of skidIndices) {
            if (!c.wipeout && (wSlip[wi] || 0) < 0.17) continue;
            const wObj = rig.wheels[wi];
            wObj.knuckle.getWorldPosition(_tmpWheelWorld);
            _tmpWheelWorld.y = Math.max(pos.y, _tmpWheelWorld.y - (wObj.tyreOuterR || 0.338));
            addSkidQuadWorld(_tmpWheelWorld, dirX, dirZ);
          }
        }

        const lowQ = graphicsQuality === "low" || graphicsQuality === "performance";
        const particleRate = driftingNow ? (lowQ ? 0.45 : 0.92) : lowQ ? 0.22 : 0.58;
        if (Math.random() < particleRate) {
          const surf =
            wetSpray && !driftingNow
              ? "wet"
              : snowSpray && !skidding
                ? "snow"
                : offDust && !driftingNow
                  ? "gravel"
                  : "asphalt";
          const smokeInt = driftingNow
            ? Math.min(1.15, 0.52 + Math.abs(driftYaw) * 0.95 + maxRearSlip * 0.38)
            : wetSpray
              ? Math.min(1.0, carWorldSpd / 82)
              : Math.min(1.0, maxRearSlip + (c.braking ? 0.28 : 0));
          const spdWorld = Math.min(28, carWorldSpd * 0.24);
          const slipLat =
            -Math.sign(driftYaw || c.dx || 0) * (driftingNow ? 1.4 + Math.abs(driftYaw) * 2.2 : 0.35);
          const vxB = dirX * spdWorld + -dirZ * slipLat;
          const vzB = dirZ * spdWorld + dirX * slipLat;
          const emitWheels = wetSpray || offDust ? [0, 1, 2, 3] : [2, 3];
          for (const wi of emitWheels) {
            if (surf === "asphalt" && !c.wipeout && (wSlip[wi] || 0) < 0.17) continue;
            if (emitWheels.length === 4 && Math.random() > 0.6) continue;
            const wObj = rig.wheels[wi];
            wObj.knuckle.getWorldPosition(_tmpWheelWorld);
            _tmpWheelWorld.y = _tmpWheelWorld.y - (wObj.tyreOuterR || 0.338) + 0.14;
            spawnSmoke(_tmpWheelWorld, surf, smokeInt, vxB, vzB);
          }
        }
      }
    }
  }

  // 3D Breakaway Knock-Down Physics for Lightweight Trackside Signs & Flags (zero visual ghosting!)
  if (!menu && breakawayProps.size > 0) {
    for (const c of cars) {
      const lc = c.lastPropContact || (c.lastContact && c.lastContact.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP ? c.lastContact : null);
      if (!lc) continue;
      let rec = lc.colId >= 0 ? breakawayProps.get(lc.colId) : null;
      if (!rec) {
        for (const cand of breakawayProps.values()) {
          if (!cand.active && Math.hypot(cand.wx - lc.wx, cand.wz - lc.wz) < 2.6) {
            rec = cand;
            break;
          }
        }
      }
      if (rec && !rec.active) {
        const spd = Math.hypot(c.vx || 0, c.vz || 0);
        const dirX = spd > 1 ? (c.vx || 0) / spd : Math.sin(c.psi || 0);
        const dirZ = spd > 1 ? (c.vz || 0) / spd : -Math.cos(c.psi || 0);
        const launch = Math.min(26, Math.max(8, spd * 0.52));
        rec.active = true;
        rec.timer = 0;
        rec.vx = dirX * launch + (Math.random() - 0.5) * 3.0;
        rec.vy = 3.6 + Math.min(5.2, spd * 0.075);
        rec.vz = dirZ * launch + (Math.random() - 0.5) * 3.0;
        rec.avx = (Math.random() > 0.5 ? 1 : -1) * (4.5 + Math.random() * 4.0);
        rec.avz = (Math.random() > 0.5 ? 1 : -1) * (4.0 + Math.random() * 3.5);
      }
    }
    const pRef = cars.find((v) => !v.traffic && v.id === myId) || cars[0];
    for (const rec of breakawayProps.values()) {
      if (!rec.active) continue;
      rec.timer += vfxDt;
      if (rec.timer < 3.2) {
        rec.vy -= 18.5 * vfxDt;
        rec.group.position.x += rec.vx * vfxDt;
        rec.group.position.y += rec.vy * vfxDt;
        rec.group.position.z += rec.vz * vfxDt;
        const floorY = rec.basePos.y + 0.14;
        if (rec.group.position.y <= floorY) {
          rec.group.position.y = floorY;
          rec.vy = Math.abs(rec.vy) > 2.0 ? -rec.vy * 0.25 : 0;
          rec.vx *= Math.max(0, 1 - vfxDt * 6.5);
          rec.vz *= Math.max(0, 1 - vfxDt * 6.5);
          rec.avx *= Math.max(0, 1 - vfxDt * 7.5);
          rec.avz *= Math.max(0, 1 - vfxDt * 7.5);
        }
        rec.rx += rec.avx * vfxDt;
        rec.rz += rec.avz * vfxDt;
        rec.group.rotation.set(rec.rx, rec.baseRotY, rec.rz);
      } else if (rec.timer > 12.0 && (!pRef || Math.hypot((pRef.wx || 0) - rec.wx, (pRef.wz || 0) - rec.wz) > 38)) {
        rec.active = false;
        rec.timer = 0;
        rec.rx = 0;
        rec.rz = 0;
        rec.group.position.copy(rec.basePos);
        rec.group.rotation.set(0, rec.baseRotY, 0);
      }
    }
  }

  stepParticles(vfxDt);
  stepSparks(vfxDt);

  const player = cars.find((v) => !v.traffic && v.id === myId) || cars[0];
  const pAlpha = typeof player.renderAlpha === "number" ? player.renderAlpha : 1;
  let playerPos, pD, pX, pPsi;
  if (!menu && player._worldInit && Number.isFinite(player.wx) && Number.isFinite(player.wz)) {
    const hasPrevW = Number.isFinite(player.prevWx) && Math.hypot(player.wx - player.prevWx, player.wz - player.prevWz) < 35;
    const pWx = (hasPrevW ? player.prevWx + (player.wx - player.prevWx) * pAlpha : player.wx) + (player._netOffWx || 0);
    const pWz = (hasPrevW ? player.prevWz + (player.wz - player.prevWz) * pAlpha : player.wz) + (player._netOffWz || 0);
    pPsi =
      (Number.isFinite(player.prevPsi) ? player.prevPsi + wrapAngle((player.psi || 0) - player.prevPsi) * pAlpha : player.psi || 0) +
      (player._netOffPsi || 0);
    const pProj = projectWorldToTrack(activeTrackNet || track, pWx, pWz, player.d);
    pD = pProj.d;
    pX = pProj.x;
    playerPos = V(pWx, groundHeightAtWorld(pWx, pWz, track, pProj), pWz);
  } else {
    pD =
      (player.prevD !== undefined && Math.abs(player.d - player.prevD) < 35
        ? player.prevD + (player.d - player.prevD) * pAlpha
        : player.d) + (player._netOffD || 0);
    pX =
      (player.prevX !== undefined && Math.abs(player.x - player.prevX) < 12
        ? player.prevX + (player.x - player.prevX) * pAlpha
        : player.x) + (player._netOffX || 0);
    const pYawOff =
      player.prevYaw !== undefined
        ? player.prevYaw + ((player.yawOffset || 0) - player.prevYaw) * pAlpha
        : player.yawOffset || player.driftAngle || 0;
    pPsi = yaw(pD) + pYawOff;
    playerPos = pointOnGround(pD, pX, 0);
  }
  const pYaw = wrapAngle(pPsi - yaw(pD));

  if (studioStageActive) {
    studioStageGroup.position.set(playerPos.x, playerPos.y - 0.005, playerPos.z);
    studioStageGroup.rotation.y = -yaw(pD);
  }

  // Predictive 8-Sector World Chunk Streaming & Distance Culling (zero main-thread spikes!)
  if (chunkGroups.length === WORLD_CHUNKS && chunkBuilderFn) {
    const curChunk = Math.floor((wrap(player.d) / Math.max(1, trackLength)) * WORLD_CHUNKS) % WORLD_CHUNKS;
    const ahead1 = (curChunk + 1) % WORLD_CHUNKS;
    const ahead2 = (curChunk + 2) % WORLD_CHUNKS;
    if (!chunkLoaded[curChunk]) chunkBuilderFn(curChunk);
    else if (!chunkLoaded[ahead1]) chunkBuilderFn(ahead1);
    else if (!chunkLoaded[ahead2]) chunkBuilderFn(ahead2);
    else if (pendingChunkQueue.length) {
      const nextChunk = pendingChunkQueue.shift();
      if (nextChunk !== undefined && !chunkLoaded[nextChunk]) chunkBuilderFn(nextChunk);
    }
    const effSpanQ = graphicsQuality === "auto" ? detectAutoGraphicsQuality() : graphicsQuality;
    const maxSectorSpan = effSpanQ === "cinematic" ? 4 : effSpanQ === "performance" || effSpanQ === "low" ? 2 : 3;
    let activeChunks = 0;
    for (let ci = 0; ci < WORLD_CHUNKS; ci++) {
      const diff = Math.abs(ci - curChunk);
      const circDist = Math.min(diff, WORLD_CHUNKS - diff);
      const vis = circDist <= maxSectorSpan;
      chunkGroups[ci].visible = vis;
      if (vis) activeChunks++;
    }
    window.__TOPRACING_STATS__ = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      textures: renderer.info.memory.textures,
      geometries: renderer.info.memory.geometries,
      activeChunks,
      loadedChunks: chunkLoaded.filter(Boolean).length,
      totalChunks: WORLD_CHUNKS,
      dpr: Number(renderer.getPixelRatio().toFixed(2)),
      quality: graphicsQuality,
      trackId: currentTrackId,
      weather: weatherMode,
    };
  }
  const reducedMotion = !!cine?.reducedMotion;
  const shakeScale = reducedMotion ? 0 : typeof cine?.cameraShake === "number" ? cine.cameraShake : 0.75;
  const streaksOn = !reducedMotion && cine?.speedStreaks !== false;

  // Update optional translucent Ghost Car for Time Trial / Ghost Race!
  const gs = !menu && cine?.ghostSample ? cine.ghostSample : null;
  ghostCarGroup.visible = !!gs;
  if (gs) {
    const gPos = pointOnGround(gs.d, gs.x, 0);
    const gPitch = Math.atan2(elevAt(gs.d + 1.5) - elevAt(gs.d - 1.5), 3.0);
    const gYaw = yaw(gs.d) + (gs.yawOffset || 0);
    ghostCarGroup.position.copy(gPos);
    ghostCarGroup.rotation.set(gPitch, -gYaw, -bankAt(gs.d), "YXZ");
  }

  stepWeather(vfxDt, playerPos, track.season);
  if (streaksOn) {
    stepAeroAndRing(vfxDt, player, menu, time);
  } else {
    aeroMesh.visible = false;
    boostRingMesh.visible = false;
  }

  // Quantized 1m shadow target snapping eliminates shadow shimmer at high speed!
  const snapX = Math.round(playerPos.x);
  const snapY = Math.round(playerPos.y);
  const snapZ = Math.round(playerPos.z);
  scratchSunVec.copy(skyUniforms.sunDir.value).multiplyScalar(86);
  sunLight.position.set(snapX + scratchSunVec.x, snapY + scratchSunVec.y, snapZ + scratchSunVec.z);
  sunLight.target.position.set(snapX, snapY, snapZ);
  sunLight.target.updateMatrixWorld();

  headSpot.intensity =
    isNight || player.inTunnel || wNorm === "fog" || isWet
      ? 8.5
      : wNorm === "sunset" || wNorm === "sunrise" || track.season === "golden-sunset"
        ? 3.5
        : 0;
  {
    const hfX = Math.sin(pPsi);
    const hfZ = -Math.cos(pPsi);
    headSpot.position.set(playerPos.x + hfX * 1.85, playerPos.y + 0.78, playerPos.z + hfZ * 1.85);
    headSpot.target.position.set(playerPos.x + hfX * 32, playerPos.y + 0.18, playerPos.z + hfZ * 32);
    headSpot.target.updateMatrixWorld();
  }

  cockpitGroup.visible = false;

  if (photoState.active) {
    // Free Solo Photo Mode Camera (Orbit, Elevation, Pan, FOV, Roll, Live Exposure!)
    const baseYaw = yaw(player.d);
    const ang = baseYaw + photoState.yaw;
    const look = pointOnGround(player.d, player.x + photoState.panX, photoState.panY);
    const horiz = Math.cos(photoState.pitch) * photoState.dist;
    const vert = Math.sin(photoState.pitch) * photoState.dist;
    cam.position.set(
      look.x + Math.sin(ang) * horiz,
      look.y + Math.max(0.25, vert + 0.55),
      look.z - Math.cos(ang) * horiz,
    );
    cam.lookAt(look);
    if (photoState.roll) cam.rotateZ((photoState.roll * Math.PI) / 180);
    cam.fov = Math.max(22, Math.min(88, photoState.fov || 42));
    renderer.toneMappingExposure = Math.max(0.5, Math.min(1.8, photoState.exposure || 1.04));
  } else if (menu) {
    const narrow = cam.aspect < 1.0;
    const baseYaw = yaw(player.d);
    let desiredPos, desiredLook, desiredFov = 42;

    if (garageFocus === "wheels") {
      const ang = baseYaw - 1.42 + showroomOrbitYaw * 0.4;
      desiredLook = point(player.d + 1.22, player.x - 0.79, 0.36);
      desiredPos = desiredLook.clone().add(V(Math.sin(ang) * 2.25, 0.4 + showroomOrbitPitch * 0.7, -Math.cos(ang) * 2.25));
      desiredFov = 36;
    } else if (garageFocus === "booster") {
      const ang = baseYaw + Math.PI - 0.36 + showroomOrbitYaw * 0.5;
      desiredLook = point(player.d - 1.55, player.x, 0.34);
      desiredPos = desiredLook.clone().add(V(Math.sin(ang) * 4.25, 0.86 + showroomOrbitPitch * 0.9, -Math.cos(ang) * 4.25));
      desiredFov = 40;
    } else if (garageFocus === "circuit") {
      const ang = baseYaw + Math.PI + 0.25 + Math.sin(time * 0.15) * 0.12;
      desiredLook = point(player.d + 36, player.x, 2.2);
      desiredPos = point(player.d - 14, player.x - 8, 8.5).add(V(Math.sin(ang) * 6, 0, -Math.cos(ang) * 6));
      desiredFov = 50;
    } else {
      const orbit = showroomOrbitYaw + Math.sin(time * 0.2) * 0.14;
      const dist = narrow ? 6.6 : 5.45;
      const ang = baseYaw + Math.PI * 0.78 + orbit;
      desiredLook = point(player.d + 0.25, player.x, narrow ? 0.42 : 0.62);
      desiredPos = point(player.d, player.x, 0).add(
        V(
          Math.sin(ang) * dist,
          (narrow ? 1.85 : 1.48) + showroomOrbitPitch * 2.0,
          -Math.cos(ang) * dist,
        ),
      );
      desiredFov = 42;
    }

    if (!camInitialized) {
      smoothCamPos.copy(desiredPos);
      smoothCamLook.copy(desiredLook);
      camInitialized = true;
    } else {
      const k = Math.min(1, dt * 7.5);
      smoothCamPos.lerp(desiredPos, k);
      smoothCamLook.lerp(desiredLook, k);
    }
    cam.position.copy(smoothCamPos);
    cam.lookAt(smoothCamLook);
    cam.fov += (desiredFov - cam.fov) * Math.min(1, dt * 7.5);
  } else {
    camInitialized = false;
    const roadBank = bankAt(pD);
    const baseYaw = yaw(pD);
    const cClock = cine && typeof cine.clock === "number" ? cine.clock : 10;
    const skipIntro = !!cine?.skipIntro;

    // Smooth 280ms camera transition blend when player cycles cameras [C]
    if (cameraMode !== prevCamMode) {
      camBlendFromPos.copy(cam.position);
      camBlendFromLook.copy(smoothCamLook);
      camBlendTimer = reducedMotion ? 0 : 0.28;
      prevCamMode = cameraMode;
    }

    const desiredPos = new T.Vector3();
    const desiredLook = new T.Vector3();
    let desiredFov = 54;
    let applyRollZ = 0;

    if (cClock < 0 && !skipIntro && cameraMode !== "replay") {
      // Dramatic 3-2-1-GO Grid Intro Sweep (skippable via Space/Enter/Skip button!)
      const tProg = Math.max(0, Math.min(1, (cClock + 3) / 3));
      const ease = tProg * tProg * (3 - 2 * tProg);
      const sweepAng = baseYaw + Math.PI * (0.35 + 0.65 * ease);
      const dist = 4.6 + 0.85 * ease;
      const hCam = 1.15 + 0.67 * ease;
      desiredPos.copy(playerPos).add(V(Math.sin(sweepAng) * dist, hCam, -Math.cos(sweepAng) * dist));
      desiredLook.copy(pointOnGround(pD + 1.5 + 9.5 * ease, pX, 0.72 + 0.24 * ease));
      desiredFov = 46 + (reducedMotion ? 0 : 8 * ease);
      camHeadingInit = false;
    } else if (player.time > 0 && cameraMode !== "replay") {
      // Finish-Line Victory Trackside Flyby Camera!
      const orbitA = baseYaw + Math.PI * 0.72 + Math.sin(time * 0.5) * 0.22;
      desiredPos.copy(playerPos).add(V(Math.sin(orbitA) * 6.4, 1.55, -Math.cos(orbitA) * 6.4));
      desiredLook.copy(pointOnGround(pD + 1.0, pX, 0.72));
      desiredFov = 46;
    } else if (cameraMode === "cinematic" || cameraMode === "replay") {
      const cutSlot = Math.floor(time / 4.2) % 3;
      if (cutSlot === 0) {
        const camD = Math.floor(pD / 90) * 90 + 55;
        const side = track.bend(camD) > 0 ? -1 : 1;
        desiredPos.copy(pointOnGround(camD, side * (track.roadHalf + 4.5), 2.1));
        desiredLook.copy(playerPos).add(V(0, 0.85, 0));
        desiredFov = 38;
      } else if (cutSlot === 1) {
        const heliAng = baseYaw + Math.PI * 0.82 + Math.sin(time * 0.6) * 0.25;
        desiredPos.copy(playerPos).add(V(Math.sin(heliAng) * 14, 7.2, -Math.cos(heliAng) * 14));
        desiredLook.copy(playerPos).add(V(Math.sin(baseYaw) * 5, 0.8, -Math.cos(baseYaw) * 5));
        desiredFov = 44;
      } else {
        const qAng = baseYaw + 0.52;
        desiredPos.copy(playerPos).add(V(Math.sin(qAng) * 4.6, 1.12, -Math.cos(qAng) * 4.6));
        desiredLook.copy(playerPos).add(V(0, 0.68, 0));
        desiredFov = 48;
      }
    } else if (cameraMode === "cockpit") {
      const shake =
        (player.onCurb ? 0.014 : Math.max(0, Math.abs(player.v) - 55) * 0.00025) * shakeScale * Math.sin(time * 58);
      const gShiftX = reducedMotion ? 0 : Math.max(-0.06, Math.min(0.06, -(player.roll || 0) * 0.45));
      const fwdX = Math.sin(baseYaw + pYaw);
      const fwdZ = -Math.cos(baseYaw + pYaw);
      const rightX = Math.cos(baseYaw + pYaw);
      const rightZ = Math.sin(baseYaw + pYaw);
      desiredPos
        .copy(playerPos)
        .add(V(fwdX * 0.12 + rightX * (-0.12 + gShiftX + shake * 0.35), 1.12 + shake, fwdZ * 0.12 + rightZ * (-0.12 + gShiftX + shake * 0.35)));
      desiredLook
        .copy(desiredPos)
        .add(V(fwdX * 32 + rightX * (player.driftAngle || 0) * 6, -0.08 - (player.pitch || 0) * 3.8, fwdZ * 32 + rightZ * (player.driftAngle || 0) * 6));
      applyRollZ = -roadBank * 0.55 - (player.roll || 0) * 0.45;
      desiredFov = 60 + (reducedMotion ? 0 : (Math.abs(player.v) / 105) * 8 + (player.boost ? 4.5 : 0));

      cockpitGroup.visible = true;
      cockpitWheel.rotation.z = -(player.steerAngle || 0) * 4.4 + (player.driftAngle || 0) * 1.1;
      cockpitWiper.visible = isWet && !player.inTunnel;
      if (cockpitWiper.visible) cockpitWiper.rotation.z = Math.sin(time * 4.6) * 0.95 - 0.15;
      updateCockpitDash(player, cine?.units || "kmh");
    } else if (cameraMode === "bumper") {
      const shake = 0.008 * shakeScale * Math.sin(time * 58);
      const fwdX = Math.sin(baseYaw + pYaw);
      const fwdZ = -Math.cos(baseYaw + pYaw);
      desiredPos.copy(playerPos).add(V(fwdX * 2.25, 0.56 + shake, fwdZ * 2.25));
      desiredLook.copy(desiredPos).add(V(fwdX * 32, -0.02, fwdZ * 32));
      applyRollZ = -roadBank * 0.45;
      desiredFov = 66 + (reducedMotion ? 0 : (Math.abs(player.v) / 100) * 12 + (player.boost ? 6.5 : 0));
    } else if (cameraMode === "hood") {
      const shake =
        (player.onCurb ? 0.015 : Math.max(0, Math.abs(player.v) - 60) * 0.0003) * shakeScale * Math.sin(time * 58);
      const fwdX = Math.sin(baseYaw + pYaw);
      const fwdZ = -Math.cos(baseYaw + pYaw);
      desiredPos.copy(playerPos).add(V(fwdX * 0.88, 1.02 + shake, fwdZ * 0.88));
      desiredLook.copy(desiredPos).add(V(fwdX * 30, -0.14 - (player.pitch || 0) * 4.5, fwdZ * 30));
      applyRollZ = -roadBank * 0.45;
      desiredFov = 62 + (reducedMotion ? 0 : (Math.abs(player.v) / 100) * 11 + (player.boost ? 5.5 : 0));
    } else {
      // WORLD-SPACE VELOCITY-ALIGNED CHASE CAMERA (tracks actual velocity direction during drifts & follows psi on donuts!)
      const isFar = cameraMode === "far";
      const isClose = cameraMode === "close";
      const tdCam = reducedMotion ? 0 : cine?.takedownCam || 0;
      const tdDir = cine?.takedownDir || 1;

      const worldSpd = Math.hypot(player.vx || 0, player.vz || 0);
      const worldVelYaw = worldSpd > 3.5 ? Math.atan2(player.vx || 0, -(player.vz || 0)) : pPsi;
      const velBlend = player.reversing ? 0 : Math.min(0.68, Math.max(0, (worldSpd - 6.0) / 22.0) * 0.68);
      const targetCamHeading = pPsi + wrapAngle(worldVelYaw - pPsi) * velBlend;
      if (!camHeadingInit) {
        camHeadingSmooth = targetCamHeading;
        camHeadingInit = true;
      } else {
        const dAng = wrapAngle(targetCamHeading - camHeadingSmooth);
        camHeadingSmooth = wrapAngle(camHeadingSmooth + dAng * Math.min(1, dt * 6.5));
      }
      camPitchSmooth += ((player.pitch || 0) - camPitchSmooth) * Math.min(1, dt * 8.0);
      camRollSmooth +=
        ((-(player.roll || 0) * (isFar ? 0.22 : 0.34) - roadBank * 0.36 - tdDir * 0.055 * tdCam) - camRollSmooth) *
        Math.min(1, dt * 6.8);

      const speedPull = reducedMotion
        ? 0
        : Math.min(0.48, (Math.abs(player.v) / 100) * 0.45) +
          (player.boost ? 0.35 : 0) -
          (player.braking ? 0.28 : 0) +
          tdCam * 0.9;
      // Grounded Forza/GT7 chase camera: ZERO synthetic sinusoidal vibration on smooth tarmac!
      // Physical impulse shake ONLY on curbs, rough off-road surfaces, or collisions.
      const impactShake = (player.collided || 0) > 0.15 ? player.collided * 0.075 : 0;
      const surfaceRumble =
        player.onCurb && Math.abs(player.v) > 8
          ? 0.015
          : player.onVerge && Math.abs(player.v) > 10
            ? 0.012
            : 0;
      const shake = (impactShake + surfaceRumble) * shakeScale * Math.sin(time * 54);

      const baseDist = isFar ? 6.65 : isClose ? 4.05 : 4.78;
      const baseH = isFar ? 2.18 : isClose ? 1.26 : 1.42;
      const distBack = baseDist + speedPull;
      const fwdX = Math.sin(camHeadingSmooth);
      const fwdZ = -Math.cos(camHeadingSmooth);
      const rightX = Math.cos(camHeadingSmooth);
      const rightZ = Math.sin(camHeadingSmooth);

      const latKick = -tdDir * 2.1 * tdCam + shake * 0.45;
      desiredPos.set(
        playerPos.x - fwdX * distBack + rightX * latKick,
        playerPos.y + baseH - camPitchSmooth * 1.65 - tdCam * 0.30 + shake,
        playerPos.z - fwdZ * distBack + rightZ * latKick,
      );
      // Terrain collision clamp: camera never clips underground on steep hills or embankments!
      const camGroundY = Math.max(evalTerrainHeight(desiredPos.x, desiredPos.z), sampleTerrainMeshHeight(desiredPos.x, desiredPos.z));
      if (desiredPos.y < camGroundY + 0.72) desiredPos.y = camGroundY + 0.72;

      const lookAhead = isFar ? 13.0 : isClose ? 9.0 : 10.6;
      desiredLook.set(
        playerPos.x + fwdX * lookAhead + rightX * (tdDir * 1.6 * tdCam),
        playerPos.y + (isFar ? 1.0 : isClose ? 0.78 : 0.84) - camPitchSmooth * 1.05,
        playerPos.z + fwdZ * lookAhead + rightZ * (tdDir * 1.6 * tdCam),
      );
      applyRollZ = reducedMotion ? -roadBank * 0.22 : camRollSmooth;
      const baseFov = isFar ? 55 : isClose ? 48 : 50;
      desiredFov =
        baseFov +
        (reducedMotion
          ? 0
          : Math.min(1, Math.abs(player.v) / 85) * 5.0 + (player.boost ? 3.0 : 0) - tdCam * 4.0);
    }

    if (camBlendTimer > 0 && cameraMode !== "cockpit" && cameraMode !== "bumper") {
      camBlendTimer = Math.max(0, camBlendTimer - dt);
      const t = 1 - camBlendTimer / 0.28;
      const ease = t * t * (3 - 2 * t);
      cam.position.lerpVectors(camBlendFromPos, desiredPos, ease);
      smoothCamLook.lerpVectors(camBlendFromLook, desiredLook, ease);
    } else {
      cam.position.copy(desiredPos);
      smoothCamLook.copy(desiredLook);
    }
    cam.lookAt(smoothCamLook);
    if (applyRollZ) cam.rotateZ(applyRollZ);
    cam.fov += (desiredFov - cam.fov) * Math.min(1, dt * 10);

    if (cockpitGroup.visible) {
      cockpitGroup.position.copy(cam.position);
      cockpitGroup.quaternion.copy(cam.quaternion);
    }
  }

  updateCollisionDebugOverlay(cars, myId, menu ? null : playerPos);

  cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  if (shouldUseBloom()) {
    composer.render();
  } else {
    renderer.render(scene, cam);
  }
}
