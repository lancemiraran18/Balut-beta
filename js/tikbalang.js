import * as THREE from 'three';
import { BUILD, add, mat, createCreature } from './creatures.js';
import { say, hush, hoof, neigh } from './audio.js';
import { input } from './input.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ZONE = { x: -120, z: 0, half: 30 }; // the looping stretch of bamboo forest

// To use a .glb later, return its scene here; keep userData.hairs (3 objects).
BUILD.tikbalang = () => {
  const g = new THREE.Group(), hide = mat(0x2a1a12), mane = mat(0x0c0806);
  const tube = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 8);
  for (const s of [-1, 1]) {
    add(g, tube(0.12, 0.07, 0.75), hide, s * 0.18, 1.15, 0.12).rotation.x = -0.45; // thigh
    add(g, tube(0.07, 0.05, 0.85), hide, s * 0.18, 0.42, 0.1).rotation.x = 0.35; // shin
    add(g, tube(0.06, 0.05, 1.1), hide, s * 0.36, 1.65, 0.05).rotation.z = s * 0.15; // long arm
    add(g, new THREE.ConeGeometry(0.05, 0.18, 6), hide, s * 0.09, 2.92, 0.22);
    add(g, new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd9531e }), s * 0.13, 2.74, 0.36);
  }
  add(g, tube(0.26, 0.18, 0.8), hide, 0, 1.85);
  add(g, tube(0.11, 0.17, 0.6), hide, 0, 2.42, 0.14).rotation.x = 0.5; // neck
  add(g, tube(0.1, 0.16, 0.6), hide, 0, 2.68, 0.45).rotation.x = 1.9; // horse head
  add(g, tube(0.02, 0.08, 0.7), mane, 0, 1.2, -0.3).rotation.x = 0.5; // tail
  for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.06, 0.22, 0.1), mane, 0, 2.75 - i * 0.14, 0.04 - i * 0.03);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffc83a });
  g.userData.hairs = [-1, 0, 1].map(i => {
    const h = add(g, tube(0.012, 0.012, 0.38), gold, i * 0.07, 2.55 - Math.abs(i) * 0.12, -0.1);
    h.rotation.x = -0.5; return h;
  });
  return g;
};

export function createTikbalang({ scene, body, bag, creatures }) {
  const model = createCreature('tikbalang'); model.visible = false; scene.add(model);
  let state = 'idle', t = 0, beat = 0, shirtOut = false, hold = 0, riding = false;
  function stand(distance, angle = body.rotation.y) {
    const x = body.position.x - Math.sin(angle) * distance, z = body.position.z - Math.cos(angle) * distance;
    model.position.set(x, 0, z); model.rotation.y = Math.atan2(body.position.x - x, body.position.z - z); model.visible = true;
  }
  const vanish = () => { state = 'idle'; model.visible = false; };

  return {
    get riding() { return riding; },
    update(dt, pressed) {
      const p = body.position;
      t += dt;
      // hold to turn the shirt, once per hold
      if (!input.shirt) hold = 0;
      else if (hold >= 0 && (hold += dt) > 1.2) {
        hold = -1; shirtOut = !shirtOut;
        if (shirtOut) say('isko_baligtad', 'Binaligtad ko ang damit ko.', 'You turn your shirt inside out.');
        else say('isko_ayos', 'Inayos ko ang damit ko.', 'You turn your shirt right side out.');
      }
      if (pressed.has('use') && creatures.held === 2) {
        riding = !riding; neigh();
        if (riding) vanish(); else model.visible = false;
      }
      p.y = riding ? 1.1 : 0;
      if (riding) { // the mane stays in view below the camera
        model.visible = true; model.position.set(p.x, -0.4, p.z); model.rotation.y = body.rotation.y + Math.PI;
        return;
      }
      if (state === 'idle' && !shirtOut && bag.hairs < 3 && Math.abs(p.x - ZONE.x) < 22 && Math.abs(p.z - ZONE.z) < 22) {
        state = 'loop'; t = 0; hush(9); neigh();
        say('isko_ligaw', 'Parang nadaanan ko na ito...', "I think I've passed this spot before...");
      }
      if (state === 'loop') {
        for (const k of ['x', 'z']) {
          if (p[k] - ZONE[k] > ZONE.half) p[k] -= ZONE.half * 2;
          if (ZONE[k] - p[k] > ZONE.half) p[k] += ZONE.half * 2;
        }
        if (t % 7 < 5) model.visible = false; // short glimpses between the bamboo
        else if (!model.visible) stand(13, body.rotation.y + rand(-0.7, 0.7));
        if ((beat -= dt) <= 0) { beat = rand(1, 2); const a = rand(0, 6.28); hoof(Math.sin(a) * 8, Math.cos(a) * 8, 1.2); }
        if (shirtOut) {
          state = 'shy'; t = 0; neigh(); stand(5);
          say('isko_tikbalang', 'Tikbalang! Ang gintong buhok niya...', 'A tikbalang! Look at the golden hairs in its mane... (Get close and pluck them.)');
        }
      } else if (state === 'shy') {
        if (pressed.has('talk') && Math.hypot(p.x - model.position.x, p.z - model.position.z) < 2.4) {
          model.userData.hairs[bag.hairs].visible = false; bag.hairs++; neigh();
          if (bag.hairs >= 3) {
            vanish();
            say('tikbalang_sunod', 'Sa iyo na ako, bata.', 'I am yours now, child. (Pick the golden hairs with {item}, then {use} to ride.)', { pitch: 0.4, rate: 0.7 });
          } else {
            stand(7, body.rotation.y + rand(-1.5, 1.5));
            say(`isko_buhok_${bag.hairs}`, bag.hairs === 1 ? 'Isa na.' : 'Dalawa na.', `${bag.hairs} of 3 hairs.`);
          }
        } else if (t > 60) vanish();
      }
    },
  };
}
