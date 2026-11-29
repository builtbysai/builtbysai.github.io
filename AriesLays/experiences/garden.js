import { bindStage, clamp, ellipse, grain, height, image, mix, motion, radial, seeded, smooth, sprite, surface, width } from './canvas.js?v=audit';
import { mountJournal } from './garden-journal.js?v=living';
import { drawButterfly } from './butterfly-flight.js?v=living';

const species = [
  { name: 'tulip', size: 88, height: 230, leaf: 97, bend: .21, narrow: .23 },
  { name: 'rose', size: 123, height: 205, leaf: 58, bend: .24, narrow: .34 },
  { name: 'sunflower', size: 135, height: 293, leaf: 90, bend: .14, narrow: .41 },
  { name: 'orchid', size: 93, height: 204, leaf: 100, bend: .33, narrow: .19 },
  { name: 'cosmos', size: 84, height: 271, leaf: 73, bend: .36, narrow: .09 },
  { name: 'hellebore', size: 106, height: 161, leaf: 70, bend: .27, narrow: .27 }
];

function background(meadow) {
  const ctx = surface();
  ctx.drawImage(meadow, 0, 0, width, height);
  ctx.fillStyle = radial(ctx, 376, 138, 502, [[0, '#fff4d85c'], [.58, '#f6ebcd41'], [1, '#dbd7ac10']]);
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = radial(ctx, 430, 735, 429, [[0, '#4e532d77'], [.64, '#76794d25'], [1, '#c7c6a400']]);
  ctx.fillRect(0, 0, width, height);
  const random = seeded(61);
  for (let i = 0; i < 2450; i++) {
    const y = 479 + random() ** .55 * 128;
    const x = random() * width;
    const length = 2 + random() ** 2 * 17;
    ctx.strokeStyle = i % 3 ? '#737a4527' : '#fff8d851';
    ctx.lineWidth = .3 + random() * .7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 1, y - length * .7, x + (random() - .5) * 11, y - length);
    ctx.stroke();
  }
  for (let i = 0; i < 190; i++) {
    const x = random() * width;
    const y = 552 + random() * 57;
    const length = 9 + random() ** 2 * 66;
    const lean = (random() - .5) * length * 1.14;
    ctx.strokeStyle = i % 3 ? '#6874473b' : '#f6eec552';
    ctx.lineWidth = .4 + random() * 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * .21, y - length * .65, x + lean, y - length);
    ctx.stroke();
  }
  grain(ctx, .10);
  grain(ctx, .09, true);
  return ctx.canvas;
}

function drawLeaf(ctx, x, y, length, angle, narrow, light) {
  const breadth = length * narrow;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const color = ctx.createLinearGradient(0, -breadth, 0, breadth);
  color.addColorStop(0, light ? '#9c9c59' : '#5c6a41');
  color.addColorStop(.53, light ? '#768349' : '#495b38');
  color.addColorStop(.54, light ? '#929959' : '#69764a');
  color.addColorStop(1, '#495e3f');
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * .29, -breadth * 1.1, length * .77, -breadth * .64, length, -breadth * .18);
  ctx.bezierCurveTo(length * .66, breadth * .18, length * .42, breadth * .99, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#d8d6a66b';
  ctx.lineWidth = .55;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(length * .62, -breadth * .09, length * .95, -breadth * .18);
  for (let i = 2; i < 7; i++) {
    const at = i / 8;
    ctx.moveTo(length * at, -breadth * at * .18);
    ctx.quadraticCurveTo(length * (at + .1), -breadth * .28, length * (at + .18), -breadth * .44 * Math.sin(at * Math.PI));
    ctx.moveTo(length * at, -breadth * at * .18);
    ctx.quadraticCurveTo(length * (at + .1), breadth * .21, length * (at + .12), breadth * .37 * Math.sin(at * Math.PI));
  }
  ctx.stroke();
  ctx.restore();
}


function tip(ctx, flower, x, y, size, angle, open) {
  if (open > .992) {
    sprite(ctx, flower, x, y, size, angle);
    return;
  }
  const finalHeight = size * flower.height / flower.width;
  // The base stays seated in the calyx while the outer petals open from the center.
  const segments = 18;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let i = 0; i < segments; i++) {
    const start = Math.floor(i * flower.width / segments);
    const end = Math.floor((i + 1) * flower.width / segments);
    const position = (i + .5) / segments - .5;
    const outward = Math.abs(position) * 2;
    const spread = smooth((open - outward * .22) / .78);
    const reach = mix(.35, 1, spread);
    const xPosition = position * size * reach;
    const segmentWidth = size / segments * (reach + spread * outward * .45) + .7;
    const h = finalHeight * mix(.59, 1, spread);
    const curl = (1 - spread) * outward * finalHeight * .26;
    ctx.drawImage(flower, start, 0, end - start, flower.height,
      xPosition - segmentWidth / 2, finalHeight * .5 - h + curl, segmentWidth, h);
  }
  ctx.restore();
}

function renderPlant(ctx, plant, t) {
  const { age, x, base, scale, lean, phase, kind, dim, matureHeight, flower } = plant;
  const type = species[kind];
  const growth = smooth(age / 1.95);
  const sway = Math.sin(t * 1.23 + phase) * 7 + Math.sin(t * 2.11 + phase) * 2.3;
  const stalk = part => ({
    x: x + (lean + sway) * part ** 2 + Math.sin(part * Math.PI) * lean * -.37,
    y: base - matureHeight * part
  });
  ctx.save();
  ctx.globalAlpha = dim;
  ctx.lineCap = 'round';
  const stemColor = ctx.createLinearGradient(x, base - matureHeight, x, base);
  stemColor.addColorStop(0, '#859052');
  stemColor.addColorStop(1, '#384e31');
  for (let offset of [0, .9]) {
    ctx.strokeStyle = offset ? '#c3c08489' : stemColor;
    ctx.lineWidth = (offset ? .7 : 3.8) * scale;
    ctx.beginPath();
    ctx.moveTo(x + offset, base);
    for (let i = 1; i <= 16; i++) {
      const p = stalk(growth * i / 16);
      ctx.lineTo(p.x + offset, p.y);
    }
    ctx.stroke();
  }
  for (const [index, at] of (kind === 3 ? [.12, .18, .64] : [.16, .35, .54, .73]).entries()) {
    const emerge = smooth((growth - at) * 5);
    if (!emerge) continue;
    const p = stalk(at);
    const right = (index + plant.side) % 2;
    const branchAngle = right ? -.44 : Math.PI + .48;
    const len = type.leaf * scale * (1 - at * .55) * emerge;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    const bx = p.x + (right ? 1 : -1) * len * .19;
    const by = p.y - len * .17;
    ctx.quadraticCurveTo(p.x + (right ? 1 : -1) * len * .05, p.y - 3, bx, by);
    ctx.strokeStyle = '#627448';
    ctx.lineWidth = 1.65 * scale;
    ctx.stroke();
    drawLeaf(ctx, bx, by, len, branchAngle + sway * .009 + (right ? -.5 : .5) * (1 - emerge), type.narrow, index % 2);
    if (kind === 1 || kind === 4 || kind === 5) {
      drawLeaf(ctx, mix(p.x, bx, .67), mix(p.y, by, .67), len * .52, branchAngle + (right ? -.58 : .58), type.narrow, true);
    }
  }
  const head = stalk(growth);
  const open = smooth((age - 1.45) / 1.25);
  if (age > .46) {
    const bud = smooth((age - .46) / .65);
    ellipse(ctx, head.x, head.y - 7 * scale, 6 * scale * bud * (1 - .86 * open), 15 * scale * bud, '#7c854a', lean * .01);
  }
  if (open > 0) {
    const flowerWidth = type.size * scale;
    const flowerY = head.y - flowerWidth * flower.height / flower.width * .29;
    ctx.globalAlpha *= smooth(open * 5);
    tip(ctx, flower, head.x, flowerY, flowerWidth, plant.angle + sway * .011, open);
    if (kind === 3 || kind === 4) {
      const p = stalk(.76);
      const direction = plant.side === 1 ? -1 : 1;
      const branchX = p.x + direction * (kind === 3 ? 39 : 54) * scale * open;
      const branchY = p.y - 33 * scale * open;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + direction * 17 * scale, p.y - 25, branchX, branchY);
      ctx.strokeStyle = '#64744b';
      ctx.lineWidth = 1.7 * scale;
      ctx.stroke();
      tip(ctx, flower, branchX, branchY - 12 * scale, flowerWidth * .56, direction * .42, smooth((open - .12) / .88));
    }
  }
  ctx.restore();
}

const matureTop = 34;

function paintMaturePlants(plants, groups) {
  for (const ctx of groups) {
    ctx.setTransform(1, 0, 0, 1, 0, -matureTop);
    ctx.clearRect(0, matureTop, width, height - matureTop);
  }
  for (const plant of plants) {
    if (plant.age < 3) continue;
    const ctx = groups[plant.base < 546 ? 0 : plant.base < 570 ? 1 : 2];
    ellipse(ctx, plant.x + 12, plant.base + 2, 18 * plant.scale, 4.7, '#3b3b2342', -.12);
    renderPlant(ctx, plant, 0);
  }
}

function swayLayers(ctx, layers, time) {
  for (let i = 0; i < layers.length; i++) {
    const strength = 3.1 + i * 2.15;
    const sway = Math.sin(time * 1.23 + i * .83) * strength + Math.sin(time * .62 + i) * 2.7;
    ctx.save();
    ctx.translate(0, 557 + i * 9);
    ctx.transform(1, 0, -sway / 315, 1, 0, 0);
    ctx.drawImage(layers[i], 0, matureTop - 557 - i * 9);
    ctx.restore();
  }
}

export async function mount(canvas) {
  const colors = [[.9,-6],[.97,4],[1.04,-3],[1.10,7],[.97,-9]];
  await Promise.all(species.map(async type => {
    const bloom = await image(type.name + '.webp');
    type.tints = colors.map(([brightness, hue]) => {
      const ctx = surface(bloom.width, bloom.height);
      ctx.filter = `brightness(${brightness}) hue-rotate(${hue}deg)`;
      ctx.drawImage(bloom, 0, 0);
      return ctx.canvas;
    });
  }));
  const plate = background(await image('garden-meadow.webp'));
  let rnd = seeded(1278);
  const plants = [];
  const newPlantings = [];
  const layers = Array.from({ length: 3 }, () => surface(width, height - matureTop));
  const painted = layers.map(ctx => ctx.canvas);
  let layersDirty = true;
  let next = 0;
  function plant(x, base, kind, age, scale, dim = 1, desiredHeight = null) {
    const type = species[kind];
    const side = rnd() > .5 ? 1 : 0;
    const lean = (side ? 1 : -1) * (13 + 40 * rnd()) * type.bend * 3;
    const tint = Math.floor(rnd() * type.tints.length);
    const flower = type.tints[tint];
    const specimen = { x, base, kind, age, scale, dim, lean, side, angle: lean / 117,
      matureHeight: desiredHeight ?? type.height * scale, phase: rnd() * 7,
      flower, tint };
    plants.push(specimen);
    return specimen;
  }
  const composition = [
    [45, 555, 0, .67, .68, 146], [90, 579, 1, .99, .96, 229], [127, 549, 4, .78, .74, 287],
    [163, 573, 5, .88, .92, 141], [228, 564, 2, 1.12, .92, 350],
    [298, 582, 3, .83, .89, 185], [357, 591, 0, .92, .92, 242],
    [427, 549, 4, .82, .68, 301], [491, 589, 1, 1.12, 1, 184],
    [551, 561, 0, .79, .81, 235], [631, 539, 2, .89, .74, 288],
    [668, 582, 5, .83, .92, 159], [723, 565, 3, 1.05, 1, 274],
    [771, 578, 4, .58, .78, 140]
  ];
  for (const [x, y, kind, scale, dim, h] of composition) plant(x, y, kind, 3, scale, dim, h);
  function restorePlantings(records) {
    const restored = records.slice(-58).map(p => ({
      ...p, dim: 1, angle: p.lean / 117, flower: species[p.kind].tints[p.tint],
      age: motion.matches ? 3 : clamp((Date.now() - p.plantedAt) / 1000, 0, 3)
    }));
    for (const old of newPlantings) plants.splice(plants.indexOf(old), 1);
    newPlantings.splice(0, newPlantings.length, ...restored);
    plants.push(...restored);
    plants.sort((a, b) => a.base - b.base);
    next = records.length;
    layersDirty = true;
  }
  const journal = mountJournal(canvas.parentElement, restorePlantings);
  restorePlantings(journal.records);
  let visitor;
  let nextVisit = 25 + Math.random() * 26;
  if (!motion.matches) image('glasswing.webp').then(img => { visitor = { img, size: 48, body: .501 }; }).catch(() => {});
  function daylight() {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    return { warm: Math.max(Math.exp(-((hour - 18) ** 2) / 7), Math.exp(-((hour - 7) ** 2) / 5)),
      shade: 1 - smooth((hour - 4) / 5) * smooth((22 - hour) / 5) };
  }
  let lighting = daylight();
  let lightClock = -1;
  const seeds = seeded(961);
  const grasses = Array.from({ length: 45 }, () => {
    const x = seeds() * width;
    return { x, y: 577 + seeds() * 34, length: 8 + seeds() ** 2 * 43, phase: seeds() * 8 };
  });
  const airborne = Array.from({ length: 11 }, () => ({
    x: seeds() * width, y: 80 + seeds() * 360, speed: 5 + seeds() * 8,
    phase: seeds() * 7, radius: .7 + seeds() * .85
  }));

  bindStage(canvas, {
    draw(ctx, dt, t) {
      ctx.drawImage(plate, 0, 0);
      if (Math.floor(t / 20) !== lightClock) {
        lightClock = Math.floor(t / 20);
        lighting = daylight();
      }
      for (const p of plants) {
        if (p.age === 3) continue;
        p.age = motion.matches ? 3 : Math.min(3, p.age + dt);
        if (p.age === 3) layersDirty = true;
      }
      if (layersDirty) {
        paintMaturePlants(plants, layers);
        layersDirty = false;
      }
      swayLayers(ctx, painted, t);
      for (const p of plants) {
        if (p.age === 3) continue;
        const spread = smooth(p.age / 1.3);
        ellipse(ctx, p.x + 12 * spread, p.base + 2, 18 * p.scale * spread, 4.7 * spread, '#3b3b2342', -.12);
        renderPlant(ctx, p, t);
      }
      ctx.lineWidth = .61;
      for (const color of [0, 1]) {
        ctx.beginPath();
        for (const grass of grasses) {
          if (Number(grass.phase < 3) !== color) continue;
          const sway = Math.sin(grass.phase + t * 1.2) * 4.7 + Math.sin(t * .49) * 3.2;
          ctx.moveTo(grass.x, grass.y);
          ctx.quadraticCurveTo(grass.x + sway * .22, grass.y - grass.length * .65,
            grass.x + sway + grass.length * .17, grass.y - grass.length);
        }
        ctx.strokeStyle = color ? '#d8d09487' : '#63724573';
        ctx.stroke();
      }
      if (!motion.matches) for (const mote of airborne) {
        const glint = Math.max(0, Math.sin(mote.phase + t * .75)) * .46;
        if (!glint) continue;
        const x = (mote.x + t * mote.speed) % (width + 10);
        const y = mote.y + Math.sin(t * .39 + mote.phase) * 13;
        ellipse(ctx, x, y, mote.radius, mote.radius * .69, `rgba(255,247,213,${glint})`);
      }
      if (lighting.warm > .025) {
        ctx.fillStyle = `rgba(196,112,64,${lighting.warm * .12})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (lighting.shade > .025) {
        ctx.fillStyle = `rgba(40,45,79,${lighting.shade * .21})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (visitor && !motion.matches && t >= nextVisit) {
        const travel = (t - nextVisit) / 9;
        if (travel > 1) nextVisit = t + 45 + Math.random() * 70;
        else drawButterfly(ctx, { species: visitor, x: -44 + travel * 888,
          y: 243 + Math.sin(travel * 7) * 91, vx: 98, vy: 14, phase: t * 37,
          rest: 0, glide: (1 + Math.sin(t * 2.8)) * .28, turn: Math.sin(t * 3) * .27,
          altitude: .2, seed: 4, perchAngle: 0 }, t);
      }
    },
    activate(p, _, event) {
      const kind = next++ % species.length;
      rnd = seeded((1278 + next * 12816671) >>> 0);
      let x = clamp(event.detail ? p.x : 125 + (next * 109) % 545, 37, 764);
      const base = clamp(p.y + 205, 470, 590);
      const scale = .78 + rnd() * .28;
      const h = clamp(base - p.y, 125, 375) * (.92 + rnd() * .16);
      for (const specimen of newPlantings.slice(-6)) {
        if (Math.abs(specimen.x - x) < 28 && Math.abs(specimen.matureHeight - h) < 34) {
          x = clamp(x + (next % 2 ? 31 : -31), 37, 764);
        }
      }
      const specimen = plant(x, base, kind, motion.matches ? 3 : 0, scale, 1, h);
      if (!journal.plant(specimen)) {
        plants.pop();
        canvas.parentElement.querySelector('[role=status]').textContent = 'This journal is full. You can export a copy.';
        return;
      }
      if (newPlantings.length === 58) {
        const oldest = newPlantings.shift();
        plants.splice(plants.indexOf(oldest), 1);
        if (oldest.age === 3) layersDirty = true;
      }
      newPlantings.push(specimen);
      if (motion.matches) layersDirty = true;
      plants.sort((a, b) => a.base - b.base);
    }
  });
}
