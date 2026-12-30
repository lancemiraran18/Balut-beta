import * as THREE from 'three';
import { createCharacter } from './characters.js';
import { say, hush, screech } from './audio.js';

const LOOK = { shirt: 0x6b4a6e, skin: '#b98058', bun: true };
const DOOR = [5.2, -24.5]; // the real Aling Rosa never leaves it
const LURKS = [[40, 1], [4, -95], [-60, 134]];

export function createAswang({ scene, body, camera, market, world }) {
  // identical except the reflection in the eyes
  const rosa = createCharacter('tao', { ...LOOK, who: /^(rosa|aswang_sus)/ }), copy = createCharacter('aswang', { ...LOOK, who: /^(rosa|aswang_sus)/ });
  rosa.position.set(DOOR[0], 0, DOOR[1]); copy.visible = false; scene.add(rosa, copy);
  const from = new THREE.Vector3(), face = new THREE.Vector3(), dir = new THREE.Vector3();
  const voice = { pitch: 1.2, rate: 0.9 }; // both share it, on purpose
  const dist = m => Math.hypot(body.position.x - m.position.x, body.position.z - m.position.z);
  const look = m => m.rotation.y = Math.atan2(body.position.x - m.position.x, body.position.z - m.position.z);
  let state = 'away', t = 0, wait = 0, lurk = 0, greeted = false, asked = false;
  const gone = () => { state = 'away'; wait = 120; lurk = (lurk + 1) % LURKS.length; copy.visible = false; };
  function step(s) { // negative walks away
    const p = copy.position, dx = body.position.x - p.x, dz = body.position.z - p.z, k = s / (Math.hypot(dx, dz) || 1);
    if (world.free(p.x + dx * k, p.z)) p.x += dx * k;
    if (world.free(p.x, p.z + dz * k)) p.z += dz * k;
    p.y = Math.abs(Math.sin(t * 5)) * 0.03;
  }
  return {
    get near() { return [rosa, copy].find(m => m.visible && dist(m) < 6); }, // for "look closely"
    update(dt, pressed) {
      const home = dist(rosa);
      rosa.visible = home < 40;
      if (home > 12) greeted = false; else look(rosa);
      if (home < 3.5 && !market.customer && (!greeted || pressed.has('talk'))) {
        greeted = true;
        say('rosa_mata', 'Gabi na, Isko. Dito lang ako sa pinto buong gabi. Kapag nakita mo ako sa iba, tingnan mo ang mata.', 'It is late, Isko. I will be at my door all night. If you see me anywhere else, look at my eyes.', voice);
      }
      if (state === 'away') {
        const [x, z] = LURKS[lurk];
        if ((wait -= dt) > 0 || market.customer || Math.hypot(body.position.x - x, body.position.z - z) > 18) return;
        copy.position.set(x, 0, z); copy.visible = true; state = 'come'; t = 0; asked = false; hush(9);
        return;
      }
      t += dt;
      if (state === 'bite') {
        camera.getWorldDirection(dir).setY(0).normalize();
        camera.getWorldPosition(face).addScaledVector(dir, 0.55).y -= 1.62;
        copy.position.lerpVectors(from, face, Math.min(1, t / 0.25)); look(copy);
        if (t > 0.9) { gone(); market.hurt(0.5); }
        return;
      }
      look(copy);
      if (state === 'leave') { copy.rotation.y += Math.PI; step(-1.3 * dt); if (t > 5) gone(); return; }
      const d = dist(copy);
      if (d > 30 || t > 40) return gone();
      if (d > 2.2) step(1.5 * dt);
      if (d > 2.5 || market.customer) return;
      if (!asked) { asked = true; say('rosa_halika', 'Isko! Ikaw pala. Halika, may ibibigay ako sa nanay mo.', 'Isko! It is you. Come, I have something for your mother. ({talk} go to her, {back} refuse)', voice); }
      if (pressed.has('talk')) { state = 'bite'; t = 0; from.copy(copy.position); screech(); }
      else if (pressed.has('back')) { state = 'leave'; t = 0; say('aswang_susunod', 'Sige... sa susunod.', 'Fine... next time.', { pitch: 0.5, rate: 0.75 }); }
    },
  };
}
