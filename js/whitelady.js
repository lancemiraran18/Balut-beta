import * as THREE from 'three';
import { add, mat } from './creatures.js';
import { say, hush, hum, screech } from './audio.js';

const X = 1.2, Z = 139.5; // village end of the bridge
const ahead = yaw => -Math.cos(yaw); // 1 faces across the river, -1 faces back
console.assert(ahead(Math.PI) > 0.7 && ahead(0) < -0.2, 'look-back rule');

// return a .glb scene here to swap the model; keep userData.turn
function lady() {
  const g = new THREE.Group(), white = mat(0xe4e6ea, { emissive: 0x20242c, side: THREE.DoubleSide }), skin = mat(0xcfc4b8), hair = mat(0x08070a, { side: THREE.DoubleSide });
  const tube = (a, b, h, open) => new THREE.CylinderGeometry(a, b, h, 12, 1, open), ball = r => new THREE.SphereGeometry(r, 14, 10);
  add(g, tube(0.13, 0.4, 1.35, true), white, 0, 0.68);
  add(g, tube(0.16, 0.13, 0.45), white, 0, 1.55);
  add(g, ball(0.14), skin, 0, 1.92);
  add(g, new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hair, 0, 1.94, -0.01);
  add(g, tube(0.15, 0.2, 1, true), hair, 0, 1.55, -0.07);
  for (const s of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.07, 0.75, 0.02), hair, s * 0.1, 1.65, 0.125); // hair over the face
    add(g, tube(0.03, 0.025, 0.7), skin, s * 0.2, 1.38, 0.02);
  }
  const holes = new THREE.Group(), black = new THREE.MeshBasicMaterial({ color: 0 }); g.add(holes);
  for (const s of [-1, 1]) add(holes, ball(0.028), black, s * 0.045, 1.95, 0.12);
  add(holes, ball(0.035).scale(1, 1.8, 0.6), black, 0, 1.86, 0.13);
  g.userData.turn = on => holes.visible = on; holes.visible = false;
  return g;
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
      model.position.set(THREE.MathUtils.clamp(x, -1.8, 1.8), 0.15, z - 1.8);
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
