import * as THREE from 'three';
import { add, mat } from './creatures.js';
import { say, hush, cry, screech } from './audio.js';

import { sculpt, strands } from './sculpt.js';
const PATCHES = [[55, -102], [-104, -102], [-60, 128]]; // tall grass beside the paths
const rand = (a, b) => a + Math.random() * (b - a);

// return a .glb scene here to swap the model; keep userData.turn
export function baby() {
  const g = new THREE.Group(), ball = r => new THREE.SphereGeometry(r, 14, 10), flat = color => new THREE.MeshBasicMaterial({ color });
  const W = 0xd8d2c2, S = 0xb98566;
  const parts = [[[0, 0, -0.22], [0, 0.01, 0.06], 0.055, 0.11, W], [[-0.09, 0.02, 0.07], [0.07, 0.09, -0.04], 0.025, 0.025, W], [[0, 0.05, 0.19], [0, 0.055, 0.205], 0.095, 0.095, S], [[0, 0.055, 0.292], [0, 0.05, 0.302], 0.012, 0.014, S]];
  for (const s of [-1, 1]) parts.push([[s * 0.09, 0.05, 0.18], [s * 0.105, 0.06, 0.18], 0.022, 0.018, S], [[s * 0.09, 0.02, 0.08], [s * 0.055, 0.09, 0.15], 0.028, 0.02, S]);
  g.add(sculpt('tiyanak', parts, { cell: 0.01, blend: 0.02, glow: 0x0e0d0c }));
  const eye = flat(0x1a0e08), eyes = [-1, 1].map(s => add(g, ball(0.016), eye, s * 0.04, 0.075, 0.3));
  const maw = new THREE.Group(); g.add(maw);
  add(maw, ball(0.045), flat(0x1a0406), 0, 0.01, 0.28);
  for (const x of [-0.025, -0.008, 0.008, 0.025]) add(maw, new THREE.ConeGeometry(0.007, 0.03, 5), flat(0xe8e2d0), x, 0.03, 0.325).rotation.x = Math.PI;
  g.userData.turn = on => {
    eye.color.set(on ? 0xc0141c : 0x1a0e08); eyes.forEach(e => e.scale.setScalar(on ? 2 : 1));
    maw.visible = on; g.scale.setScalar(on ? 1.5 : 1);
  };
  g.userData.turn(false);
  return g;
}

export function createTiyanak({ scene, body, camera, market }) {
  const blade = new THREE.ConeGeometry(0.045, 1, 3).translate(0, 0.5, 0), green = mat(0x55702c), o = new THREE.Object3D();
  for (const [x, z] of PATCHES) {
    const grass = new THREE.InstancedMesh(blade, green, 320); grass.receiveShadow = true; scene.add(grass);
    for (let i = 0; i < 320; i++) {
      const a = rand(0, 6.28), r = rand(0.7, 2.8);
      o.position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r); o.rotation.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3)); o.scale.setScalar(rand(0.6, 1.25));
      o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
    }
  }
  const model = baby(); scene.add(model);
  const from = new THREE.Vector3(), face = new THREE.Vector3(), dir = new THREE.Vector3();
  let patch = 0, wait = 0, beat = 0, bite = -1, heard = false, asked = false;
  const rest = () => model.position.set(PATCHES[patch][0], 0.15, PATCHES[patch][1]);
  rest();
  return {
    update(dt, pressed) {
      if (bite >= 0) { // it leaps at your face, then it is gone
        bite += dt;
        camera.getWorldPosition(face).addScaledVector(camera.getWorldDirection(dir), 0.6);
        model.position.lerpVectors(from, face, Math.min(1, bite / 0.25));
        model.lookAt(camera.getWorldPosition(face));
        if (bite < 0.9) return;
        bite = -1; wait = 60; heard = asked = false; patch = (patch + 1) % PATCHES.length;
        model.userData.turn(false); model.visible = false; rest(); market.hurt(0.35);
        return;
      }
      if ((wait -= dt) > 0) return;
      model.visible = true;
      const dx = PATCHES[patch][0] - body.position.x, dz = PATCHES[patch][1] - body.position.z, d = Math.hypot(dx, dz);
      model.rotation.set(0, Math.atan2(-dx, -dz), Math.sin(performance.now() / 180) * 0.2);
      if (d > 40) { heard = asked = false; return; }
      if (!heard) { heard = true; beat = 1.5; hush(12); say('isko_iyak', 'May umiiyak na sanggol...?', 'A baby is crying...?'); }
      if ((beat -= dt) <= 0) { beat = rand(2.5, 4); cry(dx, dz); }
      if (d > 2.8 || market.customer) return;
      if (!asked) { asked = true; say('isko_kawawa', 'Kawawa naman...', 'Poor thing. ({talk} carry it)'); }
      if (pressed.has('talk')) { bite = 0; from.copy(model.position); model.userData.turn(true); screech(); }
    },
  };
}
