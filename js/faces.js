import * as THREE from 'three';
export const actors = new Set();
const ball = new THREE.SphereGeometry(1, 10, 8), dark = new THREE.MeshBasicMaterial({ color: 0x1a0507 });
// mouth and eyelids for any model. name: undefined = no cinematic, '' = bars only
export function face(g, who, [y, z, w], eyes, skin, name, range = 14) {
  const part = (x, py, pz, m) => { const p = new THREE.Mesh(ball, m); p.position.set(x, py, pz); g.add(p); return p; };
  const mouth = part(0, y, z, dark), lid = eyes && new THREE.MeshStandardMaterial({ color: skin });
  const lids = eyes ? [-1, 1].map(s => part(s * eyes[0], eyes[1], eyes[2], lid)) : [];
  lids.forEach(l => l.scale.set(w * 0.7, w * 0.55, w * 0.35));
  actors.add({ g, who, mouth, lids, w, name, range, seed: Math.random() * 9, base: g.scale.y, seen: -99 });
  return g;
}
