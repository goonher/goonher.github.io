import * as THREE from 'three';

// ---------- helpers ----------
const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- audio ----------
let actx = null;
function audioInit() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}
function tone(freq, dur, type = 'square', gain = 0.07, when = 0, slideTo) {
  if (!actx) return;
  const t = actx.currentTime + when;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}
const sfx = {
  tagged() { tone(660, 0.09, 'square', 0.07); tone(990, 0.13, 'square', 0.07, 0.09); },
  becameIt() { tone(220, 0.18, 'sawtooth', 0.055, 0, 110); tone(160, 0.26, 'sawtooth', 0.05, 0.13, 90); },
  tick() { tone(520, 0.06, 'triangle', 0.05); },
  go() { tone(784, 0.16, 'square', 0.06); tone(1046, 0.26, 'square', 0.06, 0.1); },
  hop() { tone(330, 0.08, 'triangle', 0.03, 0, 440); },
  join() { tone(523, 0.08, 'triangle', 0.04); tone(659, 0.1, 'triangle', 0.04, 0.07); }
};

// ---------- constants ----------
const ARENA_R = 24;
const GRAV = 16;
const EYE = 1.6;
const ARM_EXT = 0.7; // virtual arm reach below the controller
const PALETTE = [0xff5d5d, 0xffa53d, 0xffe14d, 0x4dd96b, 0x4dc3ff, 0x9b7bff, 0xff7bd5, 0xf4f4f4];
const BOT_NAMES = ['Bongo', 'Milo', 'Pip', 'Zuzu'];
const BOT_COLORS = [0xff5d5d, 0x4dc3ff, 0x9b7bff, 0xffe14d];

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('#app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fe0ff);
scene.fog = new THREE.Fog(0x9fe0ff, 55, 135);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 300);
const rig = new THREE.Group();
scene.add(rig);
rig.add(camera);
camera.position.set(0, EYE, 0);

scene.add(new THREE.HemisphereLight(0xdff4ff, 0x5c9a4a, 1.15));
const sun = new THREE.DirectionalLight(0xfff2d9, 2.0);
sun.position.set(18, 30, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 90;
sun.shadow.bias = -0.0004;
scene.add(sun);

// ---------- world ----------
const colliders = []; // { x, z, r, top }
const platforms = []; // { minX, maxX, minZ, maxZ, y }
const world = new THREE.Group();
scene.add(world);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(ARENA_R + 3, 72),
  new THREE.MeshStandardMaterial({ color: 0x63c05a, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const patch = new THREE.Mesh(
  new THREE.CircleGeometry(5.2, 48),
  new THREE.MeshStandardMaterial({ color: 0xf2e2b8, roughness: 1 })
);
patch.rotation.x = -Math.PI / 2;
patch.position.y = 0.012;
patch.receiveShadow = true;
scene.add(patch);

const borderRing = new THREE.Mesh(
  new THREE.RingGeometry(ARENA_R - 1.4, ARENA_R - 0.6, 96),
  new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.9 })
);
borderRing.rotation.x = -Math.PI / 2;
borderRing.position.y = 0.02;
scene.add(borderRing);

function addTree(x, z, h, leafColor, trunkColor = 0x8a5a3a) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.52, h, 8),
    new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.95, flatShading: true })
  );
  trunk.position.set(x, h / 2, z);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  world.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.85, flatShading: true });
  const blobs = [
    [0, h - 0.7, 0, 2.0],
    [1.25, h - 1.6, 0.5, 1.25],
    [-1.1, h - 1.4, -0.6, 1.35],
    [0.2, h + 0.5, -0.3, 1.15]
  ];
  for (const [bx, by, bz, br] of blobs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), leafMat);
    m.position.set(x + bx, by, z + bz);
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    m.castShadow = true;
    world.add(m);
  }
  colliders.push({ x, z, r: 0.5, top: h });
}

const TREES = [
  [9, -5, 8.5, 0x58d86b], [-8, -7, 9.0, 0xff8fb1], [12, 8, 7.5, 0x5ad8e6], [-11, 9, 8.8, 0xffb347],
  [3, -13, 9.5, 0xc6f36b], [-4, 14, 8.2, 0xb388ff], [16, -2, 9.2, 0x58d86b], [-17, 3, 8.6, 0xff8fb1],
  [6, 17, 8.0, 0x5ad8e6], [-13, -16, 9.0, 0xc6f36b], [15, 15, 8.4, 0xffb347], [1, -20, 9.0, 0xff8fb1],
  [-20, -8, 8.6, 0x58d86b], [20, 9, 8.2, 0xb388ff]
];
for (const [x, z, h, c] of TREES) addTree(x, z, h, c);

function addRock(x, z, r) {
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(r, 0),
    new THREE.MeshStandardMaterial({ color: 0xb9c2d6, roughness: 0.9, flatShading: true })
  );
  m.position.set(x, r * 0.55, z);
  m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
  m.castShadow = true;
  m.receiveShadow = true;
  world.add(m);
  colliders.push({ x, z, r: r * 0.95, top: r * 1.1 });
}
for (const [x, z, r] of [[5, 4, 0.9], [-6, 3, 1.0], [7, -9, 0.8], [-5, -11, 0.9], [14, -9, 1.0], [-15, -4, 0.8], [4, 12, 0.9], [-9, 16, 0.8], [17, 5, 0.9]]) {
  addRock(x, z, r);
}

// center pole and platforms
const pole = new THREE.Mesh(
  new THREE.CylinderGeometry(0.24, 0.32, 10.5, 10),
  new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.6, flatShading: true })
);
pole.position.set(0, 5.25, 0);
pole.castShadow = true;
world.add(pole);
colliders.push({ x: 0, z: 0, r: 0.32, top: 10.5 });
const gripMat = new THREE.MeshStandardMaterial({ color: 0xffcf3d, roughness: 0.5 });
for (const ry of [1.2, 2.4, 3.6, 4.8, 6.0, 7.2, 8.4, 9.6]) {
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 6, 12), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, ry, 0);
  world.add(grip);
}
const PH = 1.3, PT = 0.24;
for (const p of [
  { cx: 2.3, cz: 2.3, y: 3.2, color: 0xffcf3d },
  { cx: -2.5, cz: 1.9, y: 5.8, color: 0xff7bd5 },
  { cx: 1.5, cz: -2.6, y: 8.4, color: 0x4dc3ff }
]) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(PH * 2, PT, PH * 2),
    new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.7, emissive: p.color, emissiveIntensity: 0.22 })
  );
  m.position.set(p.cx, p.y - PT / 2, p.cz);
  m.castShadow = true;
  m.receiveShadow = true;
  world.add(m);
  platforms.push({ minX: p.cx - PH, maxX: p.cx + PH, minZ: p.cz - PH, maxZ: p.cz + PH, y: p.y });
}

// fence posts and glowing rail
const fenceCols = [0xffcf3d, 0xff7bd5, 0x4dc3ff, 0x4dd96b];
for (let i = 0; i < 32; i++) {
  const a = (i / 32) * Math.PI * 2;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: fenceCols[i % 4], roughness: 0.6 })
  );
  post.position.set(Math.cos(a) * ARENA_R, 0.6, Math.sin(a) * ARENA_R);
  post.castShadow = true;
  world.add(post);
}
const rail = new THREE.Mesh(
  new THREE.TorusGeometry(ARENA_R, 0.07, 6, 120),
  new THREE.MeshStandardMaterial({ color: 0x9ff7ff, emissive: 0x59d8ff, emissiveIntensity: 0.9, roughness: 0.3 })
);
rail.rotation.x = Math.PI / 2;
rail.position.y = 1.05;
world.add(rail);

// flowers
for (let i = 0; i < 26; i++) {
  const a = rand(0, Math.PI * 2), r = rand(5.8, ARENA_R - 1.2);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 5), new THREE.MeshStandardMaterial({ color: 0x3f9a4a }));
  stem.position.set(x, 0.2, z);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: PALETTE[i % 6], roughness: 0.7 }));
  head.position.set(x, 0.44, z);
  world.add(stem, head);
}

// balloons
const balloons = [];
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.4, r = 11 + (i % 3) * 3.5;
  const g = new THREE.Group();
  const b = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 16, 12),
    new THREE.MeshStandardMaterial({ color: PALETTE[i], roughness: 0.4 })
  );
  b.scale.set(1, 1.2, 1);
  b.castShadow = true;
  g.add(b);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  s.position.y = -1.8;
  g.add(s);
  g.position.set(Math.cos(a) * r, 7.5 + (i % 3) * 1.3, Math.sin(a) * r);
  g.userData.baseY = g.position.y;
  g.userData.ph = i * 1.3;
  world.add(g);
  balloons.push(g);
}

// clouds
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 });
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.6, 2.8), 1), cloudMat);
    m.position.set(k * 2.1 - 3.1, rand(-0.4, 0.5), rand(-0.8, 0.8));
    m.scale.y = 0.65;
    g.add(m);
  }
  g.position.set(rand(-70, 70), rand(20, 27), rand(-70, 70));
  g.userData.spd = rand(0.5, 1.1);
  scene.add(g);
  clouds.push(g);
}

// ---------- physics helpers ----------
function handContact(p) {
  let best = 0;
  if (Math.hypot(p.x, p.z) <= ARENA_R + 0.3) {
    const s = 1 - Math.max(0, p.y) / 0.4;
    if (s > best) best = s;
  }
  for (const c of colliders) {
    const dx = p.x - c.x, dz = p.z - c.z;
    const gap = Math.hypot(dx, dz) - c.r;
    if (gap < 0.4 && p.y > -0.3 && p.y < c.top + 0.3) {
      const s = 1 - gap / 0.4;
      if (s > best) best = s;
    }
  }
  for (const pl of platforms) {
    if (p.x > pl.minX - 0.35 && p.x < pl.maxX + 0.35 && p.z > pl.minZ - 0.35 && p.z < pl.maxZ + 0.35) {
      const s = 1 - Math.abs(p.y - pl.y) / 0.45;
      if (s > best) best = s;
    }
  }
  return Math.max(0, Math.min(1, best));
}

function supportHeight(x, z, y) {
  let h = 0;
  for (const pl of platforms) {
    if (x > pl.minX && x < pl.maxX && z > pl.minZ && z < pl.maxZ && pl.y <= y + 0.7 && pl.y > h) h = pl.y;
  }
  return h;
}

function resolveColliders(pos, radius) {
  for (const c of colliders) {
    if (pos.y > c.top) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const d = Math.hypot(dx, dz), min = c.r + radius;
    if (d < min) {
      if (d > 1e-4) {
        const k = (min - d) / d;
        pos.x += dx * k;
        pos.z += dz * k;
      } else {
        pos.x += min;
      }
    }
  }
  const rd = Math.hypot(pos.x, pos.z), lim = ARENA_R - 0.6;
  if (rd > lim) {
    pos.x *= lim / rd;
    pos.z *= lim / rd;
  }
}

function randomSpawn() {
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2), r = rand(7, 18);
    const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    let ok = true;
    for (const c of colliders) {
      if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + 1.3) { ok = false; break; }
    }
    if (ok) return p;
  }
  return new THREE.Vector3(0, 0, 6);
}

// ---------- player state ----------
const player = {
  id: Math.random().toString(36).slice(2, 10),
  name: 'Unc',
  color: PALETTE[1],
  pos: new THREE.Vector3(0, 0, 6),
  vel: new THREE.Vector3(),
  yaw: 0,
  it: false,
  tags: 0,
  immune: 0
};

let time = 0;
let gameState = 'menu'; // menu | countdown | play
let countdown = 0;
let lastCount = 4;
let onGround = true;
let jumpLatch = false;
let pitch = 0;
let walkPhase = 0;
let boardT = 0;
let toastT = 0;
let snapCd = 0;
let isXR = false;
let xrSession = null;
const keys = new Set();
const UP = new THREE.Vector3(0, 1, 0);

// ---------- hands ----------
const pawMats = [];
function makePaw(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, emissive: 0xff2a2a, emissiveIntensity: 0 });
  pawMats.push(mat);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), mat);
  palm.scale.set(1.05, 0.85, 1.25);
  palm.castShadow = true;
  g.add(palm);
  for (let k = -1; k <= 1; k++) {
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat);
    kn.position.set(k * 0.055, 0.035, -0.115);
    g.add(kn);
  }
  return g;
}

const controllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
const ctrlPaws = [];
for (const c of controllers) {
  c.visible = false;
  rig.add(c);
  const paw = makePaw(PALETTE[1]);
  c.add(paw);
  ctrlPaws.push(paw);
}

const viewHands = new THREE.Group();
camera.add(viewHands);
{
  const l = makePaw(PALETTE[1]);
  l.position.set(-0.36, -0.36, -0.72);
  l.rotation.set(-0.25, 0.35, 0);
  l.scale.setScalar(0.82);
  l.userData.baseY = -0.36;
  l.userData.baseZ = -0.72;
  viewHands.add(l);
  const r = makePaw(PALETTE[1]);
  r.position.set(0.36, -0.36, -0.72);
  r.rotation.set(-0.25, -0.35, 0);
  r.scale.setScalar(0.82);
  r.userData.baseY = -0.36;
  r.userData.baseZ = -0.72;
  viewHands.add(r);
}
viewHands.visible = false;

const handWorld = [new THREE.Vector3(), new THREE.Vector3()];
const handPrev = [new THREE.Vector3(), new THREE.Vector3()];
const handPrevOk = [false, false];
const hvTmp = new THREE.Vector3();

// ---------- avatars ----------
function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeNameTag(text, color) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 52px ui-rounded, "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';
  if (ctx.measureText(text).width > 360) {
    ctx.font = '800 40px ui-rounded, "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';
  }
  const tw = Math.min(420, ctx.measureText(text).width);
  ctx.fillStyle = 'rgba(17,22,48,0.78)';
  rrPath(ctx, 256 - tw / 2 - 44, 22, tw + 88, 84, 42);
  ctx.fill();
  ctx.fillStyle = hex(color);
  ctx.beginPath();
  ctx.arc(256 - tw / 2 - 6, 64, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 256 + 12, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.5, 0.375, 1);
  sp.position.y = 2.32;
  return sp;
}

function makeAvatar(color, name) {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: 0xff2626, emissiveIntensity: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: 0.9 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2e6d8, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.4, 6, 12), fur);
  body.position.y = 1.02;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 16), fur);
  head.position.y = 1.56;
  head.castShadow = true;
  g.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), cream);
  muzzle.scale.set(1.15, 0.78, 0.62);
  muzzle.position.set(0, 1.49, -0.27);
  g.add(muzzle);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), dark);
    eye.position.set(0.11 * s, 1.64, -0.29);
    g.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), fur);
    ear.position.set(0.3 * s, 1.72, 0.02);
    g.add(ear);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0.4 * s, 1.28, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.5, 4, 8), fur);
    upper.position.y = -0.32;
    upper.castShadow = true;
    arm.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), dark);
    hand.position.y = -0.7;
    arm.add(hand);
    g.add(arm);
    arms.push(arm);
  }
  for (const s of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dark);
    foot.scale.set(1, 0.7, 1.35);
    foot.position.set(0.17 * s, 0.1, -0.05);
    g.add(foot);
  }
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.26, 5),
    new THREE.MeshStandardMaterial({ color: 0xffd23d, emissive: 0xffb300, emissiveIntensity: 0.6, roughness: 0.4 })
  );
  crown.position.y = 2.0;
  crown.visible = false;
  g.add(crown);
  const tag = makeNameTag(name, color);
  g.add(tag);
  g.userData = { fur, arms, head, crown, tag };
  return g;
}

function updateNameTag(av, name, color) {
  av.remove(av.userData.tag);
  const tag = makeNameTag(name, color);
  av.add(tag);
  av.userData.tag = tag;
}

function animateAvatar(av, speed, t) {
  const arms = av.userData.arms;
  const sw = Math.min(1, speed / 3) * 0.65;
  arms[0].rotation.x = Math.sin(t * 8) * sw;
  arms[1].rotation.x = -Math.sin(t * 8) * sw;
  av.userData.head.rotation.z = Math.sin(t * 4) * 0.04;
  av.userData.head.position.y = 1.56 + Math.sin(t * 4) * 0.02;
}

function setAvatarIt(av, it, pulse) {
  av.userData.fur.emissiveIntensity = it ? pulse : 0;
  av.userData.crown.visible = it;
}

function approachAngle(a, b, k) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}

// ---------- bots ----------
const bots = BOT_NAMES.map((name, i) => {
  const color = BOT_COLORS[i % BOT_COLORS.length];
  const group = makeAvatar(color, name);
  group.visible = false;
  scene.add(group);
  return {
    name, color, isBot: true,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), dir: new THREE.Vector3(),
    wanderTarget: new THREE.Vector3(), wanderT: 0,
    yaw: 0, ph: i * 1.7, it: false, immune: 0, tags: 0, group
  };
});

// ---------- net (same browser tabs) ----------
const net = { channel: null, remotes: new Map(), sendT: 0 };
try {
  if ('BroadcastChannel' in window) {
    net.channel = new BroadcastChannel('grove-tag-v1');
    net.channel.onmessage = onNetMessage;
  }
} catch (e) { net.channel = null; }

function netBroadcast(m) {
  if (net.channel) {
    try { net.channel.postMessage(m); } catch (e) { /* ignore */ }
  }
}

function onNetMessage(ev) {
  const m = ev.data;
  if (!m || !m.id || m.id === player.id) return;
  if (m.t === 'hi') {
    upsertRemote(m);
    netBroadcast({ t: 'here', id: player.id, name: player.name, color: player.color, x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, it: player.it, tags: player.tags });
    return;
  }
  if (m.t === 'bye') {
    removeRemote(m.id);
    return;
  }
  if (m.t === 'tag') {
    if (m.to === player.id && gameState === 'play' && !player.it) {
      player.it = true;
      player.immune = 0.5;
      onPlayerBecameIt();
    }
    return;
  }
  if (m.t === 'here' || m.t === 'st') {
    const r = upsertRemote(m);
    r.pos.set(m.x ?? 0, m.y ?? 0, m.z ?? 6);
    r.yaw = m.yaw ?? 0;
    r.it = !!m.it;
    r.tags = m.tags | 0;
    r.lastSeen = time;
  }
}

function upsertRemote(m) {
  let r = net.remotes.get(m.id);
  const color = typeof m.color === 'number' ? m.color : 0xff7bd5;
  const name = String(m.name || 'Player').slice(0, 14);
  if (!r) {
    const avatar = makeAvatar(color, name);
    avatar.visible = gameState !== 'menu';
    if (typeof m.x === 'number') avatar.position.set(m.x, m.y ?? 0, m.z ?? 6);
    scene.add(avatar);
    r = {
      id: m.id, lastSeen: time, pos: new THREE.Vector3(m.x ?? 0, m.y ?? 0, m.z ?? 6),
      yaw: m.yaw ?? 0, it: !!m.it, tags: m.tags | 0, name, color, avatar
    };
    net.remotes.set(m.id, r);
    sfx.join();
  } else if (r.name !== name) {
    r.name = name;
    updateNameTag(r.avatar, name, r.color);
  }
  return r;
}

function removeRemote(id) {
  const r = net.remotes.get(id);
  if (!r) return;
  scene.remove(r.avatar);
  net.remotes.delete(id);
}

window.addEventListener('pagehide', () => netBroadcast({ t: 'bye', id: player.id }));

// ---------- game flow ----------
function setPawColor(c) {
  for (const m of pawMats) m.color.setHex(c);
}

function showToast(msg, dur) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  toastT = dur;
}

function haptic(strength, ms) {
  if (!xrSession) return;
  for (const src of xrSession.inputSources) {
    const gp = src && src.gamepad;
    if (gp && gp.hapticActuators && gp.hapticActuators[0]) {
      try { gp.hapticActuators[0].pulse(strength, ms); } catch (e) { /* ignore */ }
    }
  }
}

function onPlayerBecameIt() {
  sfx.becameIt();
  haptic(0.9, 160);
  showToast("YOU'RE IT!", 1.5);
}

function resetRound() {
  player.pos.copy(randomSpawn());
  player.vel.set(0, 0, 0);
  player.yaw = Math.atan2(player.pos.x, player.pos.z);
  player.it = false;
  player.tags = 0;
  player.immune = 0;
  pitch = 0;
  onGround = true;
  jumpLatch = false;
  handPrevOk[0] = handPrevOk[1] = false;
  for (const b of bots) {
    b.pos.copy(randomSpawn());
    b.vel.set(0, 0, 0);
    b.dir.set(0, 0, 0);
    b.it = false;
    b.tags = 0;
    b.immune = 0;
    b.wanderT = 0;
    b.yaw = Math.atan2(b.pos.x, b.pos.z);
    b.group.position.copy(b.pos);
    b.group.rotation.y = b.yaw;
    b.group.visible = true;
  }
  for (const r of net.remotes.values()) r.avatar.visible = true;
}

function startGame(vr) {
  audioInit();
  const nm = ($('#name').value || '').trim();
  player.name = (nm || 'Unc').slice(0, 14);
  setPawColor(player.color);
  resetRound();
  gameState = 'countdown';
  countdown = 3.0;
  lastCount = 4;
  toastT = 0;
  $('#toast').classList.remove('show');
  $('#count').style.display = 'block';
  $('#count').textContent = '3';
  $('#menu').classList.add('hide');
  $('#hud').classList.add('show');
  updateHUD();
  netBroadcast({ t: 'hi', id: player.id, name: player.name, color: player.color });
  if (!vr) {
    try {
      const p = renderer.domElement.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
}

function exitToMenu() {
  gameState = 'menu';
  $('#hud').classList.remove('show');
  $('#menu').classList.remove('hide');
  $('#count').style.display = 'none';
  for (const b of bots) b.group.visible = false;
  for (const r of net.remotes.values()) r.avatar.visible = false;
  netBroadcast({ t: 'bye', id: player.id });
}

async function enterVR() {
  audioInit();
  if (!navigator.xr) {
    $('#vrnote').textContent = 'webxr is not available in this browser.';
    return;
  }
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    xrSession = session;
    renderer.xr.setSession(session);
    isXR = true;
    session.addEventListener('end', () => {
      isXR = false;
      xrSession = null;
      exitToMenu();
    });
    startGame(true);
  } catch (err) {
    $('#vrnote').textContent = 'could not start vr: ' + (err && err.message ? err.message : err) + ' (a headset browser and https or localhost are needed)';
  }
}

function beginRound() {
  gameState = 'play';
  $('#count').style.display = 'none';
  const pool = [player, ...bots];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  for (const a of pool) {
    a.it = a === pick;
    a.immune = a === pick ? 0.4 : 0.8;
  }
  sfx.go();
  if (pick === player) onPlayerBecameIt();
  showToast(pick === player ? 'YOU ARE IT!' : pick.name + ' is it!', 1.6);
}

function near(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  return dx * dx + dz * dz < 1.2 * 1.2 && Math.abs(a.y - b.y) < 1.9;
}

function updateTags() {
  // player is IT -> pass to bots
  if (player.it) {
    for (const b of bots) {
      if (b.it || b.immune > 0) continue;
      if (near(player.pos, b.pos)) {
        player.tags++;
        player.it = false;
        player.immune = 2.2;
        b.it = true;
        b.immune = 0.5;
        sfx.tagged();
        haptic(0.85, 90);
        showToast('tagged ' + b.name + '!', 1.1);
        break;
      }
    }
  }
  // player is IT -> pass to remote humans
  if (player.it) {
    for (const r of net.remotes.values()) {
      if (r.it) continue;
      if (near(player.pos, r.pos)) {
        netBroadcast({ t: 'tag', id: player.id, to: r.id });
        player.tags++;
        player.it = false;
        player.immune = 2.2;
        sfx.tagged();
        haptic(0.85, 90);
        showToast('tagged ' + r.name + '!', 1.1);
        break;
      }
    }
  }
  // bots that are IT
  for (const b of bots) {
    if (!b.it) continue;
    if (!player.it && player.immune <= 0 && near(player.pos, b.pos)) {
      b.it = false;
      b.immune = 2.4;
      b.tags++;
      player.it = true;
      player.immune = 0.5;
      onPlayerBecameIt();
      continue;
    }
    for (const o of bots) {
      if (o === b || o.it || o.immune > 0) continue;
      if (near(b.pos, o.pos)) {
        b.it = false;
        b.immune = 2.4;
        b.tags++;
        o.it = true;
        o.immune = 0.5;
        break;
      }
    }
  }
}

function updateBots(dt) {
  for (const b of bots) {
    if (b.immune > 0) b.immune -= dt;
    let mx = 0, mz = 0, speed = 0;
    if (b.it) {
      let best = null, bd = 1e9;
      for (const o of bots) {
        if (o === b || o.it || o.immune > 0) continue;
        const d = distXZ(b.pos, o.pos);
        if (d < bd) { bd = d; best = o; }
      }
      if (!player.it && player.immune <= 0 && player.pos.y < 2.2) {
        const d = distXZ(b.pos, player.pos);
        if (d < bd) { bd = d; best = player; }
      }
      if (best) {
        mx = best.pos.x - b.pos.x;
        mz = best.pos.z - b.pos.z;
        speed = 4.2;
      } else {
        mx = -b.pos.x;
        mz = -b.pos.z;
        speed = 2.0;
      }
    } else {
      let ix = 0, iz = 0, id = 1e9;
      for (const o of bots) {
        if (o === b || !o.it) continue;
        const d = distXZ(b.pos, o.pos);
        if (d < id) { id = d; ix = o.pos.x; iz = o.pos.z; }
      }
      if (player.it) {
        const d = distXZ(b.pos, player.pos);
        if (d < id) { id = d; ix = player.pos.x; iz = player.pos.z; }
      }
      for (const r of net.remotes.values()) {
        if (!r.it) continue;
        const d = distXZ(b.pos, r.pos);
        if (d < id) { id = d; ix = r.pos.x; iz = r.pos.z; }
      }
      if (id < 11) {
        mx = b.pos.x - ix;
        mz = b.pos.z - iz;
        speed = 3.9;
        const rd = Math.hypot(b.pos.x, b.pos.z);
        if (rd > ARENA_R - 5) { mx += -b.pos.x * 0.6; mz += -b.pos.z * 0.6; }
      } else {
        b.wanderT -= dt;
        if (b.wanderT <= 0 || distXZ(b.pos, b.wanderTarget) < 1.5) {
          b.wanderT = rand(1.5, 3.5);
          const a = rand(0, Math.PI * 2), r = rand(2, ARENA_R - 3);
          b.wanderTarget.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        }
        mx = b.wanderTarget.x - b.pos.x;
        mz = b.wanderTarget.z - b.pos.z;
        speed = 1.9;
      }
    }
    const ml = Math.hypot(mx, mz);
    let dx = 0, dz = 0;
    if (ml > 1e-3) { dx = mx / ml; dz = mz / ml; }
    for (const c of colliders) {
      const ox = b.pos.x - c.x, oz = b.pos.z - c.z, d = Math.hypot(ox, oz), lim = c.r + 1.3;
      if (d < lim && d > 1e-3) {
        const k = ((lim - d) / lim) * 2.2;
        dx += (ox / d) * k;
        dz += (oz / d) * k;
      }
    }
    for (const o of bots) {
      if (o === b) continue;
      const ox = b.pos.x - o.pos.x, oz = b.pos.z - o.pos.z, d = Math.hypot(ox, oz);
      if (d < 1.1 && d > 1e-3) {
        dx += (ox / d) * (1.1 - d) * 1.5;
        dz += (oz / d) * (1.1 - d) * 1.5;
      }
    }
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-3) { dx /= dl; dz /= dl; }
    const k = Math.min(1, dt * (ml > 0.05 ? 7 : 2));
    b.vel.x += (dx * speed - b.vel.x) * k;
    b.vel.z += (dz * speed - b.vel.z) * k;
    b.pos.x += b.vel.x * dt;
    b.pos.z += b.vel.z * dt;
    for (const c of colliders) {
      if (b.pos.y > c.top) continue;
      const ox = b.pos.x - c.x, oz = b.pos.z - c.z, d = Math.hypot(ox, oz), min = c.r + 0.4;
      if (d < min && d > 1e-3) {
        b.pos.x += (ox / d) * (min - d);
        b.pos.z += (oz / d) * (min - d);
      }
    }
    const rd = Math.hypot(b.pos.x, b.pos.z), lim = ARENA_R - 1;
    if (rd > lim) {
      b.pos.x *= lim / rd;
      b.pos.z *= lim / rd;
    }
    if (dl > 0.05) b.dir.set(dx, 0, dz);
  }
}

function updateAvatars(dt) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 7);
  for (const c of controllers) c.visible = isXR;
  viewHands.visible = !isXR && gameState !== 'menu';
  for (const m of pawMats) m.emissiveIntensity = player.it ? pulse : 0;

  for (const b of bots) {
    const av = b.group;
    av.visible = gameState !== 'menu';
    const moving = Math.hypot(b.vel.x, b.vel.z);
    const hop = moving > 0.4 ? Math.abs(Math.sin(time * 7.5 + b.ph)) * 0.17 : 0;
    av.position.set(b.pos.x, b.pos.y + hop, b.pos.z);
    if (moving > 0.2) b.yaw = Math.atan2(-b.vel.x, -b.vel.z);
    av.rotation.y = approachAngle(av.rotation.y, b.yaw, dt * 10);
    animateAvatar(av, moving, time + b.ph);
    setAvatarIt(av, b.it, pulse);
  }
  for (const r of net.remotes.values()) {
    const av = r.avatar;
    av.visible = gameState !== 'menu';
    av.position.lerp(r.pos, Math.min(1, dt * 12));
    av.rotation.y = r.yaw;
    animateAvatar(av, 0, time);
    setAvatarIt(av, r.it, pulse);
  }
}

function updateNet(dt) {
  net.sendT -= dt;
  if (net.sendT <= 0) {
    net.sendT = 0.1;
    netBroadcast({ t: 'st', id: player.id, name: player.name, color: player.color, x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, it: player.it, tags: player.tags });
  }
  for (const r of net.remotes.values()) {
    if (time - r.lastSeen > 3.5) removeRemote(r.id);
  }
}

// ---------- movement ----------
function integratePlayer(dt) {
  player.vel.y -= GRAV * dt;
  if (player.vel.y < -18) player.vel.y = -18;
  const hs = Math.hypot(player.vel.x, player.vel.z);
  if (hs > 11) {
    player.vel.x *= 11 / hs;
    player.vel.z *= 11 / hs;
  }
  player.pos.addScaledVector(player.vel, dt);
  resolveColliders(player.pos, 0.36);
  const sup = supportHeight(player.pos.x, player.pos.z, player.pos.y);
  if (player.pos.y <= sup + 0.001 && player.vel.y <= 0) {
    player.pos.y = sup;
    player.vel.y = 0;
    onGround = true;
  } else {
    onGround = false;
  }
  if (player.pos.y < -2) {
    player.pos.set(0, 0, 6);
    player.vel.set(0, 0, 0);
  }
}

function updateDesktop(dt) {
  camera.position.set(0, EYE, 0);
  camera.rotation.set(pitch, 0, 0);
  const f = ((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0) - ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0);
  const s = ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0) - ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  let dx = -sin * f + cos * s;
  let dz = -cos * f - sin * s;
  const dl = Math.hypot(dx, dz);
  if (dl > 1e-3) { dx /= dl; dz /= dl; }
  const sp = 5.4;
  const k = Math.min(1, dt * (onGround ? 11 : 2.5));
  player.vel.x += (dx * sp - player.vel.x) * k;
  player.vel.z += (dz * sp - player.vel.z) * k;
  if (gameState === 'play' && onGround && keys.has('Space') && !jumpLatch) {
    player.vel.y = 6.6;
    jumpLatch = true;
    sfx.hop();
  }
  if (!keys.has('Space')) jumpLatch = false;
  const moving = dl > 0.01 && onGround;
  walkPhase += dt * (moving ? 9 : 2);
  viewHands.children.forEach((p, i) => {
    p.position.y = p.userData.baseY + (moving ? Math.sin(walkPhase + i * Math.PI) * 0.025 : Math.sin(time * 1.6 + i) * 0.006);
    p.position.z = p.userData.baseZ + (moving ? Math.cos(walkPhase + i * Math.PI) * 0.02 : 0);
  });
}

function updateXR(dt) {
  let anyContact = 0;
  const cos = Math.cos(player.yaw), sin = Math.sin(player.yaw);
  for (let i = 0; i < 2; i++) {
    const c = controllers[i];
    // world position of the palm probe (controller position, extended downward)
    const lx = c.position.x, ly = c.position.y - ARM_EXT, lz = c.position.z;
    handWorld[i].set(lx * cos + lz * sin, ly, -lx * sin + lz * cos).add(player.pos);
    const contact = handContact(handWorld[i]);
    anyContact = Math.max(anyContact, contact);
    if (contact > 0.04 && handPrevOk[i]) {
      hvTmp.copy(handWorld[i]).sub(handPrev[i]).divideScalar(dt);
      const sp = hvTmp.length();
      if (sp > 0.001 && sp < 9) {
        const k = contact * Math.min(1, dt * 26) * 0.5;
        player.vel.addScaledVector(hvTmp, -k);
      }
    }
    handPrev[i].copy(handWorld[i]);
    handPrevOk[i] = true;
  }
  // drag: light in air, stronger on the ground when hands are off the floor
  const fr = anyContact > 0.04 ? (onGround ? 2.2 : 0.6) : (onGround ? 3.0 : 0.2);
  const damp = Math.exp(-dt * fr);
  player.vel.x *= damp;
  player.vel.z *= damp;

  // sticks: right = snap turn, left = slow glide
  snapCd -= dt;
  let gx = 0, gy = 0;
  let sources = null;
  try { sources = xrSession ? xrSession.inputSources : null; } catch (e) { sources = null; }
  if (sources) {
    for (const src of sources) {
      const gp = src && src.gamepad;
      if (!gp) continue;
      const ax = gp.axes[2] ?? 0, ay = gp.axes[3] ?? 0;
      if (src.handedness === 'right') {
        if (Math.abs(ax) > 0.65 && snapCd <= 0) {
          player.yaw -= Math.sign(ax) * Math.PI / 8;
          snapCd = 0.3;
        }
      } else if (src.handedness === 'left' || src.handedness === 'none') {
        gx = ax;
        gy = ay;
      }
    }
  }
  if (onGround && Math.hypot(gx, gy) > 0.25) {
    const c2 = Math.cos(player.yaw), s2 = Math.sin(player.yaw);
    const vx = (-s2 * -gy + c2 * gx) * 2.4;
    const vz = (-c2 * -gy - s2 * gx) * 2.4;
    const k = Math.min(1, dt * 3);
    player.vel.x += (vx - player.vel.x) * k;
    player.vel.z += (vz - player.vel.z) * k;
  }
}

// ---------- HUD ----------
function updateHUD() {
  const all = [
    { name: player.name + ' (you)', it: player.it, tags: player.tags, me: true, color: player.color },
    ...bots.map((b) => ({ name: b.name, it: b.it, tags: b.tags, color: b.color })),
    ...[...net.remotes.values()].map((r) => ({ name: r.name, it: r.it, tags: r.tags, color: r.color }))
  ];
  const banner = $('#banner');
  if (gameState === 'play') {
    const itP = all.find((a) => a.it);
    banner.textContent = player.it ? 'YOU ARE IT - tag someone!' : (itP ? itP.name + ' is it - run or climb!' : 'tag is loose');
    banner.classList.toggle('it', player.it);
  } else {
    banner.textContent = 'get ready...';
    banner.classList.remove('it');
  }
  all.sort((a, b) => (b.it - a.it) || (b.tags - a.tags) || a.name.localeCompare(b.name));
  let html = '<div class="ttl">grove tag</div>';
  for (const a of all) {
    html += '<div class="row' + (a.me ? ' me' : '') + '"><span class="dot" style="background:' + hex(a.color) + '"></span><span class="nm">' + esc(a.name) + '</span>' + (a.it ? '<span class="tag">IT</span>' : '') + '<span class="pts">' + a.tags + '</span></div>';
  }
  $('#board').innerHTML = html;
  $('#hint').textContent = isXR
    ? 'swing hands on ground to move | grab a trunk to climb | left stick glide | right stick turn'
    : 'wasd move | space jump | mouse look | walk into someone to pass the tag';
}

// ---------- main update ----------
function update(dt) {
  time += dt;
  for (const b of balloons) {
    b.position.y = b.userData.baseY + Math.sin(time * 1.1 + b.userData.ph) * 0.35;
    b.rotation.y += dt * 0.2;
  }
  for (const c of clouds) {
    c.position.x += c.userData.spd * dt;
    if (c.position.x > 80) c.position.x = -80;
  }
  if (gameState === 'menu') {
    rig.position.set(0, 0, 0);
    player.yaw += dt * 0.07;
    rig.rotation.y = player.yaw;
    camera.position.set(0, EYE + 0.1, 0);
    camera.rotation.set(-0.05, 0, 0);
    return;
  }
  if (gameState === 'countdown') {
    countdown -= dt;
    const n = Math.ceil(countdown);
    if (n !== lastCount) {
      lastCount = n;
      if (n > 0) sfx.tick();
    }
    const el = $('#count');
    if (countdown > 0) {
      el.style.display = 'block';
      el.textContent = String(Math.max(1, n));
    } else {
      beginRound();
    }
  }
  if (isXR) updateXR(dt); else updateDesktop(dt);
  integratePlayer(dt);
  rig.position.copy(player.pos);
  rig.rotation.y = player.yaw;

  if (gameState === 'play') {
    if (player.immune > 0) player.immune -= dt;
    updateBots(dt);
    updateTags();
    updateNet(dt);
  }
  updateAvatars(dt);

  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) $('#toast').classList.remove('show');
  }
  boardT -= dt;
  if (boardT <= 0) {
    boardT = 0.15;
    updateHUD();
  }
}

// ---------- UI wiring ----------
const swWrap = $('#swatches');
PALETTE.forEach((c, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sw' + (i === 1 ? ' sel' : '');
  b.style.background = hex(c);
  b.title = hex(c);
  b.addEventListener('click', () => {
    player.color = c;
    for (const el of swWrap.children) el.classList.remove('sel');
    b.classList.add('sel');
    setPawColor(c);
  });
  swWrap.appendChild(b);
});

$('#btnDesktop').addEventListener('click', () => startGame(false));
$('#btnVR').addEventListener('click', enterVR);

if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    if (ok) {
      $('#btnVR').hidden = false;
    } else {
      $('#vrnote').textContent = 'no vr headset browser found here. open this page in the quest browser to play in vr.';
    }
  }).catch(() => {
    $('#vrnote').textContent = 'vr check failed. open this page over https or localhost in a headset browser.';
  });
} else {
  $('#vrnote').textContent = 'webxr is not available here. open this page over https or localhost in a headset browser for vr.';
}

window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) {
    if (e.code === 'Enter' && gameState === 'menu') $('#btnDesktop').click();
    return;
  }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement && gameState === 'play' && !isXR) {
    player.yaw -= e.movementX * 0.0022;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * 0.0022));
  }
});
renderer.domElement.addEventListener('click', () => {
  if (gameState === 'play' && !isXR && document.pointerLockElement !== renderer.domElement) {
    try {
      const p = renderer.domElement.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// PWA launch (Meta Horizon Store / installed app): go straight into vr
if (window.getDigitalGoodsService !== undefined && navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr')
    .then((ok) => { if (ok) enterVR(); })
    .catch(() => {});
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});

// debug hook: manual stepping for headless checks
window.__grove = {
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); renderer.render(scene, camera); },
  teleport(x, y, z) { player.pos.set(x, y, z); player.vel.set(0, 0, 0); },
  get() {
    return {
      state: gameState, countdown,
      player: { pos: player.pos.toArray(), it: player.it, tags: player.tags, immune: player.immune },
      bots: bots.map((b) => ({ name: b.name, pos: b.pos.toArray(), it: b.it, tags: b.tags })),
      remotes: [...net.remotes.values()].map((r) => ({ name: r.name, pos: r.pos.toArray(), it: r.it }))
    };
  }
};
