import * as THREE from 'three';
import { face } from './faces.js';

const pick = a => a[Math.random() * a.length | 0];
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10).translate(0, -len / 2, 0); // hangs from its joint
const G = {
  thigh: cap(0.078, 0.36), shin: cap(0.055, 0.36), upper: cap(0.052, 0.25), fore: cap(0.038, 0.24),
  torso: new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.145, 0.17], [0.175, 0.4], [0.2, 0.52], [0.15, 0.6], [0.05, 0.64]].map(p => new THREE.Vector2(...p)), 16).scale(1, 1, 0.68),
  hips: new THREE.SphereGeometry(0.14, 14, 10).scale(1, 0.8, 0.7),
  neck: new THREE.CylinderGeometry(0.05, 0.062, 0.12, 10),
  head: new THREE.SphereGeometry(0.16, 40, 28).scale(0.9, 1.07, 0.95),
  nose: new THREE.ConeGeometry(0.022, 0.055, 8), ear: new THREE.SphereGeometry(0.03, 8, 8).scale(0.45, 1, 0.8),
  hair: new THREE.SphereGeometry(0.17, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.34).scale(0.92, 1.08, 0.98),
  back: new THREE.SphereGeometry(0.168, 20, 16, Math.PI, Math.PI, Math.PI * 0.2, Math.PI * 0.6).scale(0.92, 1.07, 0.97),
  hand: new THREE.SphereGeometry(0.043, 8, 8).scale(0.7, 1.3, 0.9),
  foot: new THREE.CapsuleGeometry(0.048, 0.12, 4, 8).rotateX(Math.PI / 2).scale(1, 0.7, 1),
  blob: new THREE.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2),
};
function faceTexture(type, skin) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 1024, 512);
  const oval = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const line = (x1, y1, x2, y2, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  for (const x of [220, 292]) { // the face is centred on x 256
    line(x - 22, 214, x + 22, 212, 7, '#23140c');
    oval(x, 238, 26, 17, '#e9e2d6');
    oval(x, 238, 15, 15, '#170c06');
    // Isko's reflection: upside down means aswang
    g.save(); g.translate(x, 238); if (type === 'aswang') g.rotate(Math.PI);
    oval(0, -7, 4.5, 4.5, '#ffd9a0');
    g.beginPath(); g.moveTo(-9, 10); g.lineTo(9, 10); g.lineTo(0, -4); g.fill();
    g.restore();
  }
  const shade = 'rgba(60,30,15,.7)';
  line(256, 252, 249, 275, 4, shade); line(249, 275, 263, 276, 4, shade);
  if (type !== 'engkanto') for (const x of [249, 263]) line(x, 286, x, 306, 4, shade); // philtrum
  line(232, 320, 280, 320, 8, '#6e2f28');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Every customer is built here. To use a .glb later, return its scene from this function.
export function createCharacter(type, look = {}) { // look fixes shirt, skin and hair for a copy
  const g = new THREE.Group(), solid = type !== 'multo'; // ghosts cast no shadow
  const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const add = (parent, geo, material, x, y, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = solid; parent.add(m); return m; };
  const tone = look.skin ?? pick(['#b98058', '#a46e48', '#c8946a']), skin = mat(tone);
  const shirt = mat(type === 'tanod' ? 0x2f4a2a : look.shirt ?? pick([0x8a3b2e, 0x2f4f6f, 0xd8cfb8, 0x5a6b3a, 0x6b4a6e])), pants = mat(0x26262b), hair = mat(0x14100e), rubber = mat(0x1d4a6a);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = add(g, G.thigh, pants, s * 0.09, 0.9), knee = add(leg, G.shin, pants, 0, -0.41);
    add(knee, G.foot, skin, 0, -0.43, 0.05); add(knee, G.foot, rubber, 0, -0.46, 0.05).scale.set(1.15, 0.45, 1.15); // tsinelas
    const arm = add(g, G.upper, shirt, s * 0.23, 1.37), elbow = add(arm, G.fore, skin, 0, -0.28);
    arm.rotation.z = s * 0.1; elbow.rotation.x = -0.18;
    add(elbow, G.hand, skin, 0, -0.29);
    add(g, G.ear, skin, s * 0.145, 1.64);
    add(g, G.hand, shirt, s * 0.19, 1.37).scale.setScalar(1.8); // shoulder
    legs.push([leg, knee]); arms.push(arm);
  }
  add(g, G.hips, pants, 0, 0.9);
  const torso = add(g, G.torso, shirt, 0, 0.9);
  add(g, G.neck, skin, 0, 1.53);
  add(g, G.head, new THREE.MeshStandardMaterial({ map: faceTexture(type, tone), roughness: 0.8 }), 0, 1.66);
  add(g, G.nose, skin, 0, 1.655, 0.155).rotation.x = 0.25;
  add(g, G.hair, hair, 0, 1.667);
  if (look.bun ?? Math.random() < 0.5) add(g, G.back, hair, 0, 1.62).scale.y = 1.6;
  // contact shadow, so the "no shadow" clue also works on Low quality
  if (solid) add(g, G.blob, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.035).castShadow = false;
  // walk cycle driven by how far the model really moved; no caller has to animate it
  const last = new THREE.Vector3(); let phase = 0, swing = 0;
  torso.onBeforeRender = () => {
    const d = Math.min(0.2, Math.hypot(g.position.x - last.x, g.position.z - last.z)); last.copy(g.position);
    phase += d * 4.5; swing += ((d > 0.002 ? 0.5 : 0) - swing) * 0.15;
    legs.forEach(([leg, knee], i) => { const a = phase + i * Math.PI; leg.rotation.x = Math.sin(a) * swing; knee.rotation.x = Math.max(0, Math.cos(a)) * swing * 1.4; arms[i].rotation.x = -Math.sin(a) * swing * 0.7 - (i ? (g.userData.talk ?? 0) * 0.5 + (g.userData.reach ?? 0) : 0); });
  };
  const head = new THREE.Group(); head.position.y = 1.56; g.add(head);
  face(g, look.who ?? /^(cust|tanod|engkanto|multo|aswang)/, [1.594, 0.145, 0.022], [0.032, 1.679, 0.152], tone, 'name' in look ? look.name : '', 6);
  for (const o of [...g.children]) if (o !== head && o.position.y > 1.55) { o.position.y -= 1.56; head.add(o); }
  const walk = torso.onBeforeRender;
  torso.onBeforeRender = () => {
    walk();
    const now = performance.now() / 1000, talk = g.userData.talk ?? 0, snap = g.userData.snarl;
    head.rotation.set(Math.sin(now * 9) * talk * 0.1 + Math.sin(now * 0.7) * 0.04, Math.sin(now * 0.45 + phase) * 0.14, snap ? 0.5 + Math.sin(now * 31) * 0.15 : Math.sin(now * 0.9) * 0.035);
    torso.rotation.y = Math.sin(phase) * swing * 0.3;
    for (const arm of arms) arm.children[0].rotation.x = -0.18 - swing * 0.8;
  };
  return g;
}
export function disposeCharacter(g) {
  g.traverse(o => { o.material?.map?.dispose(); o.material?.dispose(); });
  g.removeFromParent();
}
