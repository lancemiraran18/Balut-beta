import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { actors } from './faces.js';
import { talking, stinger, drone, heartbeat } from './audio.js';

// cold teal shadows, warm lamp light, vignette, grain; fear drains colour and reddens the edges
const GRADE = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, fear: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, fear; varying vec2 v;
  void main(){
    vec2 d = v - .5; float r = dot(d, d); vec2 o = d * r * (.006 + fear * .03);
    vec3 c = vec3(texture2D(tDiffuse, v - o).r, texture2D(tDiffuse, v).g, texture2D(tDiffuse, v + o).b);
    float l = dot(c, vec3(.21, .72, .07));
    c = mix(vec3(l), c, .85 - fear * .4);
    c *= mix(vec3(.72, .98, 1.18), vec3(1.18, .98, .78), smoothstep(.02, .4, l));
    c = c * 1.08 * (1. - smoothstep(.1, .6, r) * (.4 + fear * .35));
    c.r += r * fear * .06;
    c *= 1. + (fract(sin(dot(v + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .16;
    gl_FragColor = vec4(c, 1.);
  }`,
};

export function createCinema({ renderer, scene, camera, body, market }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.9;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const grade = new ShaderPass(GRADE);
  [new RenderPass(scene, camera), grade, new OutputPass()].forEach(p => composer.addPass(p));
  const el = css => { const d = document.body.appendChild(document.createElement('div')); d.style.cssText = 'position:fixed;left:0;right:0;pointer-events:none;' + css; return d; };
  const bars = ['top', 'bottom'].map(side => el(`${side}:0;height:0;background:#000;transition:height .6s`));
  const card = el('top:15vh;text-align:center;font-size:clamp(30px,6vw,52px);color:#ffe3a0;text-shadow:3px 3px #8c1f16;opacity:0;transition:opacity .8s');
  document.getElementById('sub').style.zIndex = 2; document.getElementById('menu').style.zIndex = 3;

  // eyes that watch from the dark and are gone when you go closer
  const watcher = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: 0xff3a20, fog: false });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), red); e.position.x = s * 0.07; watcher.add(e); }
  watcher.visible = false; scene.add(watcher);

  let left = 0, focus = null, time = 0, beat = 0, next = 25, life = 0, dread = 0;
  const p = new THREE.Vector3(), eye = new THREE.Vector3();
  function show(title, target = null, seconds = 2.6) {
    left = seconds; focus = target; card.textContent = title; card.style.opacity = title ? 1 : 0;
    bars.forEach(b => b.style.height = '9vh');
  }
  function update(dt) {
    time += dt;
    const [id, level] = talking(), c = market.customer;
    dread += (Math.min(1, 1 - market.courage + (c?.state === 'chase' ? 0.6 : 0)) - dread) * Math.min(1, dt * 2);
    if (c) c.model.userData.snarl = c.state === 'chase';
    for (const a of actors) {
      if (!a.g.parent) { actors.delete(a); continue; }
      const on = a.who.test(id) ? level : 0, u = a.g.userData, open = u.snarl ? 1 : on;
      u.talk = on;
      a.mouth.scale.set(a.w * (1 - open * 0.25), a.w * (0.12 + open * 0.8), a.w * 0.4);
      a.lids.forEach(l => l.visible = (time + a.seed) % 4.3 < 0.13);
      a.g.scale.y = a.base * (1 + Math.sin(time * 1.7 + a.seed) * 0.007 + on * 0.012);
      if (a.name === undefined || !a.g.visible || a.g.position.distanceTo(body.position) > a.range) continue;
      if (time - a.seen > 90 && left <= 0) { show(a.name, a.mouth); if (a.name) stinger(); }
      a.seen = time;
    }
    if (left > 0) {
      left -= dt;
      if (focus?.parent) {
        focus.getWorldPosition(p); camera.getWorldPosition(eye);
        const dx = p.x - eye.x, dz = p.z - eye.z, raw = Math.atan2(-dx, -dz) - body.rotation.y, turn = Math.atan2(Math.sin(raw), Math.cos(raw)), k = Math.min(1, dt * 3);
        // never swing to something behind you: the white lady punishes looking back
        if (Math.abs(turn) < 2) { body.rotation.y += turn * k; camera.rotation.x += (Math.atan2(p.y - eye.y, Math.hypot(dx, dz)) - camera.rotation.x) * k; }
      }
      if (left <= 0) { bars.forEach(b => b.style.height = '0'); card.style.opacity = 0; }
    }
    if ((next -= dt) <= 0) {
      const a = body.rotation.y + (Math.random() - 0.5) * 1.2;
      watcher.position.set(body.position.x - Math.sin(a) * 16, 0.8 + Math.random() * 1.6, body.position.z - Math.cos(a) * 16);
      watcher.lookAt(body.position.x, 1.6, body.position.z); next = 25 + Math.random() * 35; life = 4;
    }
    life -= dt;
    watcher.visible = life > 0 && time % 2.3 > 0.14 && watcher.position.distanceTo(body.position) > 10;
    grade.uniforms.time.value = time % 7; grade.uniforms.fear.value = dread;
    drone(dread);
    if (dread > 0.35 && (beat -= dt) <= 0) { beat = 1.3 - dread * 0.6; heartbeat(); }
  }
  return {
    update, show,
    render: low => low ? renderer.render(scene, camera) : composer.render(),
    resize() { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); },
  };
}
