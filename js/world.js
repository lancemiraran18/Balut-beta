import * as THREE from 'three';
import { creak } from './audio.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const pick = a => a[Math.random() * a.length | 0];
const R = Math.random, rand = (a, b) => a + R() * (b - a), PI = Math.PI;

function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const speckle = (base, a, b) => paint(256, 256, g => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) { g.fillStyle = R() < 0.5 ? a : b; g.fillRect(R() * 256, R() * 256, 2 + R() * 3, 2); }
});
const mat = (color, o) => new THREE.MeshStandardMaterial({ color, ...o });
const glow = new THREE.MeshBasicMaterial({ color: 0xffb35c, fog: false }); // visible from afar
const unit = new THREE.BoxGeometry(1, 1, 1);
const merge = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
const leaves = (colors, n = 90) => paint(128, 128, g => {
  for (let i = 0; i < n; i++) { const a = R() * 7, r = Math.sqrt(R()) * 52; g.fillStyle = colors[i % colors.length]; g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 11, 4.5, R() * 3, 0, 7); g.fill(); }
});
const cutout = (map, o) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, ...o });
// leaf cards spread through an ellipsoid read as foliage, not as a solid blob
const crown = (n, rx, ry, size) => merge(Array.from({ length: n }, (_, i) => {
  const a = i * 2.4, v = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - v * v) * rx * rand(0.55, 1);
  return new THREE.PlaneGeometry(size, size).rotateX(rand(-0.9, 0.9)).rotateY(R() * PI).translate(Math.cos(a) * r, v * ry, Math.sin(a) * r);
}));
const limbAt = (r, len, x, y, z, tilt, turn) => new THREE.CylinderGeometry(r * 0.55, r, len, 7).translate(0, len / 2, 0).rotateZ(tilt).rotateY(turn).translate(x, y, z);
const door = paint(64, 128, g => {
  g.fillStyle = '#2a170a'; g.fillRect(0, 0, 64, 128);
  for (let x = 6; x < 58; x += 13) { g.fillStyle = x % 2 ? '#6b4123' : '#5d371c'; g.fillRect(x, 6, 12, 122); }
  g.fillStyle = '#3b2210'; g.fillRect(6, 30, 52, 7); g.fillRect(6, 96, 52, 7);
  g.fillStyle = '#d9b15a'; g.beginPath(); g.arc(49, 68, 4, 0, 7); g.fill();
});

export function buildWorld(scene) {
  scene.background = new THREE.Color(0x0d1730);
  scene.fog = new THREE.FogExp2(0x0d1730, 0.033);
  scene.add(new THREE.HemisphereLight(0x5575b0, 0x1c1e26, 1.8));
  const moon = new THREE.DirectionalLight(0x9bbcff, 1.5); moon.position.set(-20, 30, -10); scene.add(moon);

  const sky = new THREE.Group(); scene.add(sky);
  const stars = new Float32Array(1500);
  for (let i = 0; i < 500; i++) { const a = R() * 7, h = rand(0.12, 1), r = Math.sqrt(1 - h * h); stars.set([Math.cos(a) * r * 80, h * 80, Math.sin(a) * r * 80], i * 3); }
  sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(stars, 3)), new THREE.PointsMaterial({ color: 0xbfd0ff, size: 1.6, sizeAttenuation: false, fog: false })));
  const craters = paint(128, 128, g => { g.fillStyle = '#e8ecf5'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#9aa6c066'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(R() * 128, R() * 128, rand(2, 11), 0, 7); g.fill(); } });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 16), new THREE.MeshBasicMaterial({ map: craters, fog: false })); orb.position.set(-34, 40, -60); sky.add(orb);

  const colliders = [];
  const block = (x, z, hw, hd = hw) => colliders.push([x, z, hw + 0.4, hd + 0.4]);
  function mesh(geo, material, x, y, z, ry = 0) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  }
  const box = (w, h, d, color, x, y, z) => mesh(unit, mat(color), x, y, z).scale.set(w, h, d);
  // one InstancedMesh per 50 m cell, so cells out of view are culled
  function many(geo, material, list, shadow = true) {
    const cells = {}, o = new THREE.Object3D();
    for (const i of list) (cells[`${Math.floor(i[0] / 50)},${Math.floor(i[2] / 50)}`] ||= []).push(i);
    for (const part of Object.values(cells)) {
      const m = new THREE.InstancedMesh(geo, material, part.length);
      part.forEach(([x, y, z, ry = 0, rz = 0, s = 1], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = shadow; m.receiveShadow = true; scene.add(m);
    }
  }
  // y is the height at scale 1, so scaled things still stand on the ground
  function scatter(n, x1, x2, z1, z2, y, keep = () => true) {
    const out = [];
    while (out.length < n) { const x = rand(x1, x2), z = rand(z1, z2), s = rand(0.75, 1.25); if (keep(x, z)) out.push([x, y * s, z, R() * 6, 0, s]); }
    return out;
  }
  function sign(text, x, y, z, ry = 0, w = 2.6) {
    const t = paint(256, 64, g => { g.fillStyle = '#5b3a1e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#f1ddb0'; g.font = "32px 'Patrick Hand', cursive"; g.textAlign = 'center'; g.fillText(text, 128, 42, 244); });
    mesh(new THREE.PlaneGeometry(w, w / 4), mat(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.2 }), x, y, z, ry);
  }
  function post(x, z, ry, ...lines) {
    box(0.15, 2.6, 0.15, 0x3a2716, x - Math.sin(ry) * 0.1, 1.3, z - Math.cos(ry) * 0.1);
    lines.forEach((l, i) => sign(l, x, 2.4 - i * 0.6, z, ry, 2.2));
  }

  // ground and paths
  const wet = paint(256, 256, g => {
    g.fillStyle = '#ccc'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#222';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(rand(30, 226), rand(30, 226), rand(8, 30), rand(5, 17), R() * 3, 0, 7); g.fill(); }
  });
  wet.colorSpace = THREE.NoColorSpace;
  const tile = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const flat = (w, d, material, x, y, z) => { const m = mesh(new THREE.PlaneGeometry(w, d), material, x, y, z); m.rotation.x = -PI / 2; m.castShadow = false; };
  flat(500, 500, mat(0xffffff, { map: tile(speckle('#2f3a27', '#222b1c', '#45523a'), 120, 120), roughnessMap: tile(wet, 60, 60) }), 0, 0, 0);
  const road = paint(256, 256, g => {
    g.fillStyle = '#6a5844'; g.fillRect(0, 0, 256, 256);
    for (const x of [72, 184]) { g.fillStyle = '#4a3b2c'; g.fillRect(x - 17, 0, 34, 256); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = pick(['#41352a', '#8a7762', '#9b9486', '#55473a']); g.beginPath(); g.ellipse(R() * 256, R() * 256, rand(1, 3.5), rand(1, 2.5), R() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; // ragged, grassy edges
    for (let y = 0; y < 256; y += 3) for (const x of [0, 256]) { g.beginPath(); g.arc(x, y, rand(5, 20), 0, 7); g.fill(); }
  });
  [[0, -112, 0, 168], [-150, 0, 150, 0], [-150, -95, 110, -95], [-150, -165, -150, -95], [110, -147, 110, -95], [-172, 136, 0, 136]]
    .forEach(([x1, z1, x2, z2], i) => {
      const along = x1 !== x2, len = Math.abs(x2 - x1 + z2 - z1) + 4;
      const map = tile(road, 1, len / 5);
      const m = mesh(new THREE.PlaneGeometry(5, len).rotateX(-PI / 2), mat(0xffffff, { map, alphaTest: 0.5, roughnessMap: tile(wet, 1, len / 8) }), (x1 + x2) / 2, 0.02 + i * 0.002, (z1 + z2) / 2, along ? PI / 2 : 0);
      m.castShadow = false;
    });

  // barrio street; the last house is Isko's
  const houses = Array.from({ length: 10 }, (_, i) => { const s = i % 2 ? 1 : -1; return [s * rand(8, 9), s, -42 + (i >> 1) * 16 + rand(0, 3)]; });
  houses.forEach(([x, , z]) => block(x, z, 2, 2.5));
  const planks = paint(128, 128, g => {
    for (let x = 0; x < 128; x += 16) { g.fillStyle = pick(['#8a7054', '#7c6248', '#93795a']); g.fillRect(x, 0, 16, 128); g.fillStyle = '#3f2f20'; g.fillRect(x, 0, 2, 128); }
    for (let i = 0; i < 300; i++) { g.fillStyle = '#0002'; g.fillRect(R() * 128, R() * 128, 1, rand(4, 18)); }
  });
  const yero = paint(64, 64, g => { for (let y = 0; y < 64; y += 8) { g.fillStyle = '#76564a'; g.fillRect(0, y, 64, 4); g.fillStyle = '#4a342e'; g.fillRect(0, y + 4, 64, 4); } });
  yero.repeat.set(1, 1.6);
  const gable = new THREE.Shape([[-2.6, 0], [0, 1.7], [2.6, 0]].map(p => new THREE.Vector2(...p)));
  many(new THREE.BoxGeometry(4, 3, 5), mat(0xffffff, { map: tile(planks, 2, 1) }), houses.map(([x, , z]) => [x, 1.5, z]));
  many(new THREE.ExtrudeGeometry(gable, { depth: 5.7, bevelEnabled: false }).translate(0, 0, -2.85), mat(0xffffff, { map: yero, metalness: 0.25, roughness: 0.55 }), houses.map(([x, , z]) => [x, 3, z]));
  const wood = mat(0x3b2717), front = (dx, y, dz) => houses.map(([x, s, z]) => [x - s * dx, y, z + dz, -s * PI / 2]);
  many(new THREE.PlaneGeometry(1.1, 2.1), mat(0xffffff, { map: door }), front(2.02, 1.15, -1.5), false);
  many(new THREE.BoxGeometry(1.3, 0.12, 0.14), wood, front(2.05, 2.26, -1.5));
  many(new THREE.BoxGeometry(1.4, 0.18, 0.6), mat(0x77736a), front(2.3, 0.09, -1.5));
  many(new THREE.BoxGeometry(1.6, 0.09, 0.18), wood, [...front(2.08, 1.02, 0.4), ...front(2.08, 2.19, 0.4)]);
  many(new THREE.BoxGeometry(0.16, 3, 0.16), wood, houses.flatMap(([x, , z]) => [[-2, -2.5], [-2, 2.5], [2, -2.5], [2, 2.5]].map(([a, b]) => [x + a, 1.5, z + b])));
  const capiz = paint(64, 64, g => {
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e8c887';
    for (let a = 4; a < 64; a += 15) for (let b = 4; b < 64; b += 15) g.fillRect(a, b, 12, 12);
  });
  const lit = mat(0xffffff, { map: capiz, emissive: 0xffb45a, emissiveMap: capiz, emissiveIntensity: 0.6 });
  many(new THREE.PlaneGeometry(1.4, 1.1), lit, front(2.03, 1.6, 0.4), false);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 0.18 : 0.45; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  many(new THREE.ShapeGeometry(star), mat(0x331a08, { emissive: 0xff9a3c, side: THREE.DoubleSide }), houses.map(([x, s, z]) => [x - s * 2.4, 2.7, z + 1.6]), false);

  // walk-in buildings: four walls, a doorway on side e, w or s, a door that swings in
  const doors = [];
  function room(x, z, w, d, h, side, color, map) {
    const wall = mat(color, map && { map });
    for (const [name, cx, cz, len, ax] of [['n', x, z - d / 2, w, 1], ['s', x, z + d / 2, w, 1], ['w', x - w / 2, z, d, 0], ['e', x + w / 2, z, d, 0]]) {
      const part = (off, l, y = h / 2, tall = h, solid = true) => {
        const px = cx + (ax ? off : 0), pz = cz + (ax ? 0 : off);
        mesh(unit, wall, px, y, pz).scale.set(ax ? l : 0.2, tall, ax ? 0.2 : l);
        if (solid) colliders.push([px, pz, (ax ? l / 2 : 0.1) + 0.3, (ax ? 0.1 : l / 2) + 0.3]);
      };
      if (name !== side) { part(0, len); continue; }
      const l = (len - 1.6) / 2;
      part(-0.8 - l / 2, l); part(0.8 + l / 2, l); part(0, 1.6, (h + 2.3) / 2, h - 2.3, false);
      const pivot = new THREE.Group(), leaf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.28, 0.07).translate(0.8, 1.15, 0), mat(0xffffff, { map: door }));
      pivot.position.set(cx - (ax ? 0.8 : 0), 0, cz - (ax ? 0 : 0.8)); pivot.add(leaf); scene.add(pivot);
      const shut = ax ? 0 : -PI / 2; pivot.rotation.y = shut;
      doors.push({ pivot, x: cx, z: cz, shut, open: shut + (side === 'e' ? -1.7 : 1.7), was: false });
    }
    const floor = mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), mat(0x8a7a66, { map: tile(planks, 3, 3) }), x, 0.04, z); floor.castShadow = false;
    box(w + 0.4, 0.15, d + 0.4, 0x3b2717, x, h, z);
  }
  const candle = (x, y, z) => {
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6), mat(0xd8d4c4), x, y, z);
    mesh(new THREE.SphereGeometry(0.025, 6, 4).scale(1, 2, 1), glow, x, y + 0.13, z);
  };
  const warmth = (x, y, z, power, reach) => { const l = new THREE.PointLight(0xff9240, power, reach, 1.6); l.position.set(x, y, z); scene.add(l); };

  // Isko's house
  room(-10, 40, 6, 7, 3, 'e', 0xffffff, tile(planks, 2, 1));
  mesh(new THREE.ExtrudeGeometry(gable, { depth: 5.7, bevelEnabled: false }).translate(0, 0, -2.85), mat(0xffffff, { map: yero }), -10, 3.08, 40).scale.set(1.3, 1, 1.33);
  mesh(new THREE.PlaneGeometry(1.4, 1.1), lit, -6.88, 1.6, 42.2, PI / 2);
  sign('Bahay ni Isko', -6.87, 2.65, 40, PI / 2);
  box(1.3, 0.4, 2.2, 0x4a2f1a, -12.1, 0.24, 42); box(1.25, 0.14, 1.5, 0x6e2630, -12.1, 0.5, 41.7); box(0.8, 0.14, 0.4, 0xbab4a4, -12.1, 0.5, 42.8); block(-12.1, 42, 0.65, 1.1);
  box(1.1, 0.08, 0.7, 0x5a3a20, -12, 0.8, 37.4); box(0.9, 0.76, 0.5, 0x3b2717, -12, 0.4, 37.4); block(-12, 37.4, 0.55, 0.35);
  box(0.45, 0.26, 0.2, 0x6a5a48, -12.3, 0.98, 37.4); candle(-11.7, 0.92, 37.4); warmth(-11.3, 1.7, 38.6, 3, 7);
  box(0.06, 0.8, 0.09, 0x2a1a0c, -12.85, 2, 40); box(0.06, 0.09, 0.5, 0x2a1a0c, -12.85, 2.15, 40);

  // tindahan
  room(10, 38, 4, 4, 3, 'w', 0x3f6a6a);
  for (const y of [0.7, 1.3, 1.9]) {
    box(0.4, 0.06, 3.4, 0x5a3a20, 11.6, y, 38);
    for (let z = 36.6; z < 39.6; z += 0.45) box(0.2, 0.28, 0.2, pick([0x7a5a2a, 0x2f5a4a, 0x8a3b2e, 0xb8a878]), 11.6, y + 0.17, z);
  }
  block(11.6, 38, 0.2, 1.7); candle(11.4, 2.3, 38); warmth(9.6, 2.4, 38, 2.5, 7);
  box(1.2, 0.1, 4.4, 0x7a2a20, 7.5, 2.4, 38);
  sign('Bawal utang', 6.85, 2.85, 38, -PI / 2);


  // kapilya with bell tower
  room(0, -124, 12, 18, 7, 's', 0x9a968a);
  for (let z = -128; z <= -119; z += 2.2) for (const x of [-3.2, 3.2]) { box(3.6, 0.1, 0.5, 0x3b2717, x, 0.5, z); box(3.6, 0.7, 0.08, 0x3b2717, x, 0.75, z + 0.27); block(x, z, 1.8, 0.25); }
  box(3, 1, 1, 0xd8d0b8, 0, 0.5, -131.5); block(0, -131.5, 1.5, 0.5);
  box(0.2, 3, 0.15, 0x2a1a0c, 0, 3.2, -132.8); box(1.6, 0.2, 0.15, 0x2a1a0c, 0, 3.9, -132.8);
  for (const x of [-1.2, -0.7, 0.7, 1.2]) candle(x, 1.1, -131.4);
  warmth(0, 2.4, -130.5, 7, 14);
  mesh(new THREE.ConeGeometry(1, 4, 4).rotateY(PI / 4), mat(0x4a2a24), 0, 9, -124).scale.set(9, 1, 13);
  box(4, 13, 4, 0x8c887c, -8.2, 6.5, -117); block(-8.2, -117, 2);
  box(0.2, 1.8, 0.2, 0xd8d0b8, -8.2, 13.9, -117); box(1, 0.2, 0.2, 0xd8d0b8, -8.2, 14.2, -117);
  sign('Kapilya', 0, 4.4, -114.9, 0, 4);

  // barangay hall
  box(11, 0.4, 9, 0x5a2a22, 18, 4.2, -74); 
  mesh(new THREE.PlaneGeometry(1.6, 1.2), lit, 12.88, 1.8, -71.7, -PI / 2);
  sign('Barangay Hall ng Malihim', 12.9, 3.4, -74, -PI / 2, 6);

  room(18, -74, 10, 8, 4, 'w', 0xb0a894);
  box(1.2, 0.9, 2.2, 0x5a3a20, 20, 0.45, -74); block(20, -74, 0.6, 1.1); box(0.5, 0.45, 2.4, 0x3b2717, 16, 0.23, -77.2); candle(20, 1, -73.4); warmth(19, 2.6, -74, 4, 11);

  // palayan: flooded paddies with dikes
  const rice = [];
  for (let x = 30; x < 150; x += 1.6) for (let z = 8; z < 110; z += 1.6) if (x % 24 > 3) rice.push([x + rand(-0.2, 0.2), 0.35, z + rand(-0.2, 0.2), R() * 6]);
  const clump = merge(Array.from({ length: 9 }, (_, i) => {
    const h = rand(0.45, 0.8), b = new THREE.PlaneGeometry(0.05, h, 1, 3).translate(0, h / 2, 0), p = b.attributes.position;
    for (let v = 0; v < p.count; v++) { const t = p.getY(v) / h; p.setXYZ(v, p.getX(v) * (1 - t * 0.85), p.getY(v) - t * t * 0.14, t * t * rand(0.22, 0.3)); }
    b.computeVertexNormals(); return b.rotateY(i * 0.7).translate(rand(-0.1, 0.1), -0.35, rand(-0.1, 0.1));
  }));
  many(clump, mat(0x86a046, { side: THREE.DoubleSide }), rice, false);
  const indoors = [[-13, -7, 36, 44], [8, 12, 36, 40], [-7, 7, -134, -114], [13, 23, -78, -70]];
  many(clump.clone().scale(1.4, 0.35, 1.4), mat(0x55732f, { side: THREE.DoubleSide }), scatter(2600, -45, 45, -140, 80, 0.12, (x, z) => Math.abs(x) > 3.5 && Math.abs(z + 95) > 3.5 && !indoors.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)), false);
  flat(120, 102, mat(0x0d1a20, { roughness: 0.12, metalness: 0.6 }), 90, 0.015, 59);

  // kawayanan
  const bamboo = scatter(1600, -180, -60, -60, 60, 4.5, (x, z) => Math.abs(z) > 3);
  bamboo.forEach(p => p[4] = rand(-0.1, 0.1));
  const culm = merge([new THREE.CylinderGeometry(0.06, 0.09, 9, 7, 1, true), ...[-3.3, -2, -0.7, 0.6, 1.9, 3.2].map(y => new THREE.CylinderGeometry(0.1, 0.1, 0.06, 7, 1, true).translate(0, y, 0))]);
  many(culm, mat(0x55723c, { roughness: 0.6 }), bamboo);
  many(crown(9, 0.8, 1.4, 1), cutout(leaves(['#4f7a37', '#3b5f2b'], 45)), bamboo.map(([x, y, z, ry, , s]) => [x, y * 1.9, z, ry, 0, s]), false);

  // banana grove behind Isko's house
  const banana = scatter(50, -32, -15, 26, 56, 1.2);
  many(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 6), mat(0x4d5b2a), banana);
  const blade = new THREE.PlaneGeometry(2.3, 0.8, 8, 2).rotateX(-PI / 2).translate(1.15, 0, 0), bp = blade.attributes.position;
  for (let v = 0; v < bp.count; v++) { const x = bp.getX(v); bp.setY(v, x * 0.55 - x * x * 0.3 + Math.abs(bp.getZ(v)) * 0.3); }
  blade.computeVertexNormals();
  const frond = paint(128, 64, g => {
    g.fillStyle = '#3d7a38'; g.beginPath(); g.ellipse(66, 32, 62, 27, 0, 0, 7); g.fill();
    g.strokeStyle = '#2a5a2a'; for (let x = 8; x < 124; x += 9) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 14, R() < 0.5 ? 2 : 62); g.stroke(); }
    g.fillStyle = '#9bb25a'; g.fillRect(2, 31, 122, 3);
  });
  many(blade, cutout(frond), banana.flatMap(([x, y, z, ry, , s]) => [0, 1, 2, 3, 4, 5, 6].map(k => [x, y * 2, z, ry + k * 0.9, rand(-0.1, 0.35), s])));

  // loose trees, kept off paths and landmarks
  const keepOut = [[-36, 24, -140, 64], [28, 152, 4, 112], [-182, -58, -62, 62], [85, 135, -186, -140], [-80, -40, -150, -110], [-170, -130, -190, -150], [-215, -164, 125, 175], [-250, 250, 130, 165]];
  const trees = scatter(500, -240, 240, -240, 240, 2, (x, z) =>
    !keepOut.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) && Math.abs(x) > 5 && Math.abs(z) > 5 && Math.abs(z + 95) > 5 && !(z < -95 && (Math.abs(x + 150) < 5 || Math.abs(x - 110) < 5)));
  const bk = paint(64, 128, g => { g.fillStyle = '#6a5442'; g.fillRect(0, 0, 64, 128); for (let i = 0; i < 160; i++) { g.fillStyle = pick(['#3a2b20', '#4a382a', '#83705c']); g.fillRect(R() * 64, R() * 128, rand(1, 3), rand(6, 24)); } });
  const trunk = merge([limbAt(0.34, 4.2, 0, -2, 0, 0, 0), ...[0, 2.1, 4.2].map(a => limbAt(0.15, 2.2, 0, 0.6, 0, 0.8, a)), ...[0.5, 2.6, 4.7].map(a => limbAt(0.2, 0.9, 0, -1.9, 0, 1.9, a))]);
  many(trunk, mat(0xffffff, { map: bk }), trees);
  many(crown(30, 2.2, 1.5, 1.7), cutout(leaves(['#2f5a35', '#244a30', '#3d6b3a'])), trees.map(([x, y, z, ry, , s]) => [x, y * 2.5, z, ry, 0, s]));
  trees.forEach(([x, , z]) => block(x, z, 0.3));

  // giant acacia
  mesh(new THREE.CylinderGeometry(1.4, 2.2, 9, 9), mat(0x3b2d22), -60, 4.5, -130); block(-60, -130, 2);
  many(crown(70, 6.5, 2.4, 3.2), cutout(leaves(['#2b5233', '#1f4029'])),
    [...Array.from({ length: 8 }, (_, i) => [-60 + Math.cos(i) * 8, 10 + rand(0, 2), -130 + Math.sin(i) * 8]), [-60, 12, -130]]);

  // balete: a knot of roots and hanging vines
  const bark = mat(0x4a4036);
  many(new THREE.CylinderGeometry(0.2, 0.45, 9, 6), bark, Array.from({ length: 16 }, (_, i) => [-150 + Math.cos(i) * rand(0.4, 1.8), 4.4, -170 + Math.sin(i) * rand(0.4, 1.8), i, rand(-0.2, 0.2)]));
  many(new THREE.CylinderGeometry(0.02, 0.02, 4, 3), bark, Array.from({ length: 90 }, () => [-150 + rand(-7, 7), 6.5, -170 + rand(-7, 7)]), false);
  many(crown(60, 5.6, 2.8, 2.8), cutout(leaves(['#1d3626', '#14261c'])), [[-150, 11, -170], [-155, 10, -166], [-145, 10, -173]]);
  block(-150, -170, 2);

  // sementeryo: graves, crosses, candles, fence with a gate
  const graves = [], candles = [];
  for (let x = 94; x <= 128; x += 4) for (let z = -178; z <= -153; z += 5) if (Math.abs(x - 110) > 2.5) {
    graves.push([x, 0.55, z, rand(-0.15, 0.15), rand(-0.07, 0.07)]);
    if (R() < 0.6) candles.push([x + rand(-0.4, 0.4), 0.15, z + 0.5]);
  }
  many(new THREE.BoxGeometry(0.9, 1.1, 0.25), mat(0x8a8d88), graves);
  graves.forEach(([x, , z]) => block(x, z, 0.45, 0.15));
  const crosses = graves.filter((_, i) => i % 3 === 0), pale = mat(0xd8d4c4);
  many(new THREE.BoxGeometry(0.14, 0.9, 0.14), pale, crosses.map(([x, , z]) => [x, 1.5, z]));
  many(new THREE.BoxGeometry(0.6, 0.14, 0.14), pale, crosses.map(([x, , z]) => [x, 1.65, z]));
  many(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), pale, candles, false);
  many(new THREE.SphereGeometry(0.05, 6, 4).scale(1, 1.8, 1), glow, candles.map(([x, , z]) => [x, 0.37, z]), false);
  const posts = [];
  for (const [x, z, hw, hd] of [[110, -183, 23, 0.2], [97.5, -147, 10.5, 0.2], [122.5, -147, 10.5, 0.2], [87, -165, 0.2, 18], [133, -165, 0.2, 18]]) {
    block(x, z, hw, hd);
    for (let a = -hw; a <= hw; a += 1.2) for (let b = -hd; b <= hd; b += 1.2) posts.push([x + a, 0.6, z + b]);
  }
  many(new THREE.BoxGeometry(0.1, 1.2, 0.1), mat(0x22242a), posts);
  box(0.2, 3, 0.2, 0x22242a, 108, 1.5, -147); box(0.2, 3, 0.2, 0x22242a, 112, 1.5, -147);
  sign('Sementeryo', 110, 2.8, -146.9, 0, 4);

  // river and old bridge
  const water = mat(0x0b2233, { roughness: 0.08, metalness: 0.7 });
  flat(435, 14, water, 32.5, 0.03, 150);
  box(5, 0.1, 18, 0x5b4630, 0, 0.06, 150);
  const rails = [];
  for (let z = 141; z <= 159; z += 2) rails.push([-2.4, 0.55, z], [2.4, 0.55, z]);
  many(new THREE.BoxGeometry(0.2, 1.1, 0.2), mat(0x3d2f20), rails);
  box(0.15, 0.12, 18, 0x3d2f20, -2.4, 1.05, 150); box(0.15, 0.12, 18, 0x3d2f20, 2.4, 1.05, 150);

  // waterfall, pool and shrine
  many(new THREE.DodecahedronGeometry(2.5), mat(0x3a3f46, { flatShading: true }),
    Array.from({ length: 70 }, () => [rand(-206, -200), rand(0, 9), rand(136, 164), R() * 6, R() * 3, rand(0.7, 1.4)]));
  block(-204, 150, 5, 15);
  const streak = paint(64, 256, g => {
    g.fillStyle = '#35506e'; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? '#cfe4ff' : '#7fa3cc'; g.fillRect(R() * 64, R() * 256, 2, rand(10, 60)); }
  });
  mesh(new THREE.PlaneGeometry(6, 11), new THREE.MeshBasicMaterial({ map: streak, transparent: true, opacity: 0.6 }), -196.5, 5, 150, PI / 2);
  flat(17, 17, new THREE.MeshStandardMaterial({ color: 0x0b2233, roughness: 0.08, metalness: 0.7, alphaMap: paint(64, 64, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 32, 0, 7); g.fill(); }), alphaTest: 0.5 }), -190, 0.04, 150);
  box(2, 1, 1.2, 0x8a8478, -178, 0.5, 138); block(-178, 138, 1, 0.6);
  box(0.12, 1.2, 0.12, 0x3a2716, -178.9, 1.6, 138); box(0.12, 1.2, 0.12, 0x3a2716, -177.1, 1.6, 138);
  mesh(new THREE.ConeGeometry(1.6, 1, 4).rotateY(PI / 4), mat(0x5a2a22), -178, 2.6, 138);
  many(new THREE.SphereGeometry(0.06, 6, 4), glow, [[-178.5, 1.1, 138.3], [-178, 1.1, 138.4], [-177.5, 1.1, 138.3]], false);

  // signposts at the junctions
  post(3.5, 6, 0, '← Kawayanan', 'Palayan →');
  post(3.5, -62, 0, 'Kapilya ↑');
  post(3.5, -89, 0, '← Balete · Akasya', 'Sementeryo →');
  post(-62, -99, PI / 2, 'Akasya →');
  post(-146, -99, PI / 2, 'Balete →');
  post(-3.5, 130, PI, 'Tulay ↑', 'Talon →');

  const free = (x, z) => Math.abs(x) < 245 && Math.abs(z) < 245
    && !(Math.abs(z - 150) < 7 && x > -185 && Math.abs(x) > 2.1) // river: bridge only
    && Math.hypot(x + 190, z - 150) > 8.5 // pool
    && !colliders.some(([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d);
  const update = (dt, p) => {
    streak.offset.y += dt * 0.7; sky.position.set(p.x, 0, p.z);
    for (const o of doors) {
      const near = Math.hypot(p.x - o.x, p.z - o.z) < 2.6;
      if (near !== o.was) { o.was = near; creak(); }
      o.pivot.rotation.y += ((near ? o.open : o.shut) - o.pivot.rotation.y) * Math.min(1, dt * 4);
    }
  };
  // [x, z, facing]
  const spots = { bahay: [0, 46, 0], tindahan: [2, 38, -PI / 2], kapilya: [0, -100, 0], barangay: [6, -74, -PI / 2], palayan: [60, 2, PI], kawayanan: [-70, 0, PI / 2],
    akasya: [-60, -108, 0], balete: [-150, -152, 0], sementeryo: [110, -138, 0], tulay: [0, 134, PI], talon: [-168, 136, PI / 2], punso: [22, 12, 0], diwata: [-180, 140, 2.18], talahib: [55, -96, 0], santelmo: [-40, 131, PI], kapitbahay: [0, -18, 0], aswang: [54, 1, PI / 2] };
  const wading = (x, z) => x > 30 && x < 150 && z > 8 && z < 110 && x % 24 > 3;
  return { free, update, spots, wading };
}
