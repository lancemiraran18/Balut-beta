import * as THREE from 'three';
import { crack } from './audio.js';
import { sculpt } from './sculpt.js';

const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

// one continuous skin over a skeleton, so fingers bend without gaps. s: 1 right, -1 left
function makeHand(s) {
  const SKIN = 0xb47c56, SHIRT = 0x5a4c3c, bones = [], joints = [];
  const joint = (parent, a, b) => {
    const bone = new THREE.Bone(), p = joints[parent]?.a ?? [0, 0, 0];
    bone.position.set(a[0] - p[0], a[1] - p[1], a[2] - p[2]); bones[parent]?.add(bone);
    joints.push({ a, b, parent }); return bones.push(bone) - 1;
  };
  const arm = joint(-1, [0, -0.01, 0.34], [0, 0, 0.05]), palm = joint(arm, [0, 0, 0.05], [0, 0, -0.015]);
  const parts = [[[0, -0.012, 0.34], [0, -0.008, 0.2], 0.05, 0.044, SHIRT], [[0, -0.006, 0.24], [0, 0, 0.045], 0.036, 0.025, SKIN], [[0, 0, 0.045], [0, 0, 0.01], 0.027, 0.032, SKIN]];
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0195, len = [0.95, 1.08, 1, 0.8][s > 0 ? 3 - i : i] * 0.034, z1 = -0.022, z2 = z1 - len, z3 = z2 - len * 0.9;
    parts.push([[x * 0.4, 0, 0.04], [x, 0, z1], 0.017, 0.011, SKIN], [[x, 0, z1], [x, 0, z2], 0.0108, 0.0096, SKIN], [[x, 0, z2], [x, 0, z3], 0.0096, 0.008, SKIN]);
    const p = joint(palm, [x, 0, z1], [x, 0, z2]); fingers.push([p, joint(p, [x, 0, z2], [x, 0, z3])]);
  }
  const t1 = [s * 0.02, -0.004, 0.03], t2 = [s * 0.05, -0.002, -0.004], t3 = [s * 0.062, 0, -0.034];
  parts.push([t1, t2, 0.018, 0.012, SKIN], [t2, t3, 0.012, 0.009, SKIN]);
  const thumb1 = joint(palm, t1, t2), thumb2 = joint(thumb1, t2, t3);

  const geo = sculpt(`hand${s}`, parts, { cell: 0.0042, blend: 0.01, grain: 0.1 }).geometry;
  const pos = geo.attributes.position, index = [], weight = [], v = new THREE.Vector3(), q = new THREE.Vector3();
  const lines = joints.map(j => new THREE.Line3(new THREE.Vector3(...j.a), new THREE.Vector3(...j.b)));
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = lines.map(l => l.closestPointToPoint(v, true, q).distanceTo(v) + 0.001);
    const a = d.indexOf(Math.min(...d));
    let b = a; // blend only with the parent or a child, so one finger never drags its neighbour
    joints.forEach((j, k) => { if ((k === joints[a].parent || j.parent === a) && (b === a || d[k] < d[b])) b = k; });
    const wa = d[a] ** -4, wb = b === a ? 0 : d[b] ** -4;
    index.push(a, b, 0, 0); weight.push(wa / (wa + wb), wb / (wa + wb), 0, 0);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  const mesh = new THREE.SkinnedMesh(geo, mat(0xffffff, { vertexColors: true, roughness: 0.6 }));
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false;
  const nail = new THREE.SphereGeometry(0.0062, 8, 6).scale(1, 0.4, 1.5), shine = mat(0xc9948a, { roughness: 0.3 });
  for (const [, d] of fingers) { const n = new THREE.Mesh(nail, shine); n.position.set(0, -0.0072, joints[d].b[2] - joints[d].a[2] + 0.009); bones[d].add(n); }
  const group = new THREE.Group(); group.add(mesh); group.rotation.order = 'YXZ';
  return {
    group,
    curl(k, t) {
      fingers.forEach(([p, d], i) => { bones[p].rotation.x = k * 0.95 + Math.sin(t * 1.3 + i) * 0.025; bones[d].rotation.x = k * 1.15; });
      bones[thumb1].rotation.y = s * k * 0.45; bones[thumb2].rotation.x = k * 0.5;
    },
  };
}

function makeLantern() {
  const group = new THREE.Group(), brass = mat(0xb08a40, { metalness: 0.85, roughness: 0.32 });
  const put = (geo, m, y, x = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); group.add(o); return o; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 20);
  put(lathe([[0, 0], [.045, 0], [.048, .012], [.03, .022], [.052, .04], [.05, .058], [.022, .072], [.024, .082], [0, .082]]), brass, -0.25);
  put(lathe([[.022, 0], [.044, .03], [.046, .055], [.026, .1], [.024, .125]]), mat(0xffd9a0, { transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }), -0.168);
  put(lathe([[.026, 0], [.036, .008], [.012, .03], [0, .032]]), brass, -0.044);
  put(new THREE.TorusGeometry(0.056, 0.003, 6, 24, Math.PI), brass, -0.056); // handle
  for (const x of [-0.056, 0.056]) put(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6), brass, -0.125, x);
  const glowing = (map, y, w, h, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, opacity })); s.position.y = y; s.scale.set(w, h, 1); group.add(s); return s; };
  const fire = paint(64, 128, g => { g.translate(32, 70); g.scale(1, 1.9); const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff8d8'); r.addColorStop(0.35, '#ffb030'); r.addColorStop(1, '#ff500000'); g.fillStyle = r; g.fillRect(-32, -35, 64, 65); });
  const flame = glowing(fire, -0.128, 0.04, 0.075, 1);
  glowing(fire, -0.12, 0.2, 0.19, 0.22);
  return { group, flame };
}

// Isko's hands: balut on the left, kerosene lamp swinging from the right
export function createHands({ camera, basket, eggs, market, body }) {
  const speckled = paint(128, 128, g => {
    g.fillStyle = '#f2eedc'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 500; i++) { g.fillStyle = i % 3 ? '#8a7a5a55' : '#5f7a7a44'; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
  });
  const warm = eggs[0].material; warm.map = speckled; warm.roughness = 0.45; warm.needsUpdate = true;
  const left = makeHand(-1), right = makeHand(1), lamp = makeLantern();
  left.group.rotation.set(0.35, -0.45, 0); right.group.rotation.set(0.4, 0.35, Math.PI);
  camera.add(left.group, right.group, lamp.group); lamp.group.scale.setScalar(0.85);
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; parent.add(o); return o; };
  const egg = add(left.group, new THREE.SphereGeometry(0.032, 24, 18).scale(1, 1.3, 1), warm, 0, 0.046, -0.03);
  const dark = mat(0x050404, { roughness: 0.4 }), chick = new THREE.Group(); egg.add(chick); chick.visible = false;
  add(chick, new THREE.SphereGeometry(0.019, 10, 8), dark, 0, 0.044);
  add(chick, new THREE.SphereGeometry(0.012, 10, 8), dark, 0.008, 0.067, 0.008);
  add(chick, new THREE.ConeGeometry(0.004, 0.012, 6), mat(0x8c2a22), 0.008, 0.065, 0.022, 1.5);
  add(basket, new THREE.TorusGeometry(0.3, 0.022, 6, 32), mat(0x8a5e2c), 0, 0.09, 0, Math.PI / 2);
  add(basket, new THREE.CylinderGeometry(0.31, 0.31, 0.13, 16, 1, true, -0.9, 1.8), mat(0x8c2a22, { side: THREE.DoubleSide }), 0, 0.04);
  const puff = paint(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const steam = Array.from({ length: 7 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); basket.add(s); return s; });

  let held = false, have = eggs.length, give = 0, raise = 0, t = 0, swayX = 0, swayZ = 0, speedX = 0, speedZ = 0, yaw = 0;
  const last = body.position.clone(), prev = new THREE.Vector2(), grip = new THREE.Vector3();
  const clamp = THREE.MathUtils.clamp;
  return {
    hold(on, black = false) { held = on; chick.visible = black; },
    update(dt, riding) {
      t += dt;
      // the lamp is a damped pendulum: starting, stopping, turning and steps push it
      const c = Math.cos(body.rotation.y), s = Math.sin(body.rotation.y), wx = (body.position.x - last.x) / dt, wz = (body.position.z - last.z) / dt;
      last.copy(body.position);
      const x = wx * c - wz * s, z = wx * s + wz * c;
      const ax = clamp((x - prev.x) / dt, -20, 20), az = clamp((z - prev.y) / dt, -20, 20), turn = clamp((body.rotation.y - yaw) / dt, -5, 5);
      prev.set(x, z); yaw = body.rotation.y;
      speedZ += (-32 * swayZ - 2.4 * speedZ - ax * 1.1 + turn * 2.4 + Math.sin(t * 7.5) * Math.min(6, Math.hypot(x, z)) * 0.8) * dt;
      speedX += (-32 * swayX - 2.4 * speedX + az * 1.1) * dt;
      swayZ = clamp(swayZ + speedZ * dt, -0.7, 0.7); swayX = clamp(swayX + speedX * dt, -0.7, 0.7);

      right.group.visible = !riding;
      right.group.position.set(Math.min(0.29, camera.aspect * 0.22), -0.13 + Math.sin(t * 2) * 0.003, -0.48);
      right.curl(1.35, t);
      lamp.group.position.copy(grip.set(0, 0.028, -0.032).applyEuler(right.group.rotation)).add(right.group.position);
      lamp.group.rotation.set(swayX, 0, swayZ);
      const k = 0.4 + 0.6 * market.courage + Math.sin(t * 13) * 0.07 + Math.sin(t * 29) * 0.05;
      lamp.flame.scale.set(0.04 * k, 0.078 * k, 1);

      const n = eggs.filter(e => e.visible).length, cust = market.customer, hot = eggs[0].material === warm;
      if (n < have) { give = 1.6; crack(); egg.material = warm; }
      have = n; give = Math.max(0, give - dt);
      raise += ((held || give > 0 || (cust?.state === 'wait' && n > 0) ? 1 : 0) - raise) * Math.min(1, dt * 7);
      const reach = give > 0 ? Math.sin((1 - give / 1.6) * Math.PI) : 0;
      left.group.visible = raise > 0.02;
      left.group.position.set(-0.14 + reach * 0.11, -0.46 + raise * 0.27 + reach * 0.07 + Math.sin(t * 2.3) * 0.004, -0.42 - reach * 0.36);
      left.curl(give > 0 && give < 0.6 ? 0.15 : 0.55, t);
      egg.visible = give === 0 || give > 0.6;
      if (give === 0) egg.material = eggs[0].material;
      if (cust) cust.model.userData.reach = reach * 1.2;
      steam.forEach((p, i) => {
        const age = (t * 0.35 + i / 7) % 1;
        p.position.set((i % 3 - 1) * 0.1 + Math.sin(t + i) * 0.03 * age, 0.05 + age * 0.35, (i % 2 - 0.5) * 0.12);
        p.scale.setScalar(0.05 + age * 0.15); p.material.opacity = hot && n ? 0.14 * (1 - age) : 0;
      });
    },
  };
}
