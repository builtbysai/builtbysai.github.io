import { bindStage, clamp, ellipse, height, image, mix, motion, radial, seeded, surface, TAU, width } from './canvas.js?v=audit';

const blossoms = [
  { x: 459, y: 240, seed: .8 }, { x: 416, y: 411, seed: 2.9 }
];
const bodyWidth = 186;

function shelteredFlower(photograph, x, y, w, h) {
  const ctx = surface(w, h);
  ctx.drawImage(photograph, x / width * photograph.width, y / height * photograph.height,
    w / width * photograph.width, h / height * photograph.height, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  const edge = ctx.createRadialGradient(w * .50, h * .50, Math.min(w, h) * .14,
    w * .50, h * .50, Math.max(w, h) * .47);
  edge.addColorStop(0, '#fff');
  edge.addColorStop(.55, '#ffffffea');
  edge.addColorStop(1, '#fff0');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
  return { canvas: ctx.canvas, x, y, w, h };
}

function petalsMove(ctx, plate, sway, lift) {
  const { canvas, x, y, w, h } = plate;
  ctx.save();
  ctx.translate(x + w * .67, y + h * .51);
  ctx.rotate(sway * .008);
  ctx.drawImage(canvas, -w * .67 + sway * .5, -h * .51 + lift);
  ctx.restore();
}

function wingTrace(ctx, wing, time, side, level, posed = false) {
  const samples = posed ? 1 : 6;
  for (let tap = 0; tap < samples; tap++) {
    const phaseOffset = (tap - (samples - 1) / 2) * .56;
    const theta = posed ? (side < 0 ? -.8 : .26) : time + phaseOffset + (side < 0 ? .34 : 0);
    const elevation = Math.sin(theta);
    const sweep = Math.cos(theta);
    const reach = .34 + .66 * Math.abs(sweep);
    const bend = Math.sin(2 * theta);
    const length = (side < 0 ? 110 : 128) * reach;
    const chord = mix(.38, .71, .5 + .5 * Math.sin(theta + side * .7));
    ctx.save();
    ctx.globalAlpha = (posed ? .78 : (tap === 3 ? .40 : .145)) * (side < 0 ? .68 : 1);
    ctx.translate(-13 + side * 2, -4 + side * 2);
    ctx.rotate(-2.56 + elevation * (side < 0 ? .60 : .89) + bend * .11 - level * .12);
    ctx.transform(1, bend * .18, 0, 1, 0, 0);
    const depth = Math.max(10, length * wing.height / wing.width * chord);
    ctx.drawImage(wing, 0, -depth * .34, length, depth);
    ctx.restore();
  }
}

function bird(ctx, birdBody, wing, state, t) {
  const h = bodyWidth * birdBody.height / birdBody.width;
  const perched = state.mode === 'feed';
  const lean = state.lean * (perched ? .66 : 1);
  const scale = 1 + state.depth * .08;
  ctx.save();
  ctx.translate(state.x, state.y);
  ctx.scale(scale, scale);
  ctx.rotate(lean);
  wingTrace(ctx, wing, state.phase, -1, lean, motion.matches);
  ctx.drawImage(birdBody, -bodyWidth * .43, -h * .53, bodyWidth, h);
  wingTrace(ctx, wing, state.phase, 1, lean, motion.matches);
  if (perched && !motion.matches) {
    const glow = .045 + Math.sin(t * 2.1) * .027;
    ellipse(ctx, 34, -31, 21, 13, radial(ctx, 34, -31, 24, [[0, `rgba(241,136,100,${glow})`], [1, '#fff0']]));
  }
  ctx.restore();
}

export async function mount(canvas) {
  const [garden, body, wing] = await Promise.all(['hummingbird-habitat', 'hummingbird-body', 'hummingbird-wing'].map(n => image(n + '.webp')));
  const asters = [
    shelteredFlower(garden, 431, 174, 281, 163),
    shelteredFlower(garden, 397, 345, 267, 174)
  ];
  const rng = seeded(780);
  const sun = Array.from({ length: 13 }, () => ({
    x: rng() * width, y: 70 + rng() * 490, phase: rng() * 7, speed: rng() * 13 + 2, radius: .5 + rng() * 1.1
  }));

  const h = bodyWidth * body.height / body.width;
  const state = { x: 266, y: 339, vx: 0, vy: 0, lean: -.10, depth: 0, phase: 0,
    mode: 'hover', flower: 0, until: 1.65, poseX: 240, poseY: 334 };
  let cursor = null, lastInvite = -2.0;

  function position(p, t) {
    return { x: p.x + Math.sin(t * 1.22 + p.seed) * 1.9,
      y: p.y + Math.sin(t * .82 - p.seed) * 1.5 };
  }

  function choose(p) {
    return Math.hypot(p.x - blossoms[0].x, p.y - blossoms[0].y) <= Math.hypot(p.x - blossoms[1].x, p.y - blossoms[1].y) ? 0 : 1;
  }
  function visit(index, t) {
    lastInvite = t;
    state.flower = index;
    state.mode = 'approach';
    state.until = t + 3.9;
    if (motion.matches) {
      const target = blossoms[index];
      state.x = target.x - bodyWidth * .57;
      state.y = target.y + h * .46;
      state.lean = 0;
      state.mode = 'feed';
    }
  }
  function advance(dt, t) {
    if (!dt) return;
    if (cursor && t - cursor.since > .58 && t - lastInvite >= 4.1
        && Math.hypot(cursor.x - blossoms[choose(cursor)].x, cursor.y - blossoms[choose(cursor)].y) < 145) {
      visit(choose(cursor), t);
    }
    const target = position(blossoms[state.flower], t);
    let gx = state.poseX, gy = state.poseY;
    let speed = 4.2, friction = 6.4, desiredLean = -.10, desiredDepth = -.13;
    if (state.mode === 'approach' || state.mode === 'feed') {
      const feeding = state.mode === 'feed';
      gx = target.x - bodyWidth * .57 + (feeding ? Math.sin(t * 6.3) * 1.8 : 0);
      gy = target.y + h * .46;
      desiredLean = .006 + (feeding ? Math.sin(t * 4.6) * .012 : -.031);
      desiredDepth = 0;
      if (feeding) { friction = 11; speed = 9; }
      if (!feeding && (Math.hypot(gx - state.x, gy - state.y) < 10 || t > state.until)) {
        state.mode = 'feed';
        state.until = t + 2.4;
      } else if (feeding && t >= state.until) {
        state.mode = 'retreat';
        state.until = t + .75;
        state.poseX = clamp(state.x - 103, 150, 365);
        state.poseY = clamp(state.y - 57, 174, 421);
      }
    } else if (state.mode === 'retreat') {
      desiredLean = -.23;
      speed = 5.9;
      if (t >= state.until) {
        state.mode = 'hover';
        state.until = t + 1.7;
      }
    } else if (t >= state.until) {
      visit(1 - state.flower, t);
    }
    const dx = gx - state.x, dy = gy - state.y;
    const maxSpeed = state.mode === 'retreat' ? 249 : 207;
    const factor = Math.min(speed, maxSpeed / Math.max(1, Math.hypot(dx, dy)));
    const amount = 1 - Math.exp(-dt * friction);
    state.vx = mix(state.vx, dx * factor, amount);
    state.vy = mix(state.vy, dy * factor, amount);
    const stable = state.mode === 'feed' ? .14 : 1;
    state.x = clamp(state.x + (state.vx + Math.sin(t * 8.3) * 5.3 * stable) * dt, 122, 620);
    state.y = clamp(state.y + (state.vy + Math.sin(t * 5.1) * 8 * stable) * dt, 135, 515);
    state.lean = mix(state.lean, desiredLean + clamp(state.vx * .00058 + state.vy * .00045, -.17, .17), amount);
    state.depth = mix(state.depth, desiredDepth, dt * 2.7);
    // Multiple temporal samples depict the rapid figure-eight stroke without whole-frame flicker.
    state.phase = (state.phase + dt * TAU * (47 + (state.mode === 'retreat' ? 7 : 0) + Math.sin(t * 4.1) * 2)) % TAU;
  }

  bindStage(canvas, {
    draw(ctx, dt, t) {
      advance(dt, t);
      ctx.drawImage(garden, 0, 0, width, height);
      for (const [i, spray] of asters.entries()) {
        const feeding = i === state.flower && state.mode === 'feed';
        petalsMove(ctx, spray, Math.sin(t * .84 + i * 1.8) * (feeding ? 2.4 : 1.35),
          Math.sin(t * (feeding ? 3.9 : .72) + i) * (feeding ? .90 : .54));
      }
      bird(ctx, body, wing, state, t);
      if (!motion.matches) for (const p of sun) {
        const opacity = Math.max(0, Math.sin(t * .57 + p.phase)) * .31;
        if (!opacity) continue;
        ellipse(ctx, (p.x + t * p.speed) % (width + 9), p.y + Math.sin(p.phase + t * .72) * 8,
          p.radius, p.radius * .81, `rgba(250,235,179,${opacity})`);
      }
    },
    activate(p, t, event) { visit(event.detail ? choose(p) : 1 - state.flower, t); },
    move(p, t) {
      if (!cursor || Math.hypot(cursor.x - p.x, cursor.y - p.y) > 17) cursor = { ...p, since: t };
    },
    leave() { cursor = null; }
  });
}
