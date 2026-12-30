import * as THREE from 'three';
import { face } from './faces.js';
import { add, mat } from './creatures.js';
import { say, hush, hum, screech } from './audio.js';

import { sculpt, strands } from './sculpt.js';
const X = 1.2, Z = 139.5; // village end of the bridge
const ahead = yaw => -Math.cos(yaw); // 1 faces across the river, -1 faces back
console.assert(ahead(Math.PI) > 0.7 && ahead(0) < -0.2, 'look-back rule');

// return a .glb scene here to swap the model; keep userData.turn
export function lady() {
  const g = new THREE.Group(), W = 0xe4e6ea, S = 0xcfc4b8, H = 0x08070a, ball = r => new THREE.SphereGeometry(r, 14, 10);
  const parts = [[[0, 0.15, 0], [0, 1, 0], 0.22, 0.11, W], [[0, 1, 0], [0, 1.35, 0], 0.11, 0.09, W], [[0, 1.45, 0], [0, 1.6, 0], 0.11, 0.125, W], [[-0.15, 1.66, 0], [0.15, 1.66, 0], 0.055, 0.055, W],
    [[0, 1.68, 0], [0, 1.83, 0], 0.04, 0.04, S], [[0, 1.91, 0], [0, 1.95, 0], 0.11, 0.12, S], [[0, 1.85, 0.05], [0, 1.84, 0.06], 0.055, 0.035, S], [[0, 1.97, -0.035], [0, 1.97, -0.035], 0.12, 0.12, H]];
  for (let i = 0; i < 10; i++) { const x = Math.sin(i * 0.628), z = Math.cos(i * 0.628); parts.push([[x * 0.3, 0.03, z * 0.3], [x * 0.07, 1.05, z * 0.07], 0.07, 0.03, W]); }
  for (const s of [-1, 1]) parts.push([[s * 0.17, 1.65, 0], [s * 0.21, 1.32, 0], 0.055, 0.032, W], [[s * 0.21, 1.32, 0], [s * 0.22, 1.02, 0.03], 0.028, 0.017, S], [[s * 0.22, 1.02, 0.03], [s * 0.22, 0.9, 0.04], 0.026, 0.008, S]);
  g.add(sculpt('lady', parts, { cell: 0.018, blend: 0.035, glow: 0x20242c }), strands(220, [0, 2.04, -0.02], 0.085, 1.2, H, { from: 1.2, to: 5.1, curl: 0.06 }),
    strands(35, [0, 2.04, 0.02], 0.1, 0.8, H, { from: 0.25, to: 1.1, curl: 0.05 }), strands(35, [0, 2.04, 0.02], 0.1, 0.8, H, { from: -1.1, to: -0.25, curl: 0.05 }));
  const holes = new THREE.Group(), black = new THREE.MeshBasicMaterial({ color: 0 }); g.add(holes);
  for (const s of [-1, 1]) add(holes, ball(0.028), black, s * 0.045, 1.95, 0.12);
  add(holes, ball(0.035).scale(1, 1.8, 0.6), black, 0, 1.86, 0.13);
  g.userData.turn = on => holes.visible = on; holes.visible = false;
  return face(g, /^puti/, [1.852, 0.122, 0.022], null, 0, 'Ang babae sa tulay', 14);
}

export function createWhiteLady({ scene, body, camera, market }) {
  const model = lady(); model.visible = false; scene.add(model);
  const from = new THREE.Vector3(), face = new THREE.Vector3(), dir = new THREE.Vector3();
  let state = 'wait', t = 0, beat = 0, seen = false, asked = false, armed = false, called = false;
  const line = (id, tagalog, english) => say(id, tagalog, english, { pitch: 1.2, rate: 0.7 });
  const rest = () => { state = 'rest'; t = 90; model.visible = false; model.userData.turn(false); };
  return {
    update(dt, pressed) {
      const { x, z } = body.position;
      if (state === 'rest') { if ((t -= dt) <= 0) { state = 'wait'; seen = asked = false; } return; }
      if (state === 'bite') {
        t += dt;
        camera.getWorldDirection(dir).setY(0).normalize();
        camera.getWorldPosition(face).addScaledVector(dir, 0.6).y -= 1.92;
        model.position.lerpVectors(from, face, Math.min(1, t / 0.25));
        model.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
        if (t > 0.9) { rest(); market.hurt(0.4); }
        return;
      }
      if (state === 'wait') {
        model.position.set(X, 0.15, Z);
        const d = Math.hypot(x - X, z - Z);
        model.visible = d < 30;
        if (!model.visible) { seen = asked = false; return; }
        if (!seen) { seen = true; hush(12); }
        model.rotation.set(0, Math.atan2(x - X, z - Z), 0);
        if (d > 5 || z > 141 || market.customer) return;
          if (!asked) { asked = true; line('puti_pakiusap', 'Pwede mo ba akong ihatid sa kabila ng tulay?', 'Will you walk me across the bridge? ({talk} yes, {back} no)'); }
        if (pressed.has('back')) { line('puti_sige', 'Sige... maghihintay ako.', 'Very well... I will wait.'); rest(); }
        else if (pressed.has('talk')) { state = 'follow'; armed = called = false; beat = 1; line('puti_mauna', 'Salamat. Mauna ka.', 'Thank you. You go first.'); }
        return;
      }
      // following, just behind your back
      model.position.set(THREE.MathUtils.clamp(x, -1.8, 1.8), 0.2 + Math.sin(performance.now() / 300) * 0.07, z - 1.8);
      model.rotation.set(0, 0, 0);
      const facing = ahead(body.rotation.y);
      armed ||= facing > 0.7;
      if (armed && facing < -0.2) { state = 'bite'; t = 0; from.copy(model.position); model.userData.turn(true); screech(); return; }
      if (Math.abs(x) > 6 || z < 125) return rest(); // you left her
      if ((beat -= dt) <= 0) { beat = 5.5; hum(0, -2); }
      if (!called && z > 150) { called = true; line('puti_tawag', 'Isko... nakalimutan mo na ba ako?', 'Isko... have you forgotten me?'); }
      if (z > 160) { rest(); market.pay(50); line('puti_paalam', 'Salamat... hindi ka lumingon.', 'Thank you... you did not look back. (An old silver coin, +₱50.)'); }
    },
  };
}
