const TAU = Math.PI * 2;
const wingShapes = [
  [[0,0],[.17,.32],[.38,.72],[.76,.92],[1,.86],[1.04,.65],[.96,.47],[.78,.27],[.44,.05],[.13,-.08]],
  [[.04,-.04],[.35,.02],[.62,.04],[.69,-.14],[.72,-.37],[.59,-.61],[.38,-.67],[.20,-.49],[.08,-.27]]
];
function closedSpline(points) {
  const result = [];
  const count = points.length;
  for (let i = 0; i < count; i++) {
    const a = points[(i + count - 1) % count];
    const b = points[i];
    const c = points[(i + 1) % count];
    const d = points[(i + 2) % count];
    for (let step = 0; step < 4; step++) {
      const f = step / 4;
      result.push(b.map((v, j) => .5 * (2 * v + (-a[j] + c[j]) * f
        + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * f * f
        + (-a[j] + 3 * v - 3 * c[j] + d[j]) * f * f * f)));
    }
  }
  return result;
}
const rings = wingShapes.map(closedSpline);
const colors = [[120,65,27],[190,121,56],[230,179,98],[255,229,170]];
function metal(value) {
  const index = Math.max(0, Math.min(2.999, value * 3));
  const left = Math.floor(index), mix = index - left;
  return 'rgb(' + colors[left].map((v,i) => Math.round(v + (colors[left+1][i]-v)*mix)).join(',') + ')';
}
function path(ctx, points, close = true) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x,y]) => ctx.lineTo(x,y));
  if (close) ctx.closePath();
}

export function renderBrassButterfly(ctx, w, h, angle) {
  const size = w * .090;
  const centerX = w * .514;
  const centerY = h * .547;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const project = ([x,y,z]) => {
    const rx = x*cos + z*sin, depth = z*cos - x*sin;
    const scale = 1 + depth * .105;
    return [centerX + rx * scale * size, centerY - (y - depth * .34) * scale * size, depth];
  };
  const skin = (side, x, y, edge = 0) => [side * x, y + .030 * x * x,
    x * (.41 + .16 * y) + .068 * Math.sin(x * Math.PI) + edge];
  ctx.clearRect(0,0,w,h);
  const foot = project([0,-.61,0]);
  const glow = ctx.createRadialGradient(foot[0],foot[1]+h*.043,0,foot[0],foot[1]+h*.043,size*.56);
  glow.addColorStop(0,'#2a0f0b77');
  glow.addColorStop(1,'#2a0f0b00');
  ctx.save();
  ctx.translate(foot[0],foot[1]+h*.043);
  ctx.scale(1,.32);
  ctx.translate(-foot[0],-foot[1]-h*.043);
  ctx.fillStyle = glow;
  ctx.fillRect(foot[0]-size,foot[1]-size,2*size,2*size);
  ctx.restore();
  const stand = project([0,-1.01,0]);
  const brass = ctx.createLinearGradient(stand[0]-size*.055,0,stand[0]+size*.055,0);
  brass.addColorStop(0,'#7e4c26');
  brass.addColorStop(.35,'#eac17d');
  brass.addColorStop(.55,'#fff1b6');
  brass.addColorStop(1,'#6b3f20');
  ctx.fillStyle = brass;
  ctx.fillRect(stand[0]-size*.048,foot[1]-.02*size,.096*size,stand[1]-foot[1]+size*.05);

  const wings = [];
  for (const side of [-1,1]) {
    for (let index = 0; index < rings.length; index++) {
      const ring = rings[index];
      const face = ring.map(([x,y]) => project(skin(side,x,y)));
      const back = ring.map(([x,y]) => project(skin(side,x,y,-.038)));
      const depth = face.reduce((sum,p) => sum + p[2],0)/face.length;
      const lighting = .50 + .19*Math.sin(angle + side*.72) + .14*Math.cos(angle + index*.55);
      wings.push({ face, back, side, ring, depth, lighting, index });
    }
  }
  wings.sort((a,b) => a.depth - b.depth);
  for (const { face, back, side, ring, lighting, index } of wings) {
    path(ctx,back);
    ctx.fillStyle = metal(lighting*.66);
    ctx.fill();
    for (let i = 0; i < face.length; i++) {
      const j = (i+1)%face.length;
      path(ctx,[face[i], face[j],back[j],back[i]]);
      ctx.fillStyle = metal(lighting*.7 + .12*Math.sin(i*.45+angle));
      ctx.fill();
    }
    path(ctx,face);
    ctx.save();
    ctx.clip();
    const gradient = ctx.createLinearGradient(centerX-size*.6,centerY+size*.72,centerX+size*.54,centerY-size*.95);
    gradient.addColorStop(0,metal(lighting-.15));
    gradient.addColorStop(.39,metal(lighting+.05));
    gradient.addColorStop(.62,metal(lighting+.29));
    gradient.addColorStop(1,metal(lighting+.10));
    ctx.fillStyle = gradient;
    ctx.fillRect(centerX-size*1.8,centerY-size*1.4,size*3.6,size*2.8);
    const hinge = project(skin(side,.075,index ? -.14 : .01));
    for (let i = 1; i < face.length - 3; i += 4) {
      const [x,y] = ring[i];
      const middle = project(skin(side,x*.57,y*.45+.045));
      const end = face[i];
      ctx.beginPath();
      ctx.moveTo(hinge[0],hinge[1]);
      ctx.quadraticCurveTo(middle[0],middle[1],end[0],end[1]);
      ctx.lineWidth = size*.012;
      ctx.strokeStyle = '#60371983';
      ctx.stroke();
      ctx.translate(0,-size*.011);
      ctx.strokeStyle = '#fff3c989';
      ctx.stroke();
      ctx.translate(0,size*.011);
      const mark = project(skin(side,x*.885,y*.84));
      if (i > 4 && Math.abs(Math.cos(angle + side*.35)) > .28) {
        ctx.beginPath();
        ctx.ellipse(mark[0],mark[1],size*.029,size*.016,-side*.6,0,TAU);
        ctx.fillStyle = '#713d238c';
        ctx.fill();
      }
    }
    ctx.restore();
    path(ctx,face);
    ctx.strokeStyle = metal(lighting+.35);
    ctx.lineWidth = size*.016;
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const [x,y] = project([0,.32-i*.087,-.008]);
    const s = size * (i < 4 ? .055 : .043 - (i-4)*.004);
    ctx.beginPath();
    ctx.ellipse(x,y,s,s*.91,0,0,TAU);
    ctx.fillStyle = brass;
    ctx.fill();
    ctx.strokeStyle = '#805027';
    ctx.lineWidth = size*.011;
    ctx.stroke();
  }
  for (const side of [-1,1]) {
    const a = project([0,.34,0]);
    const b = project([side*.081,.51,.033]);
    const c = project([side*.18,.54,.065]);
    const d = project([side*.176,.64,.023]);
    ctx.beginPath();
    ctx.moveTo(a[0],a[1]); ctx.bezierCurveTo(b[0],b[1],c[0],c[1],d[0],d[1]);
    ctx.strokeStyle = '#f6d69a';
    ctx.lineWidth = size*.017;
    ctx.stroke();
  }
}
