const seconds = 5.14;
const route = [
  // Seconds, position in portrait fractions, scale, roll, pitch
  [0, 0, 0, 1, 0, 0], [.19, 0, 0, 1, 0, 0], [.52, .027, -.038, 1.07, 12, -14],
  [1.17, .110, -.151, 1.13, 28, 13], [1.95, .015, -.260, 1.21, -19, 15],
  [2.75, -.213, -.214, 1.18, -32, -6], [3.46, -.179, -.071, 1.10, 23, -7],
  [4.20, -.009, -.069, 1.08, 29, 10], [4.78, .008, -.009, 1.015, 4, -4], [4.98, 0, 0, 1, 0, 0],
  [seconds, 0, 0, 1, 0, 0]
];
const limit = n => Math.max(0, Math.min(n, 1));
const ease = n => { n = limit(n); return n * n * (3 - 2 * n); };

function position(t) {
  let i = 0;
  while (i < route.length - 2 && t > route[i + 1][0]) i++;
  const a = route[i], b = route[i + 1];
  const before = route[Math.max(i - 1, 0)], after = route[Math.min(i + 2, route.length - 1)];
  const duration = b[0] - a[0];
  const u = limit((t - a[0]) / duration);
  return a.slice(1).map((start, axis) => {
    const k = axis + 1;
    const tangentStart = i <= 1 ? 0 : (b[k] - before[k]) / (b[0] - before[0]) * duration;
    const tangentEnd = i >= route.length - 3 ? 0 : (after[k] - a[k]) / (after[0] - a[0]) * duration;
    return (2 * u ** 3 - 3 * u ** 2 + 1) * start
      + (u ** 3 - 2 * u ** 2 + u) * tangentStart
      + (-2 * u ** 3 + 3 * u ** 2) * b[k]
      + (u ** 3 - u ** 2) * tangentEnd;
  });
}

const media = matchMedia('(prefers-reduced-motion: reduce)');
for (const portrait of document.querySelectorAll('.wings-portrait')) {
  const hotspot = portrait.querySelector('.wings-hotspot');
  const skin = portrait.querySelector('.wings-skin');
  const fly = portrait.querySelector('.wings-fly');
  const shadow = portrait.querySelector('.wings-shadow');
  const wings = [...fly.querySelectorAll('img')].slice(0, 2);
  const shadowWings = [...shadow.querySelectorAll('img')];
  const layers = [...portrait.querySelectorAll('[data-layer]')];
  let preparation;
  let frame = 0;
  let playing = false;
  let ticket = 0;
  let visible = false;

  function prepare() {
    preparation ||= Promise.all(layers.map(img => {
      img.src = new URL('assets/' + img.dataset.layer, import.meta.url).href;
      return img.decode();
    })).then(() => true, () => {
      preparation = null;
      return false;
    });
    return preparation;
  }

  function reset() {
    ticket++;
    cancelAnimationFrame(frame);
    playing = false;
    portrait.dataset.flight = 'resting';
    for (const layer of [skin, fly, shadow]) {
      layer.style.opacity = '0';
      layer.style.transform = '';
    }
    [...wings, ...shadowWings].forEach(wing => { wing.style.transform = ''; });
  }

  async function launch() {
    if (playing || media.matches) return;
    playing = true;
    const request = ++ticket;
    if (!await prepare() || request !== ticket || !visible || document.hidden || media.matches) {
      if (request === ticket) reset();
      return;
    }
    let start;
    portrait.dataset.flight = 'active';
    function render(now) {
      start ??= now;
      const t = (now - start) / 1000;
      if (t >= seconds) { reset(); return; }
      const [x, y, zoom, roll, pitch] = position(t);
      const lift = ease((t - .14) / .66) * ease((4.87 - t) / .55);
      const phase = Math.PI * 2 * (4.61 * t + .20 * Math.sin(t * 2.21));
      const power = .5 - .5 * Math.cos(phase);
      const gliding = ease((t - 1.72) / .20) * ease((2.46 - t) / .24);
      const fold = lift * (8 + (60 - gliding * 42) * power ** .76);
      const settle = ease(t / .16) * ease((seconds - t) / .17);
      const bounds = portrait.getBoundingClientRect();
      const tx = x * bounds.width;
      const ty = y * bounds.height + lift * Math.sin(phase) * 1.25;
      fly.style.transform = `translate3d(${tx}px,${ty}px,0) perspective(400px) rotate(${roll}deg) rotateX(${pitch}deg) scale(${zoom})`;
      wings.forEach((wing, i) => {
        const angle = (i ? -1 : 1) * (fold + lift * (i - .5) * Math.sin(t * 9) * 13);
        wing.style.transform = `rotateY(${angle}deg)`;
        shadowWings[i].style.transform = `scaleX(${Math.cos(angle * Math.PI / 180)})`;
      });
      skin.style.opacity = String(settle);
      fly.style.opacity = String(settle);
      shadow.style.opacity = String(settle * lift * (1 - limit(Math.abs(y) * 3)) * .17);
      shadow.style.transform = `translate(${tx + lift * 4}px,${ty + lift * 6}px) rotate(${roll}deg)`;
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !media.matches) prepare();
    if (!visible && playing) reset();
  }, { threshold: .05 });
  observer.observe(portrait);
  hotspot.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') launch();
  });
  hotspot.addEventListener('focus', prepare);
  hotspot.addEventListener('click', launch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  media.addEventListener('change', () => { if (media.matches) reset(); });
}
