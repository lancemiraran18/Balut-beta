import * as THREE from 'three';
import { say, gong, stinger, screech, crack, swish, howl } from './audio.js';
import { icons } from './icons.js';
import { createCharacter, disposeCharacter } from './characters.js';
import { HOME } from './market.js';

const HOUR = 90; // seconds of play per hour; the night starts at midnight
const NIGHT = ['Unang gabi', 'Ikalawang gabi', 'Ikatlong gabi'];
const HOUSE = { x: -10, z: 40 }, LEGS = { x: -22, z: 40 }, FALLS = { x: -190, z: 150 };
const NANAY = { pitch: 1.1, rate: 0.85 }, DIWATA = { pitch: 1.3, rate: 0.8 };
const EAT = [
  ['nanay_kain', 'Kumain ka muna ng isa, anak.', 'Eat one first, child. ({talk} crack the shell)'],
  ['isko_higop', 'Sabaw muna.', 'The soup first. ({talk} sip)'],
  ['isko_timpla', 'Konting asin.', 'A little salt. ({talk} add salt)'],
  ['isko_kain', 'Mainit pa.', 'Still warm. ({talk} eat)'],
];
const END = [
  ['Hati', 'Buhay ka. Pero gabi-gabi, hati ka.', 'You live. But every night, you split in two.'],
  ['Malaya', 'Malaya ka na.', 'You are free.'],
  ['Pahinga', 'Tapos na ang sumpa. Magpahinga ka na, Nanay.', 'The curse ends. Nanay rests.'],
];

export function createStory({ scene, body, camera, market, cinema, hands, world, bag }) {
  const black = document.body.appendChild(document.createElement('div'));
  black.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;display:none';
  const panel = document.body.appendChild(document.createElement('div'));
  panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-1deg);width:min(460px,86vw);padding:16px 22px;background:#b9915c;color:#2b1a0c;box-shadow:0 10px 0 #0008;z-index:2;display:none';

  // her legs, left standing in the banana grove
  const legs = new THREE.Group(); legs.position.set(LEGS.x, 0, LEGS.z); legs.visible = false; scene.add(legs);
  const part = (geo, color, x, y, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9 })); m.position.set(x, y, z); m.castShadow = true; legs.add(m); };
  for (const s of [-1, 1]) {
    part(new THREE.CapsuleGeometry(0.08, 0.7, 4, 10), 0x26262b, s * 0.11, 0.48);
    part(new THREE.BoxGeometry(0.12, 0.07, 0.25), 0xa46e48, s * 0.11, 0.04, 0.05);
  }
  part(new THREE.CylinderGeometry(0.18, 0.2, 0.2, 14), 0x26262b, 0, 0.95);
  part(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 14), 0x45080c, 0, 1.06);

  const board = document.body.appendChild(document.createElement('div'));
  board.style.cssText = 'position:fixed;top:8px;right:8px;max-width:min(250px,42vw);padding:8px 14px;background:#0a1226d9;border-bottom:4px solid #b9915c;font-size:18px;text-align:right;pointer-events:none';
  let shown = '';
  let t = 0, night = +new URLSearchParams(location.search).get('night') || 1, bells = 0, out = 0, titled = 0, phase = '', step = 0, wait = 0, bark = 0, tanod = null, alt = 0, sun = 0, water = false, pick = 0, over = false;
  const queue = [], seen = new Set();
  const once = key => !seen.has(key) && !!seen.add(key);
  const then = (seconds, fn = () => {}) => queue.push([seconds, fn]); // run fn, then wait
  const dist = a => Math.hypot(body.position.x - a.x, body.position.z - a.z);
  const tutor = () => say(...EAT[step - 1], step === 1 ? NANAY : undefined);
  const blessed = () => market.kapreBlessed && market.duwendeBlessed && bag.diwataBlessing;

  function reflection() {
    const c = document.body.appendChild(document.createElement('canvas')); c.width = 640; c.height = 480;
    c.style.cssText = 'position:fixed;inset:0;margin:auto;max-width:94vw;max-height:80vh;border:6px solid #3a2716;opacity:0;transition:opacity 2.5s';
    const g = c.getContext('2d'), fill = (color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); };
    const line = (color, w, x1, y1, x2, y2) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    fill('#0c1b2b', () => g.rect(0, 0, 640, 480));
    fill('#cfe0ff33', () => g.arc(500, 90, 44, 0, 7));
    fill('#03050a', () => g.ellipse(320, 118, 44, 56, 0, 0, 7));
    fill('#03050a', () => { g.moveTo(250, 182); g.lineTo(390, 182); g.lineTo(370, 300); for (let i = 0; i < 9; i++) g.lineTo(364 - i * 12, i % 2 ? 292 : 326); g.lineTo(270, 300); });
    for (const s of [-1, 1]) line('#03050a', 24, 320 + s * 62, 192, 320 + s * 100, 318);
    for (let i = 0; i < 7; i++) line('#5a0b10', 5, 278 + i * 14, 304, 278 + i * 14, 326 + (i * 37) % 40);
    for (const x of [304, 336]) fill('#c0141c', () => g.arc(x, 112, 4, 0, 7));
    g.strokeStyle = '#7fa3cc44'; g.lineWidth = 2;
    for (let y = 190; y < 470; y += 22) { g.beginPath(); g.ellipse(320, y, 60 + y * 0.5, 5, 0, 0, 7); g.stroke(); }
    setTimeout(() => c.style.opacity = 1, 50);
    return c;
  }
  function draw() {
    panel.style.display = '';
    panel.innerHTML = [['Itago', 'Keep it'], ['Ibenta', 'Sell it to a stranger'], ['Basagin', 'Break it']].map(([a, b], i) =>
      `<p style="margin:6px 0;padding:6px 10px;${i === pick ? 'background:#8c1f16;color:#ffe9bd' : ''}">${i + 1}. ${a} <small>(${b}${i === 2 && !blessed() ? '; needs the blessings of the kapre, duwende and diwata' : ''})</small></p>`).join('') + icons('<p style="margin:8px 0 0">{talk} choose</p>');
  }
  function salt() {
    phase = 'won'; bag.calm = true; screech(); gong(); cinema.show('Nagtagumpay ka', null, 3.5);
    say('isko_panalo', 'Tapos na. Ligtas na ang Malihim.', 'It is done. Malihim is safe. Go home.');
  }
  function locked() {
    phase = 'reveal'; stinger(); say('isko_sarado', 'Bakit hindi ako makapasok?', 'Why can I not get in?');
    then(5);
    then(0, () => say('diwata_tubig', 'Tumingin ka sa tubig.', 'Look into the water. (Find water and look down.)', DIWATA));
  }
  function flashback() {
    phase = 'memory'; const mirror = reflection(); stinger();
    say('isko_paa', 'Wala akong paa. Akin ang mga paang inasinan ko.', 'I have no legs. The ones I salted are mine.');
    then(8);
    then(7, () => {
      mirror.remove(); hands.hold(true, true); scene.fog.density = 0.3; cinema.show('Ang unang itlog', null, 4); crack();
      say('isko_sisiw', 'Ang itlog na kinain ko... may itim na sisiw.', 'The egg I ate had a black chick inside.');
    });
    then(9, () => say('nanay_sumpa', "Ako ang manananggal. Hindi ako mamamatay hangga't walang tumatanggap. Itinago ko sa basket, para sa iba.", 'I was the manananggal. I could not die until someone took it. I hid it in your basket, for a stranger.', NANAY));
    then(6, () => say('nanay_hindi', "Hindi para sa 'yo ang itlog na 'yon.", 'That egg was not meant for you.', NANAY));
    then(0, fly);
  }
  function fly() {
    phase = 'fly'; hands.hold(false); water = false; sun = 240; alt = 6; body.position.set(-16, alt, 40); body.rotation.y = 2.13;
    scene.fog.density = 0.016; camera.far = 300; legs.visible = true; cinema.show('Lumipad ka', null, 3);
    say('isko_lipad', 'Tubig sa bukal, bago sumikat ang araw.', 'Fly where you look. Get spring water at the falls ({talk}), then return to your legs before sunrise.');
  }
  function whole() {
    phase = 'choose'; pick = 0; swish(); gong(); body.position.set(LEGS.x, 0, LEGS.z + 2);
    scene.fog.density = 0.033; camera.far = 90; legs.visible = false; hands.hold(true, true); cinema.show('Buo ka na', null, 3);
    say('diwata_itlog', 'Ilalagay ko ang sisiw sa bagong itlog. Ikaw ang bahala.', 'I draw the chick into a new egg. The choice is yours.', DIWATA);
    draw();
  }
  function finish() {
    const [title, tagalog, english] = END[pick];
    phase = 'end'; panel.style.display = 'none'; hands.hold(false); gong(); cinema.show(title, null, 8);
    say(`wakas_${pick}`, tagalog, english);
    then(8);
    if (pick === 1) then(7, () => { stinger(); say('isko_call', 'Baluuut!', '...someone calls under your own window.'); });
    then(0, () => { over = true; say('wakas', 'Wakas.', 'The end. ({talk} play again)'); });
  }

  const story = {
    silent: false, // after 1 AM: no footsteps, no head bob
    get flying() { return phase === 'fly'; },
    get busy() { return !!phase || step > 0; },
    goal() {
      if (phase === 'won') return ['Go home.', HOME];
      if (phase === 'reveal') return ['Find water and look down. The rice paddies are across the street.', { x: 36, z: 40 }];
      if (phase === 'memory') return ['Remember.'];
      if (phase === 'fly') return water ? ['Return to your legs and press {talk}', LEGS] : ['Get spring water at the waterfall: {talk}', FALLS];
      if (phase === 'choose') return ['Choose 1, 2 or 3, then {talk}'];
      if (phase === 'end') return ['The story is over.'];
      if (step) return ['Eat your first balut: {talk}'];
      if (t >= HOUR * 4) return ['The bells. Get home.', HOME];
      if (night === 3) return legs.visible ? ['Find the legs behind your house. Hold salt, then {use}', LEGS] : ['Stay out until 1 AM.'];
      return [`Night ${night}. {call} call, look at faces, {talk} sell. ₱${market.money} of ₱${market.goal}. Be home when the bells ring.`];
    },
    move(dt, input) {
      if (phase === 'memory' || phase === 'choose') input.moveX = input.moveY = 0;
      if (phase !== 'fly') return;
      const clamp = THREE.MathUtils.clamp, v = -input.moveY * (input.run ? 18 : 10) * dt, side = input.moveX * 6 * dt;
      const s = Math.sin(body.rotation.y), c = Math.cos(body.rotation.y), flat = Math.cos(camera.rotation.x) * v;
      alt = clamp(alt + Math.sin(camera.rotation.x) * v, 0.3, 35);
      body.position.set(clamp(body.position.x - s * flat + c * side, -240, 240), alt, clamp(body.position.z - c * flat - s * side, -240, 240));
      input.moveX = input.moveY = 0;
    },
    update(dt, pressed) {
      if (queue.length && (wait -= dt) <= 0) { const [seconds, fn] = queue.shift(); wait = seconds; fn(); }
      if (out && (out -= dt) <= 0) { out = 0; black.style.display = 'none'; }
      const [goal, to] = story.goal();
      let html = icons(goal);
      if (to) {
        const dx = to.x - body.position.x, dz = to.z - body.position.z, turn = Math.atan2(-dx, -dz) - body.rotation.y;
        html += `<br><b style="display:inline-block;transform:rotate(${(-turn).toFixed(1)}rad)">↑</b> ${Math.round(Math.hypot(dx, dz))} m`;
      }
      if (html !== shown) board.innerHTML = shown = html;
      // clues after 1 AM
      const c = market.customer;
      if (story.silent && c?.state === 'wait' && c.type === 'tao') { screech(); say('cust_takot', 'Ay! Sa likod mo!', 'Aaah! Behind you!', { pitch: c.pitch * 1.4 }); c.state = 'leave'; c.t = 0; }
      if (story.silent && (bark -= dt) <= 0) { bark = 7 + Math.random() * 6; howl(); }

      if (!phase) {
        t += dt;
        if (titled !== night && t > 0.2) { titled = night; cinema.show(NIGHT[night - 1], null, 3.5); }
        if (night === 1 && t > 8 && once('eat')) { step = 1; hands.hold(true); tutor(); }
        if (step && pressed.has('talk')) {
          step === 1 ? crack() : swish();
          if (++step <= 4) tutor();
          else { step = 0; hands.hold(false); market.bless(); say('nanay_sige', 'Sige, anak. Magbenta ka na.', 'Good. Now go and sell. ({call} call out)', NANAY); }
        }
        if (night === 2 && t > 6 && once('look')) say('nanay_tingin', 'Tingnan mo muna ang mukha bago ka magbenta.', 'Look at the face before you sell. (Hold {inspect}.)', NANAY);
        if (night === 2 && pressed.has('call') && once('echo')) {
          then(4);
          then(0, () => { stinger(); say('isko_call', 'Baluuut!', 'Something calls back, in your own voice.'); });
        }
        if (night === 3 && t > 5 && once('quest')) {
          tanod = createCharacter('tanod'); scene.add(tanod);
          tanod.position.set(body.position.x - Math.sin(body.rotation.y) * 3, 0, body.position.z - Math.cos(body.rotation.y) * 3); tanod.rotation.y = body.rotation.y;
          say('tanod_utos', 'Isko, patayin mo ang manananggal. Asinan mo ang ibabang katawan niya.', 'Isko, kill the manananggal. Salt her lower half.', { pitch: 0.7 });
        }
        if (tanod && t > 30) { disposeCharacter(tanod); tanod = null; }
        if (!story.silent && t > HOUR) { story.silent = true; out = 1; black.style.display = ''; legs.visible = night === 3; }
        if (legs.visible) {
          if (dist(LEGS) < 7 && once('legs')) { stinger(); say('isko_mgapaa', 'Mga paa...', 'Legs, standing alone. (Hold salt, then {use}.)'); }
          if (dist(LEGS) < 3 && pressed.has('use')) return salt();
        }
        if (t < HOUR * 4) return;
        if ((bells -= dt) <= 0) { bells = 6; gong(); if (t < HOUR * 4 + 6) say('isko_kampana', 'Kampana na. Kailangan ko nang umuwi.', 'The dawn bells. I have to get home.'); }
        const home = dist(HOME) < 6;
        if (!home && t < HOUR * 5) return;
        if (!home) { body.position.set(0, 0, 46); say('isko_umaga', 'Inabot ako ng umaga.', 'The sun caught me outside. The night starts again.'); }
        else if (night === 1) { market.pay(-market.money); say('isko_dahon', 'Bakit tuyong dahon ang mga barya ko?', 'Why are my coins dry leaves?'); night = 2; }
        else { night = 3; say('nanay_umuwi', 'Anak, umuwi ka bago sumikat ang araw.', 'My child, come home before the sun rises.'); }
        t = 0; titled = 0; step = 0; hands.hold(false); seen.delete('quest'); seen.delete('legs'); story.silent = false; legs.visible = false;
      } else if (phase === 'won') {
        if (dist(HOUSE) < 8) locked();
      } else if (phase === 'reveal') {
        const dx = body.position.x - HOUSE.x, dz = body.position.z - HOUSE.z, d = Math.hypot(dx, dz);
        if (d < 7) body.position.set(HOUSE.x + dx / d * 7, 0, HOUSE.z + dz / d * 7); // you cannot go in
        const wet = Math.abs(body.position.z - 150) < 10 || dist(FALLS) < 13 || world.wading(body.position.x, body.position.z);
        if (wet && camera.rotation.x < -0.7) flashback();
      } else if (phase === 'fly') {
        if ((sun -= dt) <= 0) { fly(); say('isko_umaga', 'Inabot ako ng umaga.', 'The sun caught you. Try again.'); }
        if (!pressed.has('talk') || alt > 6) return;
        if (!water && dist(FALLS) < 15) { water = true; swish(); say('isko_tubig', 'Nakuha ko na ang tubig.', 'You have the spring water. Back to your legs.'); }
        else if (water && dist(LEGS) < 4) whole();
      } else if (phase === 'choose') {
        const turn = pressed.has('down') || pressed.has('next') ? 1 : pressed.has('up') || pressed.has('prev') ? 2 : 0;
        const digit = ['item1', 'item2', 'item3'].findIndex(k => pressed.has(k));
        if (turn || digit >= 0) { pick = digit >= 0 ? digit : (pick + turn) % 3; draw(); }
        if (pressed.has('talk') && (pick !== 2 || blessed())) finish();
      } else if (over && pressed.has('talk')) location.reload();
    },
  };
  return story;
}
