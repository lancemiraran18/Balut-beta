import * as THREE from 'three';
import { say, hush, splash } from './audio.js';

const SPOTS = [-40, -95, -150]; // x of each lure along the path to the falls
const START = 136, END = 147; // z: on the bank, then over the water

export function createSantelmo({ scene, body, market }) {
  // return a .glb scene here to swap the model
  const fire = new THREE.Group(); fire.visible = false; scene.add(fire);
  const ball = (r, color, opacity = 1) => fire.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, fog: false }))).children.at(-1);
  ball(0.16, 0xffe2a0); ball(0.34, 0xff7a20, 0.3);
  const wisps = Array.from({ length: 7 }, () => ball(0.08, 0xff9a30, 0.6));
  const light = new THREE.PointLight(0xff8a30, 0, 14); scene.add(light); // stays in the scene so shaders never recompile
  let spot = 0, z = START, t = 0, wait = 0, murk = 0, seen = false;
  const reset = () => { z = START; seen = false; fire.visible = false; light.intensity = 0; };
  return {
    update(dt) {
      t += dt;
      if (murk > 0 && (murk -= dt) <= 0) scene.fog.density = 0.033;
      if ((wait -= dt) > 0) return;
      const x = SPOTS[spot], d = Math.hypot(body.position.x - x, body.position.z - z);
      if (d > 30) return reset();
      if (!seen) { seen = true; hush(10); say('isko_ilaw', 'May ilaw... parang inaaya ako.', 'A light... it seems to want me to follow.'); }
      if (d < 6) z = Math.min(END, z + 3.5 * dt); // it waits for you
      fire.visible = true;
      fire.position.set(x + Math.sin(t * 1.7) * 0.25, 1.3 + Math.sin(t * 2.6) * 0.18, z);
      wisps.forEach((w, i) => {
        const age = (t * 1.4 + i / 7) % 1, r = 0.18 * (1 - age), a = i * 2.4 + t * 3;
        w.position.set(Math.sin(a) * r, age * 0.7, Math.cos(a) * r); w.scale.setScalar(1 - age * 0.9);
      });
      light.position.copy(fire.position); light.intensity = 9 + Math.sin(t * 23) * 2;
      if (z < 143 || body.position.z < 141.8 || Math.abs(body.position.x - x) > 5) return;
      body.position.set(x, 0, 133); splash(); scene.fog.density = 0.3; murk = 2.5;
      market.offend(); market.hurt(0.35); // one egg floats away, the rest go cold
      if (market.courage < 1) say('isko_lunod', 'Muntik na akong malunod...', 'You nearly drowned. One egg floats away and the rest are cold.'); // 1 means you were sent home
      wait = 60; spot = (spot + 1) % SPOTS.length; reset();
    },
  };
}
