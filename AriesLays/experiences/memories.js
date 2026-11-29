import { clamp, motion } from './canvas.js';

const stage = document.querySelector('.memories');
const toolbar = document.querySelector('#memory-toolbar');
const reset = document.querySelector('#memory-reset button');
const cards = [...stage.querySelectorAll('.memory')];
const initial = [
  [61, 45, 28, 1], [14, 60, -27, 2], [28, 35, -12, 5], [67, 58, 9, 6], [23, 77, -9, 7],
  [64, 27, 6, 4]
];
const key = 'arieslays-scrapbook-v1';
let selected = null;
let drag = null;
let layer = cards.length;
let glide = 0;
let lastTap = { card: null, time: 0 };

function fromDefaults() {
  return initial.map(([x, y, angle, z]) => ({ x, y, angle, z, flipped: false }));
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && [cards.length - 1, cards.length].includes(saved.length) &&
        saved.every(p => p && [p.x, p.y, p.angle, p.z].every(Number.isFinite))) {
      const upgraded = saved.length === cards.length ? saved : [...saved, fromDefaults().at(-1)];
      return upgraded.map(p => ({
        x: clamp(p.x, 14, 86), y: clamp(p.y, 15, 85), angle: p.angle % 360,
        z: clamp(Math.round(p.z), 1, 100), flipped: Boolean(p.flipped)
      }));
    }
  } catch { /* The scrapbook works for the session when storage is unavailable. */ }
  return fromDefaults();
}

let layout = restore();
layer = Math.max(...layout.map(p => p.z));

function save() {
  try { localStorage.setItem(key, JSON.stringify(layout)); }
  catch { /* Storage access is optional. */ }
}

function render(i) {
  const p = layout[i];
  const card = cards[i];
  card.style.left = p.x + '%';
  card.style.top = p.y + '%';
  card.style.zIndex = String(p.z);
  card.style.transform = `translate(-50%, -50%) rotate(${p.angle}deg)`;
  card.dataset.flipped = String(p.flipped);
  card.setAttribute('aria-pressed', String(p.flipped));
}
function choose(i) {
  selected = i;
  if (++layer > 80) {
    const sorted = [...layout].sort((a, b) => a.z - b.z);
    sorted.forEach((p, rank) => { p.z = rank + 1; });
    layer = layout.length + 1;
    cards.forEach((_, idx) => render(idx));
  }
  layout[i].z = layer;
  toolbar.hidden = false;
  render(i);
}
function flip(i) {
  layout[i].flipped = !layout[i].flipped;
  render(i);
  save();
}
function rotate(i, amount) {
  layout[i].angle = (layout[i].angle + amount) % 360;
  render(i);
  save();
}
function reposition(i, x, y) {
  layout[i].x = clamp(x, 14, 86);
  layout[i].y = clamp(y, 15, 83);
  render(i);
}

cards.forEach((card, i) => {
  render(i);
  card.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    cancelAnimationFrame(glide);
    choose(i);
    card.setPointerCapture(event.pointerId);
    drag = {
      i, id: event.pointerId, left: event.clientX, top: event.clientY,
      x: layout[i].x, y: layout[i].y, angle: layout[i].angle, rotating: event.shiftKey,
      time: performance.now(), vx: 0, vy: 0, moved: false
    };
  });
  card.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.left, dy = event.clientY - drag.top;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const bounds = stage.getBoundingClientRect();
    if (drag.rotating) {
      layout[i].angle = drag.angle + dx * .4;
      render(i);
      return;
    }
    const now = performance.now();
    const elapsed = Math.max(8, now - drag.time);
    const x = drag.x + dx * 100 / bounds.width;
    const y = drag.y + dy * 100 / bounds.height;
    drag.vx = (x - layout[i].x) / elapsed;
    drag.vy = (y - layout[i].y) / elapsed;
    drag.time = now;
    reposition(i, x, y);
  });
  function end(event) {
    if (drag?.id !== event.pointerId) return;
    const state = drag;
    drag = null;
    if (card.hasPointerCapture(event.pointerId)) card.releasePointerCapture(event.pointerId);
    const now = performance.now();
    if (!state.moved && event.type === 'pointerup') {
      if (lastTap.card === card && now - lastTap.time < 340) {
        flip(i);
        lastTap.card = null;
      } else lastTap = { card, time: now };
    }
    if (!state.moved || state.rotating || motion.matches || now - state.time > 90 || event.type !== 'pointerup') {
      save();
      return;
    }
    const { x, y } = layout[i];
    const vx = clamp(state.vx, -.095, .095);
    const vy = clamp(state.vy, -.095, .095);
    function coast(time) {
      const age = time - now;
      const ease = 1 - Math.exp(-age / 100);
      reposition(i, x + vx * 92 * ease, y + vy * 92 * ease);
      if (age < 430) glide = requestAnimationFrame(coast);
      else save();
    }
    glide = requestAnimationFrame(coast);
  }
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
  card.addEventListener('lostpointercapture', end);
  card.addEventListener('click', event => {
    if (event.detail === 0) { choose(i); flip(i); }
  });
  card.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
    const delta = offsets[event.key];
    if (!delta && event.key.toLowerCase() !== 'r') return;
    event.preventDefault();
    choose(i);
    if (delta) {
      reposition(i, layout[i].x + delta[0], layout[i].y + delta[1]);
      save();
    } else rotate(i, event.shiftKey ? -12 : 12);
  });
});

toolbar.addEventListener('click', event => {
  const command = event.target.closest('[data-action]')?.dataset.action;
  if (selected === null || !command) return;
  if (command === 'flip') flip(selected);
  if (command === 'rotate') rotate(selected, 15);
});
reset.addEventListener('click', () => {
  cancelAnimationFrame(glide);
  layout = fromDefaults();
  selected = null;
  layer = cards.length;
  toolbar.hidden = true;
  cards.forEach((_, i) => render(i));
  save();
});


const zipOpen = document.querySelector('#zip-open');
const zipDialog = document.querySelector('.zip-dialog');
let zipMount;
zipOpen.addEventListener('click', () => {
  if (!zipDialog.open) zipDialog.showModal();
  zipMount ||= import('./zipline.js').then(module => module.mount(zipDialog)).catch(error => {
    console.error(error);
    zipMount = null;
  });
});
zipDialog.addEventListener('close', () => zipOpen.focus());
