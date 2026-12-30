import { createCharacter, disposeCharacter } from './characters.js';
import { say, hush, coin, gong, heartbeat } from './audio.js';
import { rumble } from './input.js';

const rand = (a, b) => a + Math.random() * (b - a);
export const HOME = { x: -6, z: 40 };
const GOAL = 150, PRICE = 25;
const MIX = [[48, 'tao'], [12, 'tanod'], [13, 'engkanto'], [13, 'multo'], [14, 'aswang']];
function roll() {
  const forced = new URLSearchParams(location.search).get('who'); // testing: ?who=aswang
  if (forced) return forced;
  let r = Math.random() * 100;
  return MIX.find(([w]) => (r -= w) < 0)?.[1] ?? 'tao';
}
const GREET = [
  ['cust_pabili', 'Pabili nga ng balut.', 'One balut, please.'],
  ['cust_magkano', 'Magkano ang penoy mo, iho?', 'How much is your penoy, young man?'],
  ['cust_mainit', "Isa nga, 'yung mainit pa.", 'One, if it is still warm.'],
];

export function createMarket({ scene, body, world, eggs }) {
  let c = null, due = 0, next = '', money = 0, courage = 1, beat = 0, told = false, guard = 1;
  const near = p => Math.hypot(body.position.x - p.x, body.position.z - p.z);
  const stocked = () => eggs.some(e => e.visible);

  const warm = eggs[0].material, icy = warm.clone(); icy.color.set(0x6f94d0);
  let soldCold = false; // the diwata checks this later
  function take() {
    const egg = eggs.find(e => e.visible);
    if (egg) { egg.visible = false; soldCold ||= egg.material === icy; }
    return !!egg;
  }
  function offend() {
    const egg = eggs.find(e => e.visible); if (egg) egg.visible = false;
    eggs.forEach(e => e.material = icy);
  }

  function spawn(type) {
    for (let i = 0; i < 20; i++) {
      const a = body.rotation.y + rand(-1, 1) * (0.5 + i * 0.13), x = body.position.x - Math.sin(a) * 17, z = body.position.z - Math.cos(a) * 17;
      if (!world.free(x, z)) continue;
      const model = createCharacter(type); model.position.set(x, 0, z); scene.add(model);
      c = { type, model, state: 'come', t: 0, pitch: rand(0.8, 1.2) };
      return;
    }
  }
  const remove = () => { disposeCharacter(c.model); c = null; };
  function walk(speed, dt) { // negative speed walks away
    const p = c.model.position, dx = body.position.x - p.x, dz = body.position.z - p.z, s = speed * dt / (Math.hypot(dx, dz) || 1);
    if (world.free(p.x + dx * s, p.z)) p.x += dx * s;
    if (world.free(p.x, p.z + dz * s)) p.z += dz * s;
    c.model.rotation.y = Math.atan2(dx, dz) + (speed < 0 ? Math.PI : 0);
    p.y = Math.abs(Math.sin(c.t * 5)) * 0.03;
  }
  const leave = () => { c.state = 'leave'; c.t = 0; };
  const chase = () => { c.state = 'chase'; c.t = 0; gong(); rumble(0.8, 400); };

  function sell() {
    if (!stocked()) return say('isko_ubos', 'Ubos na po.', 'The basket is empty.');
    take();
    if (c.type === 'tao') { money += PRICE; coin(); say('cust_salamat', 'Salamat, Isko!', `Thanks, Isko! (+₱${PRICE}, ₱${money} now)`, { pitch: c.pitch }); leave(); }
    else if (c.type === 'tanod') { say('tanod_bukas', 'Bukas na ang bayad, ha?', "I'll pay tomorrow, okay?", { pitch: 0.7 }); leave(); }
    else if (c.type === 'engkanto') { money += 50; courage = 1; coin(); say('engkanto_mabait', 'Mabait kang bata.', 'You are a kind child. (A heavy coin, +₱50. Your flame burns bright.)', { pitch: 1.4, rate: 0.85 }); leave(); }
    else if (c.type === 'multo') { say('multo_salamat', 'Salamat...', 'The coins in your palm are dry leaves.', { pitch: 0.7, rate: 0.6 }); leave(); }
    else { say('aswang_sariwa', 'Mas gusto ko ang sariwa.', 'I like my food fresher.', { pitch: 0.4, rate: 0.8 }); chase(); }
    if (money >= GOAL && !told) { told = true; setTimeout(() => say('isko_sapat', "Sapat na 'to sa gamot ni Nanay.", 'Enough for the medicine. Head home.'), 4000); }
  }
  function refuse() {
    if (c.type === 'engkanto') { say('engkanto_bastos', 'Binabastos mo ba ako?', 'Are you insulting me?', { pitch: 1.4 }); chase(); return; }
    if (c.type === 'multo') say('multo_gutom', 'Gutom na gutom ako...', 'I am so hungry...', { pitch: 0.7, rate: 0.6 });
    else if (c.type === 'aswang') say('aswang_susunod', 'Sige... sa susunod.', 'Fine... next time.', { pitch: 0.5, rate: 0.75 });
    else say('cust_sungit', 'Ang sungit mo naman!', 'How rude!', { pitch: c.pitch });
    leave();
  }
  const caught = () => { remove(); hurt(0.4); };
  function hurt(amount) {
    courage -= amount * guard; gong(); rumble(1, 700);
    if (courage > 0) return say('isko_takot', 'Diyos ko...', 'It is gone, but your flame is weak.');
    courage = 1; money = Math.floor(money / 2); body.position.set(0, 0, 46);
    say('nanay_nangyari', "Anak! Ano'ng nangyari sa 'yo?", 'You woke at home with half your money gone.', { pitch: 1.1 });
  }

  return {
    goal: GOAL, hurt, take, offend,
    bless() { courage = 1; },
    charm() { guard = 0.5; },
    restock() { eggs.forEach(e => { e.visible = true; e.material = warm; }); },
    get soldCold() { return soldCold; },
    pay(amount) { money += amount; coin(); },
    get money() { return money; }, get courage() { return courage; }, get customer() { return c; },
    update(dt, pressed) {
      if (c?.state !== 'chase') courage = Math.min(1, courage + dt * 0.02);
      if (pressed.has('call') && !c && !due) {
        if (!stocked()) say('isko_wala', 'Wala na akong balut.', 'No eggs left. Get more at home.');
        else {
          say('isko_call', 'Baluuut! Penoy!', 'Balut! Penoy!', { rate: 0.6 });
          next = roll(); due = rand(2, 4);
          if (next !== 'tao' && next !== 'tanod') hush(9); // the night goes quiet first
        }
      }
      if (due && (due -= dt) <= 0) { due = 0; spawn(next); }
      if (pressed.has('talk') && c?.state !== 'wait' && near(HOME) < 5) {
        eggs.forEach(e => { e.visible = true; e.material = warm; });
        say('nanay_balut', 'Heto ang bagong balut, anak.', 'Here are fresh balut, child.', { pitch: 1.1, rate: 0.85 });
      }
      if (!c) return;
      c.t += dt;
      const d = near(c.model.position);
      if (c.state === 'come') {
        walk(1.6, dt);
        if (d < 2.2) { c.state = 'wait'; say(...GREET[Math.random() * GREET.length | 0], { pitch: c.pitch }); }
        else if (c.t > 22 || d > 35) remove();
      } else if (c.state === 'wait') {
        c.model.rotation.y = Math.atan2(body.position.x - c.model.position.x, body.position.z - c.model.position.z);
        if (pressed.has('talk')) sell();
        else if (pressed.has('back')) refuse();
        else if (d > 6) { c.state = 'come'; c.t = 0; }
      } else if (c.state === 'leave') {
        if (c.type !== 'multo') walk(-1.3, dt);
        if (c.t > (c.type === 'multo' ? 1.5 : 6)) remove();
      } else {
        walk(4, dt);
        if ((beat -= dt) <= 0) { beat = 0.6; heartbeat(); rumble(0.35, 120); }
        if (d < 1.1) caught();
        else if (d > 28 || c.t > 20) { remove(); say('isko_layo', 'Nakalayo rin...', 'You got away.'); }
      }
    },
  };
}
