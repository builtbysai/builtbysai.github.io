import { clamp, image, mix, motion, smooth } from './experiences/canvas.js?v=audit';
import { drawButterfly } from './experiences/butterfly-flight.js?v=living';
import { readWorld, writeWorld, discover } from './experiences/world-state.js?v=living';

const hero = document.querySelector('.hero');
const perch = hero.querySelector('.i-mark svg');
const canvas = hero.querySelector('.hero-visitor');
const invitation = hero.querySelector('.hero-visitor-note');
const note = hero.querySelector('.hero-note');
const ctx = canvas.getContext('2d');
const found = () => readWorld('hero-visitor', 1, data => data === true, false);
let seen = found();
let visible = false, timer, request, flight, texture, previous, animationTime = 0;
let width, height, target, pointer, idle = 0;
let scheduledFirst = false;

function place() {
  const bounds = hero.getBoundingClientRect();
  const point = perch.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  target = { x: point.right - bounds.left + Math.min(8,width*.012), y: point.top - bounds.top - 5 };
  const density = Math.min(devicePixelRatio || 1,1.4);
  canvas.width = Math.max(1, Math.round(width*density));
  canvas.height = Math.max(1, Math.round(height*density));
  invitation.style.left = target.x + 'px';
  invitation.style.top = target.y + 'px';
}
new ResizeObserver(place).observe(hero);
document.fonts?.ready.then(place);
function reveal() {
  if (!seen) {
    seen = true;
    writeWorld('hero-visitor',1,true);
  }
  note.hidden = !note.hidden;
  invitation.setAttribute('aria-expanded', String(!note.hidden));
  discover('butterfly');
}
invitation.addEventListener('click', reveal);
hero.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !note.hidden) {
    note.hidden = true;
    invitation.setAttribute('aria-expanded', 'false');
    invitation.focus();
  }
});
hero.addEventListener('pointermove', event => {
  if (!flight || event.pointerType !== 'mouse') return;
  const bounds = hero.getBoundingClientRect();
  pointer = { x: event.clientX-bounds.x, y: event.clientY-bounds.y };
});
hero.addEventListener('pointerleave', () => { pointer = null; });

function dispose() {
  cancelAnimationFrame(request);
  request = 0;
  flight = null;
  previous = undefined;
  canvas.hidden = true;
  invitation.hidden = !seen && !motion.matches;
}
function queue() {
  clearTimeout(timer);
  if (motion.matches) {
    invitation.hidden = false;
    invitation.classList.add('still-visitor');
    return;
  }
  invitation.classList.remove('still-visitor');
  if (!visible || document.hidden || flight) return;
  const delay = scheduledFirst ? 63000 + Math.random()*44000 : 5100 + Math.random()*3300;
  timer = setTimeout(visit,delay);
}
async function visit() {
  if (!visible || document.hidden || motion.matches) return;
  try { texture ||= await image('glasswing.webp'); } catch { return; }
  if (!visible || document.hidden || motion.matches) return;
  scheduledFirst = true;
  place();
  const fromRight = target.x < width * .58;
  flight = { species: { img:texture, size: clamp(width*.079, 42, 71), body: .501 },
    direction: fromRight ? -1 : 1, edge: fromRight ? width+42 : -42,
    x: fromRight ? width+42 : -42, y: height*.54, vx: 0, vy: 0, turn: 0,
    altitude: .23, phase: 0, rest: 0, seed: 2.8, glide: .13, perchAngle: .34 };
  animationTime = idle = 0;
  canvas.hidden = false;
  request = requestAnimationFrame(frame);
}
function frame(time) {
  if (!flight) return;
  const f = flight;
  const dt = previous ? Math.min(.055,(time-previous)/1000) : 0;
  previous = time;
  animationTime += dt;
  const a = animationTime;
  let x, y;
  if (a < 4.8) {
    const p = a / 4.8;
    const easeOut = 1 - (1-p) ** 1.72;
    const wave = (1-p) * Math.sin(p*10);
    x = mix(f.edge,target.x,easeOut) + wave * Math.min(26,width*.07);
    y = mix(height*.56,target.y,smooth(p)) + Math.sin(p*10.8) * (1-p) * Math.min(height*.11,62);
    f.rest = smooth((p-.83)/.17);
    f.altitude = (1-f.rest)*.35;
  } else if (idle < 7.8) {
    if (invitation.hidden) invitation.hidden = false;
    const nearby = pointer && Math.hypot(pointer.x-target.x,pointer.y-target.y) < 80;
    idle += dt * (nearby ? .76 : 1);
    x = target.x;
    y = target.y;
    f.rest = nearby ? .89 : 1;
    f.altitude = 0;
  } else {
    if (!seen && !note.hidden) note.hidden = true;
    const p = (idle-7.8) / 3.8;
    if (p >= 1) { dispose(); queue(); return; }
    idle += dt;
    x = mix(target.x, f.direction < 0 ? -48 : width+48, p ** 1.12);
    y = target.y + Math.sin(p*7)*19 - p * height*.30;
    f.rest = 1 - smooth(p*6);
    f.altitude = clamp(p*1.4)*.32;
  }
  if (dt) {
    f.vx = (x-f.x)/dt;
    f.vy = (y-f.y)/dt;
    f.turn = Math.sin(a*3.6)*.29;
  }
  f.x=x; f.y=y;
  f.phase += dt * (29 + 10*Math.sin(a*2.2)**2);
  f.glide = .12 + .55*smooth(Math.sin(a*2.16));
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  ctx.clearRect(0,0,width,height);
  drawButterfly(ctx,f,a);
  request = requestAnimationFrame(frame);
}
function check() {
  hero.classList.toggle('hero-visible', visible && !document.hidden);
  if (!visible || document.hidden || motion.matches) dispose();
  queue();
}
if (seen) invitation.hidden = false;
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; check(); }, { threshold: .32 }).observe(hero);
motion.addEventListener('change',check);
document.addEventListener('visibilitychange',check);
