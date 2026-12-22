import * as THREE from 'three';

// ---------------- helpers ----------------
const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const EYE = 1.62;
const CELL = 4.4;
const WALL_H = 2.9;
const N = 13; // maze cells per side
const HALF = (N * CELL) / 2;

// ---------------- audio (all made in code) ----------------
let actx = null, master = null, noiseBuf = null, ambStarted = false;
function audioInit() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.6;
    master.connect(actx.destination);
    const len = actx.sampleRate * 2;
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
}
function noiseSrc() {
  const s = actx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  return s;
}
function startAmbience() {
  if (!actx || ambStarted) return;
  ambStarted = true;
  const g = actx.createGain(); g.gain.value = 0.16; g.connect(master);
  const o1 = actx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
  const o2 = actx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 120;
  const g1 = actx.createGain(); g1.gain.value = 0.16;
  o1.connect(g1).connect(g);
  o2.connect(g).connect(g);
  const buzz = actx.createOscillator(); buzz.type = 'square'; buzz.frequency.value = 118;
  const bf = actx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 3400; bf.Q.value = 6;
  const bg = actx.createGain(); bg.gain.value = 0.05;
  buzz.connect(bf).connect(bg).connect(g);
  // slow wobble on the buzz so the lights feel alive
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.37;
  const lg = actx.createGain(); lg.gain.value = 0.03;
  lfo.connect(lg).connect(bg.gain);
  // low room tone
  const ns = noiseSrc();
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const ng = actx.createGain(); ng.gain.value = 0.12;
  ns.connect(lp).connect(ng).connect(g);
  o1.start(); o2.start(); buzz.start(); lfo.start(); ns.start();
}
const sfx = {
  step(sprint) {
    if (!actx) return;
    const t = actx.currentTime;
    const s = actx.createBufferSource(); s.buffer = noiseBuf;
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = sprint ? 800 : 520;
    const g = actx.createGain();
    g.gain.setValueAtTime(sprint ? 0.1 : 0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random() * 1.5, 0.12);
  },
  heart() {
    if (!actx) return;
    const t = actx.currentTime;
    for (const d of [0, 0.16]) {
      const o = actx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(62, t + d); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.12);
      const g = actx.createGain();
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.32, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.15);
      o.connect(g).connect(master); o.start(t + d); o.stop(t + d + 0.2);
    }
  },
  growl() {
    if (!actx) return;
    const t = actx.currentTime;
    const o = actx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(rand(85, 110), t); o.frequency.exponentialRampToValueAtTime(38, t + 0.6);
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 0.7);
  },
  screech() {
    if (!actx) return;
    const t = actx.currentTime;
    const s = actx.createBufferSource(); s.buffer = noiseBuf;
    const f = actx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    s.connect(f).connect(g).connect(master); s.start(t, 0, 0.85);
    const o = actx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(920, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.7);
    const og = actx.createGain();
    og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    o.connect(og).connect(master); o.start(t); o.stop(t + 0.8);
  },
  door() {
    if (!actx) return;
    const t = actx.currentTime;
    [392, 523, 659].forEach((f, i) => {
      const o = actx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = actx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.11); g.gain.exponentialRampToValueAtTime(0.14, t + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.3);
      o.connect(g).connect(master); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.32);
    });
  },
  pickup() {
    if (!actx) return;
    const t = actx.currentTime;
    const o = actx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.12);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.22);
  },
  click() {
    if (!actx) return;
    const t = actx.currentTime;
    const o = actx.createOscillator(); o.type = 'square'; o.frequency.value = 220;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.07);
  }
};

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
$('#app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOGC = 0xb9a75c;
scene.background = new THREE.Color(FOGC);
scene.fog = new THREE.FogExp2(FOGC, 0.03);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 90);
const rig = new THREE.Group();
scene.add(rig);
rig.add(camera);
camera.position.set(0, EYE, 0);

const hemi = new THREE.HemisphereLight(0xfff2bd, 0x4f4420, 0.85);
scene.add(hemi);

// flashlight: always on in vr, toggle with F / B-Y on desktop or quest
const flash = new THREE.SpotLight(0xfff6d8, 26, 26, Math.PI / 5.2, 0.55, 1.1);
flash.position.set(0, 0, 0);
camera.add(flash);
const flashTarget = new THREE.Object3D();
flashTarget.position.set(0, 0, -1);
camera.add(flashTarget);
flash.target = flashTarget;
let flashOn = true;

// ---------------- textures (canvas) ----------------
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const wallTex = makeCanvas(256, 256, (g, w, h) => {
  g.fillStyle = '#d3bd58'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = (x / 32) % 2 ? 'rgba(160,130,40,0.20)' : 'rgba(255,240,160,0.16)';
    g.fillRect(x, 0, 16, h);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(96,74,22,0.20)'); gr.addColorStop(1, 'rgba(96,74,22,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = 'rgba(70,52,14,0.35)'; g.fillRect(0, h - 18, w, 18);
  g.fillStyle = 'rgba(60,44,10,0.28)'; g.fillRect(0, 0, w, 7);
});
const carpetTex = makeCanvas(256, 256, (g, w, h) => {
  g.fillStyle = '#7d6a35'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(40,32,10,0.35)' : 'rgba(190,165,88,0.22)';
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 46;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(30,24,8,0.35)'); gr.addColorStop(1, 'rgba(30,24,8,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});
const ceilTex = makeCanvas(256, 256, (g, w, h) => {
  g.fillStyle = '#e3d9b0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = 'rgba(120,105,60,0.14)';
    g.fillRect(Math.random() * w, Math.random() * h, 3, 2);
  }
  g.strokeStyle = 'rgba(95,82,42,0.75)'; g.lineWidth = 5;
  g.strokeRect(0, 0, w, h);
  for (let i = 0; i < 3; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(110,92,36,0.28)'); gr.addColorStop(1, 'rgba(110,92,36,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});
const grinTex = makeCanvas(256, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.lineCap = 'round';
  g.beginPath(); g.arc(128, 22, 92, 0.16 * Math.PI, 0.84 * Math.PI); g.stroke();
  g.lineWidth = 5;
  for (let i = 0; i < 11; i++) {
    const a = (0.22 + (0.56 * i) / 10) * Math.PI;
    const x = 128 + Math.cos(a) * 92, y = 22 + Math.sin(a) * 92;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 17); g.stroke();
  }
});

// ---------------- maze ----------------
let maze = null; // { h, v }  h[i][j]: wall between (i,j) and (i+1,j); v[i][j]: wall between (i,j) and (i,j+1)
let levelGroup = null;
let fixtures = [];
let exitCell = { i: 0, j: 0 };
let exitPos = new THREE.Vector3();
let startCell = { i: 0, j: 0 };

function genMaze() {
  const h = Array.from({ length: N - 1 }, () => Array(N).fill(true));
  const v = Array.from({ length: N }, () => Array(N - 1).fill(true));
  const seen = Array.from({ length: N }, () => Array(N).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  const dirs = [[1, 0, 0], [-1, 0, 1], [0, 1, 2], [0, -1, 3]];
  const open = (i, j, d) => {
    // remove wall between (i,j) and neighbor in direction d
    if (d === 0) h[i][j] = false;
    else if (d === 1) h[i - 1][j] = false;
    else if (d === 2) v[i][j] = false;
    else v[i][j - 1] = false;
  };
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const opts = [];
    for (const [di, dj, d] of dirs) {
      const ni = i + di, nj = j + dj;
      if (ni >= 0 && ni < N && nj >= 0 && nj < N && !seen[ni][nj]) opts.push([ni, nj, d]);
    }
    if (!opts.length) { stack.pop(); continue; }
    const [ni, nj, d] = opts[Math.floor(Math.random() * opts.length)];
    open(i, j, d);
    seen[ni][nj] = true;
    stack.push([ni, nj]);
  }
  // open it up like the backrooms: knock out extra walls and some 2x2 rooms
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N; j++) if (h[i][j] && Math.random() < 0.34) h[i][j] = false;
  for (let i = 0; i < N; i++) for (let j = 0; j < N - 1; j++) if (v[i][j] && Math.random() < 0.34) v[i][j] = false;
  for (let k = 0; k < 5; k++) {
    const i = 1 + Math.floor(Math.random() * (N - 3)), j = 1 + Math.floor(Math.random() * (N - 3));
    if (i < N - 1) h[i][j] = false;
    if (i < N - 1) h[i][j + 1] = false;
    if (j < N - 1) v[i][j] = false;
    if (j < N - 1) v[i + 1][j] = false;
  }
  return { h, v };
}
const cellX = (i) => -HALF + (i + 0.5) * CELL;
const cellZ = (j) => -HALF + (j + 0.5) * CELL;
const cellOf = (x, z) => ({
  i: Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / CELL))),
  j: Math.max(0, Math.min(N - 1, Math.floor((z + HALF) / CELL)))
});
function neighbors(i, j) {
  const out = [];
  if (i < N - 1 && !maze.h[i][j]) out.push([i + 1, j]);
  if (i > 0 && !maze.h[i - 1][j]) out.push([i - 1, j]);
  if (j < N - 1 && !maze.v[i][j]) out.push([i, j + 1]);
  if (j > 0 && !maze.v[i][j - 1]) out.push([i, j - 1]);
  return out;
}
function bfsDist(si, sj) {
  const d = Array.from({ length: N }, () => Array(N).fill(-1));
  d[si][sj] = 0;
  const q = [[si, sj]];
  while (q.length) {
    const [i, j] = q.shift();
    for (const [ni, nj] of neighbors(i, j)) {
      if (d[ni][nj] < 0) { d[ni][nj] = d[i][j] + 1; q.push([ni, nj]); }
    }
  }
  return d;
}
function nextStep(si, sj, ti, tj, distMap) {
  // returns [ni,nj] the next cell to walk from (si,sj) toward (ti,tj)
  const d = distMap || bfsDist(ti, tj);
  let best = null, bd = d[si] ? d[si][sj] : -1;
  for (const [ni, nj] of neighbors(si, sj)) {
    if (d[ni][nj] >= 0 && (bd < 0 || d[ni][nj] < bd)) { bd = d[ni][nj]; best = [ni, nj]; }
  }
  return best;
}
function losClear(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const dist = Math.hypot(dx, dz);
  const steps = Math.ceil(dist / 0.4);
  let pi = -1, pj = -1;
  for (let s = 0; s <= steps; s++) {
    const t = s / Math.max(1, steps);
    const x = ax + dx * t, z = az + dz * t;
    const c = cellOf(x, z);
    if (pi >= 0 && (c.i !== pi || c.j !== pj)) {
      if (c.i !== pi) {
        const wi = Math.min(pi, c.i);
        if (c.j === pj && maze.h[wi][pj]) return false;
      }
      if (c.j !== pj) {
        const wj = Math.min(pj, c.j);
        if (c.i === pi && maze.v[pi][wj]) return false;
      }
    }
    pi = c.i; pj = c.j;
  }
  return true;
}

// ---------------- world build ----------------
function buildLevel(level) {
  if (levelGroup) {
    scene.remove(levelGroup);
    levelGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  levelGroup = new THREE.Group();
  scene.add(levelGroup);
  fixtures = [];
  maze = genMaze();

  const size = N * CELL;
  const floorMat = new THREE.MeshStandardMaterial({ map: carpetTex.clone(), roughness: 1 });
  floorMat.map.repeat.set(N * 2, N * 2);
  floorMat.map.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), floorMat);
  floor.rotation.x = -Math.PI / 2;
  levelGroup.add(floor);

  const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex.clone(), roughness: 1 });
  ceilMat.map.repeat.set(N * 1.4, N * 1.4);
  ceilMat.map.needsUpdate = true;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = WALL_H;
  levelGroup.add(ceil);

  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex.clone(), roughness: 0.92 });
  wallMat.map.repeat.set(2.4, 1.7);
  wallMat.map.needsUpdate = true;
  const WT = 0.24;
  const addWall = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wallMat);
    m.position.set(x, WALL_H / 2, z);
    levelGroup.add(m);
  };
  // inner walls
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N; j++) if (maze.h[i][j]) addWall(-HALF + (i + 1) * CELL, cellZ(j), WT, CELL + WT);
  for (let i = 0; i < N; i++) for (let j = 0; j < N - 1; j++) if (maze.v[i][j]) addWall(cellX(i), -HALF + (j + 1) * CELL, CELL + WT, WT);
  // outer walls
  addWall(-HALF, 0, WT, size + WT);
  addWall(HALF, 0, WT, size + WT);
  addWall(0, -HALF, size + WT, WT);
  addWall(0, HALF, size + WT, WT);

  // ceiling light fixtures
  const fixMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const fixGeo = new THREE.BoxGeometry(1.15, 0.06, 0.6);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if ((i + j * 2) % 3 !== 0) continue;
    const m = new THREE.Mesh(fixGeo, fixMat);
    m.position.set(cellX(i), WALL_H - 0.045, cellZ(j));
    levelGroup.add(m);
    fixtures.push({ x: cellX(i), z: cellZ(j), phase: rand(0, 10), dip: rand(0.15, 0.5) });
  }

  // start and exit: exit is the farthest cell from start
  startCell = { i: 0, j: 0 };
  const dmap = bfsDist(startCell.i, startCell.j);
  let best = -1;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (dmap[i][j] > best) { best = dmap[i][j]; exitCell = { i, j }; }
  }
  exitPos.set(cellX(exitCell.i), 0, cellZ(exitCell.j));
  // exit door: dark frame with a green lit panel
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x14120c, roughness: 0.8 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xa8ffb0 });
  const post = new THREE.BoxGeometry(0.16, 2.3, 0.16);
  const p1 = new THREE.Mesh(post, frameMat); p1.position.set(exitPos.x - 0.62, 1.15, exitPos.z);
  const p2 = new THREE.Mesh(post, frameMat); p2.position.set(exitPos.x + 0.62, 1.15, exitPos.z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.16), frameMat); top.position.set(exitPos.x, 2.3, exitPos.z);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 2.1), glowMat); panel.position.set(exitPos.x, 1.1, exitPos.z);
  panel.material.side = THREE.DoubleSide;
  const exLight = new THREE.PointLight(0x9dffb0, 10, 11, 1.6);
  exLight.position.set(exitPos.x, 1.7, exitPos.z);
  levelGroup.add(p1, p2, top, panel, exLight);

  // almond water cans
  almondsList.forEach((a) => levelGroup.remove(a.mesh));
  almondsList = [];
  const canMat = new THREE.MeshStandardMaterial({ color: 0xf2ecd8, roughness: 0.5 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x4a86c8, roughness: 0.5, emissive: 0x16324f, emissiveIntensity: 0.4 });
  let placed = 0, guard = 0;
  while (placed < 4 && guard++ < 200) {
    const i = Math.floor(Math.random() * N), j = Math.floor(Math.random() * N);
    if (Math.hypot(i - startCell.i, j - startCell.j) < 2.5) continue;
    if (i === exitCell.i && j === exitCell.j) continue;
    const g = new THREE.Group();
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12), canMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.1, 12), bandMat);
    g.add(can, band);
    g.position.set(cellX(i), 0.55, cellZ(j));
    levelGroup.add(g);
    almondsList.push({ mesh: g, x: cellX(i), z: cellZ(j), got: false });
    placed++;
  }

  // lights that follow the player: nearest fixtures get real point lights
  for (const l of lightPool) levelGroup.add(l);

  applyLevelLook(level);

  // reset actors
  player.pos.set(cellX(startCell.i), 0, cellZ(startCell.j));
  player.vel.set(0, 0, 0);
  {
    const nb = neighbors(startCell.i, startCell.j);
    if (nb.length) {
      const dx = cellX(nb[0][0]) - player.pos.x, dz = cellZ(nb[0][1]) - player.pos.z;
      yaw = Math.atan2(-dx, -dz); rigYaw = yaw; pitch = 0;
    }
  }
  player.stamina = 1;
  entity.group.visible = true;
  placeEntityFar();
  graceT = 2.2;
  msgT = 0; $('#msg').classList.remove('show');
  updateHud();
}
const lightPool = [];
for (let i = 0; i < 8; i++) {
  const l = new THREE.PointLight(0xffeaa6, 9, 13, 1.6);
  l.position.set(0, WALL_H - 0.35, 0);
  lightPool.push(l);
}
function applyLevelLook(level) {
  const dark = Math.min(level, 5);
  hemi.intensity = 0.9 - dark * 0.11;
  scene.fog.density = 0.028 + dark * 0.0045;
  for (const l of lightPool) l.userData.base = 9 - dark * 0.9;
}
let almondsList = [];

// ---------------- actors ----------------
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), stamina: 1, sprinting: false };
let level = 0;
let almonds = 0;
let gameState = 'menu';
let yaw = 0, pitch = 0, rigYaw = 0;
let isXR = false, xrSession = null;
let graceT = 0, stepT = 0, heartT = 0, growlT = 12, msgT = 0, flashCd = 0, snapCd = 0;
let caughtCount = 0;
let prevBtn5 = false;
const keys = new Set();
const UP = new THREE.Vector3(0, 1, 0);
const tv1 = new THREE.Vector3(), tv2 = new THREE.Vector3(), tv3 = new THREE.Vector3();

function makeEntity() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.35, 6, 12), dark);
  body.position.y = 1.35;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), dark);
  head.position.y = 2.32;
  g.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), eyeMat);
    e.position.set(0.1 * s, 2.4, 0.245);
    g.add(e);
  }
  const grin = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.25),
    new THREE.MeshBasicMaterial({ map: grinTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  grin.position.set(0, 2.24, 0.262);
  g.add(grin);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 1.5, 4, 8), dark);
    arm.position.set(0.4 * s, 1.35, 0.05);
    arm.rotation.z = 0.16 * s;
    g.add(arm);
  }
  g.visible = false;
  scene.add(g);
  return g;
}
const entity = {
  group: makeEntity(),
  pos: new THREE.Vector3(),
  target: { i: 0, j: 0 },
  pathTo: null,
  repathT: 0,
  alert: false,
  alertT: 0,
  speed: 1.8,
  wanderT: 0,
  yaw: 0
};
function randomCellFar(minDist) {
  const pc = cellOf(player.pos.x, player.pos.z);
  for (let k = 0; k < 200; k++) {
    const i = Math.floor(Math.random() * N), j = Math.floor(Math.random() * N);
    if (Math.hypot(i - pc.i, j - pc.j) >= minDist) return { i, j };
  }
  return { i: N - 1, j: N - 1 };
}
function placeEntityFar() {
  const c = randomCellFar(6);
  entity.pos.set(cellX(c.i), 0, cellZ(c.j));
  entity.target = { i: c.i, j: c.j };
  entity.alert = false; entity.alertT = 0;
  entity.pathTo = null; entity.repathT = 0; entity.wanderT = 2;
}

// ---------------- player movement ----------------
function resolveWalls(pos, r) {
  const fx = (pos.x + HALF) / CELL, fz = (pos.z + HALF) / CELL;
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = (fx - i) * CELL, v = (fz - j) * CELL;
  if (u < r && i > 0 && maze.h[i - 1][j]) pos.x = -HALF + i * CELL + r;
  if (u > CELL - r && i < N - 1 && maze.h[i][j]) pos.x = -HALF + (i + 1) * CELL - r;
  if (v < r && j > 0 && maze.v[i][j - 1]) pos.z = -HALF + j * CELL + r;
  if (v > CELL - r && j < N - 1 && maze.v[i][j]) pos.z = -HALF + (j + 1) * CELL - r;
  pos.x = Math.max(-HALF + r, Math.min(HALF - r, pos.x));
  pos.z = Math.max(-HALF + r, Math.min(HALF - r, pos.z));
}

function updateDesktopInput(dt) {
  const f = ((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0) - ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0);
  const s = ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0) - ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0);
  const wantSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let dx = -sin * f + cos * s;
  let dz = -cos * f - sin * s;
  const dl = Math.hypot(dx, dz);
  if (dl > 1e-3) { dx /= dl; dz /= dl; }
  const moving = dl > 0.01;
  const sprinting = wantSprint && moving && player.stamina > 0.02;
  const sp = sprinting ? 4.7 : 2.9;
  const k = Math.min(1, dt * 10);
  player.vel.x += (dx * sp - player.vel.x) * k;
  player.vel.z += (dz * sp - player.vel.z) * k;
  player.sprinting = sprinting;
}

function updateXRInput(dt) {
  let gx = 0, sy = 0, sprintBtn = false;
  let sources = null;
  try { sources = xrSession ? xrSession.inputSources : null; } catch (e) { sources = null; }
  if (sources) {
    for (const src of sources) {
      const gp = src && src.gamepad;
      if (!gp) continue;
      const ax = gp.axes[2] ?? 0, ay = gp.axes[3] ?? 0;
      if (src.handedness === 'right') {
        if (Math.abs(ax) > 0.6 && snapCd <= 0) { yaw -= Math.sign(ax) * Math.PI / 8; snapCd = 0.3; }
        if (gp.buttons && gp.buttons[4] && gp.buttons[4].pressed) sprintBtn = true;
        if (gp.buttons && gp.buttons[5] && gp.buttons[5].pressed) {
          if (!prevBtn5) { toggleFlash(); }
          prevBtn5 = true;
        } else if (src.handedness === 'right') prevBtn5 = false;
      } else {
        gx = ax; sy = ay;
        if (gp.buttons && gp.buttons[4] && gp.buttons[4].pressed) sprintBtn = true;
        if (gp.buttons && gp.buttons[5] && gp.buttons[5].pressed) {
          if (!prevBtn5) { toggleFlash(); }
          prevBtn5 = true;
        } else if (src.handedness === 'left') prevBtn5 = false;
      }
    }
  }
  camera.getWorldDirection(tv1);
  tv1.y = 0;
  if (tv1.lengthSq() < 1e-4) tv1.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  tv1.normalize();
  tv2.crossVectors(tv1, UP).normalize(); // right
  tv3.set(0, 0, 0).addScaledVector(tv1, -sy).addScaledVector(tv2, gx);
  const ml = tv3.length();
  let dx = 0, dz = 0;
  if (ml > 0.15) { dx = tv3.x / ml; dz = tv3.z / ml; }
  else if (ml > 0) { const k2 = Math.min(1, (ml - 0.1) * 4); if (k2 > 0) { dx = (tv3.x / ml) * k2; dz = (tv3.z / ml) * k2; } }
  const moving = ml > 0.15;
  const sprinting = sprintBtn && moving && player.stamina > 0.02;
  const sp = sprinting ? 4.7 : 2.9;
  const k = Math.min(1, dt * 9);
  player.vel.x += (dx * sp - player.vel.x) * k;
  player.vel.z += (dz * sp - player.vel.z) * k;
  player.sprinting = sprinting;
}

function toggleFlash() {
  flashOn = !flashOn;
  flash.intensity = flashOn ? 26 : 0;
  sfx.click();
}

// ---------------- entity AI ----------------
function updateEntity(dt) {
  const e = entity;
  const ep = e.pos;
  const dxp = player.pos.x - ep.x, dzp = player.pos.z - ep.z;
  const dist = Math.hypot(dxp, dzp);
  const sees = dist < 17 && losClear(ep.x, ep.z, player.pos.x, player.pos.z);
  const noisy = player.sprinting && dist < 11;
  const lit = flashOn && dist < 9 && sees;
  if ((sees && dist < 15) || noisy || lit) { e.alert = true; e.alertT = 3.2; }
  else if (e.alertT > 0) { e.alertT -= dt; if (e.alertT <= 0) e.alert = false; }
  if (e.alert && !sees && dist > 4) e.alertT = Math.max(e.alertT, 0.8);

  let speed;
  let tx, tz;
  const ec = cellOf(ep.x, ep.z);
  const pc = cellOf(player.pos.x, player.pos.z);
  if (e.alert) {
    speed = Math.min(4.15, 3.05 + level * 0.14);
    if (ec.i === pc.i && ec.j === pc.j) { tx = player.pos.x; tz = player.pos.z; }
    else {
      e.repathT -= dt;
      if (e.repathT <= 0 || !e.pathTo) {
        e.repathT = 0.35;
        e.pathTo = nextStep(ec.i, ec.j, pc.i, pc.j);
      }
      if (e.pathTo) { tx = cellX(e.pathTo[0]); tz = cellZ(e.pathTo[1]); }
      else { tx = player.pos.x; tz = player.pos.z; }
    }
  } else {
    speed = 1.75 + level * 0.08;
    e.wanderT -= dt;
    if (e.wanderT <= 0 || (ec.i === e.target.i && ec.j === e.target.j) || !e.pathTo) {
      if (!e.pathTo || (ec.i === e.target.i && ec.j === e.target.j)) {
        e.target = randomCellFar(3);
        e.wanderT = 6;
      }
      e.pathTo = nextStep(ec.i, ec.j, e.target.i, e.target.j);
      if (!e.pathTo) { e.target = randomCellFar(3); e.pathTo = null; }
    }
    if (e.pathTo) { tx = cellX(e.pathTo[0]); tz = cellZ(e.pathTo[1]); }
    else { tx = cellX(e.target.i); tz = cellZ(e.target.j); }
    if (ec.i !== e.target.i || ec.j !== e.target.j) e.repathT = 0; // recalc when wandering into a new cell
  }
  let mx = tx - ep.x, mz = tz - ep.z;
  const ml = Math.hypot(mx, mz);
  if (ml > 0.05) { mx /= ml; mz /= ml; ep.x += mx * speed * dt; ep.z += mz * speed * dt; }
  const targetYaw = Math.atan2(mx, mz);
  let dy = ((targetYaw - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  e.yaw += dy * Math.min(1, dt * 7);
  // bob and loom
  e.group.position.set(ep.x, 0.12 + Math.sin(time * (e.alert ? 9 : 2.2)) * (e.alert ? 0.05 : 0.02), ep.z);
  e.group.rotation.y = e.yaw;
  e.group.visible = true;
  const grin = e.group.children[3];
  if (grin) grin.scale.setScalar(1 + (e.alert ? 0.18 + 0.12 * Math.sin(time * 14) : 0));

  // heartbeat when close
  heartT -= dt;
  if (dist < 8 && heartT <= 0) { sfx.heart(); heartT = dist < 4 ? 0.55 : 0.95; }
  // distant growl now and then
  growlT -= dt;
  if (growlT <= 0) { sfx.growl(); growlT = rand(14, 28); }

  // caught
  if (dist < 0.95 && graceT <= 0 && gameState === 'play') caught();
}

function caught() {
  caughtCount++;
  sfx.screech();
  const sc = $('#scare');
  sc.classList.add('show');
  const fl = $('#flash');
  fl.style.background = '#7a0000'; fl.style.opacity = '0.85';
  setTimeout(() => { fl.style.opacity = '0'; }, 180);
  setTimeout(() => { sc.classList.remove('show'); }, 1100);
  graceT = 2.4;
  player.pos.set(cellX(startCell.i), 0, cellZ(startCell.j));
  player.vel.set(0, 0, 0);
  player.stamina = 1;
  placeEntityFar();
  showMsg('IT FOUND YOU', 1.6);
}

// ---------------- HUD ----------------
function showMsg(text, dur) {
  const el = $('#msg');
  el.textContent = text;
  el.classList.add('show');
  msgT = dur;
}
function updateHud() {
  $('#lvl').textContent = 'level ' + level;
  $('#obj').textContent = 'find the exit. do not let it see you.';
  $('#almonds').textContent = 'almond water ' + almonds;
}
function setStaminaBar() {
  $('#stam i').style.width = Math.round(Math.max(0, Math.min(1, player.stamina)) * 100) + '%';
}

// ---------------- game flow ----------------
function startGame(vr) {
  audioInit();
  startAmbience();
  $('#menu').classList.add('hide');
  $('#hud').classList.add('show');
  gameState = 'play';
  level = 0;
  almonds = 0;
  caughtCount = 0;
  yaw = 0; pitch = 0; rigYaw = 0;
  buildLevel(0);
  if (!vr) {
    try {
      const p = renderer.domElement.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
  showMsg('LEVEL 0', 1.6);
}
function exitToMenu() {
  gameState = 'menu';
  $('#hud').classList.remove('show');
  $('#menu').classList.remove('hide');
  entity.group.visible = false;
}
function nextLevel() {
  level++;
  sfx.door();
  buildLevel(level);
  showMsg('LEVEL ' + level, 1.8);
}

async function enterVR() {
  audioInit();
  if (!navigator.xr) { $('#vrnote').textContent = 'webxr is not available in this browser.'; return; }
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
    $('#vrnote').textContent = 'could not start vr: ' + (err && err.message ? err.message : err);
  }
}

// ---------------- update loop ----------------
let time = 0;
function update(dt) {
  time += dt;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('#msg').classList.remove('show'); }
  if (gameState !== 'play') {
    rig.position.set(0, 0, 0);
    rig.rotation.y = time * 0.05;
    camera.position.set(0, EYE, 0);
    camera.rotation.set(-0.03, 0, 0);
    return;
  }
  snapCd -= dt;
  graceT -= dt;
  // move
  if (isXR) updateXRInput(dt); else updateDesktopInput(dt);
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveWalls(player.pos, 0.34);
  // stamina
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 0.26);
  else player.stamina = Math.min(1, player.stamina + dt * 0.13);
  setStaminaBar();
  // footsteps
  const spd = Math.hypot(player.vel.x, player.vel.z);
  if (spd > 0.6) {
    stepT -= dt * (player.sprinting ? 1.35 : 1);
    if (stepT <= 0) { sfx.step(player.sprinting); stepT = 0.42; }
  } else stepT = 0;
  // rig
  rig.position.set(player.pos.x, 0, player.pos.z);
  if (isXR) { rig.rotation.y = yaw; }
  else {
    rig.rotation.y = yaw;
    camera.position.set(0, EYE, 0);
    camera.rotation.set(pitch, 0, 0);
  }
  // exit
  if (Math.hypot(player.pos.x - exitPos.x, player.pos.z - exitPos.z) < 1.05) { nextLevel(); return; }
  // almond water
  for (const a of almondsList) {
    if (a.got) continue;
    a.mesh.position.y = 0.55 + Math.sin(time * 2 + a.x) * 0.05;
    a.mesh.rotation.y += dt * 0.9;
    if (Math.hypot(player.pos.x - a.x, player.pos.z - a.z) < 0.9) {
      a.got = true; a.mesh.visible = false; almonds++; player.stamina = 1;
      sfx.pickup(); updateHud();
    }
  }
  // ceiling lights follow the player
  const pc = cellOf(player.pos.x, player.pos.z);
  const near = fixtures
    .map((f) => ({ f, d: (cellOf(f.x, f.z).i - pc.i) ** 2 + (cellOf(f.x, f.z).j - pc.j) ** 2 }))
    .sort((a, b) => a.d - b.d);
  for (let k = 0; k < lightPool.length; k++) {
    const l = lightPool[k];
    const f = near[k] && near[k].f;
    if (!f) { l.intensity = 0; continue; }
    l.position.set(f.x, WALL_H - 0.35, f.z);
    const fl = 0.82 + 0.18 * Math.sin(time * 31 + f.phase) * Math.sin(time * 7.3 + f.phase * 2);
    const dip = (Math.sin(time * 0.9 + f.phase * 5) > 0.965) ? f.dip : 1;
    l.intensity = (l.userData.base || 9) * fl * dip;
  }
  updateEntity(dt);
  updateHud();
}

// ---------------- input wiring ----------------
$('#btnDesktop').addEventListener('click', () => startGame(false));
$('#btnVR').addEventListener('click', enterVR);

if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    if (ok) $('#btnVR').hidden = false;
    else $('#vrnote').textContent = 'no vr headset browser found here. open this page in the quest browser to play in vr.';
  }).catch(() => { $('#vrnote').textContent = 'vr check failed. open this page over https in a headset browser.'; });
} else {
  $('#vrnote').textContent = 'webxr is not available here. open this page over https in a headset browser for vr.';
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && gameState === 'play' && !isXR) toggleFlash();
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement && gameState === 'play' && !isXR) {
    yaw -= e.movementX * 0.0022;
    pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * 0.0022));
  }
});
renderer.domElement.addEventListener('click', () => {
  if (gameState === 'play' && !isXR && document.pointerLockElement !== renderer.domElement) {
    try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  }
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});

// ---------------- debug hook ----------------
window.__game = {
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); renderer.render(scene, camera); },
  start() { startGame(false); },
  teleport(x, z) { player.pos.set(x, 0, z); player.vel.set(0, 0, 0); },
  gotoExit() { player.pos.set(exitPos.x, 0, exitPos.z); },
  entityHere() { const pc = cellOf(player.pos.x, player.pos.z); entity.pos.set(cellX(pc.i), 0, cellZ(pc.j)); entity.alert = true; entity.alertT = 5; },
  get() {
    const pc = cellOf(player.pos.x, player.pos.z);
    const ec = cellOf(entity.pos.x, entity.pos.z);
    return {
      state: gameState, level, almonds, caught: caughtCount,
      player: { x: +player.pos.x.toFixed(2), z: +player.pos.z.toFixed(2), cell: pc, stamina: +player.stamina.toFixed(2) },
      entity: { x: +entity.pos.x.toFixed(2), z: +entity.pos.z.toFixed(2), cell: ec, alert: entity.alert },
      exit: exitCell, start: startCell, flash: flashOn, isXR,
      cells: { N, open: neighbors(pc.i, pc.j).length }
    };
  }
};
