import * as THREE from 'three';
import { face } from './faces.js';
import { add, mat } from './creatures.js';
import { say, giggle } from './audio.js';

// open strips with no trees
import { sculpt, strands } from './sculpt.js';
const MOUNDS = [[22, 4], [-30, -4], [-10, -92], [4, 100]];
const rude = (d, excused) => d < 3 && excused <= 0;
console.assert(rude(2, 0) && !rude(2, 5) && !rude(4, 0), 'mound rule');

// little old man or duwende; return a .glb scene here to swap models
export function small(coat, beard) {
  const g = new THREE.Group(), S = 0x8a6a50, H = 0x6a1810, W = 0xd8d4c4;
  const parts = [[[0, 0.15, 0], [0, 0.3, 0], 0.11, 0.08, coat], [[0, 0.44, 0], [0, 0.46, 0], 0.1, 0.1, S], [[0, 0.45, 0.09], [0, 0.43, 0.14], 0.022, 0.028, S], [[0, 0.535, 0], [0, 0.55, 0], 0.115, 0.11, H], [[0, 0.56, 0], [0, 0.82, -0.08], 0.09, 0.012, H]];
  for (const s of [-1, 1]) parts.push([[s * 0.05, 0.13, 0], [s * 0.06, 0.02, 0.04], 0.038, 0.035, 0x2a2018], [[s * 0.08, 0.3, 0], [s * 0.17, 0.18, 0.05], 0.035, 0.022, coat], [[s * 0.18, 0.165, 0.06], [s * 0.19, 0.13, 0.08], 0.028, 0.018, S], [[s * 0.09, 0.45, 0], [s * 0.19, 0.52, -0.02], 0.028, 0.006, S]);
  if (beard) parts.push([[0, 0.39, 0.08], [0, 0.19, 0.12], 0.055, 0.01, W], [[-0.06, 0.495, 0.085], [-0.02, 0.49, 0.1], 0.016, 0.014, W], [[0.02, 0.49, 0.1], [0.06, 0.495, 0.085], 0.014, 0.016, W]);
  g.add(sculpt(`duwende${coat}${beard}`, parts, { cell: 0.012, blend: 0.025 }));
  for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.013, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc860 }), s * 0.038, 0.468, 0.095);
  return face(g, /^(nuno|duwende)/, [0.41, 0.135, 0.02], [0.038, 0.468, 0.11], S, beard ? 'Nuno sa punso' : undefined, 8);
}

export function createDuwende({ scene, body, market }) {
  const mounds = MOUNDS.map(([x, z]) => {
    const soil = 0x6b4a30, punso = sculpt('punso', [[[0, 0, 0], [0, 0.75, 0], 0.75, 0.1, soil], [[0.4, 0, 0.3], [0.3, 0.4, 0.2], 0.35, 0.1, soil], [[-0.45, 0, -0.1], [-0.3, 0.5, 0], 0.32, 0.09, soil], [[0, 0, -0.45], [0.1, 0.35, -0.3], 0.3, 0.1, soil]], { cell: 0.06, blend: 0.15 });
    punso.position.set(x, 0, z); scene.add(punso);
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
        if (pressed.has('tabi') && d < 8) { m.excused = 60; market.duwendeBlessed = true; }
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
