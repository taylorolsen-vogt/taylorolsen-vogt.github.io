// Mach 1 as a 3D model. Millimetres, y up, floor at 0, +z is its front, +x its left.
// The shell is the robot's own print files, packed into shell.bin. The rest is drawn here from
// measurements: joint positions and lengths, wheel and camera sizes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const SHOULDER = { y: 217, z: 98 };            // joint positions with the arm straight up
export const UPPER = { y: 236.8, z: 30 };             // shoulder to elbow
export const GRIP_LENGTH = 255;                       // elbow to between the jaws
export const ARM_X = 7;                               // the arm sits a little left of centre
export const WHEELS = [
  { x: -101, y: 48.5, z: 100, r: 48.5, w: 48, hand: 1 },
  { x: 101, y: 48.5, z: 100, r: 48.5, w: 48, hand: -1 },
  { x: -101, y: 48.5, z: -100, r: 48.5, w: 48, hand: -1 },
  { x: 101, y: 48.5, z: -100, r: 48.5, w: 48, hand: 1 },
];
// triangles in each shell piece, in the order they are stored; nine int16 each, in 1/100 mm
const SHELL = { url: 'assets/mach-1/shell.bin?v=e4593a71', pieces: [4014, 4150, 1864, 2336, 474, 796] };

export async function buildRobot(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const mat = (color, roughness, metalness = 0, envMapIntensity = 0.75) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap, envMapIntensity });
  const M = {
    print: mat(0x2a2b2f, 0.5), metal: mat(0x27282c, 0.42, 0.45, 0.9), dark: mat(0x17181a, 0.6),
    tube: mat(0x1d1e21, 0.28, 0.2, 1), steel: mat(0xb9bbc1, 0.3, 0.85, 1), silver: mat(0xd5d6da, 0.36, 0.5, 1),
    glass: mat(0x07080a, 0.08, 0.2, 1.2), lens: mat(0x10182c, 0.04, 0.6, 1.6), rubber: mat(0x1b1b1d, 0.82, 0, 0.5),
    hub: mat(0x55575d, 0.4, 0.6, 1), yellow: mat(0xe2b228, 0.5), board: mat(0x4a2c1c, 0.6),
  };
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w, h, d, r = 1.5) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const cyl = (r, h, n = 28) => new THREE.CylinderGeometry(r, r, h, n);
  const H = Math.PI / 2;
  const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const root = new THREE.Group();

  // ── Body: the printed shell over a plain dark chassis ──
  const body = group(root, 0, 0, 0);
  const res = await fetch(SHELL.url);
  if (!res.ok) throw new Error(SHELL.url + ': ' + res.status);
  const raw = new Int16Array(await res.arrayBuffer());
  let at = 0;
  for (const n of SHELL.pieces) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw.subarray(at, at + n * 9), (v) => v / 100), 3));
    at += n * 9;
    add(body, toCreasedNormals(g, 0.6), M.print);
  }
  add(body, box(140, 44, 290), M.dark, 0, 62, -4);
  add(body, box(124, 29, 26, 12), M.silver, 0, 60.5, 169.5);               // depth camera
  add(body, box(116, 21, 3, 1.4), M.glass, 0, 60.5, 182);
  for (const x of [-47.5, -9.5, 15, 47.5]) add(body, cyl(x === 15 ? 3.4 : 5.2, 1.6), M.lens, x, 60.5, 183.6, H);
  add(body, cyl(38, 2, 48), M.dark, 1, 125, 150.2, H);                     // microphone ring in the front
  add(body, new THREE.TorusGeometry(33, 1.6, 8, 48), M.metal, 1, 125, 151.4);
  // power switch and plug, each in its own hole in the back of the shell
  add(body, cyl(8, 3, 6), M.steel, -21, 112, -176, H);
  add(body, cyl(5, 5), M.steel, -21, 112, -177, H);
  add(body, new THREE.CylinderGeometry(2.6, 1.6, 13, 12), M.steel, -21, 114, -184, H + 0.35);
  add(body, box(15.6, 8.1, 8, 1.2), M.yellow, -66, 100, -172.5);
  for (const x of [-69.6, -62.4]) add(body, cyl(2.2, 1), M.dark, x, 100, -176.2, H);

  // ── Wheels: mecanum, nine rollers leaning 45° round each rim ──
  const UP = new THREE.Vector3(0, 1, 0);
  const wheels = WHEELS.map((w) => {
    const spin = group(root, w.x, w.y, w.z), { r, w: wide, hand } = w;
    for (const s of [-1, 1]) {
      const ring = new THREE.Shape();
      ring.absarc(0, 0, 0.74 * r, 0, Math.PI * 2);
      for (let i = 0; i < 5; i++) { // five openings between the spokes
        const a = (i / 5) * Math.PI * 2, o = new THREE.Path();
        o.absarc(0, 0, 0.6 * r, a + 0.2, a + 1.06, false);
        o.absarc(0, 0, 0.3 * r, a + 0.94, a + 0.32, true);
        o.closePath();
        ring.holes.push(o);
      }
      const g = new THREE.ExtrudeGeometry(ring, { depth: 3, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 2, curveSegments: 20 });
      add(spin, g, M.hub, s * 0.43 * wide - 1.5, 0, 0, 0, H);
    }
    add(spin, cyl(0.26 * r, 1.0 * wide), M.dark, 0, 0, 0, 0, 0, H);
    add(spin, cyl(0.12 * r, 1.06 * wide, 6), M.steel, 0, 0, 0, 0, 0, H);
    add(spin, cyl(0.5 * r, 0.6 * wide), M.dark, 0, 0, 0, 0, 0, H);
    const rr = 0.25 * r, len = 0.95 * wide;
    const roller = new THREE.CapsuleGeometry(rr, len - 2 * rr, 5, 14), cap = cyl(0.1 * r, 2.5, 12);
    for (let i = 0; i < 9; i++) {
      const phi = (i / 9) * Math.PI * 2;
      const radial = new THREE.Vector3(0, Math.cos(phi), Math.sin(phi));
      const axis = new THREE.Vector3(1, -Math.sin(phi) * hand, Math.cos(phi) * hand).normalize();
      const c = radial.clone().multiplyScalar(r - rr);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, axis);
      add(spin, roller, M.rubber, c.x, c.y, c.z).quaternion.copy(q);
      for (const e of [-1, 1]) {
        const p = c.clone().addScaledVector(axis, e * (len / 2 - 0.6)).addScaledVector(radial, -1.5);
        add(spin, cap, M.steel, p.x, p.y, p.z).quaternion.copy(q);
      }
    }
    return { ...w, spin };
  });

  // ── Arm ──
  const base = group(root, ARM_X, 0, SHOULDER.z);
  add(base, box(80, 62, 78, 4), M.metal, 0, 140, -4);
  add(base, cyl(36, 6), M.dark, 0, 174, 0);

  const pan = group(root, ARM_X, 0, SHOULDER.z);                           // turns left and right
  add(pan, cyl(33, 5), M.metal, 0, 179, 0);
  add(pan, box(50, 36, 44, 3), M.dark, 0, 200, 0);
  for (const s of [-1, 1]) add(pan, box(4, 50, 46, 2), M.metal, s * 29, 204, 0);

  const upper = group(pan, 0, SHOULDER.y, 0);                              // shoulder
  const lean = Math.atan2(UPPER.z, UPPER.y), long = Math.hypot(UPPER.z, UPPER.y);
  const beam = group(upper, 0, 0, 0);
  beam.rotation.x = lean;
  for (const s of [-1, 1]) {
    add(beam, box(5, 62, 34, 3), M.metal, s * 35, 16, 0);
    add(beam, cyl(13, 5), M.steel, s * 38.5, 0, 0, 0, 0, H);
    add(beam, cyl(5, 7, 6), M.dark, s * 39.5, 0, 0, 0, 0, H);
    add(beam, box(13, long - 46, 20, 2), M.metal, s * 20, long / 2 + 6, 0);
    add(beam, box(5, long - 60, 5, 1), M.dark, s * 27, long / 2 + 6, 0);   // groove down each rail
    add(beam, box(4, 46, 32, 2), M.metal, s * 27, long - 8, 0);
    add(beam, cyl(12, 5), M.steel, s * 30.5, long, 0, 0, 0, H);
    add(beam, cyl(5, 7, 6), M.dark, s * 31.5, long, 0, 0, 0, H);
  }
  add(beam, box(66, 10, 30, 2), M.metal, 0, 44, 0);
  add(beam, box(46, 8, 18, 2), M.metal, 0, long * 0.55, 0);

  const fore = group(upper, 0, UPPER.y, UPPER.z);                          // elbow
  add(fore, box(44, 70, 36, 4), M.dark, 0, 18, 2);
  add(fore, box(50, 34, 40, 3), M.metal, 0, 40, 2);
  add(fore, cyl(10.5, 122), M.tube, 0, 112, 2);
  add(fore, cyl(14, 10), M.metal, 0, 62, 2);
  add(fore, box(35, 47, 33, 3), M.metal, 0, 192, 2);                       // gripper block and its servo
  add(fore, box(28, 40, 12, 2), M.dark, 0, 194, 22);
  add(fore, cyl(9, 4), M.steel, 0, 216, 19.5, H);
  for (const s of [-1, 1]) add(fore, cyl(2.8, 3, 12), M.steel, s * 11, 178, -15.5, H);

  // wrist camera, standing up off the gripper block and looking along the jaws
  const cam = group(fore, 0, 165, -38);
  add(cam, box(42, 6, 42, 2.8), M.print, 0, -5, 0);
  add(cam, box(38, 1.6, 38, 0.7), M.board, 0, 0, 0);
  add(cam, new THREE.TorusGeometry(18, 2, 10, 36), M.print, 0, 5, 0, H);
  for (const s of [-1, 1]) add(cam, cyl(1.8, 24, 10), M.print, s * 15, 10, 13, -0.85);
  add(cam, box(18, 8, 18, 2), M.dark, 0, 5, 0);
  add(cam, cyl(7.5, 12), M.dark, 0, 12, 0);
  add(cam, cyl(9.5, 5), M.metal, 0, 18, 0);
  add(cam, new THREE.SphereGeometry(8, 20, 12, 0, Math.PI * 2, 0, H), M.lens, 0, 19, 0);

  // Jaws: flat plates with cut-outs. One is fixed, the other swings open to the side.
  const pts = (a) => a.map((p) => new THREE.Vector2(...p));
  const plate = new THREE.Shape(pts([[-17, -8], [17, -8], [21, 18], [17, 42], [3, 66], [-3, 66], [-17, 42], [-21, 18]]));
  plate.holes.push(new THREE.Path(pts([[-11, 14], [11, 14], [12, 25], [-12, 25]])));
  plate.holes.push(new THREE.Path(pts([[-9, 32], [9, 32], [2, 50], [-2, 50]])));
  const jawGeo = new THREE.ExtrudeGeometry(plate, { depth: 2.4, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2 });
  const still = group(fore, 13, 216, 2), jaw = group(fore, -13, 216, 2);
  for (const [g, s] of [[still, 1], [jaw, -1]]) {
    add(g, jawGeo, M.metal, 0, 0, 0, 0, H);
    for (const z of [-8, 8]) add(g, box(7, 30, 5, 1), M.dark, -s * 4, 26, z);
    add(g, box(9, 5, 20, 1), M.dark, -s * 4, 60, 0);
  }
  const grip = group(fore, 0, GRIP_LENGTH, 2);

  // Cables: two black leads with a bit of slack at each joint
  const lead = (parent, p, r) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 40, r, 8), M.rubber);
  lead(beam, [[14, 14, 22], [8, 60, 30], [-6, 130, 22], [4, 190, 20], [10, long - 6, 24]], 2.4);
  lead(fore, [[12, 30, -20], [10, 62, -24], [4, 100, -14], [2, 140, -14], [0, 158, -30]], 2);

  return { root, body, pan, upper, fore, jaw, grip, wheels };
}
