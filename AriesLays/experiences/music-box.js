import { clamp, motion, TAU } from './canvas.js?v=audit';
import { renderBrassButterfly } from './brass-butterfly.js?v=living';
import { discover, readWorld, writeWorld } from './world-state.js?v=living';

if (window.parent === window) await import('../site-audio.js?v=living');
const audio = () => {
  try { return window.parent.arieslaysAudio || window.arieslaysAudio; }
  catch { return window.arieslaysAudio; }
};
const stage = document.querySelector('.music-box');
const lid = stage.querySelector('.box-lid-hit');
const openImages = [...stage.querySelectorAll('img[data-src]')];
function loadOpenPlate() {
  for (const img of openImages) if (!img.hasAttribute('src')) img.src = img.dataset.src;
}
const controls = stage.querySelector('.box-tools');
const wind = stage.querySelector('.box-wind');
const play = stage.querySelector('.box-play');
const close = stage.querySelector('.box-lid');
const charge = stage.querySelector('.box-charge');
const status = stage.querySelector('[role=status]');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const token = {};
const tune = [
  [76,1],[81,.72],[84,.80],[83,.49],[79,1.34],[72,.78],[76,.78],[79,1.28],
  [77,.72],[81,.78],[84,.88],[86,1.08],[84,.65],[81,.78],[79,.76],[76,1.38],
  [74,.70],[77,.72],[81,.87],[79,.82],[76,.75],[72,.87],[74,.7],[76,1.6],
  [71,.75],[74,.68],[79,.86],[83,1.05],[84,.72],[79,.78],[76,.76],[72,2.15]
];
let active = false, open = false, playing = false, spring = 0, angle = -.31;
let nextNote = 0, nextBeat = 0, request = 0, startRequest = 0, lastTime = 0, gesture;
let keyTurn = 0, skipClick = false, releaseClick, secret = 0;
const played = () => playing || Boolean(startRequest);

function paint() {
  if (open && active && ctx) renderBrassButterfly(ctx, canvas.width, canvas.height, motion.matches ? -.22 : angle);
}
function size() {
  const bounds = stage.getBoundingClientRect();
  const dpr = Math.min(1.65, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(bounds.width*dpr));
  canvas.height = Math.max(1, Math.round(bounds.height*dpr));
  paint();
}
new ResizeObserver(size).observe(stage);
function sync() {
  play.textContent = played() ? 'Pause' : 'Play';
  play.disabled = spring <= .015 && !played();
  charge.style.setProperty('--wound', spring * 100 + '%');
}
function stop(text) {
  if (played()) audio()?.closeBox(token);
  playing = false;
  startRequest = 0;
  cancelAnimationFrame(request);
  request = 0;
  lastTime = 0;
  if (text) status.textContent = text;
  sync();
}
function changeLid(value) {
  if (open === value) return;
  open = value;
  if (open) loadOpenPlate();
  stage.toggleAttribute('data-open', open);
  controls.hidden = charge.hidden = !open;
  lid.setAttribute('aria-expanded', String(open));
  lid.setAttribute('aria-label', open ? 'Close the music box' : 'Open the music box');
  if (open) {
    paint();
    status.textContent = 'The box is open. Turn the winding key to play.';
    wind.focus({ preventScroll: true });
  } else {
    if (gesture && wind.hasPointerCapture(gesture.id)) wind.releasePointerCapture(gesture.id);
    gesture = null;
    stop('The music box is closed.');
    lid.focus({ preventScroll: true });
  }
}
lid.addEventListener('click', () => changeLid(!open));
close.addEventListener('click', () => changeLid(false));
stage.addEventListener('keydown', event => { if (open && event.key === 'Escape') changeLid(false); });

function windSpring(turn) {
  if (!open || turn <= 0) return;
  const previous = spring;
  spring = clamp(spring + turn / 9.8);
  keyTurn += turn;
  wind.style.setProperty('--turn', keyTurn + 'rad');
  if (Math.floor(previous * 9) !== Math.floor(spring * 9)) audio()?.wind(token);
  if (spring === 1 && previous < 1) {
    status.textContent = 'The spring is fully wound.';
    if (secret === 0 && (new Date().getHours() >= 19 || new Date().getHours() < 6)) {
      secret = 1;
      writeWorld('music-harmony',1,true);
    }
  } else if (previous <= .015 && spring > .015) status.textContent = 'Ready to play.';
  sync();
}
wind.addEventListener('pointerdown', event => {
  if (gesture || (event.pointerType === 'mouse' && event.button !== 0)) return;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
  wind.setPointerCapture(event.pointerId);
});
wind.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
  gesture.distance += Math.hypot(dx,dy);
  gesture.x = event.clientX;
  gesture.y = event.clientY;
  if (gesture.distance > 4) windSpring(Math.hypot(dx,dy) / 35);
});
function end(event) {
  if (gesture?.id !== event.pointerId) return;
  skipClick = gesture.distance > 4 || event.type === 'pointercancel';
  gesture = null;
  clearTimeout(releaseClick);
  releaseClick = setTimeout(() => { skipClick = false; }, 320);
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) wind.addEventListener(type,end);
wind.addEventListener('click', event => {
  if (event.detail && skipClick) { skipClick = false; return; }
  windSpring(1.8);
});
wind.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault();
    windSpring(.9);
  }
});

function frame(now) {
  if (!playing) return;
  const dt = lastTime ? Math.min(.05, (now-lastTime)/1000) : 0;
  lastTime = now;
  const pace = .37 + .63 * spring ** .61;
  const previous = spring;
  spring = Math.max(0, spring - dt / 36);
  angle = (angle + dt * pace * 1.18) % TAU;
  nextBeat -= dt;
  if (nextBeat <= 0) {
    const [pitch, length] = tune[nextNote++ % tune.length];
    const mixer = audio();
    mixer?.note(token,pitch,.62 + .18*spring);
    if ((nextNote % 8 === 1 && spring > .15) || (secret === 1 && nextNote % 6 === 0)) {
      mixer?.note(token,pitch - (secret === 1 ? 12 : 17),.25);
    }
    nextBeat += length * .425 / pace;
  }
  if (!motion.matches) paint();
  if (Math.floor(previous * 100) !== Math.floor(spring * 100)) sync();
  if (spring <= 0) {
    secret = secret ? 2 : 0;
    stop('The spring has unwound.');
    return;
  }
  request = requestAnimationFrame(frame);
}
play.addEventListener('click', async () => {
  if (played()) { stop('Music paused.'); return; }
  if (!open || !active || spring <= .015) return;
  const mixer = audio();
  const stamp = performance.now();
  startRequest = stamp;
  sync();
  const available = await mixer?.openBox(token);
  if (startRequest !== stamp) return;
  startRequest = 0;
  if (!open || !active || document.hidden) { mixer?.closeBox(token); sync(); return; }
  if (!available) mixer?.closeBox(token);
  playing = true;
  status.textContent = available && !mixer.silent ? 'The music box is playing.' : 'The butterfly is turning quietly.';
  discover('butterfly');
  request = requestAnimationFrame(frame);
  sync();
});
if (readWorld('music-harmony',1,value => value === true,false)) secret = 1;
new IntersectionObserver(([entry]) => {
  active = entry.isIntersecting;
  if (active) {
    loadOpenPlate();
    paint();
  } else stop();
}, { threshold: .12 }).observe(stage);
motion.addEventListener('change',paint);
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
sync();
