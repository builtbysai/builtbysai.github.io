import { bindStage, clamp, mix, seeded, width, height, motion } from './canvas.js?v=crystal';
import { jewel, strand, scintillation, satellites, dust } from './crystal-light.js?v=crystal';
import { readWorld, writeWorld, discover } from './world-state.js?v=living';

const sky = document.querySelector('.night-sky');
const stars = [
  [19, 26, 'A quieter kind of light', 'You make the ordinary feel worth noticing.'],
  [32, 40, 'A little leap', 'There’s a kind of joy that stays in the air.', 'arieslays-zipline.jpg', 'AriesLay on a zipline'],
  [41, 19, 'For the in-between days', 'You are allowed to take your time. Even the moon takes a whole month.'],
  [56, 38, 'Something soft', 'There is room for every version of you here.'],
  [67, 22, 'A small portrait', 'Some things are worth looking at a little longer.', 'arieslays-painted.jpg', 'A painted portrait of AriesLay'],
  [78, 38, 'The way home', 'May the world be gentle on your way back to yourself.'],
  [88, 24, 'A little weather', 'Even the blur has a kind of beauty.', 'snowplows-blizzard.png', 'Snowplows in the blizzard']
];
const letters = {
  letter: ['A letter in the dark', 'Whenever the day feels too loud, there’s a little patch of sky here with your name on it. You can come back as often as you need.'],
  constellation: ['Two wings, one sky', 'Thank you for making this little corner of the world feel like somewhere worth coming back to.']
};
const links = [[0,1],[1,2],[2,0],[2,3],[1,3],[3,4],[4,5],[5,6],[6,4]];
const valid = data => Array.isArray(data) && data.every(id => Number.isInteger(id) && id >= 0 && id < stars.length || Object.hasOwn(letters, id));
let seen = readWorld('sky', 1, valid, []);
const canvas = sky.querySelector('.night-jewels');
const field = sky.querySelector('.night-stars');
const memory = sky.querySelector('.sky-memory');
const shooting = sky.querySelector('.shooting-star');
const status = sky.querySelector('[role=status]');
const rng = seeded(7184);
let selected = null, opener = null, last = null, cometTimer, hideComet, visible = false;
const glow = links.map(()=>0);
const pendantKinds = [0,1,0,1,0,2,1];
const dimensions = [23,26,35,30,34,24,23];
let hover = -1, aimX = 0, aimY = 0, cameraX = 0, cameraY = 0;
let redraw = () => {};
const buttons = stars.map(([x,y,title], index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText = `--x:${x}%;--y:${y}%`;
  button.addEventListener('pointerenter',()=>{hover=index;if(motion.matches)redraw();});
  button.addEventListener('pointerleave',()=>{hover=-1;if(motion.matches)redraw();});
  button.addEventListener('focus',()=>{hover=index;if(motion.matches)redraw();});
  button.addEventListener('blur',()=>{hover=-1;if(motion.matches)redraw();});
  button.setAttribute('aria-label', `Star ${index + 1}: ${title}`);
  button.addEventListener('click', () => open(index, button));
  field.append(button);
  return button;
});
const hidden = document.createElement('button');
hidden.type = 'button';
hidden.className = 'constellation-heart';
hidden.hidden = true;
hidden.style.cssText = '--x:48%;--y:30%;--star:#fcdbc8';
hidden.setAttribute('aria-label','Open the constellation’s hidden message');
hidden.addEventListener('click', () => open('constellation', hidden));
field.append(hidden);

function update() {
  sky.dataset.connected = links.filter(([a,b])=>seen.includes(a)&&seen.includes(b)).length;
  buttons.forEach((button, i) => button.toggleAttribute('data-seen', seen.includes(i)));
  hidden.hidden = !stars.every((_,i) => seen.includes(i));
}
function open(id, button) {
  const entry = typeof id === 'number' ? stars[id].slice(2) : letters[id];
  if (!seen.includes(id)) {
    const previous = seen;
    seen = [...seen, id];
    writeWorld('sky', 1, seen, previous);
  }
  update();
  if (selected !== null) opener?.removeAttribute('aria-current');
  selected = id;
  opener = button;
  button.setAttribute('aria-current', 'true');
  const [heading, copy, file, alt] = entry;
  memory.querySelector('h2').textContent = heading;
  memory.querySelector('.sky-copy').textContent = copy;
  memory.querySelector('.sky-type').textContent = id === 'letter' ? 'A folded letter' : file ? 'A photograph' : 'A little thought';
  const photo = memory.querySelector('img');
  photo.hidden = !file;
  if (file) {
    photo.src = new URL('../images/' + file, import.meta.url);
    photo.alt = alt;
  } else photo.removeAttribute('src');
  memory.hidden = false;
  if (!motion.matches) {
    last?.cancel();
    last = memory.animate([{ opacity: .28, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-out' });
  }
  status.textContent = heading + '. ' + copy;
  if (motion.matches) redraw();
  if (id === 'letter') shooting.classList.remove('streak');
  discover('night');
}
function close() {
  if (selected === null) return;
  selected = null;
  opener.removeAttribute('aria-current');
  memory.hidden = true;
  if (opener !== shooting || !shooting.hidden) opener.focus({ preventScroll: true });
  else buttons[4].focus({ preventScroll: true });
  if (motion.matches) redraw();
}
memory.querySelector('button').addEventListener('click', close);
sky.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
shooting.addEventListener('click', () => open('letter', shooting));

function schedule() {
  clearTimeout(cometTimer);
  clearTimeout(hideComet);
  shooting.classList.remove('streak');
  sky.classList.toggle('observed', visible && !document.hidden);
  if (!visible || document.hidden) { shooting.hidden = true; return; }
  if (seen.includes('letter')) { shooting.hidden = false; if (motion.matches) redraw(); return; }
  cometTimer = setTimeout(() => {
    shooting.hidden = false;
    shooting.classList.add('streak');
    if (motion.matches) redraw();
    hideComet = setTimeout(() => {
      if (document.activeElement === shooting || seen.includes('letter')) {
        shooting.classList.remove('streak');
        return;
      }
      shooting.hidden = true;
      if (motion.matches) redraw();
      schedule();
    }, 14000);
  }, (seen.filter(Number.isInteger).length >= 3 ? 8500 : 23000) + rng() * 8500);
}
const observer = new IntersectionObserver(([entry]) => {
  const next = entry.isIntersecting;
  if (next === visible) return;
  visible = next;
  schedule();
}, { threshold: .22 });
observer.observe(sky);
document.addEventListener('visibilitychange', schedule);
sky.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType !== 'mouse') return;
  const bounds=sky.getBoundingClientRect();
  aimX=((event.clientX-bounds.left)/bounds.width-.5)*13;
  aimY=((event.clientY-bounds.top)/bounds.height-.5)*10;
});
sky.addEventListener('pointerleave',()=>{aimX=aimY=0;});
let lastPaint=0;
redraw=bindStage(canvas,{
  transparent:true,
  draw(ctx,dt,t) {
    if (t && dt && t-lastPaint<1/31) return;
    const step=dt?Math.max(dt,t-lastPaint):0;
    lastPaint=t;
    cameraX=mix(cameraX,aimX,1-Math.exp(-step*4));
    cameraY=mix(cameraY,aimY,1-Math.exp(-step*4));
    if (motion.matches) cameraX=cameraY=0;
    sky.style.setProperty('--pan-x',(-cameraX*.33)+'px');
    sky.style.setProperty('--pan-y',(-cameraY*.33)+'px');
    ctx.clearRect(0,0,width,height);
    for (const [x,y,size,phase,depth] of dust) {
      const twinkle=.28+.6*(.5+.5*Math.sin(t*(.52+depth*.69)+phase));
      ctx.fillStyle=`rgba(255,247,244,${twinkle})`;
      ctx.fillRect(x-cameraX*depth*.74,y-cameraY*depth*.69,size,size);
      if (depth>.87)scintillation(ctx,x-cameraX*depth,y-cameraY*depth,
        .19*Math.max(0,Math.sin(t*.98+phase))**4);
    }
    for (const [x,y,size,kind,seed] of satellites) {
      const sway=t ? Math.sin(t*.59+seed)*y*.022 : 0;
      const torso={x:x+cameraX*.51+sway,y:y+Math.abs(sway)*.12};
      strand(ctx,{x:x+cameraX*.50,y:-8},torso,3,.62);
      jewel(ctx,torso.x,torso.y,size,.16+sway*.058,Math.sin(t*.43+seed)*.47,kind,.12,seed);
      scintillation(ctx,torso.x-size*.25,torso.y-size*.30,Math.max(0,Math.sin(t*.72+seed))**7*.48);
    }
    const anchors=stars.map(([x,y],i)=>{
      const sway=t?Math.sin(t*.72+i*.66)*3.4:0;
      const px=width*x/100+sway+cameraX*.87,py=height*y/100+Math.sin(sway*.21)*2+cameraY*.54;
      return {x:px,y:py};
    });
    for (const [index,[a,b]] of links.entries()) {
      const found=seen.includes(a)&&seen.includes(b);
      glow[index]=found ? (motion.matches ? 1 : clamp(glow[index]+step*1.44)) : 0;
      strand(ctx,anchors[a],anchors[b],8,.39);
      if (glow[index]) strand(ctx,anchors[a],anchors[b],8,.93,glow[index]);
    }
    // A smaller jeweled drop trails down toward the cloudbank. It remains decorative.
    const droplet=[
      {x:274+cameraX*.64+Math.sin(t*.62)*2.0,y:331+cameraY*.41},
      {x:202+cameraX*.69+Math.sin(t*.58+.6)*3.1,y:417+cameraY*.49},
      {x:143+cameraX*.74+Math.sin(t*.54+1.05)*3.8,y:480+cameraY*.54}
    ];
    for (let i=0;i<droplet.length;i++) {
      const p=droplet[i];
      strand(ctx,i?droplet[i-1]:anchors[1],p,4,.48);
      jewel(ctx,p.x,p.y,[12,17,9][i],i*.13+.19,Math.sin(t*.49+i)*.26,2,.09,2.35+i);
      scintillation(ctx,p.x-4,p.y-7,Math.max(0,Math.sin(t*.77+i))**8*.35);
    }
    for (const [i,x] of [[0,145],[2,318],[4,538],[6,720]]) {
      strand(ctx,{x:x+cameraX*.83,y:-9},anchors[i],5,.55);
    }
    for (const [index,p] of anchors.entries()) {
      const high=selected===index?1:hover===index?.8:seen.includes(index)?.48:.14;
      const turn=Math.sin(t*.55+index*.8)*.28;
      jewel(ctx,p.x,p.y,dimensions[index]+high*2,.21*(index%2?-1:1)+turn*.61,
        Math.sin(t*.39+index*1.6)*.36,pendantKinds[index],high,index*2.6);
      scintillation(ctx,p.x-dimensions[index]*.31,p.y-dimensions[index]*.43,
        high*.48+.42*Math.max(0,Math.sin(t*.82+index))**9);
    }
    if (!hidden.hidden) jewel(ctx,384,180,14,Math.PI*.24,Math.sin(t*.6)*.33,2,.64,4);
    if (!shooting.hidden) {
      jewel(ctx,528,306,shooting.classList.contains('streak')?17:10,-t*.17,.27,1,.52,6);
      scintillation(ctx,528,306,.52);
    }
  }
});
update();
