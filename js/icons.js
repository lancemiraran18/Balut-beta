// Button icons. Both variants are in the DOM and body.pad picks one, so prompts follow a device swap live.
const svg = (d, w = 24) => `<svg class="ico" viewBox="0 0 ${w} 24" aria-hidden="true">${d}</svg>`;
const key = (t, cls = '') => `<kbd class="${cls}">${t}</kbd>`;
const mouse = (on = '', x = 0) => `<g transform="translate(${x})"><rect x="1.5" y="1.5" width="13" height="21" rx="6.5"/><path d="M8 1.5v9M1.5 10.5h13"/>${on && `<path class="on" d="${on}"/>`}</g>`;
const face = t => `<b class="face ${t}">${t}</b>`;
const pad = (t, cls) => `<b class="${cls}">${t}</b>`;
const stick = t => svg(`<circle cx="12" cy="12" r="8"/><path class="on" d="M12 0l3 3H9zM12 24l3-3H9zM0 12l3-3v6zM24 12l-3-3v6z"/><text x="12" y="15.5">${t}</text>`);

// action: [keyboard/mouse icon, its name, Xbox icon, its name]
const BTN = {
  move: [['W', 'A', 'S', 'D'].map(k => key(k)).join(''), 'W A S D keys', stick('L'), 'Left stick'],
  look: [svg(mouse('', 8) + '<path d="M5 9l-3 3 3 3M27 9l3 3-3 3"/>', 32), 'Move the mouse', stick('R'), 'Right stick'],
  run: [key(svg('<path d="M12 3l8 9h-4v9H8v-9H4z"/>') + 'Shift'), 'Shift key', stick('L3'), 'Press left stick'],
  call: [key(svg('<path d="M3 9v6h18V9"/>') + 'Space', 'space'), 'Space bar', face('X'), 'X button'],
  talk: [key('E'), 'E key', face('A'), 'A button'],
  back: [key('Q'), 'Q key', face('B'), 'B button'],
  tabi: [key('T'), 'T key', face('Y'), 'Y button'],
  item: [['1', '2', '3'].map(k => key(k)).join(''), 'Keys 1 to 3', svg('<path d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6z"/><path class="on" d="M2 8h6v8H2zM16 8h6v8h-6z"/>'), 'D-pad'],
  use: [svg(mouse('M7 2.5C4 3 2.5 5 2.5 8v2H7z'), 16), 'Left click', pad('RT', 'trigger'), 'Right trigger'],
  inspect: [svg(mouse('M9 2.5c3 .5 4.5 2.5 4.5 5.5v2H9z'), 16), 'Right mouse button', pad('LT', 'trigger'), 'Left trigger'],
  shirt: [key('R'), 'R key', pad('LB', 'bumper'), 'Left bumper'],
  bike: [key('B'), 'B key', stick('R3'), 'Press right stick'],
  hide: [key('H'), 'H key', svg('<circle cx="12" cy="12" r="10"/><path d="M7 7.5h7v6H7zM10 10.5h7v6h-7z"/>'), 'View button'],
  pause: [key('Esc'), 'Escape key', svg('<circle cx="12" cy="12" r="10"/><path d="M7 8.5h10M7 12h10M7 15.5h10"/>'), 'Menu button'],
};
const icon = a => { const [k, kn, g, gn] = BTN[a]; return `<span class="kb" role="img" aria-label="${kn}">${k}</span><span class="gp" role="img" aria-label="${gn}">${g}</span>`; };
export const icons = text => text.replace(/\{(\w+)\}/g, (m, a) => BTN[a] ? icon(a) : m);

// third field: stays lit while a customer is waiting
const GUIDE = [
  ['Walk', ['move', 'Move'], ['look', 'Look'], ['run', 'Run']],
  ['Sell balut', ['call', 'Call out'], ['talk', 'Talk or sell', 1], ['back', 'Refuse', 1], ['inspect', 'Hold to look closely', 1]],
  ['Stay safe', ['item', 'Choose item'], ['use', 'Use item'], ['shirt', 'Hold to turn shirt'], ['tabi', 'Say tabi-tabi po'], ['bike', 'Bicycle (buy it first)']],
];
const guide = () => icons(GUIDE.map(([title, ...rows]) => `<section><h2>${title}</h2>${rows.map(([a, label, lit]) => `<p${lit ? ' class="w"' : ''}><span>{${a}}</span>${label}</p>`).join('')}</section>`).join('') +
  '<footer>At home, {talk} refills eggs and salt. At the store, {talk} opens the shop. {pause} pauses</footer>');

// H or View toggles the panel; the choice is remembered. Returns the toggle.
export function mountGuide(panel, button) {
  let on = true;
  try { on = localStorage.getItem('guide') !== 'off'; } catch {}
  const show = () => {
    panel.hidden = !on; document.body.classList.toggle('noguide', !on);
    button.innerHTML = icons(`{hide} ${on ? 'Hide' : 'Show'} controls`);
  };
  panel.innerHTML = guide(); show();
  return () => { on = !on; show(); try { localStorage.setItem('guide', on ? 'on' : 'off'); } catch {} };
}
