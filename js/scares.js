import * as THREE from 'three';
import { lady } from './whitelady.js';
import { createCreature } from './creatures.js';
import { actors } from './faces.js';
import { screech, stinger } from './audio.js';
import { rumble } from './input.js';

export const LEVELS = ['Full', 'Soft', 'Off'];
const PLACES = [[0, -124, 7], [110, -165, 14], [-150, -170, 11]]; // chapel, cemetery, balete

export function createScares({ camera, body }) {
  const flash = document.body.appendChild(document.createElement('div'));
  flash.style.cssText = 'position:fixed;inset:0;background:#4a0000;opacity:0;pointer-events:none;transition:opacity .3s';
  const ghost = lady(); ghost.userData.turn(true);
  const faces = [[ghost, 1.9], [createCreature('manananggal'), 0.6]]; // model and the height of its face
  for (const [m] of faces) { m.visible = false; m.userData.snarl = true; camera.add(m); }
  for (const a of actors) if (faces.some(([m]) => m === a.g)) a.name = undefined;
  let t = 0, cool = 50, live = null, count = 0, level = 0;
  try { level = +localStorage.getItem('scares') || 0; } catch {}
  const seen = new Set();
  return {
    get level() { return level; },
    set level(v) { level = v; try { localStorage.setItem('scares', v); } catch {} },
    update(dt, ok) {
      cool -= dt;
      if (!live) {
        if (!ok || level === 2) return;
        const i = PLACES.findIndex(([x, z, r]) => Math.hypot(body.position.x - x, body.position.z - z) < r);
        if (i >= 0 && !seen.has(i)) seen.add(i);
        else if (cool > 0) return;
        cool = 70 + Math.random() * 80; live = faces[count++ % 2]; t = 0; live[0].visible = true;
        screech(); stinger();
        if (!level) { rumble(1, 500); flash.style.opacity = 0.55; }
        return;
      }
      t += dt;
      const [model, height] = live, end = level ? 1.1 : 0.42;
      model.position.set(0, -height + (Math.random() - 0.5) * 0.02, -1.6 + (1.6 - end) * Math.min(1, t / 0.14));
      model.userData.flap?.(t * 2);
      if (!level) camera.rotation.z = (Math.random() - 0.5) * 0.08 * Math.max(0, 1 - t);
      if (t > 0.2) flash.style.opacity = 0;
      if (t > 0.9) { model.visible = false; live = null; }
    },
  };
}
