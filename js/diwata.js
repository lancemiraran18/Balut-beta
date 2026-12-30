import * as THREE from 'three';
import { add, mat } from './creatures.js';
import { say, hush } from './audio.js';

const X = -190, Z = 147; // over the pool, in front of the falls

// return a .glb scene here to swap the model
function woman() {
  const g = new THREE.Group(), skin = mat(0xb88a6a), hair = mat(0x0c0806, { side: THREE.DoubleSide });
  const dress = mat(0xe8e2d0, { emissive: 0x3a3a44, side: THREE.DoubleSide }), bloom = mat(0xfff6e0, { emissive: 0x6a5a30 });
  const ball = r => new THREE.SphereGeometry(r, 14, 10), tube = (a, b, h, open) => new THREE.CylinderGeometry(a, b, h, 12, 1, open);
  add(g, tube(0.14, 0.5, 1.3, true), dress, 0, 0.65);
  add(g, tube(0.17, 0.14, 0.45), dress, 0, 1.5);
  add(g, ball(0.15), skin, 0, 1.9);
  add(g, new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.38), hair, 0, 1.92, -0.02);
  add(g, tube(0.15, 0.24, 0.9, true), hair, 0, 1.6, -0.1);
  for (let i = 0; i < 12; i++) add(g, ball(0.028), bloom, Math.cos(i * Math.PI / 6) * 0.13, 2.02, Math.sin(i * Math.PI / 6) * 0.13); // sampaguita crown
  for (const s of [-1, 1]) {
    add(g, ball(0.016), mat(0x140c08), s * 0.05, 1.92, 0.14);
    add(g, tube(0.035, 0.03, 0.65), skin, s * 0.3, 1.4, 0.08).rotation.z = s * 0.6;
  }
  g.scale.setScalar(1.15);
  return g;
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
