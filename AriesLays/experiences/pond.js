import { bindStage, clamp, ellipse, height, image, motion, sprite, surface as buffer, width } from './canvas.js?v=audit';

const columns = 144;
const rows = 108;
const cell = width / columns;

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2((position.x + 1.) * .5, (1. - position.y) * .5);
  gl_Position = vec4(position, 0., 1.);
}`;

const fragment = `
precision mediump float;
varying vec2 uv;
uniform sampler2D photograph;
uniform sampler2D field;
uniform float time;
uniform vec2 texel;

vec2 flow(vec2 p) {
  float a = sin(dot(p,vec2(19.0,43.0))-time*.94 + sin(p.y*8.0));
  float b = sin(dot(p,vec2(-32.0,56.0))+time*.75 + a*.52);
  float c = sin(dot(p,vec2(53.0,18.0))-time*1.22);
  return vec2(a*.014+b*.011,c*.010+b*.014);
}
void main() {
  float east = texture2D(field,uv+vec2(texel.x,0.)).r;
  float west = texture2D(field,uv-vec2(texel.x,0.)).r;
  float north = texture2D(field,uv-vec2(0.,texel.y)).r;
  float south = texture2D(field,uv+vec2(0.,texel.y)).r;
  vec2 slope = vec2(east-west,(south-north)*1.37);
  vec2 disturbance = slope * (.092 + uv.y * .029);
  vec2 ripple = flow(uv);
  vec3 normal = normalize(vec3(slope*3.2+ripple,1.));
  vec3 eye = normalize(vec3((uv.x-.49)*.30,-.69+.65*uv.y,.40+uv.y*.64));
  float fresnel = .032+.968*pow(1.-clamp(dot(eye,normal),.025,1.),5.);
  vec2 q = clamp(uv+disturbance+ripple*.034,.002,.998);
  vec3 env = texture2D(photograph,q).rgb;
  vec3 transmission = texture2D(photograph,clamp(uv-disturbance*.25+ripple*.012,.002,.998)).rgb;
  vec3 blue = vec3(.065,.28,.32);
  float distance = .20+.80*uv.y;
  vec3 submerged = mix(transmission*vec3(.73,.92,.94),blue,distance*.30);
  vec3 water = mix(submerged,env,.79+fresnel*.21);
  vec3 sunlight = normalize(vec3(-.26,-.73,.52));
  vec3 halfway = normalize(sunlight+eye);
  float shine = pow(max(dot(halfway,normal),0.),37.);
  float baseShine = pow(max(dot(halfway, normalize(vec3(ripple,1.))),0.),37.);
  float light = max((env.r+env.g+env.b)/3.-.49,0.);
  float sparkle = clamp((shine-baseShine)*(.61+light*.6),-.07,.44);
  float slopeLight = clamp(dot(slope,vec2(-1.6,-2.1)),-.24,.40);
  water = water*(1.+slopeLight*.74)+vec3(1.,.82,.62)*sparkle*.65;
  float airlight = .021 * (1.-smoothstep(.2,.63,uv.y));
  water += vec3(.94,.86,.84)*airlight;
  gl_FragColor = vec4(water,1.);
}`;

class WaterSurface {
  constructor() {
    this.current = new Float32Array(columns * rows);
    this.previous = new Float32Array(columns * rows);
    this.depth = new Float32Array(columns * rows);
    this.damping = new Float32Array(columns * rows);
    this.bytes = new Uint8Array(columns * rows);
    this.elapsed = 0;
    this.remaining = 0;
    this.dirty = true;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const a = x / columns, b = y / rows;
        const i = y * columns + x;
        const bank = clamp(a * 1.2) * clamp((.54 - b) * 1.6);
        const edge = Math.min(x, y, columns - 1 - x, rows - 1 - y);
        this.depth[i] = .263 - bank * .091 + .026 * Math.sin(a * 8 + b * 13);
        this.damping[i] = .992 - .144 * (1 - clamp(edge / 10)) ** 2 - bank * .012;
      }
    }
  }

  disturb(x, y, force = 1, spread = 5.3) {
    this.remaining = 4.6;
    this.dirty = true;
    const cx = x / cell, cy = y / cell;
    const radius = Math.ceil(spread * 2.2);
    for (let row = Math.max(1, Math.floor(cy - radius)); row < Math.min(rows - 1, cy + radius); row++) {
      for (let col = Math.max(1, Math.floor(cx - radius)); col < Math.min(columns - 1, cx + radius); col++) {
        const dx = (col - cx) / spread;
        const dy = (row - cy) / (spread * .86);
        const radiusSquared = dx * dx + dy * dy;
        const i = row * columns + col;
        this.current[i] = clamp(this.current[i] - force * (1 - radiusSquared * .39) * Math.exp(-radiusSquared * 1.29), -1.7, 1.7);
      }
    }
  }

  step(dt) {
    if (this.remaining <= 0 || !dt) return;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      this.elapsed = 0;
      this.current.fill(0);
      this.previous.fill(0);
      this.dirty = true;
      return;
    }
    this.elapsed += dt;
    while (this.elapsed >= 1 / 64) {
      this.elapsed -= 1 / 64;
      this.dirty = true;
      const { current, previous, depth, damping } = this;
      for (let y = 1; y < rows - 1; y++) {
        const start = y * columns + 1;
        const end = start + columns - 2;
        for (let i = start; i < end; i++) {
          const at = current[i];
          const laplacian = current[i - 1] + current[i + 1] - at * 2
            + (current[i - columns] + current[i + columns] - at * 2) * .65;
          previous[i] = (at * 2 - previous[i] + laplacian * depth[i]) * damping[i];
        }
      }
      this.previous = current;
      this.current = previous;
    }
  }

  encode() {
    const { current, bytes } = this;
    if (!this.dirty) return null;
    this.dirty = false;
    for (let i = 0; i < bytes.length; i++) bytes[i] = clamp(Math.round(128 + current[i] * 75), 0, 255);
    return bytes;
  }

  sample(x, y) {
    const gx = clamp(x / cell, 1, columns - 2);
    const gy = clamp(y / cell, 1, rows - 2);
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const u = gx - ix, v = gy - iy;
    const i = ix + iy * columns;
    const p = this.current;
    return (p[i] * (1 - u) + p[i + 1] * u) * (1 - v) +
      (p[i + columns] * (1 - u) + p[i + columns + 1] * u) * v;
  }

}

function createWater(canvas, photo) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  function texture(unit, name) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    for (const parameter of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, parameter, gl.LINEAR);
    for (const parameter of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, parameter, gl.CLAMP_TO_EDGE);
  }
  texture(0, 'photograph');
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  texture(1, 'field');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, columns, rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null);
  gl.uniform2f(gl.getUniformLocation(program, 'texel'), 1 / columns, 1 / rows);
  const timeLocation = gl.getUniformLocation(program, 'time');
  return (time, bytes) => {
    if (gl.isContextLost()) return false;
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (bytes) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.uniform1f(timeLocation, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };
}

// Pre-filter mirrored petals once. A steep falloff keeps each reflection attached
// to the waterline as the flower lifts, tilts and rides across the same height field.
function mirrored(image) {
  const w = image.width, h = image.height;
  const ctx = buffer(w,h);
  ctx.translate(0,h);
  ctx.scale(1,-1);
  ctx.filter = 'blur(1.6px) saturate(.71) brightness(.87)';
  ctx.drawImage(image,0,0);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation = 'destination-in';
  const mist=ctx.createLinearGradient(0,0,0,h);
  mist.addColorStop(0,'#fff');
  mist.addColorStop(.44,'#fffc');
  mist.addColorStop(1,'#fff0');
  ctx.fillStyle=mist;
  ctx.fillRect(0,0,w,h);
  return ctx.canvas;
}

function wetRim(image) {
  const w=image.width,h=image.height;
  const ctx=buffer(w,h);
  ctx.translate(w*.5,h*.50);
  ctx.scale(1.045,1.08);
  ctx.drawImage(image,-w*.5,-h*.50,w,h*.91);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='source-in';
  const tint=ctx.createLinearGradient(w*.26,0,w*.71,h);
  tint.addColorStop(0,'#f3e2cd00');
  tint.addColorStop(.46,'#fde5bb00');
  tint.addColorStop(.72,'#ffe5afcc');
  tint.addColorStop(1,'#aee1ec86');
  ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
  return ctx.canvas;
}

function fallbackWater(ctx, photo, field) {
  if (field.remaining <= 0 || motion.matches) {
    ctx.drawImage(photo,0,0,width,height);
    return;
  }
  const tiles = 25, step = width/tiles;
  const sy = photo.height/height, sx = photo.width/width;
  for (let y=0;y<height;y+=step) {
    for (let x=0;x<width;x+=step) {
      const a = field.sample(x+step*.8,y+step*.5) - field.sample(x+step*.2,y+step*.5);
      const b = field.sample(x+step*.5,y+step*.8) - field.sample(x+step*.5,y+step*.2);
      const ox = clamp(x+a*12,0,width-step), oy = clamp(y+b*8,0,height-step);
      ctx.drawImage(photo,ox*sx,oy*sy,step*sx,step*sy,x,y,step+.4,step+.4);
    }
  }
}

export async function mount(canvas) {
  const waterCanvas = canvas.parentElement.querySelector('.pond-reflection');
  const [backdrop,...flowers] = await Promise.all([
    'macro-water','cherry-cream','cherry-blush','cherry-rose','cherry-petal-a','cherry-petal-b','cherry-petal-c'
  ].map(name=>image(name+'.webp')));
  const reflections = flowers.map(mirrored);
  const rims = flowers.map(wetRim);
  const waterline = new WaterSurface();
  let water = null, initialized = false, rendered = false, waterFrame = -1;
  function setup() {
    if (initialized) return;
    initialized = true;
    try { water = createWater(waterCanvas,backdrop); } catch { water = null; }
  }
  waterCanvas.addEventListener('webglcontextlost',event=>{event.preventDefault();rendered=false;});
  waterCanvas.addEventListener('webglcontextrestored',()=>{
    initialized = false;
    waterline.dirty = true;
    waterFrame = -1;
    setup();
  });

  const composition = [
    [658,140,57,4,.31,.0], [175,172,72,4,-.2,.0], [533,194,87,3,-.38,.0],
    [103,258,166,0,-.14,.0], [613,263,145,2,.16,.0], [300,283,75,5,.44,.0],
    [379,365,204,1,-.08,.0], [731,410,112,3,-.55,.0], [179,423,112,5,.14,.0],
    [534,462,107,4,-.29,.0], [39,548,207,2,.49,1.7], [790,555,213,0,-.46,1.4],
    [282,528,101,3,-.37,.4]
  ];
  const objects = composition.map(([x,y,span,type,angle,blur], i) => ({
    x,y,homeX:x,homeY:y,vx:0,vy:0,angle,span,blur,type,seed:i*4.519,spin:0,heave:0,lift:0,pitch:0,
    image:flowers[type], reflection:reflections[type], rim:rims[type],
    plane:.56+.17*y/height + (type<3?.03:0)
  }));
  let gesture = null, dragged = false;
  const kick = (p,force=1) => waterline.disturb(p.x,p.y,force,3.4+force*2.7);
  function point(event) {
    const r = canvas.getBoundingClientRect();
    return {x:(event.clientX-r.left)*width/r.width,y:(event.clientY-r.top)*height/r.height};
  }
  canvas.addEventListener('pointerdown',event=>{
    if (!event.isPrimary||event.button!==0) return;
    gesture = { id:event.pointerId, ...point(event) };
    dragged = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerId!==gesture?.id || motion.matches) return;
    const p = point(event);
    const distance = Math.hypot(p.x-gesture.x,p.y-gesture.y);
    if (distance<23) return;
    const strike = clamp(.22+distance*.0028,.24,.62);
    kick(p,strike);
    gesture={id:event.pointerId,...p};
    dragged=true;
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,event=>{if (gesture?.id===event.pointerId) gesture=null;});
  }

  bindStage(canvas,{
    resize(w,h) {
      const ratio=Math.min(1,820/w,615/h);
      waterCanvas.width=Math.max(1,Math.round(w*ratio));
      waterCanvas.height=Math.max(1,Math.round(h*ratio));
      waterFrame=-1;
    },
    activate(p, _, event) {
      if (event.detail && dragged) { dragged=false; return; }
      if (!event.detail) p={x:width*.47,y:height*.59};
      kick(p);
      if (motion.matches) for (const petal of objects) {
        const dx=petal.x-p.x,dy=petal.y-p.y;
        const distance=Math.hypot(dx,dy);
        if (distance>1&&distance<136) {
          petal.x+=dx/distance*8;
          petal.y+=dy/distance*7;
        }
      }
    },
    draw(ctx,dt,t) {
      if (!motion.matches) setup();
      waterline.step(dt);
      if (water && !motion.matches && (waterFrame<0 || t-waterFrame>=1/35)) {
        rendered=water(t,waterline.encode());
        waterFrame=t;
      }
      ctx.clearRect(0,0,width,height);
      if (!rendered||motion.matches) fallbackWater(ctx,backdrop,waterline);
      for (const petal of objects) {
        const {type}=petal;
        const span=petal.span;
        const dx=waterline.sample(petal.x-cell,petal.y)-waterline.sample(petal.x+cell,petal.y);
        const dy=waterline.sample(petal.x,petal.y-cell)-waterline.sample(petal.x,petal.y+cell);
        const elevation=waterline.sample(petal.x,petal.y);
        const drift=Math.sin(t*.38+petal.y/113)*3.5 + Math.cos(t*.25-petal.seed)*2.6;
        const restoringX=(petal.homeX-petal.x)*.12, restoringY=(petal.homeY-petal.y)*.12;
        const drag=Math.exp(-dt*(type<3?2.3:1.9));
        const move=type<3 ? 12 : 19;
        petal.vx=clamp((petal.vx+(2.1+drift+restoringX+dx*1460)*dt)*drag,-move,move);
        petal.vy=clamp((petal.vy+(Math.sin(t*.47+petal.x/126)*2.7+restoringY+dy*980)*dt)*drag,-move,move);
        petal.x+=petal.vx*dt;
        petal.y+=petal.vy*dt;
        const tilt=dx*Math.sin(petal.angle)-dy*Math.cos(petal.angle);
        petal.spin=(petal.spin+tilt*dt*14)*drag;
        petal.angle+=dt*(petal.spin*.57 + Math.sin(t*.36+petal.seed)*.032);
        petal.heave=(petal.heave+(elevation*14-petal.lift)*dt*32)*Math.exp(-dt*7.9);
        petal.lift=clamp(petal.lift+petal.heave*dt,-5,5);
        petal.pitch+=(clamp(tilt*.36,-.14,.14)-petal.pitch)*(1-Math.exp(-dt*7.3));
        const x=petal.x,y=petal.y-petal.lift+.75*Math.sin(t*1.12+petal.seed);
        const squash=petal.plane+petal.pitch+Math.sin(t*.64+petal.seed)*.023;
        ctx.save();
        ctx.globalAlpha=type<3?.58:.31;
        sprite(ctx,petal.reflection,x-dx*4.5,petal.y+span*.254,span*.94,-petal.angle*.68,squash*.64);
        ctx.restore();
        ctx.save();
        const contact=ctx.createRadialGradient(x+1,petal.y+span*.105,0,x+1,petal.y+span*.105,span*.37);
        contact.addColorStop(0,'#092a3b95');
        contact.addColorStop(.57,'#20485360');
        contact.addColorStop(1,'#20485300');
        ctx.translate(x,petal.y+span*.108);
        ctx.rotate(petal.angle*.67);
        ctx.scale(1,.34);
        ctx.translate(-x,-petal.y-span*.108);
        ellipse(ctx,x+1,petal.y+span*.105,span*.37,span*.37,contact);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha=.52+clamp(Math.abs(dx)*3,0,.28);
        sprite(ctx,petal.rim,x,y+span*.032,span*1.085,petal.angle,squash);
        ctx.restore();
        if (petal.blur) {
          ctx.save();ctx.filter=`blur(${petal.blur}px)`;
          sprite(ctx,petal.image,x,y,span,petal.angle,squash);
          ctx.restore();
        } else sprite(ctx,petal.image,x,y,span,petal.angle,squash);
      }
    }
  });
}
