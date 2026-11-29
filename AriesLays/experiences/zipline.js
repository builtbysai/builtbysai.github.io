import { clamp, image, mix, motion } from './canvas.js?v=audit';

const photoWidth = 1400;
const photoHeight = 933;

export async function mount(dialog) {
  const canvas = dialog.querySelector('canvas');
  const photoElement = dialog.querySelector('img');
  const context = canvas.getContext('2d', { alpha: false });
  const [original, city, rider, tower] = await Promise.all([
    photoElement.decode().then(() => photoElement),
    image('zipline-city.webp'), image('zipline-rider.webp'), image('zipline-tower.webp')
  ]);
  const subject = { x: 568, y: 227, w: 228, h: 568 };
  const lookout = { x: 948, y: 0, w: 452, h: 933 };
  let frame = 0, start = 0, last = 0, active = false;
  let targetX = 0, targetY = 0, x = 0, y = 0, zoom = 1;
  let held = null;

  function size() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width) return;
    const density = Math.min(1.6, devicePixelRatio);
    const w = Math.min(photoWidth, Math.round(bounds.width * density));
    const h = Math.round(w * photoHeight / photoWidth);
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    if (dialog.open) paint(0);
  }

  function paint(time) {
    if (!canvas.width || !canvas.height) return;
    const density = canvas.width / photoWidth;
    context.setTransform(density, 0, 0, density, 0, 0);
    const displacement = Math.max(0, Math.abs(x) + Math.abs(y));
    if (motion.matches || (time < .26 && displacement < .014)) {
      context.drawImage(original, 0, 0, photoWidth, photoHeight);
      return;
    }

    context.save();
    context.translate(photoWidth / 2 + x * 18, photoHeight / 2 + y * 13);
    context.scale(zoom, zoom);
    context.translate(-photoWidth / 2, -photoHeight / 2);
    context.drawImage(city, 0, 0, photoWidth, photoHeight);
    const swing = Math.sin(time * 1.45) * .72;
    // Keep the rider rigid and retain the original photograph's proportions and grain.
    context.drawImage(tower, lookout.x + x * 6, lookout.y + y * 3, lookout.w, lookout.h);
    context.drawImage(rider, subject.x + x * 4.7 + swing, subject.y + y * 3.3, subject.w, subject.h);
    context.restore();
  }

  function tick(now) {
    frame = 0;
    if (!dialog.open || document.hidden || !active) return;
    if (!start) start = now;
    const t = (now - start) / 1000;
    const dt = last ? Math.min(.07, (now - last) / 1000) : 0;
    last = now;
    const ease = 1 - Math.exp(-dt * 6.1);
    const opening = 1 - Math.exp(-Math.max(0, t - .16) * 2);
    const idle = held ? 0 : Math.sin(t * .62) * .10 * opening;
    x = mix(x, targetX + idle, ease);
    y = mix(y, targetY + Math.sin(t * .49) * .065 * opening, ease);
    zoom = 1 + opening * .036 + (Math.abs(x) + Math.abs(y)) * .012;
    paint(t);
    if (!motion.matches) frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (!dialog.open || document.hidden || !active) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      return;
    }
    size();
    canvas.dataset.ready = '';
    if (motion.matches) paint(0);
    else if (!frame) frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(size);
  observer.observe(canvas);
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    sync();
  });
  dialog.addEventListener('close', () => {
    held = null;
    x = y = targetX = targetY = start = last = 0;
    zoom = 1;
    sync();
  });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || motion.matches) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, viewX: targetX, viewY: targetY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (motion.matches) return;
    const bounds = canvas.getBoundingClientRect();
    if (held?.id === event.pointerId) {
      targetX = clamp(held.viewX + (event.clientX - held.x) / (bounds.width * .32), -1, 1);
      targetY = clamp(held.viewY + (event.clientY - held.y) / (bounds.height * .33), -.8, .8);
    } else if (!held && event.pointerType === 'mouse') {
      targetX = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
      targetY = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -.8, .8);
    }
  });
  function release(event) {
    if (event.pointerId === held?.id) held = null;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointerleave', () => { if (!held) { targetX = 0; targetY = 0; } });
  canvas.addEventListener('keydown', event => {
    if (motion.matches) return;
    const direction = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.25], ArrowDown: [0, .25] }[event.key];
    if (!direction) return;
    event.preventDefault();
    targetX = clamp(targetX + direction[0], -1, 1);
    targetY = clamp(targetY + direction[1], -.8, .8);
  });
  sync();
}
