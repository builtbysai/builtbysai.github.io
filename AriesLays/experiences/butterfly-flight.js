import { clamp, ellipse, mix, smooth } from './canvas.js?v=audit';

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

export function drawButterfly(ctx, f, t) {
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
