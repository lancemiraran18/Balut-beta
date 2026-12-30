import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = new Map();
const noise = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };

// One continuous skin over tapered capsules [from, to, r1, r2, colour], so no seams between body parts.
export function sculpt(key, parts, { cell = 0.025, blend = 0.05, glow = 0, grain = 0.36 } = {}) {
  if (!cache.has(key)) cache.set(key, surface(parts, cell, blend, grain));
  const m = new THREE.Mesh(cache.get(key), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: glow }));
  m.castShadow = true; return m;
}

function surface(parts, cell, k, grain) { // surface nets over a distance field
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const [a, b, ra, rb] of parts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i] - ra, b[i] - rb); hi[i] = Math.max(hi[i], a[i] + ra, b[i] + rb); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 5), step = [1, n[0], n[0] * n[1]];
  const at = (i, j, l) => [lo[0] + (i - 2) * cell, lo[1] + (j - 2) * cell, lo[2] + (l - 2) * cell];
  let tint;
  const dist = (x, y, z) => {
    let d = 9, best = 9;
    for (const [[ax, ay, az], [bx, by, bz], ra, rb, c] of parts) {
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
      const e = Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t;
      if (e < best) { best = e; tint = c; }
      const h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k / 4;
    }
    return d;
  };
  const f = new Float32Array(n[0] * n[1] * n[2]), vert = new Int32Array(f.length), pos = [], col = [], index = [], color = new THREE.Color();
  for (let l = 0, o = 0; l < n[2]; l++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) f[o++] = dist(...at(i, j, l));
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map(a => (a & 1) + (a >> 1 & 1) * step[1] + (a >> 2) * step[2]);
  for (let l = 0; l < n[2] - 1; l++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const o = i + j * step[1] + l * step[2], sum = [0, 0, 0]; let count = 0;
    for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
      if (a >> axis & 1) continue;
      const va = f[o + corner[a]], vb = f[o + corner[a | 1 << axis]];
      if (va < 0 === vb < 0) continue;
      for (let c = 0; c < 3; c++) sum[c] += (a >> c & 1) + (c === axis ? va / (va - vb) : 0);
      count++;
    }
    if (!count) continue;
    const v = at(i + sum[0] / count, j + sum[1] / count, l + sum[2] / count);
    dist(...v); color.set(tint).multiplyScalar(1 - grain / 2 + noise(...v) * grain);
    vert[o] = pos.length / 3; pos.push(...v); col.push(color.r, color.g, color.b);
  }
  for (let l = 1; l < n[2] - 1; l++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = i + j * step[1] + l * step[2];
    for (let a = 0; a < 3; a++) {
      const inside = f[o] < 0;
      if (inside === f[o + step[a]] < 0) continue;
      const u = step[(a + 1) % 3], w = step[(a + 2) % 3], q = [vert[o - u - w], vert[o - w], vert[o], vert[o - u]];
      if (!inside) q.reverse();
      index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const g = new THREE.BufferGeometry().setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}

// hair, mane or beard: thin ribbons hanging from a circle, angle 0 faces forward
export function strands(count, [x, y, z], radius, length, color, { from = 0, to = 6.28, curl = 0.1, width = 0.012 } = {}) {
  const list = Array.from({ length: count }, (_, i) => {
    const a = from + (to - from) * Math.random(), len = length * (0.6 + Math.random() * 0.4);
    const g = new THREE.PlaneGeometry(width, len, 1, 6).translate(0, -len / 2, 0), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const t = -p.getY(v) / len; p.setX(v, p.getX(v) * (1 - t * 0.7) + Math.sin(t * 5 + i) * curl * t * 0.3); p.setZ(v, t * (2 - t) * curl); }
    return g.rotateY(a).translate(x + Math.sin(a) * radius, y, z + Math.cos(a) * radius);
  });
  const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }));
  m.castShadow = true; return m;
}
