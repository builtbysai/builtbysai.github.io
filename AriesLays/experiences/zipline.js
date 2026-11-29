import { clamp, mix, motion } from './canvas.js?v=audit';

const photoWidth=1400, photoHeight=933;
const vertex=`
attribute vec2 point;
varying vec2 uv;
void main() {
  uv=vec2((point.x+1.)*.5,(1.-point.y)*.5);
  gl_Position=vec4(point,0.,1.);
}`;
const fragment=`
precision mediump float;
varying vec2 uv;
uniform sampler2D print;
uniform vec2 pan;
uniform float zoom;
uniform float time;
uniform float living;

float layer(vec2 p) {
  float ridge=smoothstep(.49,.96,p.y);
  float nearTower=smoothstep(.82,.94,p.x);
  float rider=(1.-smoothstep(.10,.19,abs(p.x-.49)))
    *smoothstep(.15,.249,p.y)*(1.-smoothstep(.857,.976,p.y));
    float panorama=mix(-.63+ridge*1.10,.79,nearTower);
  float cable=1.-smoothstep(.425,.505,p.y);
  return mix(panorama,1.,max(rider,cable));
}
void main() {
  vec2 p=(uv-.5)/zoom+.5-pan*vec2(.034,.030);
  float depth=layer(p);
  p-=pan*vec2(.010,.005)*depth;
  float waterAbove=(1.-smoothstep(.041,.066,abs(p.y-.410)));
  float waterBelow=(1.-smoothstep(.024,.048,abs(p.y-.619)));
  float shore=smoothstep(.045,.13,p.x)*(1.-smoothstep(.76,.85,p.x));
  float wet=(waterAbove*.6+waterBelow*.62)*shore*(1.-smoothstep(-.20,.60,depth))*living;
  float drift=sin(p.x*263.+p.y*319.-time*.57)*.62+cos(p.y*179.-p.x*158.+time*.39)*.38;
  p.x+=wet*drift*.0008;
  p.y+=wet*sin(p.x*143.+p.y*285.+time*.77)*.00046;
  vec3 color=texture2D(print,clamp(p,.0002,.9998)).rgb;
  float light=pow(max(0.,drift),6.);
  color=mix(color,vec3(.85,.91,.93),wet*light*.075);
  gl_FragColor=vec4(color,1.);
}`;

function buildRenderer(canvas, image) {
  const options={alpha:false,depth:false,antialias:false,powerPreference:'low-power'};
  const gl=canvas.getContext('webgl',options);
  if(gl){
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);gl.deleteProgram(program);return null;}
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
    gl.useProgram(program);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    for(const type of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,type,gl.LINEAR);
    const pan=gl.getUniformLocation(program,'pan'),scale=gl.getUniformLocation(program,'zoom');
    const clock=gl.getUniformLocation(program,'time'),living=gl.getUniformLocation(program,'living');
    return (x,y,zoom,time)=>{
      if(gl.isContextLost())return false;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(pan,x,y);gl.uniform1f(scale,zoom);
      gl.uniform1f(clock,time);gl.uniform1f(living,motion.matches?0:1);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      return true;
    };
  }
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)return null;
  return (x,y,z)=>{
    ctx.setTransform(canvas.width/photoWidth,0,0,canvas.height/photoHeight,0,0);
    ctx.translate(photoWidth*(.5+x*.034*z),photoHeight*(.5+y*.030*z));
    ctx.scale(z,z);
    ctx.drawImage(image,-photoWidth/2,-photoHeight/2,photoWidth,photoHeight);
    return true;
  };
}

export async function mount(dialog) {
  const canvas=dialog.querySelector('canvas');
  const photo=dialog.querySelector('img');
  const reset=dialog.querySelector('.zip-center');
  await photo.decode();
  let paint=buildRenderer(canvas,photo);
  let frame=0,last=0,active=false, elapsed=0, nextPaint=0;
  let targetX=0,targetY=0,x=0,y=0,intro=0,held=null,interacted=false,dragged=false;
  function size() {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width)return;
    const density=Math.min(1.65,devicePixelRatio||1);
    const w=Math.min(photoWidth,Math.round(rect.width*density));
    const h=Math.round(w*photoHeight/photoWidth);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    if(dialog.open)draw();
  }
  function draw() {
    const idle=motion.matches||held?0:Math.sin(elapsed*.62)*.04*intro;
    const panX=x+idle, panY=y+(motion.matches?0:Math.sin(elapsed*.53+.8)*.032*intro);
    const zoom=1+intro*.025+Math.max(Math.abs(panX)*.119, Math.abs(panY)*.110);
    if(paint?.(panX,panY,zoom,elapsed))canvas.dataset.ready='';
  }
  function tick(now) {
    frame=0;
    if(!dialog.open||document.hidden||!active||motion.matches)return;
    if(now<nextPaint){frame=requestAnimationFrame(tick);return;}
    const dt=last?Math.min(.10,(now-last)/1000):0;
    last=now;elapsed+=dt;nextPaint=now+26;
    const ease=1-Math.exp(-dt*8.2);
    intro=mix(intro,1,1-Math.exp(-dt*1.65));
    x=mix(x,targetX,ease);y=mix(y,targetY,ease);
    draw();
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    if(!dialog.open||document.hidden||!active||motion.matches){
      cancelAnimationFrame(frame);frame=0;last=0;
      if(dialog.open&&active&&!document.hidden&&motion.matches)draw();
      return;
    }
    size();
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function view(nextX,nextY) {
    targetX=clamp(nextX,-1.05,1.05);
    targetY=clamp(nextY,-1.05,1.05);
    if(motion.matches){x=targetX;y=targetY;draw();}
  }
  function center() {view(0,0);interacted=false;}
  reset.addEventListener('click',center);
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;sync();}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',()=>{if(motion.matches){x=targetX;y=targetY;intro=0;}sync();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();delete canvas.dataset.ready;});
  canvas.addEventListener('webglcontextrestored',()=>{paint=buildRenderer(canvas,photo);size();sync();});
  dialog.addEventListener('close',()=>{
    if(held&&canvas.hasPointerCapture(held.id))canvas.releasePointerCapture(held.id);
    held=null;
    x=y=targetX=targetY=intro=elapsed=nextPaint=0;
    interacted=dragged=false;
    delete dialog.dataset.explored;
    sync();
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    held={id:event.pointerId,x:event.clientX,y:event.clientY,viewX:targetX,viewY:targetY};
    dragged=false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!held||held.id!==event.pointerId)return;
    const bounds=canvas.getBoundingClientRect();
    const dx=event.clientX-held.x,dy=event.clientY-held.y;
    if(!dragged&&Math.hypot(dx,dy)<3)return;
    dragged=true;
    interacted=true;
    dialog.dataset.explored='';
    view(held.viewX+dx/(bounds.width*.27),held.viewY+dy/(bounds.height*.28));
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
    if(held?.id===event.pointerId) {
      held=null;
      if(event.pointerType==='touch')canvas.blur();
    }
  });
  canvas.addEventListener('keydown',event=>{
    if(event.key==='Home'){event.preventDefault();center();return;}
    const dir={ArrowLeft:[-.30,0],ArrowRight:[.30,0],ArrowUp:[0,-.30],ArrowDown:[0,.30]}[event.key];
    if(!dir)return;
    event.preventDefault();
    dialog.dataset.explored='';
    interacted=true;
    view(targetX+dir[0],targetY+dir[1]);
  });
  canvas.addEventListener('pointermove',event=>{
    if(held||interacted||motion.matches||event.pointerType!=='mouse'||event.buttons)return;
    const rect=canvas.getBoundingClientRect();
    view(((event.clientX-rect.left)/rect.width-.5)*.39,((event.clientY-rect.top)/rect.height-.5)*.31);
  });
  canvas.addEventListener('pointerleave',()=>{if(!held&&!interacted)center();});
  sync();
}
