import * as THREE from 'three';
import { BUILD, add, mat, createCreature } from './creatures.js';
import { say } from './audio.js';

const ACACIA = { x: -60, z: -130 };
const fire = new THREE.MeshBasicMaterial({ color: 0xff6a20, fog: false }); // the ember shows from afar
const low = { pitch: 0.3, rate: 0.7 };

// To use a .glb later, return its scene here; keep userData.smoke (puff meshes).
BUILD.kapre = () => {
  const g = new THREE.Group(), skin = mat(0x2a1c16), hair = mat(0x0c0806, { flatShading: true });
  const tube = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 9);
  add(g, tube(0.3, 0.45, 3.4), mat(0x3b2d22), 0, -0.25, -0.9).rotation.x = Math.PI / 2; // his branch
  add(g, tube(0.5, 0.42, 1.5), skin, 0, 0.75);
  add(g, new THREE.SphereGeometry(0.42, 16, 12), skin, 0, 1.85, 0.05);
  add(g, new THREE.IcosahedronGeometry(0.52, 1), hair, 0, 2.05, -0.14);
  add(g, new THREE.ConeGeometry(0.3, 0.65, 9), hair, 0, 1.45, 0.3).rotation.x = Math.PI; // beard
  for (const s of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb08a30 }), s * 0.14, 1.95, 0.43);
    add(g, tube(0.17, 0.13, 1.4), skin, s * 0.64, 0.75, 0.15).rotation.z = s * 0.25;
    add(g, tube(0.22, 0.2, 1.1), skin, s * 0.3, 0.05, 0.55).rotation.x = Math.PI / 2; // thigh
    add(g, tube(0.2, 0.13, 1.6), skin, s * 0.3, -0.75, 1.05); // dangling shin
  }
  add(g, tube(0.035, 0.035, 0.4), mat(0x6a3c1c), 0.1, 1.68, 0.6).rotation.x = Math.PI / 2; // cigar
  add(g, new THREE.SphereGeometry(0.06, 8, 6), fire, 0.1, 1.68, 0.82);
  const puff = new THREE.SphereGeometry(0.14, 8, 6);
  g.userData.smoke = Array.from({ length: 6 }, () => {
    const p = add(g, puff, new THREE.MeshBasicMaterial({ color: 0x9aa4b8, transparent: true, depthWrite: false, fog: false }));
    p.castShadow = false; return p;
  });
  return g;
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
      if (smoky > 0 && (smoky -= dt) <= 0) scene.fog.density = 0.045;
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
        market.pay(75); full = 180; polite = 0;
        say('kapre_salamat', 'Heto ang bayad, may sobra pa.', `He pays well: +₱75, ₱${market.money} now.`, low);
      } else say('isko_ubos', 'Ubos na po.', 'The basket is empty.');
    },
  };
}
