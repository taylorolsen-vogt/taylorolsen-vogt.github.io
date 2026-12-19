// Drive Mach 1: the robot in a small 3D room, with five socks, a laundry basket and Kiki the poodle.
// Used by mach-1.html. README.md explains the model and the scan.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildRobot, SHOULDER, UPPER, GRIP_LENGTH } from './robot.js?v=05acf4d8';
import { buildKiki } from './kiki.js?v=43fc8e15';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

// ── The robot's measurements, in millimetres (see robot.js) ──────────────────
const SCALE = 0.002; // room units per millimetre
const L1 = Math.hypot(UPPER.z, UPPER.y), L2 = GRIP_LENGTH, LEAN = Math.atan2(UPPER.z, UPPER.y);
// Where the gripper goes: height, and distance ahead of the robot's centre
const POSE = {
  rest: { y: 484, z: 302 },
  drive: { y: 452, z: 262 },
  floor: { y: 42, z: 350 },
  basket: { y: 470, z: 425 },
};
const SCAN = { url: 'assets/mach-1/scan.splat?v=abc85695', bytes: 10258208 };

const SOCKS = [ // colour, stripe, heel and toe
  ['#b9a3d6', '#f4eefb', '#7d62a8'],
  ['#f0a36b', '#fff1e4', '#c8662a'],
  ['#7fb8b0', '#eef8f6', '#3f7f77'],
  ['#e9c65a', '#fffbe8', '#b98d16'],
  ['#e08ba0', '#fdeff2', '#ad4660'],
];

function start() {
  const tall = innerWidth / innerHeight < 0.9;
  const ROOM = tall ? { x: 1.75, z: 2.5 } : { x: 3.0, z: 1.75 }; // half sizes: how far the robot's centre may go
  const BASKET = { x: tall ? 0.8 : 1.9, z: -ROOM.z + 0.1, r: 0.36, h: 0.5 };

  // ── Scene, lights and floor ────────────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf5f4ef);
  scene.fog = new THREE.Fog(0xf5f4ef, 16, 34);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.02, 100);
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xfff8f0, 2.4);
  sun.position.set(3.5, 8, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 0.1, far: 22, left: -7, right: 7, top: 7, bottom: -7 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.6);
  fill.position.set(-3, 4, -2);
  scene.add(fill);

  const grid = new THREE.GridHelper(120, 240, 0xb8b5ae, 0xc6c3bb);
  grid.material.opacity = 0.55;
  grid.material.transparent = true;
  scene.add(grid);

  // A rug in the site's own lavender, so the room has an edge
  function roundRect(w, h, r) {
    const s = new THREE.Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0);
    s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2);
    s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function rug(w, h, r, color, y) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(w, h, r), 16), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
  }
  const RX = ROOM.x + 0.7, RZ = ROOM.z + 0.7;
  rug(RX, RZ, 0.5, 0xb7aac6, 0.002);
  rug(RX - 0.1, RZ - 0.1, 0.42, 0xf3eff4, 0.005);
  rug(RX - 0.16, RZ - 0.16, 0.37, 0xd3c9dc, 0.008);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(50, 48), new THREE.ShadowMaterial({ opacity: 0.09 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  function canvasTexture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // ── The laundry basket ─────────────────────────────────────────────────────
  {
    const weave = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#b98f5c'; g.fillRect(0, 0, 128, 128);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        g.fillStyle = (r + c) % 2 ? '#d9b582' : '#caa16c';
        g.fillRect(c * 32 + 1, r * 32 + 2, 30, 28);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(c * 32 + 1, r * 32 + 4, 30, 5);
      }
    });
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
    weave.repeat.set(9, 2);
    const wicker = new THREE.MeshStandardMaterial({ map: weave, roughness: 0.9, side: THREE.DoubleSide });
    const rim = new THREE.MeshStandardMaterial({ color: 0xc89f6a, roughness: 0.8 });
    const b = new THREE.Group();
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; b.add(m); return m; };
    add(new THREE.CylinderGeometry(BASKET.r, BASKET.r * 0.82, BASKET.h, 40, 1, true), wicker, BASKET.h / 2);
    add(new THREE.CircleGeometry(BASKET.r * 0.82, 32), rim, 0.02).rotation.x = -Math.PI / 2;
    for (const [y, r] of [[BASKET.h, BASKET.r], [0.03, BASKET.r * 0.83]]) add(new THREE.TorusGeometry(r, 0.022, 10, 44), rim, y).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const h = add(new THREE.TorusGeometry(0.09, 0.018, 8, 20, Math.PI), rim, BASKET.h);
      h.position.x = s * BASKET.r;
      h.rotation.y = Math.PI / 2;
    }
    b.position.set(BASKET.x, 0, BASKET.z);
    scene.add(b);
  }

  // ── Socks ──────────────────────────────────────────────────────────────────
  // Drawn hanging from the middle of the cuff: leg down -y, foot along +x.
  const sockGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.07, 0.03); s.lineTo(0.07, 0.03); s.lineTo(0.065, -0.2);
    s.bezierCurveTo(0.08, -0.235, 0.2, -0.23, 0.225, -0.28);
    s.bezierCurveTo(0.25, -0.345, 0.2, -0.375, 0.14, -0.375);
    s.lineTo(0.0, -0.37);
    s.bezierCurveTo(-0.07, -0.365, -0.1, -0.32, -0.085, -0.25);
    s.lineTo(-0.07, 0.03);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 4, curveSegments: 14 });
    g.translate(0, 0, -0.011);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.12) / 0.38, (p.getY(i) + 0.4) / 0.46);
    return g;
  })();
  const socks = SOCKS.map(([base, stripe, dark]) => {
    const map = canvasTexture(256, 256, (g) => {
      const X = (x) => ((x + 0.12) / 0.38) * 256, Y = (y) => 256 - ((y + 0.4) / 0.46) * 256;
      g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      g.fillStyle = stripe;
      for (const y of [-0.075, -0.125, -0.175]) g.fillRect(0, Y(y), 256, 12);
      g.fillStyle = dark;
      g.fillRect(0, 0, 256, Y(-0.03));
      g.beginPath(); g.arc(X(-0.09), Y(-0.35), 46, 0, 7); g.fill();
      g.beginPath(); g.arc(X(0.25), Y(-0.31), 48, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2;
      for (let x = 4; x < 256; x += 11) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Y(-0.03)); g.stroke(); }
    });
    const mesh = new THREE.Mesh(sockGeo, new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, state: 'floor', x: 0, z: 0, vy: 0, turn: 0 };
  });
  const LIE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const UP = new THREE.Vector3(0, 1, 0);
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3();
  function lay(s, x, z, turn) {
    Object.assign(s, { state: 'floor', x, z, turn });
    s.mesh.position.set(x, 0.034, z);
    s.mesh.quaternion.setFromAxisAngle(UP, turn).multiply(LIE);
  }
  function scatter() {
    const placed = [];
    for (const s of socks) {
      let x, z, tries = 0, ok;
      do {
        x = (Math.random() * 2 - 1) * ROOM.x; z = (Math.random() * 2 - 1) * ROOM.z;
        const ease = tries++ > 200 ? 0.5 : 1; // never loop forever in a small room
        ok = Math.hypot(x - BASKET.x, z - BASKET.z) > 1.5 && Math.hypot(x - bot.x, z - bot.z) > 1.2 * ease &&
          Math.hypot(x - dog.x, z - dog.z) > 0.9 * ease && placed.every((p) => Math.hypot(x - p[0], z - p[1]) > 0.95 * ease);
      } while (!ok && tries < 500);
      placed.push([x, z]);
      lay(s, x, z, Math.random() * Math.PI * 2);
    }
  }

  // ── Kiki ───────────────────────────────────────────────────────────────────
  // She sits and watches, keeps clear of the robot, and every so often steals a sock.
  const DOG = { x: tall ? -1.1 : -2.2, z: tall ? -1.7 : -1.1 };
  const dog = { ...DOG, yaw: 0.7, to: null, sock: null, walk: 0, hop: 0, next: 7, tilt: 0, met: false, stole: false };
  const kiki = buildKiki();
  kiki.group.scale.setScalar(1.12);
  scene.add(kiki.group);
  function spotAwayFrom(x0, z0) {
    let best = null, far = -1;
    for (let i = 0; i < 16; i++) {
      const x = (Math.random() * 2 - 1) * ROOM.x, z = (Math.random() * 2 - 1) * ROOM.z;
      if (Math.hypot(x - BASKET.x, z - BASKET.z) < 1.5) continue;
      const d = Math.hypot(x - x0, z - z0);
      if (d > far) { far = d; best = { x, z }; }
    }
    return best;
  }
  function dropIt() {
    const s = dog.sock;
    dog.sock = null;
    dog.next = 9 + Math.random() * 6;
    if (s) lay(s, clamp(dog.x, -ROOM.x, ROOM.x), clamp(dog.z, -ROOM.z, ROOM.z), dog.yaw);
  }
  function dogTick(dt, time) {
    const dx = bot.x - dog.x, dz = bot.z - dog.z, d = Math.hypot(dx, dz);
    const playing = bot.ready && mode !== 'look' && !round.done;
    if (dog.sock && d < 1.15) { dropIt(); dog.to = null; }     // caught: she lets go and runs
    if (d < 1.05 && !dog.to && bot.ready) {
      dog.to = spotAwayFrom(bot.x, bot.z);
      dog.hop = 1;
      if (mode === 'manual' && !dog.met) { dog.met = true; say('Kiki gets right of way. Mach 1 leaves pets alone.', 3.2); }
    }
    if (playing && !dog.to && !dog.sock && (dog.next -= dt) <= 0) {
      const s = socks.filter((k) => k.state === 'floor' && Math.hypot(k.x - bot.x, k.z - bot.z) > 1.7)
        .sort((a, b) => Math.hypot(a.x - dog.x, a.z - dog.z) - Math.hypot(b.x - dog.x, b.z - dog.z))[0];
      if (s) dog.to = { x: s.x, z: s.z, steal: s }; else dog.next = 2;
    }
    if (dog.to && dog.to.steal && dog.to.steal.state !== 'floor') { dog.to = null; dog.next = 4; } // the robot got there first
    if (dog.to) {
      let tx = dog.to.x - dog.x, tz = dog.to.z - dog.z;
      const left = Math.hypot(tx, tz);
      if (left < 0.16) {
        const s = dog.to.steal;
        if (s) {
          s.state = 'dog'; dog.sock = s;
          dog.to = spotAwayFrom(bot.x, bot.z);
          if (mode === 'manual' && !dog.stole) { dog.stole = true; say('Kiki took a sock. Get close and she’ll drop it.', 3.6); }
        } else { if (dog.sock) dropIt(); dog.to = null; }
      } else {
        tx /= left; tz /= left;
        const bx = dog.x - BASKET.x, bz = dog.z - BASKET.z, bd = Math.hypot(bx, bz) || 1;
        if (bd < 0.95) { tx += (bx / bd) * 1.2; tz += (bz / bd) * 1.2; }
        if (d < 1.2 && d > 0.01) { tx -= (dx / d) * 0.9; tz -= (dz / d) * 0.9; }
        const n = Math.hypot(tx, tz) || 1, sp = (dog.sock ? 1.35 : 1.7) * dt;
        dog.x = clamp(dog.x + (tx / n) * sp, -ROOM.x - 0.4, ROOM.x + 0.4);
        dog.z = clamp(dog.z + (tz / n) * sp, -ROOM.z - 0.4, ROOM.z + 0.4);
        dog.yaw += wrap(Math.atan2(tx, tz) - dog.yaw) * Math.min(1, dt * 10);
      }
    }
    dog.walk += ((dog.to ? 1 : 0) - dog.walk) * Math.min(1, dt * 8);
    dog.hop = Math.max(0, dog.hop - dt * 3);
    const sit = 1 - dog.walk, k = kiki, gait = time * 17;
    k.group.position.set(dog.x, Math.sin(dog.hop * Math.PI) * 0.14 + Math.abs(Math.sin(gait)) * 0.03 * dog.walk, dog.z);
    k.group.rotation.y = dog.yaw;
    k.body.rotation.x = -0.5 * sit;
    k.body.position.set(0, -0.045 * sit, -0.005 * sit);
    k.legs.forEach((l, i) => {
      l.rotation.x = Math.sin(gait + (i % 3 ? Math.PI : 0)) * 0.75 * dog.walk - (i > 1 ? 1.25 * sit : 0);
      l.position.y = 0.18 - (i > 1 ? 0.125 * sit : 0);
    });
    const glad = dog.walk > 0.5 || d < 2 ? 1 : 0.4;
    k.tail.rotation.z = calm ? 0 : Math.sin(time * (8 + glad * 12)) * 0.5 * glad;
    k.tail.rotation.x = 0.3 * sit;
    const look = clamp(wrap(Math.atan2(dx, dz) - dog.yaw), -1.1, 1.1) * sit; // she keeps an eye on the robot
    k.head.rotation.y += (look - k.head.rotation.y) * Math.min(1, dt * 4);
    k.head.rotation.x = 0.5 * sit - (dog.sock ? 0.15 : 0);
    dog.tilt += ((!calm && sit > 0.9 && Math.sin(time * 0.7) > 0.55 ? 0.38 : 0) - dog.tilt) * Math.min(1, dt * 5); // a puzzled tilt
    k.head.rotation.z = dog.tilt;
    k.ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (0.1 + Math.abs(Math.sin(gait)) * 0.5 * dog.walk); });
    k.tongue.visible = !dog.sock;
  }

  // ── Mach 1 ─────────────────────────────────────────────────────────────────
  const bot = {
    ready: false, x: 0, z: 0.3, yaw: 0.6, vx: 0, vz: 0, w: 0, yawWas: 0.6,
    arm: { ...POSE.rest, pan: 0, open: 0 }, want: POSE.rest, wantPan: 0,
    holding: null, job: null, scan: 0,
  };
  const rig = new THREE.Group();                 // the whole robot, on the floor
  rig.scale.setScalar(SCALE);
  scene.add(rig);
  let model = null, wheels = [];
  async function loadRobot() {
    model = await buildRobot(renderer);
    wheels = model.wheels;
    rig.add(model.root);
    poseArm();
    bot.ready = true;
  }

  // The scan of the robot without its shell: fetched only when someone asks to see it, then shown
  // in the model's place.
  let scan = null, scanOn = false;
  async function loadScan(progress) {
    const GS = await import('https://cdn.jsdelivr.net/npm/@mkkellogg/gaussian-splats-3d@0.4.7/build/gaussian-splats-3d.module.min.js');
    // Fetched here, not by the library: GitHub Pages gzips the file, and the library reads the
    // compressed Content-Length as the file size and fails.
    const res = await fetch(SCAN.url);
    if (!res.ok) throw new Error(SCAN.url + ': ' + res.status);
    const reader = res.body.getReader(), chunks = [];
    for (let got = 0; ;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      progress(Math.min(99, Math.round((got / SCAN.bytes) * 100)));
    }
    const viewer = new GS.DropInViewer({
      gpuAcceleratedSort: false,
      sharedMemoryForWorkers: false, // GitHub Pages can't send the headers shared memory needs
      dynamicScene: true,
      sphericalHarmonicsDegree: 0,
      sceneRevealMode: GS.SceneRevealMode.Instant, // otherwise the arm fades in last, over several seconds
    });
    const url = URL.createObjectURL(new Blob(chunks));
    await viewer.addSplatScene(url, { format: GS.SceneFormat.Splat, showLoadingUI: false, progressiveLoad: false });
    URL.revokeObjectURL(url);
    scene.add(viewer);
    return viewer;
  }
  let scanSort = 0;
  function showScan(on) {
    scanOn = on;
    if (scan) {
      scan.visible = on;
      rig.matrixWorld.decompose(scan.getSplatScene(0).position, scan.getSplatScene(0).quaternion, scan.getSplatScene(0).scale);
    }
    rig.visible = !on;
    scanSort = 0;
    $('shellBtn').textContent = on ? 'Put the shell back on' : 'Take the shell off';
    $('shellBtn').setAttribute('aria-pressed', String(on));
  }

  // Two-link arm: turn a gripper position into shoulder and elbow angles, elbow kept high.
  function poseArm() {
    rig.position.set(bot.x, 0, bot.z);
    rig.rotation.y = bot.yaw;
    if (model) {
      const a = bot.arm, tz = a.z - SHOULDER.z, ty = a.y - SHOULDER.y;
      const d = clamp(Math.hypot(tz, ty), Math.abs(L1 - L2) + 2, L1 + L2 - 2);
      const toward = Math.atan2(tz, ty);
      const U = toward - Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const F = Math.atan2(Math.sin(toward) * d - Math.sin(U) * L1, Math.cos(toward) * d - Math.cos(U) * L1);
      model.pan.rotation.y = a.pan;
      model.upper.rotation.x = U - LEAN;
      model.fore.rotation.x = F - (U - LEAN);
      model.jaw.rotation.z = a.open * 0.75;
    }
    rig.updateMatrixWorld(true);
  }

  // ── Who is driving ─────────────────────────────────────────────────────────
  let mode = 'auto';                    // auto: it tidies by itself · manual: you drive · look: parked, camera close
  let round = { t: 0, running: false, done: false, again: 0 };
  let goal = null;                      // a tapped spot on the floor
  const keys = new Set(), stick = { on: false, id: null, x0: 0, y0: 0, x: 0, y: 0 };
  let best = null;
  try { best = Number(localStorage.getItem('mach1-best')) || null; } catch (e) { /* private browsing */ }

  const inBasket = () => socks.filter((s) => s.state === 'in').length;
  function newRound() {
    if (bot.holding) bot.holding = null;
    bot.job = null;
    goal = null;
    dog.met = dog.stole = false;
    dog.sock = null; dog.to = null; dog.next = 7;
    scatter();
    round = { t: 0, running: false, done: false, again: 0 };
    $('result').hidden = true;
    score();
  }
  function setMode(m) {
    const was = mode;
    mode = m;
    document.body.dataset.mode = m;
    if (m !== 'look') $('look').hidden = true;
    if (m === 'look') $('result').hidden = true;
    if (was === 'look' && m !== 'look') leaveLook();
    $('self').setAttribute('aria-pressed', String(m === 'auto'));
    $('self').textContent = m === 'auto' ? 'I’ll drive' : 'Let it drive';
    if (m !== 'manual') { keys.clear(); goal = null; }
  }
  function takeOver() {
    if (mode === 'manual' && !round.done) return;
    setMode('manual');
    newRound();
    say(touch ? 'Drag anywhere to drive. Get close to a sock and it does the rest.' : 'Arrow keys to drive. Get close to a sock and it does the rest.', 5);
  }
  function letItDrive() {
    if (round.done) newRound();
    round.running = false;
    round.t = 0;
    setMode('auto');
    say('It’s driving itself.', 2.5);
  }

  // ── What's on screen ───────────────────────────────────────────────────────
  let sayLeft = 0;
  function say(text, secs) { $('say').textContent = text; $('say').classList.add('on'); sayLeft = secs; }
  const pips = [...document.querySelectorAll('.pip')];
  pips.forEach((p, i) => p.style.setProperty('--sock', SOCKS[i][0]));
  function score() {
    const n = inBasket();
    pips.forEach((p, i) => p.classList.toggle('in', socks[i].state === 'in'));
    $('pips').setAttribute('aria-label', n + ' of 5 socks in the basket');
  }
  const secs = (t) => (t < 60 ? t.toFixed(1) + ' seconds' : Math.floor(t / 60) + ' min ' + Math.round(t % 60) + ' s');
  function finish() {
    round.done = true;
    round.running = false;
    if (mode !== 'manual') { round.again = 5; say('All five. It did that by itself.', 4); return; }
    const t = round.t, record = best && t < best;
    if (!best || t < best) { best = t; try { localStorage.setItem('mach1-best', String(t)); } catch (e) { /* fine */ } }
    $('resTime').textContent = secs(t);
    $('resBest').textContent = record ? 'Your best yet.' : best < t ? 'Your best is ' + secs(best) + '.' : '';
    $('result').hidden = false;
    $('again').focus({ preventScroll: true });
  }

  // ── Driving ────────────────────────────────────────────────────────────────
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  function wish() { // which way to go, as a floor direction up to length 1
    let x = 0, y = 0;
    if (keys.has('left')) x--; if (keys.has('right')) x++;
    if (keys.has('up')) y++; if (keys.has('down')) y--;
    if (stick.on) { x = stick.x; y = -stick.y; }
    const n = Math.hypot(x, y);
    if (n > 0.08) {
      goal = null;
      const k = Math.min(1, n) / n;
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.set(-fwd.z, 0, fwd.x);
      return { x: (right.x * x + fwd.x * y) * k, z: (right.z * x + fwd.z * y) * k };
    }
    if (goal) {
      const dx = goal.x - bot.x, dz = goal.z - bot.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { goal = null; return { x: 0, z: 0 }; }
      return around(dx / d, dz / d, Math.min(1, d * 1.6));
    }
    return { x: 0, z: 0 };
  }
  // Steer round the basket and the cat rather than into them.
  function around(x, z, speed) {
    for (const [ox, oz, r] of [[BASKET.x, BASKET.z, 0.95], [dog.x, dog.z, 1.15]]) {
      const dx = ox - bot.x, dz = oz - bot.z, d = Math.hypot(dx, dz) || 1;
      const ahead = (dx * x + dz * z) / d;
      if (d > r + 0.5 || ahead < 0.2) continue;
      const side = dx * z - dz * x > 0 ? 1 : -1, push = ahead * clamp((r + 0.5 - d) / 0.6, 0, 1.6);
      x += (-dz / d) * side * -push - (dx / d) * push * 0.5;
      z += (dx / d) * side * -push - (dz / d) * push * 0.5;
    }
    const n = Math.hypot(x, z) || 1;
    return { x: (x / n) * speed, z: (z / n) * speed };
  }
  const nearest = () => socks.filter((s) => s.state === 'floor')
    .sort((a, b) => Math.hypot(a.x - bot.x, a.z - bot.z) - Math.hypot(b.x - bot.x, b.z - bot.z))[0];
  function autoWish() {
    if (bot.scan > 0) return { x: 0, z: 0 };
    const t = bot.holding ? BASKET : nearest();
    if (!t) return { x: 0, z: 0 }; // Kiki has the last one; she'll put it down
    const dx = t.x - bot.x, dz = t.z - bot.z, d = Math.hypot(dx, dz) || 1;
    if (t === BASKET) return { x: dx / d, z: dz / d };
    return around(dx / d, dz / d, 1);
  }

  // One pick or one drop: square up, reach, close or let go, come back up.
  const GRIP_REACH = POSE.floor.z * SCALE, DROP_REACH = POSE.basket.z * SCALE;
  function startJob(kind, target, reach) {
    const a = Math.atan2(target.x - bot.x, target.z - bot.z);
    bot.job = { kind, sock: kind === 'pick' ? target : bot.holding, t: 0, phase: 0,
      x: target.x - Math.sin(a) * reach, z: target.z - Math.cos(a) * reach, yaw: a };
    goal = null;
  }
  function jobTick(dt) {
    const j = bot.job, quick = mode === 'manual' ? 1.25 : 1;
    j.t += dt * quick;
    const k = Math.min(1, dt * 9);
    bot.x += (j.x - bot.x) * k; bot.z += (j.z - bot.z) * k;
    bot.yaw += wrap(j.yaw - bot.yaw) * k;
    bot.vx = bot.vz = 0;
    bot.wantPan = 0;
    if (j.kind === 'pick') {
      bot.want = j.phase === 0 ? (j.t < 0.22 ? POSE.rest : POSE.floor) : POSE.drive;
      if (j.phase === 0 && j.t > 0.95) { j.phase = 1; j.sock.state = 'held'; bot.holding = j.sock; }
      if (j.t > 1.4) bot.job = null;
    } else {
      bot.want = POSE.basket;
      if (j.phase === 0 && j.t > 0.6) { j.phase = 1; j.sock.state = 'fall'; j.sock.vy = 0; bot.holding = null; }
      if (j.t > 0.95) { bot.job = null; if (mode === 'auto' && inBasket() < 4) bot.scan = 1.9; }
    }
  }

  function botTick(dt, time) {
    if (!bot.ready) return;
    const ox = bot.x, oz = bot.z, oyaw = bot.yaw;
    if (bot.job) jobTick(dt);
    else {
      const w = mode === 'look' || round.done ? { x: 0, z: 0 } : mode === 'manual' ? wish() : autoWish();
      const n = Math.hypot(w.x, w.z), top = mode === 'manual' ? 2.3 : 1.15;
      if (mode === 'manual' && n > 0.1) round.running = true;
      let tx = 0, tz = 0;
      if (n > 0.02) {
        const off = wrap(Math.atan2(w.x, w.z) - bot.yaw);
        bot.yaw += clamp(off * 7, -5, 5) * dt;
        const go = top * (0.3 + 0.7 * Math.max(0, Math.cos(off))); // slower while it's still turning
        tx = w.x * go; tz = w.z * go;
      }
      const ease = 1 - Math.exp(-dt * 8);
      bot.vx += (tx - bot.vx) * ease; bot.vz += (tz - bot.vz) * ease;
      bot.x = clamp(bot.x + bot.vx * dt, -ROOM.x, ROOM.x);
      bot.z = clamp(bot.z + bot.vz * dt, -ROOM.z, ROOM.z);
      for (const [cx, cz, r] of [[BASKET.x, BASKET.z, 0.82], [dog.x, dog.z, 0.62]]) {
        const dx = bot.x - cx, dz = bot.z - cz, d = Math.hypot(dx, dz) || 0.01;
        if (d < r) { bot.x = cx + (dx / d) * r; bot.z = cz + (dz / d) * r; }
      }
      const moving = Math.hypot(bot.vx, bot.vz) > 0.25;
      bot.want = moving || bot.holding ? POSE.drive : POSE.rest;
      // Between socks it stops, raises its arm and swings it to look around, as the real one does.
      bot.scan = Math.max(0, bot.scan - dt);
      bot.wantPan = bot.scan > 0.25 ? Math.sin((1.9 - bot.scan) * 3.8) * 0.85 : 0;
      if (bot.scan > 0) bot.want = POSE.rest;

      if (mode !== 'look' && !round.done && bot.scan <= 0) {
        if (bot.holding) {
          if (Math.hypot(BASKET.x - bot.x, BASKET.z - bot.z) < 1.2) startJob('drop', BASKET, DROP_REACH);
        } else {
          const s = nearest();
          if (s && Math.hypot(s.x - bot.x, s.z - bot.z) < 1.0) startJob('pick', s, GRIP_REACH);
        }
      }
    }
    const k = 1 - Math.exp(-dt * (bot.job ? 9 : 6));
    bot.arm.y += (bot.want.y - bot.arm.y) * k;
    bot.arm.z += (bot.want.z - bot.arm.z) * k;
    bot.arm.pan += (bot.wantPan - bot.arm.pan) * k;
    const open = bot.job ? (bot.job.kind === 'pick' ? bot.job.phase === 0 : bot.job.phase === 1) : false;
    bot.arm.open += ((open ? 1 : bot.holding ? 0.12 : 0) - bot.arm.open) * (1 - Math.exp(-dt * 16));

    // Each wheel turns by what its own patch of floor does. Mecanum rollers slip sideways at 45°,
    // so a sideways slide turns the two diagonals opposite ways, as on the real robot.
    const c = Math.cos(bot.yaw), s = Math.sin(bot.yaw), mx = bot.x - ox, mz = bot.z - oz;
    const ahead = mx * s + mz * c, side = mx * c - mz * s, dyaw = wrap(bot.yaw - oyaw);
    for (const w of wheels) {
      const rx = w.x * SCALE, rz = w.z * SCALE;
      w.spin.rotation.x += ((ahead - dyaw * rx) - w.hand * (side + dyaw * rz)) / (w.r * SCALE);
    }
    poseArm();
  }

  function sockTick(dt, time) {
    for (const s of socks) {
      if (s.state === 'held') {
        model.grip.getWorldPosition(v1);
        v1.y += 0.01;
        s.mesh.position.lerp(v1, 1 - Math.exp(-dt * 40));
        const speed = Math.hypot(bot.vx, bot.vz);
        q1.setFromAxisAngle(UP, bot.yaw - Math.PI / 2);
        q2.setFromEuler(new THREE.Euler(0, 0, -speed * 0.16 + Math.sin(time * 7) * 0.05 * (0.4 + speed)));
        s.mesh.quaternion.slerp(q1.multiply(q2), 1 - Math.exp(-dt * 10));
      } else if (s.state === 'dog') {
        kiki.mouth.getWorldPosition(v1);
        s.mesh.position.lerp(v1, 1 - Math.exp(-dt * 30));
        q1.setFromAxisAngle(UP, dog.yaw);                       // hangs in front of her, swinging as she trots
        q2.setFromEuler(new THREE.Euler(-0.3, 0, 0.75 + Math.sin(time * 17) * 0.15));
        s.mesh.quaternion.slerp(q1.multiply(q2), 1 - Math.exp(-dt * 12));
      } else if (s.state === 'fall') {
        s.vy -= 9 * dt;
        const p = s.mesh.position, rest = 0.1 + inBasket() * 0.055;
        p.y += s.vy * dt;
        v1.set(0.06, -0.18, 0).applyQuaternion(s.mesh.quaternion);
        p.x += (BASKET.x - v1.x - p.x) * Math.min(1, dt * 10);
        p.z += (BASKET.z - v1.z - p.z) * Math.min(1, dt * 10);
        if (p.y < BASKET.h + 0.15) {
          q1.setFromAxisAngle(UP, s.turn).multiply(LIE);
          s.mesh.quaternion.slerp(q1, Math.min(1, dt * 14));
        }
        if (p.y <= rest) {
          // laid flat with its middle, not its cuff, over the middle of the basket
          s.mesh.quaternion.setFromAxisAngle(UP, s.turn).multiply(LIE);
          v1.set(0.06, -0.18, 0).applyQuaternion(s.mesh.quaternion);
          p.set(BASKET.x - v1.x, rest, BASKET.z - v1.z);
          s.state = 'in';
          score();
          if (inBasket() === 5) finish();
        }
      }
    }
  }

  // ── Camera ─────────────────────────────────────────────────────────────────
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableKeys = false;
  controls.minDistance = 1.1;
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE }; // one finger drives
  const followed = new THREE.Vector3();
  const home = () => ({ elev: tall ? 0.86 : 0.56, lead: tall ? 0.55 : 0.4 });
  let viewMoved = false;
  function frame() { // step back until the rug fits, less a little because the camera follows
    const { elev } = home(), far = new THREE.Vector3();
    const fits = (dist) => {
      camera.position.set(0, dist * Math.sin(elev), dist * Math.cos(elev));
      camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => {
        far.set(a * RX, 0, b * RZ).project(camera);
        return Math.abs(far.x) < 1.06 && far.y < 0.8 && far.y > (tall ? -0.74 : -0.92);
      });
    };
    let a = 3, b = 40;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (fits(m)) b = m; else a = m; }
    fits(b);
    controls.target.set(0, 0, 0);
    followed.set(0, 0, 0);
    controls.maxDistance = b * 1.4;
    scene.fog.near = b + 7; scene.fog.far = b + 26;
    controls.update();
  }
  frame();
  function follow(dt) {
    const { lead } = home();
    v1.set(bot.x * lead, 0, bot.z * lead * 0.6).sub(followed).multiplyScalar(1 - Math.exp(-dt * 2.2));
    followed.add(v1); controls.target.add(v1); camera.position.add(v1);
  }

  // ── Look closer ────────────────────────────────────────────────────────────
  // at: the part, in the scan's units; from: where the camera stands, relative to it
  const VIEWS = {
    all: { in: 'body', at: [0, 275, 60], from: [860, 260, 1010] },
    arm: { in: 'upper', at: [0, 140, 20], from: [620, 110, 480] },
    wrist: { in: 'fore', at: [0, 178, -38], from: [300, 90, 400] },
    depth: { in: 'body', at: [0, 61, 182], from: [210, 130, 520] },
    wheels: { in: 'body', at: [126, 50, 100], from: [470, 170, 300] },
    shell: { in: 'body', at: [62, 145, -10], from: [470, 330, -560] },
  };
  const partAt = (w, out) => model[w.in].localToWorld(out.set(...w.at));
  let fly = null, view = null, showing = 'all';
  function settle() { // arm at rest, so the camera knows where each part will be
    bot.want = POSE.rest; bot.wantPan = 0;
    Object.assign(bot.arm, POSE.rest, { pan: 0, open: 0 });
    poseArm();
  }
  const dots = [...document.querySelectorAll('.dot')];
  const tabs = [...document.querySelectorAll('[data-part]')];
  function look(key) {
    if (!bot.ready) return;
    if (mode !== 'look') {
      fly = null;
      view = { pos: camera.position.clone(), target: controls.target.clone() };
      bot.job = null; bot.scan = 0;
      if (bot.holding) { lay(bot.holding, bot.x + Math.sin(bot.yaw) * 0.9, bot.z + Math.cos(bot.yaw) * 0.9, bot.yaw); bot.holding = null; }
      round.running = false;
      setMode('look');
      $('look').hidden = false;
    }
    const w = VIEWS[key];
    showing = key;
    if (scanOn) showScan(false);
    $('shellBtn').hidden = key !== 'all' && key !== 'shell';
    settle();
    const at = partAt(w, new THREE.Vector3());
    const off = new THREE.Vector3(...w.from).multiplyScalar(SCALE * (tall ? 1.3 : 1)).applyAxisAngle(UP, bot.yaw);
    const pos = at.clone().add(off);
    // Leave room for the card: the part sits above it on a phone, left of it on a wide screen.
    const d = off.length();
    if (tall) { at.y -= d * 0.13; pos.y -= d * 0.02; }
    else {
      const r = new THREE.Vector3(-off.z, 0, off.x).normalize().multiplyScalar(d * 0.2);
      at.sub(r); pos.sub(r);
    }
    flyTo(pos, at);
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.part === key)));
    dots.forEach((x) => x.classList.toggle('on', x.dataset.dot === key));
    document.querySelectorAll('[data-text]').forEach((p) => { p.hidden = p.dataset.text !== key; });
  }
  function flyTo(pos, target, then) {
    fly = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, then };
    controls.enabled = false;
  }
  function leaveLook() {
    if (scanOn) showScan(false);
    if (!view) return;
    const v = view;
    view = null;
    flyTo(v.pos, v.target);
  }
  function flyTick(dt) {
    fly.t = calm ? 1 : Math.min(1, fly.t + dt / 0.9);
    const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
    camera.position.lerpVectors(fly.p0, fly.p1, e);
    controls.target.lerpVectors(fly.t0, fly.t1, e);
    camera.lookAt(controls.target);
    if (fly.t >= 1) { fly = null; controls.enabled = true; }
  }
  function dotTick() {
    const on = mode === 'look' && !fly && !scanOn;
    document.body.classList.toggle('dots', on);
    if (!on) return;
    for (const d of dots) {
      const w = VIEWS[d.dataset.dot];
      partAt(w, v1).project(camera);
      d.style.transform = `translate(${((v1.x + 1) / 2) * innerWidth}px, ${((1 - v1.y) / 2) * innerHeight}px)`;
    }
  }

  // ── Controls ───────────────────────────────────────────────────────────────
  const KEY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mode === 'look') { exitLook(); return; }
    const k = KEY[e.code];
    if (!k || e.metaKey || e.ctrlKey || e.altKey || mode === 'look' || !bot.ready) return;
    e.preventDefault();
    if (round.done && mode === 'manual') return; // the result card is up: Go again starts the next one
    if (mode === 'auto') takeOver();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = KEY[e.code]; if (k) keys.delete(k); });
  addEventListener('blur', () => keys.clear());

  const el = renderer.domElement, ring = $('ring'), nub = $('nub');
  const ray = new THREE.Raycaster(), mp = new THREE.Vector2(), floor = new THREE.Plane(UP, 0);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.14, 32), new THREE.MeshBasicMaterial({ color: 0x0e0e0e, transparent: true, opacity: 0.5 }));
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.014; marker.visible = false;
  scene.add(marker);
  const REACH = 52; // pixels from the middle of the stick to full speed
  let down = null;
  const fingers = new Set();
  function dropStick() { stick.on = false; stick.id = null; stick.x = stick.y = 0; ring.classList.remove('on'); }
  el.addEventListener('pointerdown', (e) => {
    fingers.add(e.pointerId);
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    if (e.pointerType === 'mouse') return;
    if (fingers.size > 1) { dropStick(); down = null; return; }
    if (mode === 'look' || !bot.ready || (round.done && mode === 'manual')) return;
    stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY;
  });
  addEventListener('pointermove', (e) => {
    if (down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
    if (stick.id !== e.pointerId || !down || !down.moved) return;
    if (mode === 'auto') takeOver();
    const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, n = Math.hypot(dx, dy) || 1, k = Math.min(1, n / REACH) / n;
    Object.assign(stick, { on: true, x: dx * k, y: dy * k });
    ring.classList.add('on');
    ring.style.transform = `translate(${stick.x0}px, ${stick.y0}px)`;
    nub.style.transform = `translate(${stick.x * REACH}px, ${stick.y * REACH}px)`;
  });
  function lift(e) {
    fingers.delete(e.pointerId);
    if (stick.id === e.pointerId) dropStick();
    if (e.type === 'pointerup' && down && down.id === e.pointerId && !down.moved && e.target === el && mode !== 'look' && bot.ready && !(round.done && mode === 'manual')) {
      mp.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(mp, camera);
      if (ray.ray.intersectPlane(floor, v1)) {
        const x = clamp(v1.x, -ROOM.x, ROOM.x), z = clamp(v1.z, -ROOM.z, ROOM.z);
        if (mode === 'auto') takeOver();
        goal = { x, z };
      }
    }
    if (down && down.id === e.pointerId) down = null;
  }
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  controls.addEventListener('start', () => { viewMoved = true; });

  function exitLook() { setMode('auto'); $('closer').focus({ preventScroll: true }); }
  $('self').addEventListener('click', () => (mode === 'auto' ? takeOver() : letItDrive()));
  $('closer').addEventListener('click', () => look('all'));
  $('again').addEventListener('click', () => { newRound(); $('again').blur(); });
  $('resLook').addEventListener('click', () => { newRound(); look('all'); });
  $('lookClose').addEventListener('click', exitLook);
  $('shellBtn').addEventListener('click', async () => {
    const b = $('shellBtn');
    if (scanOn) { look(showing); return; }
    if (b.disabled) return;
    if (!scan) {
      b.disabled = true;
      b.textContent = 'Loading the scan…';
      try { scan = await loadScan((p) => { b.textContent = 'Loading the scan… ' + p + '%'; }); }
      catch (e) { console.warn('The scan could not load.', e); b.disabled = false; b.textContent = 'The scan didn’t load. Try again'; return; }
      b.disabled = false;
      if (mode !== 'look') { showScan(false); return; }
    }
    showScan(true);
    document.querySelectorAll('[data-text]').forEach((p) => { p.hidden = p.dataset.text !== 'scan'; });
  });
  tabs.forEach((t) => t.addEventListener('click', () => look(t.dataset.part)));
  dots.forEach((d) => d.addEventListener('click', () => look(d.dataset.dot)));

  // ── Every frame ────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let time = 0;
  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    if (round.running && mode === 'manual' && !round.done) round.t += dt;
    if (round.done && mode === 'auto' && (round.again -= dt) <= 0) newRound();
    botTick(dt, time);
    sockTick(dt, time);
    dogTick(dt, time);
    marker.visible = !!goal;
    if (goal) { marker.position.x = goal.x; marker.position.z = goal.z; marker.scale.setScalar(1 + Math.sin(time * 6) * 0.08); }
    if (sayLeft > 0 && (sayLeft -= dt) <= 0) $('say').classList.remove('on');
    $('time').textContent = mode === 'manual' ? round.t.toFixed(1) + ' s' : '';
    if (fly) flyTick(dt);
    else { if (mode !== 'look') follow(dt); controls.update(); }
    // The library only redraws its order when the camera moves, so ask for all of it while it's up
    if (scanOn && scan && (scanSort -= dt) <= 0) { scanSort = 0.25; scan.viewer.runSplatSort(true, true); }
    dotTick();
    renderer.render(scene, camera);
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (!viewMoved && mode !== 'look') frame();
  });

  setMode('auto');
  scatter();
  score();
  tick();
  loadRobot().then(() => {
    document.body.classList.add('robot-on');
    if (calm) takeOver(); // no motion until the visitor asks for it
    if (location.hash === '#closer') look('all');
  }).catch((e) => {
    console.warn('Mach 1 could not load.', e);
    document.body.classList.remove('scene-on');
    document.body.classList.add('no-scene');
  });
}

if (webglAvailable()) {
  try {
    start();
    document.body.classList.add('scene-on');
  } catch (e) { console.warn('The 3D room could not start.', e); }
}
