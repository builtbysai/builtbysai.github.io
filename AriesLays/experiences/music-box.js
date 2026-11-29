import { clamp, motion, TAU } from './canvas.js?v=audit';
import { renderBrassButterfly } from './brass-butterfly.js?v=living';
import { discover, readWorld, writeWorld } from './world-state.js?v=living';

if (window.parent === window) await import('../site-audio.js?v=living');
const audio = () => {
  try { return window.parent.arieslaysAudio || window.arieslaysAudio; }
  catch { return window.arieslaysAudio; }
};
const stage = document.querySelector('.music-box');
const lid = stage.querySelector('.box-lid-hit');
const openImages = [...stage.querySelectorAll('img[data-src]')];
function loadOpenPlate() {
  for (const img of openImages) if (!img.hasAttribute('src')) img.src = img.dataset.src;
}
const controls = stage.querySelector('.box-tools');
const wind = stage.querySelector('.box-wind');
const play = stage.querySelector('.box-play');
const close = stage.querySelector('.box-lid');
const charge = stage.querySelector('.box-charge');
const status = stage.querySelector('[role=status]');
const canvas = stage.querySelector('.box-plate-brass');
const objectCanvas = stage.querySelector('.box-object');
const keyHit = stage.querySelector('.box-key-hit');
const butterflyHit = stage.querySelector('.box-butterfly-hit');
const resetView = stage.querySelector('.box-reset');
let model, loadModel, viewRequest=0, lastRender=0, points;
let viewYaw=0, viewTilt=0, viewZoom=0, lidMotion=0;
const targetView={yaw:0,tilt:0,zoom:0};
const zoomMaximum=()=>innerWidth<520?1.1:1.5;
const ctx = canvas.getContext('2d');
const token = {};
const tune = [
  [76,1],[81,.72],[84,.80],[83,.49],[79,1.34],[72,.78],[76,.78],[79,1.28],
  [77,.72],[81,.78],[84,.88],[86,1.08],[84,.65],[81,.78],[79,.76],[76,1.38],
  [74,.70],[77,.72],[81,.87],[79,.82],[76,.75],[72,.87],[74,.7],[76,1.6],
  [71,.75],[74,.68],[79,.86],[83,1.05],[84,.72],[79,.78],[76,.76],[72,2.15]
];
let active = false, open = false, playing = false, spring = 0, angle = -.31;
let nextNote = 0, nextBeat = 0, request = 0, startRequest = 0, lastTime = 0, gesture;
let keyTurn = 0, skipClick = false, releaseClick, secret = 0;
const played = () => playing || Boolean(startRequest);

function moveHit(button,p) {
  button.style.left=p[0]*100+'%';
  button.style.top=p[1]*100+'%';
}
function projectBox(now) {
  viewRequest=0;
  if (!active||document.hidden||!model||objectCanvas.hidden) return;
  const speed=motion.matches?1:.20;
  const dest=open?1:0;
  lidMotion+=(dest-lidMotion)*speed;
  viewYaw+=(targetView.yaw-viewYaw)*speed;
  viewTilt+=(targetView.tilt-viewTilt)*speed;
  viewZoom+=(targetView.zoom-viewZoom)*speed;
  const unsettled=Math.abs(dest-lidMotion)+Math.abs(targetView.yaw-viewYaw)+Math.abs(targetView.tilt-viewTilt)+Math.abs(targetView.zoom-viewZoom)>.003;
  if (!unsettled) {lidMotion=dest;viewYaw=targetView.yaw;viewTilt=targetView.tilt;viewZoom=targetView.zoom;}
  if (now-lastRender>=24 || !unsettled) {
    points=model.render({lid:lidMotion,yaw:viewYaw,tilt:viewTilt,zoom:viewZoom,angle:motion.matches?-.22:angle,key:keyTurn});
    moveHit(keyHit,points.key);
    moveHit(butterflyHit,points.butterfly);
    moveHit(lid,points.lid);
    keyHit.hidden=!open||!points.front;
    butterflyHit.hidden=!open;
    lastRender=now;
  }
  if (unsettled) viewRequest=requestAnimationFrame(projectBox);
}
function paint() {
  if (!active) return;
  if (model && !objectCanvas.hidden) {
    if (!viewRequest) viewRequest=requestAnimationFrame(projectBox);
  } else if (open && ctx) renderBrassButterfly(ctx,canvas.width,canvas.height,motion.matches?-.22:angle);
}
function loadObject() {
  if (loadModel) return loadModel;
  loadModel=(async ()=>{
    const available=objectCanvas.getContext('webgl2',{powerPreference:'low-power'})
      || objectCanvas.getContext('webgl',{powerPreference:'low-power'});
    if (!available) return;
    const {createMusicBox}=await import('./music-box-object.js?v=keepsake');
    model=await createMusicBox(objectCanvas,available,devicePixelRatio>1.7 || navigator.hardwareConcurrency<=4);
    objectCanvas.hidden=false;
    stage.setAttribute('data-model','');
    resetView.hidden=false;
    size();
  })().catch(()=>{
    objectCanvas.hidden=true;
    stage.removeAttribute('data-model');
  });
  return loadModel;
}
objectCanvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  stage.removeAttribute('data-model');
  objectCanvas.hidden=resetView.hidden=keyHit.hidden=butterflyHit.hidden=true;
  loadOpenPlate();
  paint();
});
objectCanvas.addEventListener('webglcontextrestored',()=>{
  if(!model)return;
  stage.setAttribute('data-model','');
  objectCanvas.hidden=resetView.hidden=false;
  size();
});
function size() {
  const bounds = stage.getBoundingClientRect();
  if(model && !objectCanvas.hidden)model.resize(Math.max(1,Math.round(bounds.width)),Math.max(1,Math.round(bounds.height)));
  const dpr = Math.min(1.65, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(bounds.width*dpr));
  canvas.height = Math.max(1, Math.round(bounds.height*dpr));
  paint();
}
new ResizeObserver(size).observe(stage);
function sync() {
  play.textContent = played() ? 'Pause' : 'Play';
  play.disabled = spring <= .015 && !played();
  charge.style.setProperty('--wound', spring * 100 + '%');
}
function stop(text) {
  if (played()) audio()?.closeBox(token);
  playing = false;
  startRequest = 0;
  cancelAnimationFrame(request);
  request = 0;
  lastTime = 0;
  if (text) status.textContent = text;
  sync();
}
function changeLid(value) {
  if (open === value) return;
  open = value;
  if (open && !model) loadOpenPlate();
  stage.toggleAttribute('data-open', open);
  controls.hidden = charge.hidden = !open;
  lid.setAttribute('aria-expanded', String(open));
  lid.setAttribute('aria-label', open ? 'Close the music box' : 'Open the music box');
  paint();
  if (open) {
    paint();
    status.textContent = 'The box is open. Turn the winding key to play.';
    wind.focus({ preventScroll: true });
  } else {
    if (gesture?.node.hasPointerCapture(gesture.id)) gesture.node.releasePointerCapture(gesture.id);
    keyHit.hidden=butterflyHit.hidden=true;
    gesture = null;
    stop('The music box is closed.');
    lid.focus({ preventScroll: true });
  }
}
let blockLid=false;
lid.addEventListener('click', event=>{
  if (blockLid && event.detail) {blockLid=false;return;}
  changeLid(!open);
});
butterflyHit.addEventListener('click',()=>{if(!play.disabled)play.click();});
close.addEventListener('click', () => changeLid(false));
stage.addEventListener('keydown', event => { if (open && event.key === 'Escape') changeLid(false); });

function windSpring(turn) {
  if (!open || turn <= 0) return;
  const previous = spring;
  spring = clamp(spring + turn / 9.8);
  keyTurn += turn;
  wind.style.setProperty('--turn', keyTurn + 'rad');
  if (Math.floor(previous * 9) !== Math.floor(spring * 9)) audio()?.wind(token);
  if (spring === 1 && previous < 1) {
    status.textContent = 'The spring is fully wound.';
    if (secret === 0 && (new Date().getHours() >= 19 || new Date().getHours() < 6)) {
      secret = 1;
      writeWorld('music-harmony',1,true);
    }
  } else if (previous <= .015 && spring > .015) status.textContent = 'Ready to play.';
  sync();
  paint();
}
function bearing(event) {
  const r=stage.getBoundingClientRect();
  const p=points?.key;
  return p?Math.atan2(event.clientY-r.top-p[1]*r.height,event.clientX-r.left-p[0]*r.width):0;
}
for (const node of [wind,keyHit]) {
  node.addEventListener('pointerdown',event=>{
    if (gesture||event.button!==0) return;
    gesture={id:event.pointerId,node,x:event.clientX,y:event.clientY,distance:0,angle:bearing(event)};
    node.setPointerCapture(event.pointerId);
  });
  node.addEventListener('pointermove',event=>{
    if(gesture?.id!==event.pointerId)return;
    const distance=Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y);
    gesture.distance+=distance;
    gesture.x=event.clientX;gesture.y=event.clientY;
    const a=bearing(event);
    const rotation=Math.atan2(Math.sin(a-gesture.angle),Math.cos(a-gesture.angle));
    gesture.angle=a;
    if (gesture.distance>4) windSpring(node===keyHit?Math.max(0,Math.min(.64,rotation)):distance/33);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) node.addEventListener(type,event=>{
    if(gesture?.id!==event.pointerId)return;
    skipClick=gesture.distance>4||event.type==='pointercancel';
    gesture=null;
    clearTimeout(releaseClick);
    releaseClick=setTimeout(()=>{skipClick=false;},320);
  });
  node.addEventListener('click',event=>{
    if(event.detail&&skipClick){skipClick=false;return;}
    windSpring(1.8);
  });
}
wind.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault();
    windSpring(.9);
  }
});

function orbit(x,y,z=0) {
  targetView.yaw=clamp(targetView.yaw+x,-1.72,1.72);
  targetView.tilt=clamp(targetView.tilt+y,-.18,.36);
  targetView.zoom=clamp(targetView.zoom+z,-zoomMaximum(),2.2);
  paint();
}
function reset() {
  Object.assign(targetView,{yaw:0,tilt:0,zoom:0});
  paint();
}
resetView.addEventListener('click',reset);
const viewers=new Map();
let pinch=0;
for(const node of [objectCanvas,lid]){
  node.addEventListener('pointerdown',event=>{
    if (!model||objectCanvas.hidden||event.button!==0||viewers.size>=2) return;
    if (event.isPrimary) blockLid=false;
    viewers.set(event.pointerId,{x:event.clientX,y:event.clientY,moved:0});
    node.setPointerCapture(event.pointerId);
    if(viewers.size===2){
      const [a,b]=viewers.values();
      pinch=Math.hypot(b.x-a.x,b.y-a.y);
    }
  });
  node.addEventListener('pointermove',event=>{
    const p=viewers.get(event.pointerId);
    if(!p)return;
    const dx=event.clientX-p.x,dy=event.clientY-p.y;
    p.x=event.clientX;p.y=event.clientY;p.moved+=Math.hypot(dx,dy);
    if (viewers.size===2){
      const [a,b]=viewers.values();
      const spread=Math.hypot(b.x-a.x,b.y-a.y);
      orbit(0,0,(pinch-spread)*.016);
      pinch=spread;
      blockLid=true;
    }else if(p.moved>5){
      orbit(-dx*.009,dy*.004);
      blockLid=true;
    }
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,event=>{
    viewers.delete(event.pointerId);
    pinch=0;
  });
}
objectCanvas.addEventListener('wheel',event=>{
  if(!event.ctrlKey && document.activeElement!==objectCanvas)return;
  event.preventDefault();
  orbit(0,0,event.deltaY*.007);
},{passive:false});
objectCanvas.addEventListener('keydown',event=>{
  const steps={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,.12],ArrowDown:[0,-.12],'+':[0,0,-.40],'=':[0,0,-.40],'-':[0,0,.40]};
  if(event.key==='Home'){event.preventDefault();reset();}
  else if(steps[event.key]){event.preventDefault();orbit(...steps[event.key]);}
});

function frame(now) {
  if (!playing) return;
  const dt = lastTime ? Math.min(.05, (now-lastTime)/1000) : 0;
  lastTime = now;
  const pace = .37 + .63 * spring ** .61;
  const previous = spring;
  spring = Math.max(0, spring - dt / 36);
  angle = (angle + dt * pace * 1.18) % TAU;
  nextBeat -= dt;
  if (nextBeat <= 0) {
    const [pitch, length] = tune[nextNote++ % tune.length];
    const mixer = audio();
    mixer?.note(token,pitch,.62 + .18*spring);
    if ((nextNote % 8 === 1 && spring > .15) || (secret === 1 && nextNote % 6 === 0)) {
      mixer?.note(token,pitch - (secret === 1 ? 12 : 17),.25);
    }
    nextBeat += length * .425 / pace;
  }
  if (!motion.matches) paint();
  if (Math.floor(previous * 100) !== Math.floor(spring * 100)) sync();
  if (spring <= 0) {
    secret = secret ? 2 : 0;
    stop('The spring has unwound.');
    return;
  }
  request = requestAnimationFrame(frame);
}
play.addEventListener('click', async () => {
  if (played()) { stop('Music paused.'); return; }
  if (!open || !active || spring <= .015) return;
  const mixer = audio();
  const stamp = performance.now();
  startRequest = stamp;
  sync();
  const available = await mixer?.openBox(token);
  if (startRequest !== stamp) return;
  startRequest = 0;
  if (!open || !active || document.hidden) { mixer?.closeBox(token); sync(); return; }
  if (!available) mixer?.closeBox(token);
  playing = true;
  status.textContent = available && !mixer.silent ? 'The music box is playing.' : 'The butterfly is turning quietly.';
  discover('butterfly');
  request = requestAnimationFrame(frame);
  sync();
});
if (readWorld('music-harmony',1,value => value === true,false)) secret = 1;
new IntersectionObserver(([entry]) => {
  active = entry.isIntersecting;
  if (active) {
    loadObject();
    paint();
  } else stop();
}, { threshold: .12 }).observe(stage);
motion.addEventListener('change',paint);
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
sync();
