// Kiki, a little red toy poodle with a teddy bear cut: round face, short ears, the same length all over. Built from curls: small spheres scattered over simple shapes.
import * as THREE from 'three';

export function buildKiki() {
  const group = new THREE.Group();
  // Soft fur: edges catch a little light, and shadows between curls stay warm rather than black
  const fur = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xd9925f), emissive: 0x3a1c0e, emissiveIntensity: 0.55 });
  const ink = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.18 });
  const nose = new THREE.MeshStandardMaterial({ color: 0x1a1212, roughness: 0.45 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xe08a8c, roughness: 0.7 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const curl = new THREE.SphereGeometry(1, 8, 6), ball = new THREE.SphereGeometry(1, 20, 14);
  const shades = [0x9d5c3a, 0xa36240, 0xa86845, 0x985837, 0xad6e4b].map((c) => new THREE.Color(c));
  let seed = 7; // the same curls every time
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const part = (parent, geo, mat, x, y, z, sx, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    parent.add(m);
    return m;
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  // n curls of size c over an ellipsoid at (x, y, z) with radii (a, b, d)
  function fluff(parent, x, y, z, a, b, d, n, c) {
    n = Math.round(n * 3.6); c *= 0.52;
    const im = new THREE.InstancedMesh(curl, fur, n + 1);
    im.setMatrixAt(0, m4.compose(v.set(x, y, z), q, s3.set(a, b, d)));
    im.setColorAt(0, shades[3]);
    for (let i = 0; i < n; i++) {
      const h = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - h * h), t = i * 2.39996 + rnd() * 0.5, k = c * (0.8 + rnd() * 0.5);
      const out = 1 + rnd() * 0.12;
      v.set(x + Math.cos(t) * r * a * out, y + h * b * out, z + Math.sin(t) * r * d * out);
      im.setMatrixAt(i + 1, m4.compose(v, q, s3.set(k, k, k)));
      im.setColorAt(i + 1, shades[Math.floor(rnd() * shades.length)]);
    }
    im.castShadow = im.receiveShadow = true;
    parent.add(im);
  }
  const hinge = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const body = hinge(group, 0, 0, 0);
  fluff(body, 0, 0.215, -0.03, 0.08, 0.078, 0.135, 120, 0.024);
  fluff(body, 0, 0.23, 0.075, 0.08, 0.09, 0.07, 80, 0.025);               // chest
  fluff(body, 0, 0.3, 0.1, 0.05, 0.06, 0.05, 40, 0.022);                  // neck

  const head = hinge(body, 0, 0.375, 0.125);
  fluff(head, 0, 0.012, 0, 0.088, 0.082, 0.076, 120, 0.021);
  for (const s of [-1, 1]) fluff(head, s * 0.04, -0.028, 0.034, 0.042, 0.038, 0.042, 44, 0.017); // cheeks
  fluff(head, 0, -0.02, 0.07, 0.04, 0.032, 0.032, 52, 0.013);             // short round muzzle
  part(head, ball, nose, 0, -0.005, 0.109, 0.015, 0.0115, 0.01);
  const tongue = part(head, ball, pink, 0, -0.052, 0.094, 0.011, 0.005, 0.016);
  for (const s of [-1, 1]) {
    part(head, ball, ink, s * 0.034, 0.02, 0.081, 0.0145, 0.0155, 0.011);
    part(head, ball, glint, s * 0.034 + 0.004, 0.026, 0.0915, 0.0032);
  }
  const ears = [-1, 1].map((s) => {
    const e = hinge(head, s * 0.078, 0.05, -0.005);
    fluff(e, s * 0.012, -0.028, 0, 0.026, 0.042, 0.034, 44, 0.018);
    return e;
  });
  const mouth = hinge(head, 0, -0.06, 0.125);

  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const hip = hinge(group, sx * 0.048, 0.18, sz > 0 ? 0.085 : -0.115);
    fluff(hip, 0, -0.07, 0, 0.033, 0.074, 0.035, 54, 0.017);
    fluff(hip, 0, -0.152, 0.008, 0.033, 0.02, 0.038, 32, 0.014);
    return hip;
  });
  const tail = hinge(body, 0, 0.275, -0.15);
  fluff(tail, 0, 0.045, -0.012, 0.024, 0.052, 0.024, 44, 0.017);
  return { group, body, head, ears, legs, tail, mouth, tongue };
}
