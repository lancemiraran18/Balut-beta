import * as THREE from 'three';
import { face } from './faces.js';
import { say, hush, tiktik, screech, swish } from './audio.js';
import { rumble } from './input.js';
import { HOME } from './market.js';

import { sculpt, strands } from './sculpt.js';
const rand = (a, b) => a + Math.random() * (b - a);
const test = new URLSearchParams(location.search).get('creature') === 'manananggal';
export const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
export function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}

// the AM radio drama teaches each rule, one episode per listen
let episode = 0;
const RADIO = [
  ['radio_manananggal', 'Radyo: Kapag humina ang tik-tik, nariyan na ang manananggal! Asin at bawang ang pantaboy!', 'Radio drama: When the tik-tik grows faint, the manananggal is here. Salt and garlic drive her off!'],
  ['radio_tikbalang', 'Radyo: Paikot-ikot ka ba sa kawayanan? Baligtarin mo ang damit mo! Tikbalang iyan!', 'Radio drama: Going in circles in the bamboo? Turn your shirt inside out! That is a tikbalang!'],
  ['radio_buhok', 'Radyo: Bunutin mo ang tatlong gintong buhok niya, at pasasakayin ka niya!', 'Radio drama: Pluck his three golden hairs and he will let you ride him!'],
  ['radio_kapre', 'Radyo: Amoy tabako sa akasya? Magsabi muna ng tabi-tabi po bago magbenta. Galante ang kapre sa magalang!', 'Radio drama: Cigar smoke in the acacia? Say tabi-tabi po before you sell. The kapre is generous to the polite!'],
  ['radio_punso', 'Radyo: May punso sa daan? Magsabi ng tabi-tabi po, kundi lalamig ang itlog mo!', 'Radio drama: An anthill on the way? Say tabi-tabi po, or your eggs go cold!'],
  ['radio_diwata', 'Radyo: May diwata sa talon. Binabasbasan niya ang tapat. Huwag ibenta ang malamig na itlog na parang mainit!', 'Radio drama: A diwata lives at the falls. She blesses the honest. Never sell a cold egg as warm!'],
  ['radio_tiyanak', 'Radyo: May umiiyak na sanggol sa talahib? Huwag mong pupulutin! Tiyanak iyan!', 'Radio drama: A baby crying in the tall grass? Do not pick it up! That is a tiyanak!'],
  ['radio_puti', 'Radyo: May babaeng nakaputi sa tulay? Kung ihahatid mo siya, huwag na huwag kang lilingon!', 'Radio drama: A lady in white at the bridge? If you walk her across, never ever look back!'],
  ['radio_santelmo', 'Radyo: May bolang apoy na nag-aaya sa tabing-ilog? Huwag mong sundan! Santelmo iyan, lulunurin ka!', 'Radio drama: A friendly fireball by the river? Do not follow it! That is a santelmo, and it will drown you!'],
  ['radio_aswang', 'Radyo: Ang aswang ay puwedeng magmukhang kapitbahay mo! Tingnan mo ang mata: kung baligtad ka, lumayo ka!', 'Radio drama: An aswang can look like your neighbor! Look at the eyes: if you are upside down, get away!'],
];
// Each creature is built here. To use a .glb later, return its scene from its builder.
export const BUILD = {
  manananggal() {
    const g = new THREE.Group(), C = 0x3a2630, S = 0x8a7a6a, B = 0x0a0808, D = 0x4a0d10;
    const parts = [[[0, -0.2, 0], [0, 0.02, 0], 0.11, 0.12, C], [[0, 0.04, 0], [0, 0.23, 0], 0.12, 0.16, C], [[-0.2, 0.25, 0], [0.2, 0.25, 0], 0.065, 0.065, C],
      [[0, 0.3, 0], [0, 0.42, 0.02], 0.045, 0.045, S], [[0, 0.47, 0.02], [0, 0.5, 0.02], 0.12, 0.13, S], [[0, 0.41, 0.07], [0, 0.4, 0.09], 0.06, 0.035, S],
      [[0, 0.5, 0.14], [0, 0.46, 0.17], 0.018, 0.015, S], [[-0.07, 0.535, 0.12], [0.07, 0.535, 0.12], 0.025, 0.025, S], [[-0.035, 0.425, 0.135], [0.035, 0.425, 0.135], 0.012, 0.012, B], [[0, 0.53, -0.04], [0, 0.53, -0.04], 0.135, 0.135, B]];
    for (let i = 0; i < 9; i++) { const x = Math.cos(i * 0.7) * 0.08, z = Math.sin(i * 0.7) * 0.07; parts.push([[x, -0.2, z], [x * 1.5, -rand(0.34, 0.55), z * 1.5], 0.04, 0.008, D]); }
    for (const s of [-1, 1]) {
      parts.push([[s * 0.21, 0.24, 0], [s * 0.3, 0.02, 0.14], 0.05, 0.03, S], [[s * 0.3, 0.02, 0.14], [s * 0.24, 0.06, 0.48], 0.032, 0.022, S]);
      for (const i of [-1, 0, 1]) parts.push([[s * 0.24, 0.06, 0.48], [s * 0.24 + i * 0.05, 0.01, 0.65], 0.016, 0.007, 0x2a1a14]);
    }
    g.add(sculpt('manananggal', parts, { cell: 0.016, blend: 0.035 }), strands(170, [0, 0.6, -0.02], 0.1, 0.85, B, { from: 1.4, to: 4.9, curl: 0.14 }));
    const eye = new THREE.MeshBasicMaterial({ color: 0xc0141c });
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.017, 8, 6), eye, s * 0.048, 0.5, 0.142);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.05); shape.lineTo(0.55, 0.58); shape.lineTo(1.75, 0.75);
    for (const c of [[1.4, 0.4, 1.55, 0.05], [1.15, 0.05, 1.05, -0.35], [0.75, -0.15, 0.55, -0.45], [0.3, -0.15, 0, -0.25]]) shape.quadraticCurveTo(...c);
    const membrane = new THREE.ShapeGeometry(shape), leather = mat(0x2a1218, { side: THREE.DoubleSide, emissive: 0x0c0508 }), bone = mat(0x4a3430);
    const bones = [[1.75, 0.75], [1.55, 0.05], [1.05, -0.35], [0.55, -0.45]].map(([x, y]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.55, 0.58], [x, y]].map(([a, b]) => new THREE.Vector3(a, b, 0))), 16, 0.016, 5));
    const wings = [-1, 1].map(s => {
      const pivot = new THREE.Group(); pivot.position.set(s * 0.15, 0.15, -0.14); pivot.scale.x = s; g.add(pivot);
      add(pivot, membrane, leather); bones.forEach(b => add(pivot, b, bone)); return pivot;
    });
    g.userData.flap = t => wings.forEach((p, i) => p.rotation.z = (i ? 1 : -1) * Math.sin(t * 9) * 0.55);
    g.scale.setScalar(1.2);
    return face(g, /^manananggal/, [0.422, 0.148, 0.03], [0.048, 0.5, 0.158], 0x8a7a6a, 'Manananggal', 24);
  },
};
export const createCreature = name => BUILD[name]();

function item(color) {
  const material = mat(color), m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10).scale(1, 0.85, 1), material);
  add(m, new THREE.ConeGeometry(0.018, 0.04, 8), material, 0, 0.05);
  m.position.set(0.08, -0.24, -0.45); return m;
}

export function createCreatures({ scene, body, camera, market, bag }) {
  let m = null, due = test ? 5 : rand(60, 120), hushed = false, t = 0, held = 0, salt = 5, cloud = null, heard = false;
  const hands = [item(0xcdb68a), item(0xe9e0e4), item(0xd9a520)]; hands.forEach(h => camera.add(h)); // salt pouch, garlic
  const near = p => Math.hypot(body.position.x - p.x, body.position.z - p.z);
  const head = () => body.position.clone().setY(1.5);

  function remove() {
    scene.remove(m.model); m.model.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    m = null; due = test ? 15 : rand(60, 120); hushed = false;
  }
  function flee(line, english) { m.state = 'flee'; m.t = 0; screech(); say(line, ...english); }
  function throwSalt() {
    salt--; swish(); rumble(0.3, 80);
    const origin = camera.getWorldPosition(new THREE.Vector3()), dir = camera.getWorldDirection(new THREE.Vector3());
    const pos = new Float32Array(240), vel = [];
    for (let i = 0; i < 80; i++) {
      origin.toArray(pos, i * 3);
      vel.push(dir.clone().multiplyScalar(rand(9, 13)).add(new THREE.Vector3(rand(-1.5, 1.5), rand(-0.5, 2), rand(-1.5, 1.5))));
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xf2efe6, size: 0.05 }));
    points.frustumCulled = false; scene.add(points);
    cloud = { points, vel, dir, center: origin.clone(), life: 0.8 };
  }
  function moveCloud(dt) {
    cloud.life -= dt;
    const p = cloud.points.geometry.attributes.position;
    cloud.vel.forEach((v, i) => { v.y -= 6 * dt; p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt); });
    p.needsUpdate = true;
    cloud.center.addScaledVector(cloud.dir, 11 * dt);
    if (m && m.state !== 'flee' && cloud.center.distanceTo(m.model.position) < 2) flee('isko_asin', ['Tamaan ka ng asin!', 'Take that salt!']);
    if (cloud.life > 0) return;
    scene.remove(cloud.points); cloud.points.geometry.dispose(); cloud.points.material.dispose(); cloud = null;
  }
  function hunt(dt) {
    const model = m.model, garlic = held === 1;
    m.t += dt;
    if (m.state === 'circle') {
      m.angle += dt * 0.35;
      m.radius = Math.max(garlic ? 7 : 6, m.radius - dt * 2.2);
      model.position.set(body.position.x + Math.sin(m.angle) * m.radius, 2 + m.radius * 0.15, body.position.z + Math.cos(m.angle) * m.radius);
      if (garlic && m.radius <= 7.5 && (m.warded += dt) > 6) flee('isko_bawang', ['Ayaw niya ng bawang!', "She can't stand the garlic!"]);
      else if (!garlic && m.radius <= 6) m.state = 'swoop';
    } else if (m.state === 'swoop') {
      const to = head().sub(model.position), d = to.length();
      model.position.addScaledVector(to.normalize(), Math.min(d, 5 * dt));
      if (garlic) { m.state = 'circle'; m.radius = Math.max(near(model.position), 3); m.angle = Math.atan2(model.position.x - body.position.x, model.position.z - body.position.z); }
      else if (d < 1.2) { remove(); market.hurt(0.5); return; }
    } else {
      model.position.y += 5 * dt;
      model.position.add(model.position.clone().sub(body.position).setY(0).normalize().multiplyScalar(12 * dt));
      if (m.t > 3) remove();
      if (m) model.userData.flap(t * 1.5);
      return;
    }
    model.lookAt(head()); model.userData.flap(t);
    // the rule: her tik-tik is loud when she is far and faint when she is near
    if ((m.beat -= dt) <= 0) {
      m.beat = 0.9;
      const loud = THREE.MathUtils.clamp((near(model.position) - 4) / 34 * 0.5, 0.02, 0.5);
      tiktik(model.position.x - body.position.x, model.position.z - body.position.z, loud);
    }
  }

  return {
    get held() { return held; },
    refill() { salt += 5; },
    get label() { return [`Holding salt (${salt}).`, 'Holding garlic.', 'Holding the golden hairs: {use} to ride'][held]; },
    update(dt, pressed) {
      t += dt;
      if (pressed.has('item1')) held = 0;
      if (pressed.has('item2')) held = 1;
      if (pressed.has('item3') && bag.hairs >= 3) held = 2;
      if (['prev', 'next', 'up', 'down'].some(k => pressed.has(k))) held = (held + 1) % (bag.hairs >= 3 ? 3 : 2);
      hands.forEach((h, i) => h.visible = i === held);
      if (pressed.has('talk') && near(HOME) < 5) salt = 5;
      if (pressed.has('use') && held === 0 && salt > 0 && !cloud) throwSalt();
      if (cloud) moveCloud(dt);
      // the AM radio at the sari-sari store teaches the rule
      if (!market.customer && near({ x: 7, z: 38 }) < 6 && (!heard || pressed.has('talk'))) {
        heard = true;
        say(...RADIO[episode++ % RADIO.length], { pitch: 0.8 });
      }
      if (m) return hunt(dt);
      if (bag.calm || (!test && near(HOME) < 12)) return; // home is safe
      if (pressed.has('call') && due > 10 && Math.random() < 0.15) due = rand(6, 10); // calls attract things
      due -= dt;
      if (due < 4 && !hushed) { hushed = true; hush(10); }
      if (due <= 0) {
        const model = createCreature('manananggal'); scene.add(model);
        m = { model, state: 'circle', t: 0, angle: rand(0, 6.28), radius: 38, beat: 0, warded: 0 };
        hunt(0);
      }
    },
  };
}
