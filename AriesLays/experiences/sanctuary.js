import { bindStage, clamp, ellipse, height, image, mix, motion, random, seeded, smooth, sprite, TAU, width } from './canvas.js?v=audit';

const species = [
  { name: 'morpho', size: 141, beats: 4.6, speed: 91, lift: .92, turn: 3.1, body: .499 },
  { name: 'swallowtail', size: 118, beats: 5.5, speed: 109, lift: 1.10, turn: 3.5, body: .498 },
  { name: 'glasswing', size: 98, beats: 6.5, speed: 69, lift: .73, turn: 4.5, body: .501 },
  { name: 'monarch', size: 116, beats: 5.05, speed: 83, lift: 1.06, turn: 2.8, body: .504 }
];

const flowering = [
  { x: 137, y: 349, rootX: 41, rootY: 576, seed: .7, size: 47, type: 0, angle: -.37 },
  { x: 631, y: 432, rootX: 756, rootY: 640, seed: 2.2, size: 53, type: 1, angle: .21 },
  { x: 709, y: 479, rootX: 804, rootY: 629, seed: 4.1, size: 39, type: 0, angle: -.48 }
];

function breeze(t, seed) {
  return Math.sin(t * .68 + seed) * 3.3 + Math.sin(t * 1.56 - seed * .7) * 1.3;
}

function flowerPosition(flower, t) {
  return { x: flower.x + breeze(t, flower.seed), y: flower.y + Math.sin(t * .91 + flower.seed) * 1.45 };
}

function branch(ctx, flower, floweringImages, time) {
  const p = flowerPosition(flower, time);
  const { rootX, rootY } = flower;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.bezierCurveTo(rootX + (p.x - rootX) * .64, rootY - 130, p.x - 20, p.y + 56, p.x, p.y);
  ctx.strokeStyle = '#66734a';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  for (const [i, part] of [.40,.60,.78].entries()) {
    const x = mix(rootX, p.x, part ** .68);
    const y = mix(rootY, p.y, part);
    const growth = (1 - part) * 84;
    const turn = i % 2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + turn * growth * .38, y - growth * .64, x + turn * growth, y - growth * .9);
    ctx.quadraticCurveTo(x + turn * growth * .55, y + growth * .2, x, y);
    ctx.fillStyle = i % 2 ? '#7c84569c' : '#5e6a449e';
    ctx.fill();
  }
  ctx.globalAlpha = .90;
  sprite(ctx, floweringImages[flower.type], p.x, p.y, flower.size, flower.angle + breeze(time, flower.seed) * .045, .67);
  ctx.restore();
}

function wing(ctx, img, origin, side, width, h, angle, bank, beat) {
  const segments = 6;
  const span = side < 0 ? origin : img.width - origin;
  let project = 0;
  for (let i = 0; i < segments; i++) {
    const progress = i / segments;
    const next = (i + 1) / segments;
    const twist = (beat * .20 + side * bank * .14) * progress;
    const step = width * clamp(Math.cos(angle + twist), .09, 1) / segments;
    const outer = project + step;
    const a = Math.floor(span * progress);
    const b = Math.floor(span * next);
    const sx = side < 0 ? origin - b : origin + a;
    const y = -(Math.sin(angle) * .29 + side * bank * .22) * h * progress ** 1.28;
    const shorten = 1 - .13 * Math.sin(angle) * progress;
    ctx.drawImage(img, sx, 0, b - a, img.height, side < 0 ? -outer : project,
      -h / 2 + y, step + .58, h * shorten);
    project = outer;
  }
}

function drawButterfly(ctx, f, t) {
  const { img, size, body } = f.species;
  const rest = smooth(f.rest);
  const speed = Math.hypot(f.vx, f.vy);
  const power = .5 + Math.sin(f.phase) * .5;
  const upstroke = Math.sin(f.phase - .68);
  const fold = mix(mix(.14 + (1 - power) ** .73 * 1.24, .19, f.glide), .70 + Math.sin(t * .9 + f.seed) * .60, rest);
  const bank = clamp(f.turn, -.32, .32) * (1 - rest);
  const w = size * (1 + f.altitude * .125);
  const h = w * img.height / img.width * mix(.84, 1, clamp(speed / 91 + rest * .65));
  const middle = Math.round(img.width * body);
  ctx.save();
  ctx.translate(f.x, f.y - f.altitude * 16 - (1 - rest) * Math.cos(f.phase) * .8);
  const heading = clamp(f.vx * .007, -.55, .55) + bank * .43;
  ctx.rotate(mix(heading, f.perchAngle, rest));
  if (rest > .03) ellipse(ctx, 4, h * .24, w * .18, h * .10, `rgba(41,53,22,${rest * .17})`, .19);
  for (const side of [-1, 1]) {
    wing(ctx, img, middle, side, w / 2, h,
      clamp(fold + side * bank * .73, .03, 1.49), bank, upstroke);
  }
  ctx.drawImage(img, middle - 5, 0, 10, img.height, -w * .012, -h / 2, w * .024, h);
  ctx.restore();
}

export async function mount(canvas) {
  const artwork = Promise.all(['sanctuary', 'cosmos', 'hellebore'].map(item => image(item + '.webp')));
  await Promise.all(species.map(async item => { item.img = await image(item.name + '.webp'); }));
  const [meadow, ...floweringImages] = await artwork;
  const initial = [[160,183], [557,198], [318,364], [655,342]];
  const butterflies = species.map((kind, i) => ({
    species: kind, seed: i * 6.71 + 1.8, phase: 1.35 + i * 1.63, x: initial[i][0], y: initial[i][1],
    vx: 0, vy: 0, turn: 0, rest: 0, glide: 0, altitude: .32 + i * .13,
    perchAngle: [-.21, .34, .16, -.40][i], mode: 'fly',
    goal: { x: random(100, 690), y: random(120, 460) }, expires: .54 + i * .8,
    flower: null, altitudeGoal: .4
  }));
  const rng = seeded(53);
  const pollen = Array.from({ length: 11 }, () => ({ x: rng() * width, y: 70 + rng() * 500, speed: 3 + rng() * 12, phase: rng() * 8 }));
  let pointer = null, appointed = null, inviteAfter = 0;

  function target(f, t, canLand) {
    const occupied = butterflies.filter(b => b !== f).map(b => b.flower);
    const available = flowering.filter(flower => !occupied.includes(flower));
    if (canLand && available.length && Math.random() < .36) {
      const nearest = available.sort((a, b) => Math.hypot(f.x - a.x, f.y - a.y) - Math.hypot(f.x - b.x, f.y - b.y))[0];
      f.flower = nearest;
      f.mode = 'approach';
      f.expires = t + 8.5;
      return;
    }
    f.flower = null;
    f.mode = 'fly';
    f.goal = {
      x: clamp(f.x + (f.x < 400 ? 1 : -1) * random(64, 350) + random(-110, 110), 81, 719),
      y: clamp(f.y + random(-295, 260), 82, 503)
    };
    f.altitudeGoal = random(.12, 1);
    f.expires = t + random(2.6, 6);
  }

  function invite(p, time, type) {
    if (type === 'touch' && pointer?.touch && Math.hypot(p.x - pointer.x, p.y - pointer.y) < 20) {
      pointer.since = Math.min(pointer.since, time - .65);
      pointer.ends = time + 7.5;
      return;
    }
    if (type === 'mouse' && pointer && Math.hypot(p.x - pointer.x, p.y - pointer.y) < 14) return;
    const rush = pointer ? Math.hypot(p.x - pointer.x, p.y - pointer.y) / Math.max(.085, time - pointer.at) : 0;
    if (appointed?.mode === 'approach' && rush > 110 && type === 'mouse') {
      target(appointed, time, false);
      appointed = null;
    }
    pointer = { x: p.x, y: p.y, since: time - (type === 'tap' ? .85 : 0),
      at: time, ends: type === 'mouse' ? Infinity : time + 8, touch: type !== 'mouse', rush };
    if (type === 'tap' && motion.matches) {
      const nearest = butterflies.reduce((a, b) => Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
      nearest.x = clamp(p.x + 21, 67, 733);
      nearest.y = clamp(p.y - 10, 65, 528);
      nearest.rest = 1;
      nearest.altitude = 0;
    }
  }

  function update(f, dt, t) {
    if (!dt) return;
    const at = f.flower ? flowerPosition(f.flower, t) : f.goal;
    const dx = at.x - f.x;
    const dy = at.y - 7 - f.y;
    const distance = Math.hypot(dx, dy);
    const wasNear = pointer && t - pointer.at < .33 && Math.hypot(f.x - pointer.x, f.y - pointer.y) < 105;
    if (wasNear && pointer.rush > 275 && f !== appointed) {
      if (f.mode !== 'dart' || t > f.expires) {
        f.flower = null;
        f.mode = 'dart';
        f.goal = { x: clamp(f.x + Math.sign(f.x - pointer.x) * 120, 65, 735), y: clamp(f.y - 84, 67, 520) };
        f.altitudeGoal = .93;
        f.expires = t + .86;
      }
    } else if (f.mode === 'approach' && distance < 7) {
      f.mode = 'rest';
      f.expires = t + random(2.1, 5.1);
    } else if (t >= f.expires) {
      if (f === appointed) appointed = null;
      target(f, t, f.mode === 'fly');
    }

    const resting = f.mode === 'rest';
    const settling = f.mode === 'approach';
    f.rest = mix(f.rest, resting ? 1 : 0, 1 - Math.exp(-dt * (resting ? 5.1 : 10)));
    const glideTarget = f.mode === 'fly' ? smooth((Math.sin(t * .91 + f.seed) - .05) * 1.55) : 0;
    f.glide = mix(f.glide, glideTarget, dt * Math.min(1 / dt, 4));
    const altitude = resting ? 0 : settling ? clamp(distance / 165) * .62 : f.altitudeGoal;
    f.altitude = mix(f.altitude, altitude, 1 - Math.exp(-dt * (settling ? 4 : 1.8)));
    const velocity = f.species.speed * (f.mode === 'dart' ? 1.62 : 1) * (1 + .16 * Math.sin(t * 1.24 + f.seed) + f.glide * .11);
    const bias = Math.min(velocity / Math.max(distance, 1), resting ? 5.3 : settling ? 1.56 : .92);
    const turbulence = smooth(distance / 98) * (settling || resting ? 8 : 22);
    const vx = dx * bias + Math.sin(t * 1.91 + f.seed) * turbulence;
    const vy = dy * bias + Math.sin(t * 2.62 - f.seed * .62) * turbulence * .66;
    const previous = f.vx;
    const drag = 1 - Math.exp(-dt * (resting ? 7 : f.species.turn));
    f.vx = mix(f.vx, vx, drag);
    f.vy = mix(f.vy, vy, drag);
    f.turn = mix(f.turn, clamp((f.vx - previous) / Math.max(dt, .01) * .0026, -.5, .5), Math.min(1, dt * 6));
    f.x = clamp(f.x + f.vx * dt, 51, width - 51);
    f.y = clamp(f.y + f.vy * dt, 59, height - 48);
    f.phase += dt * TAU * f.species.beats * (1 + Math.sin(t * 1.21 + f.seed) * .17 + (f.mode === 'dart' ? .30 : 0));
  }

  bindStage(canvas, {
    draw(ctx, dt, t) {
      ctx.drawImage(meadow, 0, 0, width, height);
      for (const flower of flowering) branch(ctx, flower, floweringImages, t);
      if (dt && pointer && pointer.ends > t && t - pointer.since > .88 && t > inviteAfter) {
        appointed = butterflies.filter(f => f.mode === 'fly').sort((a, b) =>
          Math.hypot(a.x - pointer.x, a.y - pointer.y) - Math.hypot(b.x - pointer.x, b.y - pointer.y))[0] ?? null;
        if (appointed) {
          appointed.goal = { x: clamp(pointer.x + 23, 64, 736), y: clamp(pointer.y + 4, 68, 526) };
          appointed.flower = null;
          appointed.mode = 'approach';
          appointed.expires = t + 7.7;
          inviteAfter = t + 9.5;
        }
      }
      for (const butterfly of butterflies) update(butterfly, dt, t);
      for (const butterfly of [...butterflies].sort((a, b) => a.y - b.y)) drawButterfly(ctx, butterfly, t);
      if (!motion.matches) for (const dot of pollen) {
        const alpha = Math.max(0, Math.sin(dot.phase + t * .74)) * .34;
        if (!alpha) continue;
        ellipse(ctx, (dot.x + dot.speed * t) % (width + 10), dot.y + Math.sin(t * .5 + dot.phase) * 11,
          1.0, .83, `rgba(247,233,179,${alpha})`);
      }
    },
    activate: (p, t) => invite(p, t, 'tap'),
    move: (p, t) => invite(p, t, 'mouse'),
    press(p, t, event) { if (event.pointerType === 'touch') invite(p, t, 'touch'); },
    cancel() { if (pointer?.touch) pointer = null; },
    leave() { if (pointer?.ends === Infinity) pointer = null; }
  });
}
