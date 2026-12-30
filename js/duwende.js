import * as THREE from 'three';
import { add, mat } from './creatures.js';
import { say, giggle } from './audio.js';

// open strips with no trees
const MOUNDS = [[22, 4], [-30, -4], [-10, -92], [4, 100]];
const rude = (d, excused) => d < 3 && excused <= 0;
console.assert(rude(2, 0) && !rude(2, 5) && !rude(4, 0), 'mound rule');

// little old man or duwende; return a .glb scene here to swap models
function small(coat, beard) {
  const g = new THREE.Group(), skin = mat(0x8a6a50), ball = r => new THREE.SphereGeometry(r, 10, 8);
  add(g, new THREE.ConeGeometry(0.17, 0.4, 8), mat(coat), 0, 0.2);
  add(g, ball(0.11), skin, 0, 0.46);
  add(g, new THREE.ConeGeometry(0.12, 0.26, 8), mat(0x6a1810), 0, 0.64);
  if (beard) add(g, new THREE.ConeGeometry(0.08, 0.24, 8), mat(0xd8d4c4), 0, 0.33, 0.1).rotation.x = Math.PI;
  for (const s of [-1, 1]) add(g, ball(0.015), new THREE.MeshBasicMaterial({ color: 0xffc860 }), s * 0.04, 0.48, 0.1);
  return g;
}

export function createDuwende({ scene, body, market }) {
  const soil = mat(0x6b4a30, { flatShading: true });
  const mounds = MOUNDS.map(([x, z]) => {
    add(scene, new THREE.ConeGeometry(0.9, 0.9, 9), soil, x, 0.45, z);
    const nuno = small(0x3d4a2c, true); nuno.position.set(x, 0.8, z); scene.add(nuno);
    return { x, z, nuno, excused: 0, warned: false };
  });
  const thief = small(0x7a2a20); thief.visible = false; scene.add(thief);
  let run = null;
  return {
    update(dt, pressed) {
      for (const m of mounds) {
        m.excused -= dt;
        const dx = body.position.x - m.x, dz = body.position.z - m.z, d = Math.hypot(dx, dz);
        m.nuno.visible = d < 30;
        if (d > 12) { m.warned = false; continue; }
        m.nuno.rotation.y = Math.atan2(dx, dz);
        if (pressed.has('tabi') && d < 8) m.excused = 60;
        if (d < 7 && !m.warned && m.excused <= 0) {
          m.warned = true;
          say('nuno_babala', 'Hoy... may nakatira rito.', 'Someone lives here. (An old man sits on the anthill.)', { pitch: 0.6, rate: 0.7 });
        }
        if (!rude(d, m.excused)) continue;
        m.excused = 45; run = { m, t: 0 };
        market.offend(); giggle(-dx, -dz);
        say('duwende_nakaw', 'Hihihi! Akin na ang itlog mo!', 'Your egg is mine! The rest turn cold.', { pitch: 1.8, rate: 1.2 });
      }
      if (!run) return;
      run.t += dt;
      const k = 1 - Math.abs(1 - run.t / 1.5), { x, z } = run.m;
      thief.visible = k > 0;
      thief.position.set(x + (body.position.x - x) * k * 0.8, Math.abs(Math.sin(run.t * 12)) * 0.15, z + (body.position.z - z) * k * 0.8);
      thief.rotation.y = Math.atan2(body.position.x - x, body.position.z - z) + (run.t > 1.5 ? Math.PI : 0);
      if (run.t >= 3) { run = null; giggle(x - body.position.x, z - body.position.z); }
    },
  };
}
