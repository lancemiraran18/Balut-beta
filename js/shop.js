import * as THREE from 'three';
import { icons } from './icons.js';

const GOODS = [
  ['bike', 'Bisikleta', 'ride with {bike}', 100],
  ['salt', 'Asin', '5 more throws', 10],
  ['oil', 'Gaas', 'brighter lamp', 30],
  ['agimat', 'Agimat', 'you are hurt half as much', 80],
  ['eggs', 'Balut', 'refill the basket', 20],
];

export function createShop({ body, market, creatures }) {
  const panel = document.body.appendChild(document.createElement('div'));
  panel.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%) rotate(-1deg);width:min(420px,86vw);padding:14px 20px;background:#b9915c;color:#2b1a0c;box-shadow:0 10px 0 #0008;z-index:2;display:none';
  // bicycle seen from the saddle
  const bike = new THREE.Group(); body.add(bike); bike.visible = false;
  const mat = (color, metalness) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.4 });
  const red = mat(0x8c1f16, 0.6), black = mat(0x17171b, 0.1), up = new THREE.Vector3(0, 1, 0);
  const tube = (a, b, r, m) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 8), m);
    o.position.copy(va).lerp(vb, 0.5); o.quaternion.setFromUnitVectors(up, vb.sub(va).normalize()); bike.add(o);
  };
  tube([-0.27, 1, -0.5], [0.27, 1, -0.5], 0.014, red);
  for (const s of [-1, 1]) { tube([s * 0.27, 1, -0.5], [s * 0.27, 0.99, -0.39], 0.019, black); tube([s * 0.05, 0.34, -0.85], [0, 0.85, -0.62], 0.015, red); }
  tube([0, 0.85, -0.62], [0, 1, -0.5], 0.018, red); tube([0, 0.82, -0.62], [0, 0.55, 0.15], 0.018, red); tube([0, 0.85, -0.62], [0, 0.85, 0.15], 0.016, red);
  const wheel = new THREE.Group(); wheel.position.set(0, 0.34, -0.85);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.028, 8, 32).rotateY(Math.PI / 2), black));
  for (let i = 0; i < 8; i++) { const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.64, 4), red); spoke.rotation.x = i * Math.PI / 8; wheel.add(spoke); }
  const rear = wheel.clone(); rear.position.z = 0.35; bike.add(wheel, rear);

  let open = false, riding = false, pick = 0;
  const owned = {}, last = body.position.clone();
  const draw = () => {
    panel.innerHTML = icons(`<p style="margin:0 0 8px">Tindahan. Your money: ₱${market.money}</p>` + GOODS.map(([id, name, what, price], i) =>
      `<p style="margin:3px 0;padding:4px 8px;${i === pick ? 'background:#8c1f16;color:#ffe9bd' : ''}">${i + 1}. ${name} ₱${price} <small>${owned[id] ? 'owned' : what}</small></p>`).join('') +
      '<p style="margin:8px 0 0">Arrows or D-pad choose, {talk} buy, {back} close</p>');
  };
  const show = on => { open = on; panel.style.display = on ? '' : 'none'; if (on) draw(); };
  function buy() {
    const [id, , , price] = GOODS[pick];
    if (owned[id] || market.money < price) return;
    market.pay(-price);
    if (id === 'salt') creatures.refill();
    else if (id === 'eggs') market.restock();
    else { owned[id] = true; if (id === 'agimat') market.charm(); }
    draw();
  }
  return {
    get open() { return open; }, get riding() { return riding; }, get oil() { return owned.oil; },
    update(dt, pressed, input, blocked) {
      const near = Math.hypot(body.position.x - 8, body.position.z - 38) < 4;
      if (!open && near && !market.customer && pressed.has('talk')) show(true);
      else if (open) {
        const digit = GOODS.findIndex((g, i) => pressed.has(`item${i + 1}`));
        const turn = pressed.has('down') || pressed.has('next') ? 1 : pressed.has('up') || pressed.has('prev') ? GOODS.length - 1 : 0;
        if (digit >= 0 || turn) { pick = digit >= 0 ? digit : (pick + turn) % GOODS.length; draw(); }
        if (pressed.has('talk')) buy();
        if (pressed.has('back') || !near) show(false);
        input.moveX = input.moveY = 0;
      }
      if (pressed.has('bike') && owned.bike) riding = !riding;
      if (blocked) riding = false;
      bike.visible = riding;
      const moved = Math.hypot(body.position.x - last.x, body.position.z - last.z); last.copy(body.position);
      wheel.rotation.x -= moved / 0.34; rear.rotation.x = wheel.rotation.x;
    },
  };
}
