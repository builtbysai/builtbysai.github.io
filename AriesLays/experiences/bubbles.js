import { bindStage, clamp, ellipse, grain, height, mix, motion, radial, random, seeded, surface, TAU, width } from './canvas.js?v=audit';

function backdrop() {
  const ctx = surface();
  const wash = ctx.createLinearGradient(120, 0, 700, 600);
  wash.addColorStop(0, '#d1adb8');
  wash.addColorStop(.46, '#d6bac8');
  wash.addColorStop(1, '#7f789c');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  const rnd = seeded(24);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * width, y = rnd() * height, radius = 26 + rnd() ** 2 * 175;
    ellipse(ctx, x, y, radius, radius, radial(ctx, x, y, radius, [[0, '#ffe7cc65'], [.15, '#ffe2dc55'], [.8, '#ffded715'], [1, '#ffefe100']]));
  }
  grain(ctx, .11);
  return ctx.canvas;
}

function filmTexture(seed) {
  const size = 144;
  const ctx = surface(size, size);
  const pixels = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + .5) / (size / 2) - 1;
      const y = (py + .5) / (size / 2) - 1;
      const radius = Math.hypot(x, y);
      if (radius > 1) continue;
      const normal = Math.sqrt(1 - radius * radius);
      const film = 235 + seed * 82 + y * 124 + Math.sin(x * 4.1 + y * 5.7 + seed * 4) * 43
        + Math.cos(x * 10.4 - y * 7.2) * 13;
      const incidence = Math.sqrt(1 - (1 - normal * normal) / 1.77);
      const reflected = [650, 532, 446].map(wavelength => .5 - .5 * Math.cos(TAU * 2.667 * film * incidence / wavelength));
      const offset = (py * size + px) * 4;
      const rim = Math.exp(-((radius - .977) ** 2) * 1460);
      const rainbow = .46 * radius ** 2;
      pixels.data[offset] = 116 + reflected[0] * 128 + rim * 34;
      pixels.data[offset + 1] = 129 + reflected[1] * 115 + rim * 31;
      pixels.data[offset + 2] = 155 + reflected[2] * 100 + rim * 25;
      pixels.data[offset + 3] = 255 * (.06 + rainbow + rim * .37) * clamp((1 - radius) * 95);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const radius = size / 2;
  ctx.translate(radius, radius);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * (.917 - i * .055), Math.PI * (1.05 + i * .085), Math.PI * (1.42 + i * .026));
    ctx.lineWidth = [2.5, 1, 1.5][i];
    ctx.strokeStyle = ['#fff7e8ed', '#e2f5eef0', '#ffe0f19c'][i];
    ctx.stroke();
  }
  ellipse(ctx, -22, -33, 15, 4.4, '#fff7f1de', -.50);
  ellipse(ctx, 35, 37, 11.2, 3.4, '#fff9ecb2', -.62);
  return ctx.canvas;
}

function soundPlayer() {
  let audio, output, noise, lastPop = -1;
  const preferences = 'arieslays-sound-v1';
  function getMasterMute(value) {
    try { return JSON.parse(value)?.muted === true; } catch { return false; }
  }
  let muted = false;
  try {
    muted = getMasterMute(localStorage.getItem(preferences));
    if (window.parent !== window) muted = window.parent.arieslaysMixerMuted ?? muted;
  } catch { /* Play is still available when storage is disabled. */ }
  function setMute(value) {
    muted = value;
    if (output) output.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, .012);
  }
  window.addEventListener('storage', event => {
    if (event.key === preferences || event.key === null) setMute(getMasterMute(event.newValue));
  });
  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'arieslays-master-mute') {
      setMute(event.data.muted === true);
    }
  });
  function masterMuted() {
    try {
      if (window.parent !== window && typeof window.parent.arieslaysMixerMuted === 'boolean') {
        return window.parent.arieslaysMixerMuted;
      }
      return getMasterMute(localStorage.getItem(preferences));
    } catch { return muted; }
  }
  return radius => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || masterMuted()) return;
    try {
      if (!audio) {
        audio = new Audio();
        output = audio.createGain();
        output.connect(audio.destination);
      }
      if (!noise) {
        noise = audio.createBuffer(1, Math.round(audio.sampleRate * .085), audio.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
      }
      audio.resume().catch(() => {});
      const t = audio.currentTime;
      if (t - lastPop < .067) return;
      lastPop = t;
      if (window.parent !== window) window.parent.postMessage({ type: 'arieslays-bubble-pop' }, location.origin);
      const thud = audio.createOscillator();
      const thudGain = audio.createGain();
      thud.frequency.setValueAtTime(720 - radius * 4, t);
      thud.frequency.exponentialRampToValueAtTime(93, t + .07);
      thudGain.gain.setValueAtTime(.0001, t);
      thudGain.gain.exponentialRampToValueAtTime(.14, t + .006);
      thudGain.gain.exponentialRampToValueAtTime(.0001, t + .102);
      thud.connect(thudGain).connect(output);
      thud.start(t);
      thud.stop(t + .11);
      const snap = audio.createBufferSource();
      const band = audio.createBiquadFilter();
      const level = audio.createGain();
      snap.buffer = noise;
      band.type = 'bandpass';
      band.frequency.value = 1450 + radius * 14;
      band.Q.value = .9;
      level.gain.setValueAtTime(.15, t);
      level.gain.exponentialRampToValueAtTime(.0001, t + .061);
      snap.connect(band).connect(level).connect(output);
      snap.start(t);
    } catch { /* Audio remains optional on browsers without an available output. */ }
  };
}

export function mount(canvas) {
  const plate = backdrop();
  const films = Array.from({ length: 9 }, (_, i) => filmTexture(i / 9));
  const positions = [[102,272,43],[172,421,63],[275,145,40],[385,305,75],[484,164,50],[586,382,82],
    [658,203,37],[735,310,53],[265,540,37],[475,500,38],[613,542,24],[115,107,23],[722,490,39]];
  const makeBubble = (x, y, radius = random(18, 72)) => ({
    x, y, radius, speed: 8 + 650 / (radius + 22) + random(-5, 8),
    drift: random(-13, 13), seed: random(0, 20), turn: random(-.6, .6), film: Math.floor(random(0, films.length))
  });
  const bubbles = positions.map(([x, y, radius]) => makeBubble(x, y, radius));
  const play = soundPlayer();
  const counter = document.querySelector('#bubble-count');
  const toggle = document.querySelector('#bubble-sound');
  let sound = false;
  let pops = 0;
  let bursts = [];

  function pop(index) {
    if (index < 0) return;
    const b = bubbles[index];
    if (!motion.matches) {
      const flecks = Array.from({ length: Math.round(10 + b.radius * .15) }, (_, i) => {
        const angle = i * 2.39996 + random(-.2, .2);
        const speed = random(23, 94);
        return { angle, speed, size: random(.65, 2.4) };
      });
      if (bursts.length === 9) bursts.shift();
      bursts.push({ ...b, age: 0, flecks });
    }
    bubbles[index] = makeBubble(motion.matches ? b.x : random(50, 750), motion.matches ? b.y : height + 83);
    counter.textContent = `${++pops} popped`;
    if (sound) play(b.radius);
  }
  toggle.addEventListener('click', () => {
    sound = !sound;
    toggle.textContent = sound ? 'Sound on' : 'Sound off';
    toggle.setAttribute('aria-pressed', String(sound));
    if (sound) play(40);
  });

  function soap(ctx, bubble, t) {
    const r = bubble.radius;
    const { x, y, seed } = bubble;
    const squeeze = Math.sin(t * 1.8 + seed) * .035 + Math.sin(t * 3.6 + seed) * .013;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + squeeze, 1 - squeeze * .76);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - .45, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = .19;
    ctx.translate(-x, -y);
    const sample = Math.max(1, Math.min(r * 1.65, width - 1));
    const sx = clamp(x - r * .71, 0, width - sample);
    const sy = clamp(y - r * .98, 0, height - sample);
    ctx.drawImage(plate, sx, sy, sample, sample, x-r, y-r, r*2, r*2);
    ctx.restore();
    ctx.rotate(bubble.turn + Math.sin(t * .55 + seed) * .2);
    ctx.drawImage(films[bubble.film], -r, -r, 2*r, 2*r);
    ctx.restore();
  }

  bindStage(canvas, {
    draw(ctx, dt, t) {
      ctx.drawImage(plate, 0, 0);
      for (const b of bubbles) {
        b.y -= b.speed * dt;
        b.x += (b.drift + Math.sin(t * .69 + b.seed) * 13) * dt;
        if (b.x < b.radius * .38 || b.x > width - b.radius * .38) b.drift = (b.x < width / 2 ? 1 : -1) * 17;
        if (b.y < -b.radius) Object.assign(b, makeBubble(random(70, 730), height + 75));
        soap(ctx, b, t);
      }
      for (const burst of bursts) {
        burst.age += dt;
        const a = burst.age;
        const r = burst.radius;
        ctx.save();
        ctx.translate(burst.x, burst.y);
        if (a < .19) {
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            const phase = burst.seed + i * 1.45;
            ctx.arc(0, 0, r * (1 + a * 1.09), phase, phase + mix(.96, .11, a / .19));
            ctx.strokeStyle = `rgba(255,241,240,${.66 * (1 - a / .19)})`;
            ctx.stroke();
          }
        }
        ctx.globalAlpha = clamp((.60 - a) / .43) * .87;
        for (const p of burst.flecks) {
          const travel = r * .83 + p.speed * (1 - Math.exp(-a * 2.3)) / 2.3;
          const x = Math.cos(p.angle) * travel;
          const y = Math.sin(p.angle) * travel + a * a * 83;
          ellipse(ctx, x, y, p.size, p.size * 1.25, '#f8ddf4', p.angle);
          ellipse(ctx, x - .4, y - .55, p.size * .44, p.size * .39, '#fff8e6');
        }
        ctx.restore();
      }
      bursts = bursts.filter(b => b.age < .61);
    },
    activate(p, _, event) {
      if (!event.detail) {
        pop(bubbles.findIndex(b => b.y > b.radius && b.y < height - b.radius));
        return;
      }
      const tolerance = event.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches ? 13 : 5;
      pop(bubbles.findLastIndex(b => Math.hypot(b.x - p.x, b.y - p.y) <= b.radius + tolerance));
    }
  });
}
