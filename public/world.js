import * as T from "./vendor/three.module.js";
import { getTrack, COLORS, CARS } from "./race.js";

const V = (...v) => new T.Vector3(...v);
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(60, 1, 0.1, 1400);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setClearColor(0x0b0e13, 1);
document.body.prepend(renderer.domElement);

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();

scene.fog = new T.FogExp2(0x0c1118, 0.0032);
scene.add(new T.HemisphereLight(0x9fb8d8, 0x26211d, 1.2));

const moon = new T.DirectionalLight(0xd9e8ff, 1.55);
moon.position.set(90, 140, -60);
scene.add(moon);

const cityBounce = new T.DirectionalLight(0xffa64d, 0.9);
cityBounce.position.set(-120, 40, 80);
scene.add(cityBounce);

const sky = new T.Mesh(
  new T.SphereGeometry(1100, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      moonDir: { value: V(0.32, 0.36, -0.87).normalize() },
      glowDir: { value: V(-0.4, 0.05, -0.9).normalize() },
    },
    vertexShader:
      "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;uniform vec3 moonDir;uniform vec3 glowDir;
void main(){
  vec3 n=normalize(p);
  float h=max(0.,n.y);
  vec3 zenith=vec3(0.025,0.038,0.062);
  vec3 mid=vec3(0.055,0.082,0.122);
  vec3 horizon=vec3(0.11,0.13,0.165);
  vec3 c=mix(horizon,mid,smoothstep(0.0,0.22,h));
  c=mix(c,zenith,smoothstep(0.18,0.68,h));
  float g=max(0.,dot(normalize(vec3(n.x,0.,n.z)),normalize(vec3(glowDir.x,0.,glowDir.z))));
  c+=vec3(0.34,0.17,0.05)*pow(g,2.2)*exp(-6.5*h);
  float md=distance(n,moonDir);
  c+=vec3(0.24,0.34,0.46)*exp(-14.*md);
  if(md<0.028) c=vec3(0.95,0.97,1.0);
  gl_FragColor=vec4(c,1.);
}`,
  }),
);
scene.add(sky);

const sharedBox = new T.BoxGeometry();
const sharedCyl = new T.CylinderGeometry(0.5, 0.5, 1, 14);
const sharedCone = new T.ConeGeometry(1, 1, 7);

let currentTrackId = null;
let trackLength = 1800;
let path = [];
let angle = [];
let trackGroup = null;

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
    if (obj.geometry && obj.geometry !== sharedBox && obj.geometry !== sharedCyl && obj.geometry !== sharedCone) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  scene.remove(group);
}

export function setTrack(trackId = "tokyo") {
  if (currentTrackId === trackId && trackGroup) return;
  const track = getTrack(trackId);
  currentTrackId = track.id;
  trackLength = track.length;

  disposeGroup(trackGroup);
  trackGroup = new T.Group();
  scene.add(trackGroup);

  path = [V()];
  angle = [0];
  for (let i = 0; i < trackLength; i++) {
    const a = angle[i] + (track.bend(i) * 2 * Math.PI) / trackLength;
    path.push(path[i].clone().add(V(Math.sin(a), 0, -Math.cos(a))));
    angle.push(a);
  }

  let seed = track.id === "tokyo" ? 137 : 293;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const lambertBatches = new Map();
  const litBatches = new Map();
  const dummy = new T.Object3D();

  function put(geo, color, pos, w, h, l, a = 0, tilt = 0, lit = false) {
    const map = lit ? litBatches : lambertBatches;
    if (!map.has(geo)) map.set(geo, []);
    dummy.position.copy(pos);
    dummy.scale.set(w, h, l);
    dummy.rotation.set(0, -a, tilt, "YXZ");
    dummy.updateMatrix();
    map.get(geo).push([dummy.matrix.clone(), new T.Color(color)]);
  }

  function strip(left, right, h, color) {
    const pos = [];
    const col = [];
    const idx = [];
    for (let i = 0; i <= trackLength; i++) {
      for (const x of [left, right]) {
        pos.push(...point(i, x, h).toArray());
        col.push(
          ...new T.Color(
            typeof color === "function" ? color(i) : color,
          ).toArray(),
        );
      }
      const a = i * 2;
      if (i < trackLength) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    trackGroup.add(
      new T.Mesh(
        g,
        new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
  }

  const wHalf = track.wallHalf;
  const rHalf = track.roadHalf;

  // Wet night asphalt deck + shoulders
  strip(-wHalf - 0.6, wHalf + 0.6, 0, (i) => (i % 2 ? "#191e26" : "#1d232d"));
  strip(-wHalf - 3.6, -wHalf - 0.4, -0.14, track.id === "tokyo" ? "#262d38" : "#17201e");
  strip(wHalf + 0.4, wHalf + 3.6, -0.14, track.id === "tokyo" ? "#262d38" : "#17201e");

  for (const s of [-1, 1]) {
    strip(s * (rHalf - 0.14), s * rHalf, 0.02, "#e5eaf0");
    if (track.id === "night") {
      strip(s * (rHalf + 0.06), s * (rHalf + 0.92), 0.028, (i) =>
        i % 8 < 4 ? "#e03a30" : "#f3f1ec",
      );
    } else {
      strip(s * (rHalf + 0.08), s * (rHalf + 0.52), 0.024, (i) =>
        i % 10 < 5 ? "#ff9e2c" : "#2b3340",
      );
    }

    for (let i = 0; i < trackLength; i += 5) {
      const a = yaw(i);
      put(sharedBox, 0x2c3442, point(i, s * (wHalf + 0.25), 0.42), 0.46, 0.86, 5.1, a);
      const railColor =
        track.id === "tokyo"
          ? i % 20 === 0
            ? 0xff9e2c
            : 0x515f73
          : i % 15 === 0
            ? 0xff3b30
            : 0xd9e1eb;
      put(
        sharedBox,
        railColor,
        point(i, s * (wHalf + 0.25), 0.88),
        0.5,
        0.09,
        5.1,
        a,
        0,
        i % 20 === 0,
      );
      if (i % 12 === 0) {
        put(sharedBox, 0xcbd5e1, point(i, s * (rHalf * 0.46), 0.022), 0.1, 0.015, 4.2, a, 0, true);
      }
    }
  }

  // Centerline studs
  for (let i = 0; i < trackLength; i += 10) {
    put(
      sharedBox,
      track.id === "tokyo" ? 0xffb347 : 0xe2e8f0,
      point(i, 0, 0.024),
      0.13,
      0.015,
      3.8,
      yaw(i),
      0,
      true,
    );
  }

  // Checkered start/finish strip + overhead start gantry
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 3; j++) {
      put(
        sharedBox,
        (i + j) % 2 ? 0x10141c : 0xf3f1ec,
        point(j * 0.52, (i - 12.5) * 0.52, 0.036),
        0.52,
        0.02,
        0.53,
        yaw(0),
        0,
        (i + j) % 2 === 0,
      );
    }
  }
  for (const s of [-1, 1]) {
    put(sharedBox, 0x2a3342, point(0, s * (wHalf + 0.7), 3.4), 0.55, 6.8, 0.55, yaw(0));
  }
  put(sharedBox, 0x1b222e, point(0, 0, 6.6), wHalf * 2 + 2.2, 1.05, 0.7, yaw(0));
  put(sharedBox, 0xff9e2c, point(0, 0, 6.18), wHalf * 2 + 1.8, 0.12, 0.76, yaw(0), 0, true);

  if (track.id === "tokyo") {
    // Tokyo Bay water below viaduct + distant light reflections
    put(sharedBox, 0x09131f, V(0, -10, 0), 2800, 1, 2800);
    for (let i = 0; i < 320; i++) {
      put(
        sharedBox,
        rand() > 0.45 ? 0xffa64d : 0x2ce6c8,
        V(-280 + rand() * 760, -9.4, -380 + rand() * 760),
        1.5 + rand() * 14,
        0.04,
        0.25 + rand() * 0.8,
        0,
        0,
        true,
      );
    }

    // Sodium-vapor expressway lamp poles & warm asphalt pools
    for (let i = 14; i < trackLength; i += 28) {
      const a = yaw(i);
      for (const s of [-1, 1]) {
        put(sharedBox, 0x3b4657, point(i, s * (wHalf + 0.55), 3.6), 0.18, 7.2, 0.18, a);
        put(sharedBox, 0x3b4657, point(i, s * (wHalf - 0.55), 7.15), 2.3, 0.14, 0.18, a);
        put(sharedBox, 0xffbe6b, point(i, s * (wHalf - 1.5), 7.02), 0.9, 0.12, 0.34, a, 0, true);
      }
      put(sharedBox, 0x3a2a19, point(i, 0, 0.014), rHalf * 1.65, 0.01, 5.2, a, 0, true);
    }

    // Overhead Tokyo Expressway green gantries
    for (let i = 160; i < trackLength; i += 220) {
      const a = yaw(i);
      for (const s of [-1, 1]) {
        put(sharedBox, 0x2d3748, point(i, s * (wHalf + 0.8), 3.7), 0.45, 7.4, 0.45, a);
      }
      put(sharedBox, 0x2d3748, point(i, 0, 7.2), wHalf * 2 + 2.2, 0.45, 0.45, a);
      put(sharedBox, 0x0f5d44, point(i, -2.5, 6.8), 4.4, 1.35, 0.18, a, 0, true);
      put(sharedBox, 0xf3f1ec, point(i, -2.5, 6.95), 3.4, 0.22, 0.24, a, 0, true);
      put(sharedBox, 0x0f5d44, point(i, 2.8, 6.8), 3.6, 1.35, 0.18, a, 0, true);
      put(sharedBox, 0xff9e2c, point(i, 2.8, 6.95), 2.4, 0.22, 0.24, a, 0, true);
    }

    // Tokyo metropolitan skyscrapers along the viaduct
    for (let i = 0; i < trackLength; i += 22) {
      const a = yaw(i);
      for (const s of [-1, 1]) {
        if (rand() < 0.22) continue;
        const dist = 22 + rand() * 54;
        const h = 24 + rand() * 88;
        const w = 10 + rand() * 14;
        const d = 10 + rand() * 14;
        const base = point(i, s * dist, h / 2 - 10);
        put(sharedBox, rand() > 0.5 ? 0x161d29 : 0x1c2533, base, w, h, d, a);
        const winColor =
          rand() > 0.65 ? 0xffb866 : rand() > 0.35 ? 0xd8e6f8 : 0x2ce6c8;
        for (let wy = 4; wy < h - 6; wy += 6.5) {
          if (rand() < 0.35) continue;
          put(
            sharedBox,
            winColor,
            point(i, s * (dist - w * 0.51), wy - 10),
            0.16,
            0.75,
            d * 0.72,
            a,
            0,
            true,
          );
        }
        // Aviation red roof beacon on tall towers
        if (h > 65) {
          put(sharedBox, 0xff3b30, point(i, s * dist, h - 9.4), 0.7, 0.7, 0.7, a, 0, true);
        }
      }
    }
  } else {
    // Night Circuit ground plane + surrounding dark pine mountain ridges
    put(sharedBox, 0x0e1419, V(0, -1.6, 0), 2600, 1, 2600);
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      const dist = 290 + rand() * 240;
      const h = 40 + rand() * 110;
      put(
        sharedCone,
        i % 2 ? 0x121a23 : 0x17212b,
        V(Math.sin(a) * dist, h * 0.45 - 12, Math.cos(a) * dist - 140),
        75 + rand() * 80,
        h * 1.5,
        75 + rand() * 80,
        a,
      );
    }

    // Floodlight towers, pit structures & corner apex chevron boards
    for (let i = 0; i < trackLength; i += 20) {
      const a = yaw(i);
      const b = track.bend(i);
      if (i % 40 === 0) {
        const s = i % 80 === 0 ? -1 : 1;
        put(sharedBox, 0x364152, point(i, s * (wHalf + 2.4), 5.5), 0.28, 11, 0.28, a);
        put(sharedBox, 0xe8f1ff, point(i, s * (wHalf + 1.8), 10.8), 2.1, 0.55, 0.35, a, 0, true);
        put(sharedBox, 0x263140, point(i, 0, 0.014), rHalf * 1.5, 0.01, 4.8, a, 0, true);
      }
      if (Math.abs(b) > 1.35) {
        const outSide = b > 0 ? -1 : 1;
        put(sharedBox, 0x141923, point(i, outSide * (wHalf + 1.1), 1.65), 0.16, 1.5, 2.7, a);
        put(sharedBox, 0xff9e2c, point(i, outSide * (wHalf + 0.96), 1.65), 0.12, 0.36, 1.8, a, 0, true);
      }
      // Trackside conifers
      if (i % 10 === 0) {
        for (const s of [-1, 1]) {
          const dist = wHalf + 6 + rand() * 14;
          const th = 7 + rand() * 9;
          put(sharedCone, 0x132421, point(i, s * dist, th * 0.45 - 0.5), 2.8, th, 2.8, a);
        }
      }
    }

    // Pit garage building near start/finish
    put(sharedBox, 0x1a2230, point(18, -(wHalf + 9.5), 3.1), 9, 6.2, 46, yaw(18));
    put(sharedBox, 0xff9e2c, point(18, -(wHalf + 4.9), 5.6), 0.22, 0.4, 44, yaw(18), 0, true);
    for (let bay = -16; bay <= 16; bay += 8) {
      put(sharedBox, 0xd8e6f8, point(18 + bay, -(wHalf + 4.9), 1.6), 0.2, 2.8, 5.2, yaw(18), 0, true);
    }
  }

  for (const [geometry, items] of lambertBatches) {
    const m = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), items.length);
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

function buildCarMesh(carIndex, liveryColor) {
  const g = new T.Group();
  const dark = 0x12161f;
  const glass = 0x1a2433;
  const alloy = 0x9aa6b8;
  const brakeLights = [];
  const flames = [];

  function part(c, x, y, z, w, h, l, lit = false, geo = sharedBox) {
    const m = new T.Mesh(
      geo,
      lit
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.25 }),
    );
    m.position.set(x, y, z);
    m.scale.set(w, h, l);
    g.add(m);
    return m;
  }

  // Ground shadow + front headlight beams on asphalt
  part(0x070a0f, 0, 0.055, 0, 2.45, 0.01, 4.75, true);
  for (const s of [-1, 1]) {
    const beam = new T.Mesh(
      sharedBox,
      new T.MeshBasicMaterial({
        color: 0xffeacc,
        transparent: true,
        opacity: 0.14,
      }),
    );
    beam.position.set(s * 0.72, 0.06, -5.6);
    beam.scale.set(1.25, 0.01, 6.8);
    g.add(beam);
  }

  // Wheels shared across cars
  const wheelZ = carIndex === 3 ? [-1.22, 1.22] : [-1.4, 1.38];
  for (const s of [-1, 1]) {
    for (const z of wheelZ) {
      const tire = part(dark, s * 1.01, 0.39, z, 0.78, 0.36, 0.78, false, sharedCyl);
      tire.rotation.z = Math.PI / 2;
      const rim = part(alloy, s * 1.2, 0.39, z, 0.48, 0.04, 0.48, false, sharedCyl);
      rim.rotation.z = Math.PI / 2;
    }
  }

  if (carIndex === 1) {
    // V10 Huracan Spec: ultra-low wide mid-engine wedge
    part(dark, 0, 0.3, 0, 2.16, 0.28, 4.42);
    part(liveryColor, 0, 0.54, 0.05, 2.24, 0.38, 4.48);
    part(liveryColor, 0, 0.72, -0.3, 2.04, 0.18, 3.6);
    part(glass, 0, 0.92, -0.15, 1.72, 0.36, 1.72);
    part(glass, 0, 0.92, -1.16, 1.68, 0.1, 1.05).rotation.x = -0.38;
    part(dark, 0, 0.88, 1.08, 1.66, 0.12, 1.3).rotation.x = 0.22;
    part(dark, 0, 0.58, 2.24, 2.16, 0.3, 0.08);
    part(dark, 0, 0.96, 2.04, 2.28, 0.06, 0.32);
    for (const s of [-1, 1]) {
      part(0xfff5d6, s * 0.78, 0.58, -2.25, 0.54, 0.09, 0.06, true);
      brakeLights.push(part(0xff2828, s * 0.72, 0.65, 2.29, 0.62, 0.09, 0.04, true));
      flames.push(part(0xff9e2c, s * 0.38, 0.34, 2.86, 0.14, 0.1, 1.15, true));
    }
  } else if (carIndex === 2) {
    // Taycan EV-S: sleek electric fastback saloon with full-width lightbar
    part(dark, 0, 0.34, 0, 2.1, 0.32, 4.55);
    part(liveryColor, 0, 0.6, 0, 2.18, 0.44, 4.62);
    part(glass, 0, 1.0, 0.05, 1.82, 0.44, 2.15);
    part(liveryColor, 0, 1.24, -0.05, 1.82, 0.08, 1.72);
    part(glass, 0, 1.0, -1.24, 1.76, 0.11, 0.96).rotation.x = -0.45;
    part(glass, 0, 0.98, 1.32, 1.76, 0.11, 0.98).rotation.x = 0.42;
    part(dark, 0, 0.64, 2.31, 2.1, 0.24, 0.06);
    brakeLights.push(part(0xff2828, 0, 0.72, 2.35, 2.02, 0.075, 0.04, true));
    part(0x2ce6c8, 0, 0.3, 2.34, 1.6, 0.06, 0.06, true);
    for (const s of [-1, 1]) {
      part(0xe6f7ff, s * 0.75, 0.68, -2.32, 0.56, 0.1, 0.05, true);
      flames.push(part(0x2ce6c8, s * 0.62, 0.31, 2.84, 0.34, 0.08, 1.0, true));
    }
  } else if (carIndex === 3) {
    // AE-205 Rallye: compact wide-arch hot hatch with roof spoiler & yellow foglamps
    part(dark, 0, 0.35, 0, 1.98, 0.32, 3.85);
    part(liveryColor, 0, 0.64, 0, 2.06, 0.48, 3.92);
    part(glass, 0, 1.08, 0.22, 1.76, 0.52, 2.18);
    part(liveryColor, 0, 1.36, 0.25, 1.78, 0.09, 2.1);
    part(glass, 0, 1.06, -1.04, 1.72, 0.12, 0.84).rotation.x = -0.52;
    part(dark, 0, 1.4, 1.38, 1.84, 0.08, 0.34);
    part(dark, 0, 0.66, 1.96, 1.98, 0.28, 0.06);
    for (const s of [-1, 1]) {
      part(0xfff4c2, s * 0.66, 0.72, -1.97, 0.48, 0.14, 0.05, true);
      part(0xffb830, s * 0.42, 0.44, -1.98, 0.26, 0.14, 0.06, true);
      brakeLights.push(part(0xff2b2b, s * 0.7, 0.72, 2.0, 0.46, 0.18, 0.04, true));
      flames.push(part(0xff9e2c, s * 0.52, 0.32, 2.48, 0.14, 0.1, 0.95, true));
    }
  } else {
    // KMR-34 GT: classic JDM twin-turbo coupe with quad round rear lights & GT wing
    part(dark, 0, 0.35, 0, 2.08, 0.34, 4.32);
    part(liveryColor, 0, 0.62, 0, 2.16, 0.46, 4.4);
    part(liveryColor, 0, 0.84, -0.1, 2.02, 0.18, 3.95);
    part(glass, 0, 1.05, 0.02, 1.78, 0.48, 1.92);
    part(liveryColor, 0, 1.31, 0, 1.8, 0.08, 1.8);
    part(glass, 0, 1.06, -1.12, 1.74, 0.11, 0.95).rotation.x = -0.48;
    part(glass, 0, 1.06, 1.08, 1.74, 0.11, 0.94).rotation.x = 0.48;
    part(dark, 0, 0.68, 2.21, 2.08, 0.28, 0.06);
    part(dark, 0, 1.18, 1.94, 2.34, 0.08, 0.34);
    for (const s of [-1, 1]) {
      part(dark, s * 0.78, 1.01, 1.94, 0.08, 0.34, 0.16);
      part(liveryColor, s * 1.14, 1.19, 1.94, 0.06, 0.22, 0.4);
      part(0xfff4d6, s * 0.72, 0.74, -2.21, 0.56, 0.11, 0.05, true);
      brakeLights.push(part(0xff2626, s * 0.78, 0.7, 2.25, 0.2, 0.18, 0.04, true));
      brakeLights.push(part(0xff2626, s * 0.48, 0.7, 2.25, 0.18, 0.16, 0.04, true));
      flames.push(part(0x2ce6c8, s * 0.74, 0.32, 2.86, 0.16, 0.1, 1.15, true));
    }
  }

  return { g, brakeLights, flames };
}

const slotPool = Array.from({ length: 4 }, () => ({
  carIndex: -1,
  color: "",
  mesh: null,
}));

function ensureVehicle(slotId, carIndex, colorHex) {
  const entry = slotPool[slotId];
  if (entry.mesh && entry.carIndex === carIndex && entry.color === colorHex) {
    return entry.mesh;
  }
  if (entry.mesh) {
    scene.remove(entry.mesh.g);
    entry.mesh.g.traverse((obj) => {
      if (obj.material) obj.material.dispose();
    });
  }
  const built = buildCarMesh(carIndex, colorHex);
  scene.add(built.g);
  entry.carIndex = carIndex;
  entry.color = colorHex;
  entry.mesh = built;
  return built;
}

setTrack("tokyo");

export function draw(cars, myId, menu, time, trackId = "tokyo") {
  setTrack(trackId);
  slotPool.forEach((s) => {
    if (s.mesh) s.mesh.g.visible = false;
  });

  for (const c of cars) {
    const slot = c.id % 4;
    const livery = COLORS[slot] || COLORS[0];
    const obj = ensureVehicle(slot, c.car ?? 0, livery);
    obj.g.visible = true;
    obj.g.position.copy(point(c.d, c.x));
    obj.g.rotation.y = -yaw(c.d) - (c.dx || 0) * 0.015;
    obj.flames.forEach((m) => {
      m.visible = !!c.boost;
      m.scale.z = 1.05 + 0.25 * Math.sin(time * 52);
    });
    const brakeColor = c.braking ? 0xff6b57 : 0xb81a1a;
    obj.brakeLights.forEach((m) => m.material.color.setHex(brakeColor));
  }

  const c = cars.find((v) => v.id === myId) || cars[0];
  if (menu) {
    const narrow = cam.aspect < 1.0;
    const orbit = Math.sin(time * 0.35) * 0.7;
    if (narrow) {
      cam.position.copy(point(c.d - 8.6, 0.35 + orbit * 0.4, 2.55));
      cam.lookAt(point(c.d + 1.0, 0.35, -1.75));
    } else {
      cam.position.copy(
        point(c.d - 7.6, -2.6 + orbit * 0.4, 2.05 + 0.1 * Math.sin(time * 0.6)),
      );
      cam.lookAt(point(c.d + 1.2, -1.55, 0.92));
    }
  } else {
    cam.position.copy(point(c.d - 7.5, c.x * 0.92, 3.35));
    cam.lookAt(point(c.d + 10, c.x * 0.82, 1.05));
  }

  cam.fov = menu ? 47 : 60 + c.v * 0.13 + (c.boost ? 4.5 : 0);
  cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  renderer.render(scene, cam);
}
