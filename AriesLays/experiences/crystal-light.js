import { clamp, mix, seeded, surface, TAU } from './canvas.js?v=audit';

const diamond = surface(22, 22);
const beadLens = diamond.createRadialGradient(7,6,.2,11,11,10);
beadLens.addColorStop(0,'#fff');
beadLens.addColorStop(.19,'#fff8f3');
beadLens.addColorStop(.31,'#efcbed');
beadLens.addColorStop(.57,'#a590dc');
beadLens.addColorStop(.77,'#ffedef');
beadLens.addColorStop(1,'#d9bbed00');
diamond.fillStyle=beadLens;
diamond.beginPath();
diamond.ellipse(11,11,10,10,0,0,TAU);
diamond.fill();

function makeCut(points, depth) {
  const crown=[], edge=[], pavilion=[], table=[];
  for (let i=0;i<points*2;i++) {
    const a=i/(points*2)*TAU-Math.PI/2;
    const peak=i%2===0;
    const r=peak?1:.62;
    edge.push([Math.cos(a)*r,Math.sin(a)*r,0]);
    crown.push([Math.cos(a+(peak?.09:-.05))*r*.74,Math.sin(a+(peak?.09:-.05))*r*.74,depth*.54]);
    table.push([Math.cos(a)*.31,Math.sin(a)*.31,depth*.79]);
    pavilion.push([Math.cos(a+.08)*r*.54,Math.sin(a+.08)*r*.54,-depth*.49]);
  }
  const faces=[];
  for (let i=0;i<edge.length;i++) {
    const j=(i+1)%edge.length;
    faces.push([edge[i],edge[j],crown[i]]);
    faces.push([edge[j],crown[j],crown[i]]);
    faces.push([crown[i],crown[j],table[i]]);
    faces.push([crown[j],table[j],table[i]]);
    faces.push([edge[i],pavilion[i],edge[j]]);
    faces.push([edge[j],pavilion[i],pavilion[j]]);
    faces.push([pavilion[j],pavilion[i],[0,0,-depth]]);
  }
  faces.push(table);
  return faces;
}
const cuts=[makeCut(5,.62),makeCut(6,.81),makeCut(4,1.02)];
const pearl = [
  [246,215,249],[230,215,251],[247,233,255],[161,178,237],[252,222,227],[147,134,211]
];
function lens(normal, index, energy, seed) {
  const direct = Math.max(0, normal[0]*-.42 + normal[1]*-.62 + normal[2]*.63);
  const grazing = (1 - Math.abs(normal[2])) ** 2.3;
  const light = clamp(.30 + direct*.44 + grazing*.22 + energy*.17);
  const refraction = Math.abs(normal[0]*.62+normal[1]*.49+normal[2]*.31);
  const ray = (index + seed + refraction * 8.3) % pearl.length;
  const band = Math.floor(ray);
  const a = pearl[band], b = pearl[(band+1)%pearl.length];
  const disperse = a.map((value,i)=>mix(value,b[i],ray-band));
  const flash = Math.max(0,direct-.69)*.83;
  return 'rgb(' + disperse.map((c,i)=>Math.round(mix(c*(.66+light*.34),255,flash+light*(.27+i*.14)))).join(',') + ')';
}

export function jewel(ctx, x, y, size, angle, tilt, kind, energy, seed) {
  const yaw=Math.cos(tilt), pitch=Math.sin(tilt);
  const cr=Math.cos(angle),sr=Math.sin(angle);
  const cam = ([a,b,c]) => {
    const xx=a*yaw+c*pitch, zz=c*yaw-a*pitch;
    return [xx*cr-b*sr,xx*sr+b*cr,zz];
  };
  const facets=cuts[kind].map((facet,index)=>{
    const vertices=facet.map(cam);
    const [a,b,c]=vertices;
    const u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const norm=Math.hypot(...normal)||1;
    return {vertices,normal:normal.map(k=>k/norm),index,depth:vertices.reduce((n,p)=>n+p[2],0)/vertices.length};
  }).filter(f=>f.normal[2]>-.035).sort((a,b)=>a.depth-b.depth);
  ctx.save();
  ctx.translate(x,y);
  ctx.lineJoin='round';
  for (const f of facets) {
    const coords=f.vertices.map(([x,y,z])=>{
      const p=size*(1+z*.14);
      return [x*p,y*p];
    });
    ctx.beginPath();
    ctx.moveTo(...coords[0]);
    for (const p of coords.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle=lens(f.normal,f.index,energy,seed);
    ctx.fill();
    ctx.lineWidth=Math.max(.5,size*.029);
    ctx.strokeStyle=f.normal[2]>.77?'#fff9f4aa':'#ebdeff8c';
    ctx.stroke();
  }
  ctx.restore();
}

export function strand(ctx, a, b, sag, strength, progress=1) {
  const count=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/7.1);
  const curve=t=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)+4*t*(1-t)*sag});
  ctx.save();
  ctx.globalAlpha=strength;
  ctx.strokeStyle='#f8e1f9';
  ctx.lineWidth=.72;
  const end=curve(progress);
  const control=curve(progress*.5);
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.quadraticCurveTo(control.x,2*control.y-.5*(a.y+end.y),end.x,end.y);
  ctx.stroke();
  for(let i=1;i<count*progress;i++) {
    const p=curve(i/count);
    const size=i%5===0?5.2:3.9;
    ctx.drawImage(diamond.canvas,p.x-size/2,p.y-size/2,size,size);
  }
  ctx.restore();
}

export function scintillation(ctx, x, y, amplitude, color='#fff2ed') {
  if (amplitude<.025) return;
  const s=4+amplitude*13;
  ctx.save(); ctx.translate(x,y);
  const g=ctx.createRadialGradient(0,0,0,0,0,s);
  g.addColorStop(0,'#fff');g.addColorStop(.2,color);g.addColorStop(1,'#fbdeff00');
  ctx.fillStyle=g;
  ctx.globalAlpha=.6+amplitude*.4;
  ctx.beginPath();
  ctx.moveTo(-s,0);ctx.quadraticCurveTo(-1.3,-.9,0,-s*.82);
  ctx.quadraticCurveTo(1,-1.0,s,0);ctx.quadraticCurveTo(1.0,1.5,0,s*.82);
  ctx.quadraticCurveTo(-.8,1.1,-s,0);
  ctx.fill();ctx.restore();
}

export const satellites = [
  [37,169,15,0,1.1],[97,84,10,2,2.9],[230,65,21,0,4.1],[335,104,12,1,5.7],
  [518,72,16,1,6.2],[682,112,11,2,7.3],[757,205,19,2,9.1],[784,82,9,0,10.4]
];

const skyRandom=seeded(505);
export const dust=Array.from({length:55},()=>[
  12+skyRandom()*776, 15+skyRandom()*550,.45+skyRandom()*1.1,skyRandom()*TAU,skyRandom()
]);
