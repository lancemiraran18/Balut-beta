import * as THREE from 'three';
import { face } from './faces.js';
import { BUILD, add, mat, createCreature } from './creatures.js';
import { say } from './audio.js';

import { sculpt, strands } from './sculpt.js';
const ACACIA = { x: -60, z: -130 };
const fire = new THREE.MeshBasicMaterial({ color: 0xff6a20, fog: false }); // the ember shows from afar
const low = { pitch: 0.3, rate: 0.7 };

// To use a .glb later, return its scene here; keep userData.smoke (puff meshes).
BUILD.kapre = () => {
  const g = new THREE.Group(), S = 0x3d281d, H = 0x0c0806;
  const tube = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 9);
  add(g, tube(0.3, 0.45, 3.4), mat(0x3b2d22), 0, -0.25, -0.9).rotation.x = Math.PI / 2; // his branch
  const parts = [[[-0.2, 0.1, 0], [0.2, 0.1, 0], 0.3, 0.3, S], [[0, 0.35, 0.08], [0, 0.7, 0.05], 0.34, 0.37, S], [[0, 0.95, 0], [0, 1.3, 0], 0.36, 0.44, S], [[-0.52, 1.38, 0], [0.52, 1.38, 0], 0.21, 0.21, S],
    [[0, 1.45, 0], [0, 1.75, 0.06], 0.18, 0.16, S], [[0, 1.9, 0.06], [0, 2.02, 0.04], 0.27, 0.27, S], [[-0.15, 2.03, 0.29], [0.15, 2.03, 0.29], 0.07, 0.07, S], [[0, 1.96, 0.32], [0, 1.86, 0.38], 0.045, 0.075, S],
    [[0, 1.74, 0.18], [0, 1.74, 0.2], 0.17, 0.16, S], [[0, 2.08, -0.05], [0, 2.08, -0.05], 0.28, 0.28, H], [[0, 0.02, 0.18], [0, -0.4, 0.34], 0.24, 0.1, 0x4a3b2a]];
  for (const s of [-1, 1]) {
    parts.push([[s * 0.6, 1.36, 0], [s * 0.82, 0.75, 0.15], 0.19, 0.12, S], [[s * 0.82, 0.75, 0.15], [s * 0.66, 0.3, 0.52], 0.14, 0.085, S],
      [[s * 0.24, 0.05, 0.05], [s * 0.36, 0.06, 0.95], 0.23, 0.16, S], [[s * 0.36, 0.06, 0.95], [s * 0.36, -1.2, 1.1], 0.15, 0.085, S], [[s * 0.36, -1.22, 1.1], [s * 0.4, -1.3, 1.42], 0.11, 0.09, S]);
    for (const i of [-1, 0, 1]) parts.push([[s * 0.66, 0.28, 0.54], [s * 0.66 + i * 0.11, 0.04, 0.68], 0.065, 0.035, S]);
    add(g, new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb08a30 }), s * 0.11, 1.95, 0.325);
  }
  g.add(sculpt('kapre', parts, { cell: 0.045, blend: 0.1 }),
    strands(300, [0, 2.3, -0.06], 0.18, 1, H, { from: 1, to: 5.3, curl: 0.3, width: 0.03 }),
    strands(160, [0, 1.76, 0.24], 0.12, 0.6, H, { from: -1.4, to: 1.4, curl: 0.08, width: 0.022 }));
  add(g, tube(0.035, 0.035, 0.4), mat(0x6a3c1c), 0.1, 1.68, 0.6).rotation.x = Math.PI / 2; // cigar
  add(g, new THREE.SphereGeometry(0.06, 8, 6), fire, 0.1, 1.68, 0.82);
  const puff = new THREE.SphereGeometry(0.14, 8, 6);
  g.userData.smoke = Array.from({ length: 6 }, () => {
    const p = add(g, puff, new THREE.MeshBasicMaterial({ color: 0x9aa4b8, transparent: true, depthWrite: false, fog: false }));
    p.castShadow = false; return p;
  });
  return face(g, /^kapre/, [1.79, 0.39, 0.07], [0.11, 1.95, 0.355], S, 'Kapre', 16);
};

export function createKapre({ scene, body, market }) {
  const model = createCreature('kapre'); model.position.set(ACACIA.x, 5.6, -126.8); scene.add(model);
  let t = 0, polite = 0, full = 0, smoky = 0, smelled = false;
  return {
    update(dt, pressed) {
      t += dt; polite -= dt; full -= dt;
      model.userData.smoke.forEach((p, i) => {
        const age = (t * 0.35 + i / 6) % 1;
        p.position.set(0.1 + Math.sin(age * 5 + i) * 0.15 * age, 1.7 + age * 2, 0.85 + age * 0.3);
        p.scale.setScalar(0.4 + age * 2); p.material.opacity = 0.28 * (1 - age);
      });
      if (smoky > 0 && (smoky -= dt) <= 0) scene.fog.density = 0.033;
      if (pressed.has('tabi')) say('isko_tabi', 'Tabi-tabi po.', 'Excuse me, may I pass.');
      const d = Math.hypot(body.position.x - ACACIA.x, body.position.z - ACACIA.z);
      if (d > 60) smelled = false;
      else if (d < 30 && !smelled) { smelled = true; say('isko_tabako', 'Amoy tabako...', 'You smell cigar smoke. An ember glows up in the acacia.'); }
      if (d > 12 || market.customer) return;
      if (pressed.has('tabi')) {
        polite = 30;
        setTimeout(() => say('kapre_magalang', 'Magalang na bata. Ano ang tinda mo?', 'A polite child. What are you selling?', low), 1800);
      }
      if (!pressed.has('talk')) return;
      if (full > 0) say('kapre_busog', 'Busog pa ako, iho.', 'I am still full, child.', low);
      else if (polite <= 0) {
        market.hurt(0.25); smoky = 5; scene.fog.density = 0.2;
        say('kapre_bastos', 'Walang galang!', 'No manners! (He blows thick smoke in your face.)', low);
      } else if (market.take()) {
        market.pay(75); full = 180; polite = 0; market.kapreBlessed = true;
        say('kapre_salamat', 'Heto ang bayad, may sobra pa.', `He pays well: +₱75, ₱${market.money} now.`, low);
      } else say('isko_ubos', 'Ubos na po.', 'The basket is empty.');
    },
  };
}
