export const width = 800;
export const height = 600;
export const TAU = Math.PI * 2;
export const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export const mix = (a, b, amount) => a + (b - a) * amount;
export const smooth = n => {
  n = clamp(n);
  return n * n * (3 - 2 * n);
};
export const random = (min, max) => mix(min, max, Math.random());
export const asset = name => new URL(`assets/${name}`, import.meta.url).href;
export const image = name => {
  const result = new Image();
  result.src = asset(name);
  return result.decode().then(() => result);
};

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function surface(w = width, h = height) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

export function grain(ctx, opacity, light = false) {
  const tile = surface(190, 190);
  const data = tile.createImageData(190, 190);
  const rnd = seeded(840);
  for (let i = 0; i < data.data.length; i += 4) {
    const shade = light ? 255 : 34;
    data.data.set([shade, shade, shade, 255 * rnd() ** 2], i);
  }
  tile.putImageData(data, 0, 0);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = ctx.createPattern(tile.canvas, 'repeat');
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function ellipse(ctx, x, y, rx, ry, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function radial(ctx, x, y, radius, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

export function sprite(ctx, img, x, y, w, angle = 0, ratio = 1) {
  const h = w * img.height / img.width * ratio;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

export function bindStage(canvas, { draw, activate, move, leave, resize, press, cancel, transparent }) {
  const ctx = canvas.getContext('2d', { alpha: transparent || canvas.dataset.experience === 'pond' });
  const stage = canvas.parentElement;
  let active = false;
  let request = 0;
  let previous = null;
  let time = 0;
  let quality = 1, samples = 0, sampleTime = 0;

  function render(step = 0) {
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    draw(ctx, step, motion.matches ? 0 : time);
    if (!canvas.hasAttribute('data-rendered')) canvas.dataset.rendered = '';
  }

  function frame(now) {
    if (!active || document.hidden || motion.matches) {
      request = 0;
      previous = null;
      return;
    }
    const step = previous === null ? 0 : Math.min(.088, (now - previous) / 1000);
    previous = now;
    if (step > 0 && quality > .73) {
      samples++;
      sampleTime += step;
      if (samples === 16) {
        if (sampleTime / samples > .034) {
          quality *= .81;
          size();
        }
        samples = 0;
        sampleTime = 0;
      }
    }
    time += step;
    render(step);
    request = requestAnimationFrame(frame);
  }

  function sync() {
    if (active && !document.hidden && !motion.matches) {
      if (!request) request = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(request);
      request = 0;
      previous = null;
      samples = 0;
      sampleTime = 0;
    }
    if (active && !document.hidden) render();
  }

  const observer = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    sync();
  }, { threshold: .01 });
  observer.observe(stage);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  function size() {
    const bounds = canvas.getBoundingClientRect();
    const areaLimit = Math.sqrt(1120000 / Math.max(1, bounds.width * bounds.height));
    const density = Math.min(devicePixelRatio || 1, 1.75, areaLimit) * quality;
    const w = Math.max(1, Math.round(bounds.width * density));
    const h = Math.max(1, Math.round(bounds.height * density));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      resize?.(w, h);
    }
    if (active) render();
  }
  new ResizeObserver(size).observe(canvas);

  const point = event => {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * width / bounds.width,
      y: (event.clientY - bounds.top) * height / bounds.height
    };
  };
  canvas.addEventListener('click', event => {
    const p = event.detail ? point(event) : { x: width / 2, y: height / 2 };
    activate?.(p, time, event);
    if (motion.matches) render();
  });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      canvas.click();
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') move?.(point(event), time, event);
  });
  canvas.addEventListener('pointerleave', () => leave?.());
  if (press) canvas.addEventListener('pointerdown', event => press(point(event), time, event));
  if (cancel) canvas.addEventListener('pointercancel', cancel);
  return render;
}
