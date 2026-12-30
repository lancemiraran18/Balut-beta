import * as THREE from 'three';
import { face } from './faces.js';
import { add, mat } from './creatures.js';
import { say, hush } from './audio.js';

import { sculpt, strands } from './sculpt.js';
const X = -190, Z = 147; // over the pool, in front of the falls

// return a .glb scene here to swap the model
export function woman() {
  const g = new THREE.Group(), W = 0xe8e2d0, S = 0xb88a6a, H = 0x0c0806, bloom = mat(0xfff6e0, { emissive: 0x6a5a30 });
  const parts = [[[0, 0.15, 0], [0, 0.9, 0], 0.25, 0.12, W], [[0, 0.9, 0], [0, 1.3, 0], 0.12, 0.09, W], [[0, 1.42, 0], [0, 1.55, 0], 0.11, 0.135, W], [[-0.16, 1.62, 0], [0.16, 1.62, 0], 0.055, 0.055, W],
    [[0, 1.66, 0], [0, 1.82, 0], 0.042, 0.042, S], [[0, 1.89, 0], [0, 1.93, 0], 0.11, 0.12, S], [[0, 1.84, 0.05], [0, 1.83, 0.065], 0.055, 0.035, S], [[0, 1.91, 0.115], [0, 1.875, 0.133], 0.012, 0.012, S],
    [[-0.028, 1.842, 0.105], [0.028, 1.842, 0.105], 0.01, 0.01, 0x8a3a3a], [[0, 1.95, -0.035], [0, 1.95, -0.035], 0.118, 0.118, H]];
  for (let i = 0; i < 12; i++) { const x = Math.sin(i * Math.PI / 6), z = Math.cos(i * Math.PI / 6); parts.push([[x * 0.34, 0.03, z * 0.34], [x * 0.09, 0.95, z * 0.09], 0.075, 0.03, W]); } // pleats
  for (const s of [-1, 1]) parts.push([[s * 0.18, 1.62, 0], [s * 0.26, 1.45, 0.01], 0.065, 0.05, W], [[s * 0.25, 1.48, 0], [s * 0.33, 1.3, 0.05], 0.04, 0.028, S], [[s * 0.33, 1.3, 0.05], [s * 0.42, 1.08, 0.18], 0.03, 0.018, S], [[s * 0.42, 1.08, 0.18], [s * 0.45, 0.99, 0.23], 0.028, 0.012, S]);
  g.add(sculpt('diwata', parts, { cell: 0.018, blend: 0.035, glow: 0x24242c }), strands(240, [0, 2.01, -0.02], 0.085, 1.15, H, { from: 1.5, to: 4.8, curl: 0.09 }));
  for (let i = 0; i < 12; i++) add(g, new THREE.SphereGeometry(0.025, 8, 6), bloom, Math.cos(i * Math.PI / 6) * 0.11, 2.035, Math.sin(i * Math.PI / 6) * 0.11); // sampaguita crown
  for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.012, 8, 6), mat(0x140c08), s * 0.042, 1.915, 0.108);
  g.scale.setScalar(1.15);
  return face(g, /^diwata/, [1.842, 0.122, 0.02], [0.042, 1.915, 0.122], S, 'Diwata ng talon', 20);
}

export function createDiwata({ scene, body, market, bag }) {
  const model = woman(); model.position.set(X, 0, Z); scene.add(model);
  let t = 0, met = false;
  const line = (id, tagalog, english) => say(id, tagalog, english, { pitch: 1.3, rate: 0.8 });
  return {
    update(dt, pressed) {
      t += dt;
      const dx = body.position.x - X, dz = body.position.z - Z, d = Math.hypot(dx, dz);
      model.visible = d < 45;
      if (!model.visible) { met = false; return; }
      model.position.y = 0.35 + Math.sin(t * 1.2) * 0.1;
      model.rotation.y = Math.atan2(dx, dz);
      if (d > 16 || market.customer) return;
      if (!met) { met = true; hush(8); line('diwata_bati', 'Magandang gabi, binata.', 'Good evening, young man.'); }
      if (!pressed.has('talk')) return;
      if (market.soldCold) return line('diwata_malamig', 'Nagbenta ka ng malamig na itlog. Wala kang basbas sa akin.', 'You sold a cold egg as warm. You get no blessing from me.');
      bag.diwataBlessing = true; market.bless();
      line('diwata_basbas', 'Tapat ka sa iyong tinda. Tanggapin mo ang basbas ko.', 'You sell honestly. Receive my blessing.');
    },
  };
}
