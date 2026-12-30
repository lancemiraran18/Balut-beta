import { icons } from './icons.js';
let ctx, noiseBuf, subTimer, me = { x: 0, z: 0 }, quietUntil = 0;
const rand = (a, b) => a + Math.random() * (b - a);

function shape(src, t, dur, peak, out) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(g).connect(out); src.start(t); src.stop(t + dur + 0.05);
}
function tone(f, t, dur, peak, { type = 'sine', to = f, out = ctx.destination } = {}) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  shape(o, t, dur, peak, out);
}
function at(x, z) {
  const p = new PannerNode(ctx, { positionX: me.x + x, positionY: 1, positionZ: me.z + z, refDistance: 8 });
  p.connect(ctx.destination); return p;
}
function every(min, max, play) {
  setTimeout(() => { if (ctx.state === 'running' && ctx.currentTime > quietUntil) play(ctx.currentTime); every(min, max, play); }, rand(min, max) * 1000);
}

export function startAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  noiseBuf.getChannelData(0).forEach((_, i, d) => d[i] = rand(-1, 1));
  const wind = new AudioBufferSourceNode(ctx, { buffer: noiseBuf, loop: true });
  wind.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260 }))
    .connect(new GainNode(ctx, { gain: 0.12 })).connect(ctx.destination);
  wind.start();
  const fall = new AudioBufferSourceNode(ctx, { buffer: noiseBuf, loop: true });
  fall.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1400 })).connect(new GainNode(ctx, { gain: 0.35 }))
    .connect(new PannerNode(ctx, { positionX: -196, positionY: 2, positionZ: 150, distanceModel: 'linear', refDistance: 8, maxDistance: 90 })).connect(ctx.destination);
  fall.start();
  every(0.5, 0.9, t => { for (let i = 0; i < 3; i++) tone(4300, t + i * 0.06, 0.04, 0.015); });
  every(1.5, 4, t => { const out = at(rand(-20, 20), rand(-40, 40)); for (const d of [0, 0.18]) tone(190, t + d, 0.13, 0.12, { type: 'square', to: 110, out }); });
  every(12, 25, t => { const out = at(9, rand(-30, 30)); for (let i = 0; i < 4; i++) { tone(620, t + i * 0.8, 0.14, 0.12, { type: 'triangle', out }); tone(430, t + i * 0.8 + 0.18, 0.35, 0.18, { type: 'triangle', to: 330, out }); } });
  every(9, 20, t => tone(360, t, 1.8, 0.2, { type: 'triangle', to: 520, out: at(rand(-60, 60), -70) }));
  every(6, 15, t => tone(85, t, 0.7, 0.08, { type: 'sawtooth', to: 140, out: at(-14, rand(-30, 30)) }));
}
export const pauseAudio = () => { ctx?.suspend(); speechSynthesis.cancel(); };
export function footstep() {
  shape(new AudioBufferSourceNode(ctx, { buffer: noiseBuf, playbackRate: rand(0.25, 0.35) }), ctx.currentTime, 0.12, 0.2, ctx.destination);
}
export function listen(pos, fwd) {
  me = pos;
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = fwd.x; l.forwardY.value = 0; l.forwardZ.value = fwd.z; }
  else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, 0, fwd.z, 0, 1, 0); }
}

const clips = new Map(); // id -> encoded audio from the downloaded voice pack
let speaking, turn = 0;

// The pack is fetched once, kept in Cache Storage and used right away.
// Resolves to the number of lines not on this device yet, or null if there is no pack.
export async function loadVoice(download, progress) {
  // no Cache Storage on plain http over a network: the pack then lasts until reload
  const cache = await window.caches?.open('balut-voice').catch(() => null);
  const get = url => fetch(url, { cache: 'no-cache' }).then(r => r.ok ? r : null, () => null);
  const fresh = await get('voice/voice.json');
  if (fresh) await cache?.put('voice/voice.json', fresh.clone()).catch(() => {});
  const list = fresh ?? await cache?.match('voice/voice.json');
  if (!list) return null;
  const files = Object.entries(await list.json());
  let done = 0, missing = 0;
  await Promise.all(files.map(async ([id, url]) => {
    const saved = await cache?.match(url), res = saved ?? (download ? await get(url) : null);
    const copy = !saved && res?.clone();
    const data = await res?.arrayBuffer().catch(() => null);
    if (!data) return missing++;
    if (copy) await cache?.put(url, copy).catch(() => {}); // full storage: keep it in memory
    clips.set(id, data);
    progress?.(++done, files.length);
  }));
  return missing;
}

speechSynthesis.getVoices(); // warms up the async voice list
export function say(id, tagalog, english, { pitch = 1, rate = 1 } = {}) {
  const sub = document.getElementById('sub');
  sub.innerHTML = `${tagalog}<i>${icons(english)}</i>`;
  const hold = seconds => { clearTimeout(subTimer); subTimer = setTimeout(() => sub.innerHTML = '', seconds * 1000); };
  hold(7);
  speechSynthesis.cancel(); speaking?.stop(); speaking = null;
  const mine = ++turn;
  line = { id, until: (ctx?.currentTime ?? 0) + 0.5 + tagalog.length * 0.075 / rate };
  const browserVoice = () => {
    const u = new SpeechSynthesisUtterance(tagalog);
    const fil = speechSynthesis.getVoices().filter(v => /^(fil|tl)\b/i.test(v.lang));
    const v = fil.find(v => /natural|neural|online/i.test(v.name)) ?? fil[0]; // realistic voice first
    if (v) { u.voice = v; u.lang = v.lang; }
    u.pitch = pitch; u.rate = rate;
    speechSynthesis.speak(u);
  };
  const clip = clips.get(id);
  if (!clip) return browserVoice();
  ctx.decodeAudioData(clip.slice(0)).then(buffer => { // decoding empties its input, so pass a copy
    if (mine !== turn) return; // a newer line took over while this one decoded
    const speed = pitch ** 0.25; // creatures sound bigger or smaller, as their pitch asks
    speaking = new AudioBufferSourceNode(ctx, { buffer, playbackRate: speed });
    speaking.connect(ctx.destination); speaking.start();
    line.an = ctx.createAnalyser(); line.an.fftSize = 256; speaking.connect(line.an); line.until = ctx.currentTime + buffer.duration / speed;
    hold(Math.max(7, buffer.duration / speed + 1)); // long lines keep their subtitle
  }, () => { if (mine === turn) browserVoice(); });
}

export const hush = seconds => { quietUntil = ctx.currentTime + seconds; };
export const coin = () => { for (const [f, d] of [[1800, 0], [2400, 0.09]]) tone(f, ctx.currentTime + d, 0.2, 0.15, { type: 'triangle' }); };
export const gong = () => { for (const f of [92, 139, 221]) tone(f, ctx.currentTime, 3, 0.25, { to: f * 0.96 }); };
export const heartbeat = () => { tone(60, ctx.currentTime, 0.14, 0.7); tone(52, ctx.currentTime + 0.18, 0.14, 0.5); };

export function tiktik(dx, dz, loud) { // direction only: volume is set by the caller
  const out = new PannerNode(ctx, { positionX: me.x + dx, positionY: 1, positionZ: me.z + dz, rolloffFactor: 0 });
  out.connect(ctx.destination);
  for (const d of [0, 0.17]) tone(1500, ctx.currentTime + d, 0.04, loud, { type: 'square', to: 600, out });
}
export const giggle = (dx, dz) => {
  const out = at(dx, dz);
  for (let i = 0; i < 6; i++) tone(900 + (i % 2) * 300, ctx.currentTime + i * 0.11, 0.08, 0.2, { type: 'triangle', to: 1300, out });
};
export function cry(dx, dz) { // a baby: three wails through a mouth-shaped filter
  const mouth = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1100, Q: 1.5 });
  mouth.connect(at(dx, dz));
  for (let i = 0; i < 3; i++) {
    const t = ctx.currentTime + i * 0.6, o = new OscillatorNode(ctx, { type: 'sawtooth' });
    o.frequency.setValueAtTime(390, t); o.frequency.linearRampToValueAtTime(580, t + 0.18); o.frequency.linearRampToValueAtTime(430, t + 0.5);
    shape(o, t, 0.5, 0.35, mouth);
  }
}
export function hum(dx, dz) { // an original lullaby, a little off-key
  const out = at(dx, dz);
  [392, 440, 392, 330, 349, 330, 294].forEach((f, i) => tone(i % 3 === 2 ? f * 0.96 : f, ctx.currentTime + i * 0.55, 0.7, 0.16, { type: 'triangle', to: f * 0.975, out }));
}
export function splash() {
  const now = ctx.currentTime, muffle = new BiquadFilterNode(ctx, { type: 'lowpass' });
  muffle.frequency.setValueAtTime(1200, now); muffle.frequency.exponentialRampToValueAtTime(150, now + 1.5);
  muffle.connect(ctx.destination);
  shape(new AudioBufferSourceNode(ctx, { buffer: noiseBuf }), now, 1.5, 0.9, muffle);
}
export const screech = () => { for (const f of [1300, 1370]) tone(f, ctx.currentTime, 0.9, 0.18, { type: 'sawtooth', to: 280 }); };
export const swish = () => shape(new AudioBufferSourceNode(ctx, { buffer: noiseBuf, playbackRate: 2 }), ctx.currentTime, 0.25, 0.25, ctx.destination);

export function hoof(dx, dz, loud) { // clip-clop
  const out = new PannerNode(ctx, { positionX: me.x + dx, positionY: 1, positionZ: me.z + dz, refDistance: 6 });
  out.connect(ctx.destination);
  for (const d of [0, 0.1]) {
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 750, Q: 4 }); filter.connect(out);
    shape(new AudioBufferSourceNode(ctx, { buffer: noiseBuf }), ctx.currentTime + d, 0.07, loud, filter);
  }
}
export const neigh = () => { for (let i = 0; i < 7; i++) tone(950 - i * 80, ctx.currentTime + i * 0.09, 0.11, 0.14, { type: 'sawtooth', to: 750 - i * 80 }); };

let line = { id: '', until: 0 }, bed;
const wave = new Uint8Array(256);
export function talking() { // [line id, mouth opening 0..1]
  if (!ctx || ctx.currentTime > line.until) return ['', 0];
  if (!line.an) return [line.id, Math.abs(Math.sin(ctx.currentTime * 13) * Math.sin(ctx.currentTime * 7.3))];
  line.an.getByteTimeDomainData(wave);
  return [line.id, Math.min(1, wave.reduce((s, v) => s + Math.abs(v - 128), 0) / 3200)];
}
export function stinger() {
  for (const f of [220, 233, 311, 329]) tone(f, ctx.currentTime, 1.8, 0.06, { type: 'sawtooth', to: f * 0.5 });
  tone(46, ctx.currentTime, 2.2, 0.6);
}
export function crack() {
  const f = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 2500 }); f.connect(ctx.destination);
  for (const d of [0, 0.12, 0.17]) shape(new AudioBufferSourceNode(ctx, { buffer: noiseBuf }), ctx.currentTime + d, 0.05, 0.35, f);
}
export const tick = () => ctx && tone(1700, ctx.currentTime, 0.025, 0.03, { type: 'square' });
export const creak = () => ctx && tone(95, ctx.currentTime, 0.9, 0.09, { type: 'sawtooth', to: 170 });
export function drone(fear) {
  if (!bed) {
    bed = new GainNode(ctx, { gain: 0 }); bed.connect(ctx.destination);
    for (const frequency of [48, 50.7, 72.3]) { const o = new OscillatorNode(ctx, { frequency, type: 'triangle' }); o.connect(bed); o.start(); }
  }
  bed.gain.setTargetAtTime(0.02 + fear * 0.11, ctx.currentTime, 1);
}
export function howl() {
  const out = at(rand(-14, 14), rand(-14, 14)), t = ctx.currentTime;
  tone(420, t, 0.9, 0.16, { type: 'triangle', to: 760, out }); tone(760, t + 0.85, 1.4, 0.13, { type: 'triangle', to: 330, out });
}
