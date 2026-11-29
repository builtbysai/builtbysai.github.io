import { bindStage, clamp, ellipse, grain, height, image, mix, motion, radial, seeded, smooth, sprite, surface, width } from './canvas.js?v=audit';
import { mountJournal } from './garden-journal.js?v=growth';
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
  if (length < .35) return;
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


const grown = 7.6;
const development = [
  { stem: 3.25, bloom: 4.3, finish: 6.45, nodes: [.14,.35,.64], petals: 9, center: [.45,.82] },
  { stem: 3.9, bloom: 4.7, finish: 7.30, nodes: [.17,.39,.58,.76], petals: 15, center: [.56,.44] },
  { stem: 4.2, bloom: 4.75, finish: 7.15, nodes: [.18,.34,.55,.73], petals: 18, center: [.52,.50] },
  { stem: 4.0, bloom: 4.62, finish: 7.15, nodes: [.05,.08,.13], petals: 8, center: [.51,.59], branches: [[.79,38,24,.42],[.89,26,17,.27]] },
  { stem: 3.65, bloom: 4.46, finish: 6.85, nodes: [.16,.34,.51,.72], petals: 10, center: [.48,.56], branches: [[.70,59,48,.36]] },
  { stem: 3.1, bloom: 4.14, finish: 6.58, nodes: [.09,.18,.29], petals: 8, center: [.52,.50], branches: [[.61,42,20,.39]] }
];
const slip = (age, from, to) => smooth((age - from) / (to - from));

function leaf(ctx, plant, node, point, unfolding, wind) {
  const {scale,kind,side} = plant;
  const type = species[kind];
  const dir = (node + side) % 2 ? 1 : -1;
  const reach = type.leaf * scale * (1 - node * .092) * unfolding;
  const natural = [-.76,-.47,-.83,-.20,-.59,-.44][kind];
  const bend = natural + (1-unfolding) * -.85 + wind * .014;
  const angle = dir === 1 ? bend : Math.PI - bend;
  if (kind === 1 || kind === 4 || kind === 5) {
    const n = kind === 4 ? 6 : kind === 1 ? 3 : 2;
    const end = { x: point.x + Math.cos(angle) * reach * .78, y: point.y + Math.sin(angle) * reach * .78 };
    ctx.beginPath();
    ctx.moveTo(point.x,point.y);
    ctx.quadraticCurveTo(mix(point.x,end.x,.63),mix(point.y,end.y,.46) - reach*.11,end.x,end.y);
    ctx.strokeStyle = '#617047';
    ctx.lineWidth = scale * (kind === 4 ? .93 : 1.36);
    ctx.stroke();
    for (let j = 1; j <= n; j++) {
      const at = j / (n+1);
      const px = mix(point.x,end.x,at);
      const py = (1-at)**2*point.y + 2*at*(1-at)*(mix(point.y,end.y,.46)-reach*.11) + at*at*end.y;
      for (const v of [-1,1]) {
        const open = slip(unfolding, at*.30, .46 + at*.42);
        drawLeaf(ctx,px,py,reach*(kind===4?.39:.56)*(1-at*.41)*open,
          angle+v*(kind===4?.71:.62), type.narrow*(.12+.88*open),v===1);
      }
    }
    drawLeaf(ctx,end.x,end.y,reach*.34,angle,type.narrow*(.20+.80*unfolding),true);
  } else {
    drawLeaf(ctx,point.x,point.y,reach,angle,type.narrow*(.15+.85*unfolding),node%2===0);
  }
}

function affinePatch(ctx, source, target, texture) {
  const [a,b,c] = source;
  const [d,e,f] = target;
  const u = b[0]-a[0], v = b[1]-a[1], w = c[0]-a[0], z = c[1]-a[1];
  const determinant = u*z-v*w;
  if (Math.abs(determinant) < 1e-6) return;
  const m = ((e[0]-d[0])*z-(f[0]-d[0])*v)/determinant;
  const n = ((e[1]-d[1])*z-(f[1]-d[1])*v)/determinant;
  const p = (u*(f[0]-d[0])-w*(e[0]-d[0]))/determinant;
  const q = (u*(f[1]-d[1])-w*(e[1]-d[1]))/determinant;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d[0],d[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(f[0],f[1]);
  ctx.closePath(); ctx.clip();
  ctx.transform(m,n,p,q,d[0]-m*a[0]-p*a[1],d[1]-n*a[0]-q*a[1]);
  ctx.drawImage(texture,0,0);
  ctx.restore();
}

function flowerHead(ctx, plant, point, size, angle, open, bud) {
  const texture = plant.flower;
  const { center, petals } = development[plant.kind];
  const h = size * texture.height / texture.width;
  const x = point.x, y = point.y - h*.29;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  if (open < .86 && bud > 0) {
    const pinch = bud * (1 - open*.83);
    const fill = ctx.createLinearGradient(-size*.105,0,size*.105,0);
    fill.addColorStop(0,'#556440');
    fill.addColorStop(.45, ['#c27380','#bd676c','#cda458','#a188aa','#c37f88','#947375'][plant.kind]);
    fill.addColorStop(1,'#687a49');
    ctx.translate(0,h*.29);
    ctx.beginPath();
    ctx.moveTo(0,3);
    ctx.bezierCurveTo(-size*.12*pinch,-h*.11*pinch,-size*.10*pinch,-h*.32*pinch,size*.023*pinch,-h*.38*pinch);
    ctx.bezierCurveTo(size*.12*pinch,-h*.31*pinch,size*.12*pinch,-h*.09*pinch,0,3);
    ctx.fillStyle=fill; ctx.fill();
    ctx.translate(0,-h*.29);
  }
  if (open >= .993) {
    ctx.drawImage(texture,-size/2,-h/2,size,h);
  } else if (open > 0) {
    const cx = center[0] * texture.width, cy = center[1] * texture.height;
    const px = (center[0]-.5)*size, py = (center[1]-.5)*h + h*.27*(1-open);
    const call = (r,a) => [cx+Math.cos(a)*texture.width*1.10*r,cy+Math.sin(a)*texture.height*1.10*r];
    for (let i=0;i<petals;i++) {
      const a = i / petals * Math.PI * 2;
      const b = (i+1) / petals * Math.PI * 2;
      const bias = (Math.sin(i*2.39 + plant.phase)+1)*.077;
      const unfurl = slip(open,bias,.83+bias*.65);
      if (!unfurl) continue;
      const mid = (a+b)*.5;
      const twist = (1-unfurl)*Math.sin(i*1.62+plant.phase)*.16;
      const project = (r,theta) => {
        const edge = smooth(r*1.9);
        const fan = theta + twist * edge;
        const openRadius = r * mix(.19 + .14*(1-edge),1,unfurl);
        return [px + Math.cos(fan)*1.10*size*openRadius,
          py + Math.sin(fan)*1.10*h*openRadius - h*.18*(1-unfurl)*edge
            - Math.cos((theta-mid)*petals)*h*.035*(1-unfurl)*edge];
      };
      for (const anglePair of [[a,mid],[mid,b]]) {
        const [l,r] = anglePair;
        let inner = 0;
        for (const outer of [.23,.50,1]) {
          const quad = [[inner,l],[outer,l],[outer,r],[inner,r]];
          for (const indices of inner ? [[0,1,2],[0,2,3]] : [[0,1,2]]) {
            const vertices = indices.map(j=>quad[j]);
            affinePatch(ctx,vertices.map(([radius,theta])=>call(radius,theta)),
              vertices.map(([radius,theta])=>project(radius,theta)),texture);
          }
          inner = outer;
        }
      }
    }
  }
  ctx.restore();
}

function renderPlant(ctx, plant, t) {
  const { age, x, base, scale, lean, phase, kind, dim, matureHeight } = plant;
  const type = species[kind], dev = development[kind];
  const pace = .93 + (Math.cos(phase * 2.11) + 1) * .063;
  const life = age >= grown ? grown : age * pace;
  const body = slip(life,.22,dev.stem);
  const extended = Math.max(.012 * slip(life,0,.3),body);
  const wind = Math.sin(t * 1.19 + phase) * 6 + Math.sin(t * 2.37 + phase) * 1.65;
  const stalk = part => ({
    x: x + (lean + wind) * part ** 2 + Math.sin(part*Math.PI)*lean*-.31,
    y: base - matureHeight*part
  });
  ctx.save();
  ctx.globalAlpha = dim;
  ctx.lineCap = 'round';
  const root = slip(life,.03,.38);
  if (root && life < 2.15) {
    for (const [side,at] of [[-1,.17],[1,.19]]) {
      drawLeaf(ctx,x,base - 5 * root,15*scale*root,side===1?-.76:Math.PI+.76,.28,true);
    }
  }
  const stem = ctx.createLinearGradient(x,base-matureHeight,x,base);
  stem.addColorStop(0,'#8c9759'); stem.addColorStop(1,'#3c5232');
  for (const offset of [0,.75]) {
    ctx.beginPath(); ctx.moveTo(x+offset,base);
    for (let i=1;i<=15;i++) {
      const p=stalk(extended*i/15);
      ctx.lineTo(p.x+offset,p.y);
    }
    ctx.strokeStyle=offset?'#d3cf958b':stem;
    ctx.lineWidth=(offset?.65:kind===2?4.4:3.05)*scale;
    ctx.stroke();
  }
  for (const [index,at] of dev.nodes.entries()) {
    if (extended < at) break;
    const unfold = slip(life,dev.stem*(.21+at*.72) + index*.10,dev.stem*(.54+at*.76)+index*.12);
    if (unfold) leaf(ctx,plant,index,stalk(at),unfold,wind*at);
  }
  const direction = plant.side ? -1 : 1;
  for (const [index,[at,spread,rise,delay]] of (dev.branches || []).entries()) {
    if (extended < at) continue;
    const side = direction * (index%2 ? -1 : 1);
    const p = stalk(at);
    const branch = slip(life,dev.stem*.62+delay,dev.stem+delay*.75);
    const bx = p.x + side * spread * scale, by = p.y-rise*scale;
    const mx = p.x + side*spread*.30*scale, my = p.y-rise*.86*scale;
    const q = {x:mix(p.x,mx,branch),y:mix(p.y,my,branch)};
    const tip = {x: mix(q.x,mix(mx,bx,branch),branch),y: mix(q.y,mix(my,by,branch),branch)};
    ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.quadraticCurveTo(q.x,q.y,tip.x,tip.y);
    ctx.strokeStyle='#657649'; ctx.lineWidth=1.55*scale; ctx.stroke();
    if (branch>.20) flowerHead(ctx,plant,tip,type.size*scale*(.57-index*.09),side*.30+wind*.014,
      slip(life,dev.bloom+delay,dev.finish+delay*.45),slip(life,dev.stem*.84,dev.bloom+.1));
  }
  if (life > dev.stem*.70) {
    flowerHead(ctx,plant,stalk(extended),type.size*scale,plant.angle+wind*.012,
      slip(life,dev.bloom,dev.finish),slip(life,dev.stem*.70,dev.bloom));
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
    if (plant.age < grown) continue;
    const ctx = groups[plant.base < 546 ? 0 : plant.base < 570 ? 1 : 2];
    ellipse(ctx, plant.x + 12, plant.base + 2, 18 * plant.scale, 4.7, '#3b3b2342', -.12);
    renderPlant(ctx, plant, 0);
  }
}

function layerWind(i,time) {
  return Math.sin(time*1.23+i*.83)*(3.1+i*2.15)+Math.sin(time*.62+i)*2.7;
}
function swayLayers(ctx, layers, time) {
  for (let i = 0; i < layers.length; i++) {
    const sway = layerWind(i,time);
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
      flower, tint, plantedAt: Date.now() };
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
  for (const [x, y, kind, scale, dim, h] of composition) plant(x, y, kind, grown, scale, dim, h);
  function restorePlantings(records) {
    const restored = records.slice(-58).map(p => ({
      ...p, dim: 1, angle: p.lean / 117, flower: species[p.kind].tints[p.tint],
      age: motion.matches ? grown : clamp((Date.now() - p.plantedAt) / 1000, 0, grown)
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
      const now = Date.now();
      for (const p of plants) {
        if (p.age === grown) continue;
        p.age = motion.matches ? grown : Math.min(grown, Math.max(p.age + dt, (now - p.plantedAt) / 1000));
        if (p.age === grown) layersDirty = true;
      }
      if (layersDirty) {
        paintMaturePlants(plants, layers);
        layersDirty = false;
      }
      swayLayers(ctx, painted, t);
      for (const p of plants) {
        if (p.age === grown) continue;
        const spread = smooth(p.age / 1.3);
        ellipse(ctx, p.x + 12 * spread, p.base + 2, 18 * p.scale * spread, 4.7 * spread, '#3b3b2342', -.12);
        const layer = p.base < 546 ? 0 : p.base < 570 ? 1 : 2;
        const rootY = 557 + layer * 9;
        const sway = layerWind(layer,t);
        ctx.save();
        ctx.translate(0,rootY);
        ctx.transform(1,0,-sway/315,1,0,0);
        ctx.translate(0,-rootY);
        renderPlant(ctx,p,0);
        ctx.restore();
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
      const specimen = plant(x, base, kind, motion.matches ? grown : 0, scale, 1, h);
      if (!journal.plant(specimen)) {
        plants.pop();
        canvas.parentElement.querySelector('[role=status]').textContent = 'This journal is full. You can export a copy.';
        return;
      }
      if (newPlantings.length === 58) {
        const oldest = newPlantings.shift();
        plants.splice(plants.indexOf(oldest), 1);
        if (oldest.age === grown) layersDirty = true;
      }
      newPlantings.push(specimen);
      if (motion.matches) layersDirty = true;
      plants.sort((a, b) => a.base - b.base);
    }
  });
}
