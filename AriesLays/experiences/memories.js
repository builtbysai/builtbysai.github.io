import { clamp, motion } from './canvas.js?v=audit';

const stage = document.querySelector('.memories');
const toolbar = document.querySelector('#memory-toolbar');
const reset = document.querySelector('#memory-reset button');
const cards = [...stage.querySelectorAll('.memory')];
const initial = [
  [61, 45, 28, 1], [14, 60, -27, 2], [28, 35, -12, 5], [67, 58, 9, 6], [23, 77, -9, 7],
  [64, 27, 6, 4]
];
const key = 'arieslays-scrapbook-v1';
const xLimit = x => clamp(x, 14, 86);
const yLimit = y => clamp(y, 15, 85);
let selected = null;
let drag = null;
let glide = 0;
let lastTap = null;

function defaults() {
  return initial.map(([x, y, angle, z]) => ({ x, y, angle, z, flipped: false }));
}
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && [cards.length - 1, cards.length].includes(saved.length) &&
        saved.every(p => p && [p.x, p.y, p.angle, p.z].every(Number.isFinite))) {
      const upgraded = saved.length === cards.length ? saved : [...saved, defaults().at(-1)];
      return upgraded.map(p => ({
        x: xLimit(p.x), y: yLimit(p.y), angle: p.angle % 360,
        z: clamp(Math.round(p.z), 1, 100), flipped: Boolean(p.flipped)
      }));
    }
  } catch { /* The scrapbook works for the session when storage is unavailable. */ }
  return defaults();
}
let layout = restore();
let layer = Math.max(...layout.map(p => p.z));

function save() {
  try { localStorage.setItem(key, JSON.stringify(layout)); }
  catch { /* Storage access is optional. */ }
}
function render(i) {
  const p = layout[i], card = cards[i];
  card.style.left = p.x + '%';
  card.style.top = p.y + '%';
  card.style.zIndex = p.z;
  card.style.transform = `translate(-50%, -50%) rotate(${p.angle}deg)`;
  card.dataset.flipped = String(p.flipped);
  card.setAttribute('aria-pressed', String(p.flipped));
}
function choose(i) {
  selected = i;
  if (++layer > 80) {
    [...layout].sort((a, b) => a.z - b.z).forEach((p, rank) => { p.z = rank + 1; });
    layer = layout.length + 1;
    cards.forEach((_, index) => render(index));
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
function rotate(i, angle) {
  layout[i].angle = angle % 360;
  render(i);
}
function reposition(i, x, y) {
  layout[i].x = xLimit(x);
  layout[i].y = yLimit(y);
  render(i);
}

function stopGlide() {
  if (!glide) return;
  cancelAnimationFrame(glide);
  glide = 0;
  save();
}
function release(state) {
  drag = null;
  const card = cards[state.i];
  if (card.hasPointerCapture(state.id)) card.releasePointerCapture(state.id);
}
function cancelGesture() {
  lastTap = null;
  stopGlide();
  if (!drag) return;
  release(drag);
  save();
}
function point(event, w, h) {
  const bounds = stage.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * w / bounds.width,
    y: (event.clientY - bounds.top) * h / bounds.height
  };
}
function updateDrag(event) {
  const g = drag;
  if (g.w !== stage.clientWidth || g.h !== stage.clientHeight) {
    cancelGesture();
    return;
  }
  const p = point(event, g.w, g.h);
  const dx = p.x - g.start.x, dy = p.y - g.start.y;
  if (!g.moved && Math.hypot(dx, dy) < 5) return;
  g.moved = true;
  lastTap = null;
  if (g.rotating) {
    rotate(g.i, g.angle + dx * .4);
    return;
  }
  reposition(g.i, (p.x - g.grabX) * 100 / g.w, (p.y - g.grabY) * 100 / g.h);
  const time = event.timeStamp;
  g.samples.push({ x: layout[g.i].x * g.w / 100, y: layout[g.i].y * g.h / 100, time });
  while (g.samples.length > 1 && time - g.samples[0].time > 85) g.samples.shift();
}

function coast(g) {
  if (motion.matches || g.samples.length < 2) return;
  const first = g.samples[0], last = g.samples.at(-1);
  const interval = last.time - first.time;
  if (interval < 12) return;
  const dx = last.x - first.x, dy = last.y - first.y;
  const distance = Math.hypot(dx, dy);
  if (distance / interval < .035) return;
  const travel = Math.min(15, distance * 61 / interval);
  const targetX = xLimit(layout[g.i].x + dx / distance * travel * 100 / g.w);
  const targetY = yLimit(layout[g.i].y + dy / distance * travel * 100 / g.h);
  const { x, y } = layout[g.i];
  if (targetX === x && targetY === y) return;
  const start = performance.now();
  function tick(now) {
    const fraction = clamp((now - start) / 185);
    const ease = 1 - (1 - fraction) ** 3;
    reposition(g.i, x + (targetX - x) * ease, y + (targetY - y) * ease);
    if (fraction < 1) glide = requestAnimationFrame(tick);
    else { glide = 0; save(); }
  }
  glide = requestAnimationFrame(tick);
}

cards.forEach((card, i) => {
  render(i);
  card.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    stopGlide();
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const start = point(event, w, h), { x, y, angle } = layout[i];
    card.setPointerCapture(event.pointerId);
    choose(i);
    drag = {
      i, id: event.pointerId, pointerType: event.pointerType, w, h, start, angle,
      grabX: start.x - x * w / 100, grabY: start.y - y * h / 100,
      rotating: event.shiftKey, moved: false, samples: [{ x: x * w / 100, y: y * h / 100, time: event.timeStamp }]
    };
  });
  card.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) updateDrag(event);
  });
  card.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const g = drag;
    updateDrag(event);
    if (drag !== g) return;
    release(g);
    save();
    if (g.moved) {
      if (!g.rotating) coast(g);
      return;
    }
    if (g.rotating) { lastTap = null; return; }
    const { x, y } = point(event, g.w, g.h);
    const time = event.timeStamp;
    if (lastTap?.i === i && lastTap.type === g.pointerType && time - lastTap.time < 340 &&
        Math.hypot(x - lastTap.x, y - lastTap.y) < 23) {
      lastTap = null;
      flip(i);
    } else lastTap = { i, x, y, time, type: g.pointerType };
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    card.addEventListener(name, event => { if (drag?.id === event.pointerId) cancelGesture(); });
  }
  card.addEventListener('click', event => {
    if (event.detail !== 0 || event.pointerType) return;
    cancelGesture();
    choose(i);
    flip(i);
  });
  card.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
    const delta = offsets[event.key];
    if (!delta && event.key.toLowerCase() !== 'r') return;
    event.preventDefault();
    cancelGesture();
    choose(i);
    if (delta) reposition(i, layout[i].x + delta[0], layout[i].y + delta[1]);
    else rotate(i, layout[i].angle + (event.shiftKey ? -12 : 12));
    save();
  });
});

document.addEventListener('pointerdown', event => {
  if (drag && event.pointerType === 'touch' && event.pointerId !== drag.id) cancelGesture();
}, true);
let stageWidth = stage.clientWidth, stageHeight = stage.clientHeight;
new ResizeObserver(() => {
  if (stageWidth === stage.clientWidth && stageHeight === stage.clientHeight) return;
  stageWidth = stage.clientWidth;
  stageHeight = stage.clientHeight;
  cancelGesture();
}).observe(stage);
window.addEventListener('pagehide', cancelGesture);
window.addEventListener('blur', cancelGesture);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelGesture(); });
motion.addEventListener('change', stopGlide);

toolbar.addEventListener('click', event => {
  const command = event.target.closest('[data-action]')?.dataset.action;
  if (selected === null || !command) return;
  cancelGesture();
  if (command === 'flip') flip(selected);
  if (command === 'rotate') {
    rotate(selected, layout[selected].angle + 15);
    save();
  }
});
reset.addEventListener('click', () => {
  cancelGesture();
  layout = defaults();
  selected = null;
  layer = Math.max(...layout.map(p => p.z));
  toolbar.hidden = true;
  cards.forEach((_, i) => render(i));
  save();
});

const zipOpen = document.querySelector('#zip-open');
const zipDialog = document.querySelector('.zip-dialog');
let zipMount;
function openZipline() {
  cancelGesture();
  if (!zipDialog.open) zipDialog.showModal();
  zipMount ||= import('./zipline.js?v=coast').then(module => module.mount(zipDialog)).catch(error => {
    console.error(error);
    zipMount = null;
  });
}
zipOpen.addEventListener('click',openZipline);
zipDialog.addEventListener('close',()=>zipOpen.focus({preventScroll:true}));
if(location.hash==='#ziplining')openZipline();
