import * as THREE from 'three';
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

export function buildWorld(scene) {
  scene.background = new THREE.Color(0x0b1428);
  scene.fog = new THREE.FogExp2(0x0b1428, 0.045);
  scene.add(new THREE.HemisphereLight(0x5575b0, 0x0a0c10, 1));
  const moon = new THREE.DirectionalLight(0x9bbcff, 0.8); moon.position.set(-20, 30, -10); scene.add(moon);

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
  const dirt = speckle('#5a4a3a', '#43362a', '#74614e');
  [[0, -112, 0, 168], [-150, 0, 150, 0], [-150, -95, 110, -95], [-150, -165, -150, -95], [110, -147, 110, -95], [-172, 136, 0, 136]]
    .forEach(([x1, z1, x2, z2], i) => {
      const w = x2 - x1 + 4, d = z2 - z1 + 4;
      flat(w, d, mat(0xffffff, { map: tile(dirt, w / 5, d / 5), roughnessMap: tile(wet, w / 8, d / 8) }), (x1 + x2) / 2, 0.02 + i * 0.002, (z1 + z2) / 2);
    });

  // barrio street; the last house is Isko's
  const houses = Array.from({ length: 10 }, (_, i) => { const s = i % 2 ? 1 : -1; return [s * rand(8, 9), s, -42 + (i >> 1) * 16 + rand(0, 3)]; });
  houses.push([-9, -1, 40]);
  houses.forEach(([x, , z]) => block(x, z, 2, 2.5));
  many(new THREE.BoxGeometry(4, 3, 5), mat(0x77604a), houses.map(([x, , z]) => [x, 1.5, z]));
  many(new THREE.ConeGeometry(3.9, 1.8, 4).rotateY(PI / 4), mat(0x4b3a33), houses.map(([x, , z]) => [x, 3.9, z]));
  const capiz = paint(64, 64, g => {
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e8c887';
    for (let a = 4; a < 64; a += 15) for (let b = 4; b < 64; b += 15) g.fillRect(a, b, 12, 12);
  });
  const lit = mat(0xffffff, { map: capiz, emissive: 0xffb45a, emissiveMap: capiz, emissiveIntensity: 0.6 });
  many(new THREE.PlaneGeometry(1.4, 1.1), lit, houses.map(([x, s, z]) => [x - s * 2.01, 1.6, z, -s * PI / 2]), false);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 0.18 : 0.45; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  many(new THREE.ShapeGeometry(star), mat(0x331a08, { emissive: 0xff9a3c, side: THREE.DoubleSide }), houses.map(([x, s, z]) => [x - s * 2.4, 2.7, z + 1.6]), false);
  sign('Bahay ni Isko', -6.95, 2.5, 40, PI / 2);

  // tindahan
  box(4, 3, 4, 0x3f6a6a, 10, 1.5, 38); block(10, 38, 2);
  mesh(new THREE.PlaneGeometry(2.4, 1.1), lit, 7.98, 1.4, 38, -PI / 2);
  box(1.2, 0.1, 4.4, 0x7a2a20, 7.5, 2.4, 38);
  sign('Bawal utang', 6.85, 2.85, 38, -PI / 2);

  // kapilya with bell tower
  box(12, 7, 18, 0x9a968a, 0, 3.5, -124); block(0, -124, 6, 9);
  mesh(new THREE.ConeGeometry(1, 4, 4).rotateY(PI / 4), mat(0x4a2a24), 0, 9, -124).scale.set(9, 1, 13);
  box(4, 13, 4, 0x8c887c, -8.2, 6.5, -117); block(-8.2, -117, 2);
  box(0.2, 1.8, 0.2, 0xd8d0b8, -8.2, 13.9, -117); box(1, 0.2, 0.2, 0xd8d0b8, -8.2, 14.2, -117);
  mesh(new THREE.PlaneGeometry(2.4, 3.6), mat(0x2a1608, { emissive: 0xff9a3c, emissiveIntensity: 0.35 }), 0, 1.8, -114.98);
  sign('Kapilya', 0, 4.4, -114.9, 0, 4);

  // barangay hall
  box(10, 4, 8, 0xb0a894, 18, 2, -74); box(11, 0.4, 9, 0x5a2a22, 18, 4.2, -74); block(18, -74, 5, 4);
  mesh(new THREE.PlaneGeometry(3, 1.6), lit, 12.98, 1.8, -74, -PI / 2);
  sign('Barangay Hall ng Malihim', 12.9, 3.4, -74, -PI / 2, 6);

  // palayan: flooded paddies with dikes
  const rice = [];
  for (let x = 30; x < 150; x += 1.6) for (let z = 8; z < 110; z += 1.6) if (x % 24 > 3) rice.push([x + rand(-0.2, 0.2), 0.35, z + rand(-0.2, 0.2), R() * 6]);
  many(new THREE.ConeGeometry(0.28, 0.7, 5, 1, true).rotateX(PI), mat(0x6f8a3a, { side: THREE.DoubleSide }), rice, false);
  flat(120, 102, mat(0x0d1a20, { roughness: 0.12, metalness: 0.6 }), 90, 0.015, 59);

  // kawayanan
  const bamboo = scatter(1600, -180, -60, -60, 60, 4.5, (x, z) => Math.abs(z) > 3);
  bamboo.forEach(p => p[4] = rand(-0.1, 0.1));
  many(new THREE.CylinderGeometry(0.07, 0.1, 9, 5, 1, true), mat(0x3f5a35), bamboo);

  // banana grove behind Isko's house
  const banana = scatter(50, -32, -15, 26, 56, 1.2);
  many(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 6), mat(0x4d5b2a), banana);
  many(new THREE.PlaneGeometry(2, 0.7).rotateX(-PI / 2).translate(1, 0, 0), mat(0x2f6b32, { side: THREE.DoubleSide }),
    banana.flatMap(([x, y, z, ry, , s]) => [0, 1, 2, 3, 4, 5].map(k => [x, y * 2, z, ry + k * 1.05, rand(0.1, 0.7), s])));

  // loose trees, kept off paths and landmarks
  const keepOut = [[-36, 24, -140, 64], [28, 152, 4, 112], [-182, -58, -62, 62], [85, 135, -186, -140], [-80, -40, -150, -110], [-170, -130, -190, -150], [-215, -164, 125, 175], [-250, 250, 130, 165]];
  const trees = scatter(500, -240, 240, -240, 240, 2, (x, z) =>
    !keepOut.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) && Math.abs(x) > 5 && Math.abs(z) > 5 && Math.abs(z + 95) > 5 && !(z < -95 && (Math.abs(x + 150) < 5 || Math.abs(x - 110) < 5)));
  many(new THREE.CylinderGeometry(0.2, 0.32, 4, 6), mat(0x3a2c20), trees);
  many(new THREE.IcosahedronGeometry(2, 0), mat(0x1e3a2a, { flatShading: true }), trees.map(([x, y, z, ry, , s]) => [x, y * 2.5, z, ry, 0, s]));
  trees.forEach(([x, , z]) => block(x, z, 0.3));

  // giant acacia
  mesh(new THREE.CylinderGeometry(1.4, 2.2, 9, 9), mat(0x3b2d22), -60, 4.5, -130); block(-60, -130, 2);
  many(new THREE.IcosahedronGeometry(5, 1).scale(1.3, 0.45, 1.3), mat(0x1f3b26, { flatShading: true }),
    [...Array.from({ length: 8 }, (_, i) => [-60 + Math.cos(i) * 8, 10 + rand(0, 2), -130 + Math.sin(i) * 8]), [-60, 12, -130]]);

  // balete: a knot of roots and hanging vines
  const bark = mat(0x4a4036);
  many(new THREE.CylinderGeometry(0.2, 0.45, 9, 6), bark, Array.from({ length: 16 }, (_, i) => [-150 + Math.cos(i) * rand(0.4, 1.8), 4.4, -170 + Math.sin(i) * rand(0.4, 1.8), i, rand(-0.2, 0.2)]));
  many(new THREE.CylinderGeometry(0.02, 0.02, 4, 3), bark, Array.from({ length: 90 }, () => [-150 + rand(-7, 7), 6.5, -170 + rand(-7, 7)]), false);
  many(new THREE.IcosahedronGeometry(4, 1).scale(1.4, 0.7, 1.4), mat(0x14261c, { flatShading: true }), [[-150, 11, -170], [-155, 10, -166], [-145, 10, -173]]);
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
  const update = dt => { streak.offset.y += dt * 0.7; };
  // [x, z, facing]
  const spots = { bahay: [0, 46, 0], tindahan: [2, 38, -PI / 2], kapilya: [0, -100, 0], barangay: [6, -74, -PI / 2], palayan: [60, 2, PI], kawayanan: [-70, 0, PI / 2],
    akasya: [-60, -108, 0], balete: [-150, -152, 0], sementeryo: [110, -138, 0], tulay: [0, 134, PI], talon: [-168, 136, PI / 2], punso: [22, 12, 0], diwata: [-180, 140, 2.18], talahib: [55, -96, 0], santelmo: [-40, 131, PI], kapitbahay: [0, -18, 0], aswang: [54, 1, PI / 2] };
  return { free, update, spots };
}
