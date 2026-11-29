import { bindStage, clamp, ellipse, height, image, motion, random, sprite, TAU, width } from './canvas.js';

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

float surface(vec2 p) {
  return texture2D(field, p).r;
}
void main() {
  vec2 p = uv * vec2(1.3333, 1.);
  vec2 slope = vec2(
    surface(uv + vec2(texel.x, 0.)) - surface(uv - vec2(texel.x, 0.)),
    surface(uv + vec2(0., texel.y)) - surface(uv - vec2(0., texel.y))
  );
  float wind = sin(p.x * 27. + p.y * 49. - time * 1.44);
  float flow = sin(p.x * 41. - p.y * 33. + time * 1.07 + wind * .71);
  vec2 ambient = vec2(wind * .00115, flow * .0016) * smoothstep(.03, .45, time);
  vec2 normal = slope * .064 + ambient;
  vec2 safe = clamp(uv + normal, .002, .998);
  vec3 reflection = texture2D(photograph, safe).rgb;
  vec3 depth = texture2D(photograph, clamp(uv - normal * .62, .002, .998)).rgb;
  float shallow = smoothstep(.31, .96, uv.y) * (1. - smoothstep(.40, .92, uv.x));
  float fresnel = .32 + .57 * pow(1. - uv.y, 1.46);
  vec3 water = mix(depth * vec3(.89, .98, .94), reflection, fresnel + .11);
  float intensity = dot(reflection, vec3(.299, .587, .114));
  float crest = clamp(dot(slope, vec2(-2.7, -4.2)), -.20, .46);
  water *= 1. + crest * (.36 + intensity);
  float softSun = (1. - smoothstep(.08, .86, distance(uv, vec2(.17, .37))));
  water += vec3(.83, .94, .77) * max(0., crest) * (.04 + softSun * .17);
  float caustic = pow(max(0., flow * .48 + wind * .42), 4.);
  water += vec3(.67, .79, .51) * shallow * caustic * (.024 + intensity * .12);
  gl_FragColor = vec4(water, 1.);
}`;

class WaterSurface {
  constructor() {
    this.current = new Float32Array(columns * rows);
    this.previous = new Float32Array(columns * rows);
    this.depth = new Float32Array(columns * rows);
    this.damping = new Float32Array(columns * rows);
    this.bytes = new Uint8Array(columns * rows);
    this.elapsed = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const a = x / columns, b = y / rows;
        const i = y * columns + x;
        const bank = clamp((a - .57) * 2.9) * clamp((.53 - b) * 2.1);
        const edge = Math.min(x, y, columns - 1 - x, rows - 1 - y);
        this.depth[i] = .237 - bank * .086 + .015 * Math.sin(a * 10 + b * 16);
        this.damping[i] = .994 - .131 * (1 - clamp(edge / 10)) ** 2 - bank * .012;
      }
    }
  }

  disturb(x, y, force = 1, spread = 5.3) {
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
    this.elapsed += dt;
    while (this.elapsed >= 1 / 64) {
      this.elapsed -= 1 / 64;
      const { current, previous, depth, damping } = this;
      for (let y = 1; y < rows - 1; y++) {
        const start = y * columns + 1;
        const end = start + columns - 2;
        for (let i = start; i < end; i++) {
          const at = current[i];
          const laplacian = current[i - 1] + current[i + 1] + current[i - columns] + current[i + columns] - at * 4;
          previous[i] = (at * 2 - previous[i] + laplacian * depth[i]) * damping[i];
        }
      }
      this.previous = current;
      this.current = previous;
    }
  }

  encode() {
    const { current, bytes } = this;
    for (let i = 0; i < bytes.length; i++) bytes[i] = clamp(Math.round(128 + current[i] * 75), 0, 255);
    return bytes;
  }

  gradient(x, y) {
    const ix = clamp(Math.round(x / cell), 1, columns - 2);
    const iy = clamp(Math.round(y / cell), 1, rows - 2);
    const i = ix + iy * columns;
    return {
      dx: this.current[i - 1] - this.current[i + 1],
      dy: this.current[i - columns] - this.current[i + columns],
      lift: this.current[i]
    };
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
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.uniform1f(timeLocation, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };
}

function shimmer(ctx, r) {
  const radius = 5 + r.age * 162;
  const color = Math.exp(-r.age * 1.47) * r.force;
  for (let i = 0; i < 3; i++) {
    const ring = radius - 11 * i;
    if (ring < 2) continue;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, ring, ring * (.91 - i * .012), .14, i * .29, TAU - i * .66);
    ctx.lineWidth = 1.38 - i * .26;
    ctx.strokeStyle = `rgba(221,238,207,${color * (.35 - i * .07)})`;
    ctx.stroke();
  }
}

export async function mount(canvas) {
  const waterCanvas = canvas.parentElement.querySelector('.pond-reflection');
  const [backdrop, ...petals] = await Promise.all(['pond', 'single-pink', 'single-ivory', 'single-berry'].map(name => image(name + '.webp')));
  const surface = new WaterSurface();
  // Only the visible pond owns a context. Browsers that cannot allocate one use Canvas.
  let water = null, initialized = false, rendered = false, waterFrame = -1;
  function setup() {
    if (initialized) return;
    initialized = true;
    try { water = createWater(waterCanvas, backdrop); } catch { water = null; }
  }
  waterCanvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    rendered = false;
  });
  waterCanvas.addEventListener('webglcontextrestored', () => {
    initialized = false;
    waterFrame = -1;
    setup();
  });

  const positions = [[112,258],[207,421],[307,328],[350,483],[434,336],[477,500],[618,264],[668,450],[724,366],[545,190],[156,474],[744,530],[322,198]];
  const objects = positions.map(([x, y], i) => ({
    x, y, vx: 0, vy: 0, angle: random(-Math.PI, Math.PI), seed: i * 4.519, spin: 0,
    lift: 0, width: random(26, 53), image: petals[i % 3]
  }));
  let ripples = [], dragPoint = null;

  function disturb(p, force = 1) {
    surface.disturb(p.x, p.y, force);
    if (motion.matches) ripples = [];
    if (ripples.length >= 10) ripples.shift();
    ripples.push({ ...p, force, age: motion.matches ? .26 : 0 });
  }

  bindStage(canvas, {
    resize(w, h) {
      waterCanvas.width = Math.min(w, 744);
      waterCanvas.height = Math.min(h, 558);
      waterFrame = -1;
    },
    activate(p, _, event) {
      if (!event.detail) p = { x: random(140, 660), y: random(225, 455) };
      disturb(p);
      if (motion.matches) for (const petal of objects) {
        const dx = petal.x - p.x, dy = petal.y - p.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 1 && distance < 125) {
          petal.x += dx / distance * 10;
          petal.y += dy / distance * 10;
        }
      }
    },
    move(p, _, event) {
      if (event.buttons !== 1 || motion.matches) { dragPoint = null; return; }
      if (dragPoint && Math.hypot(p.x - dragPoint.x, p.y - dragPoint.y) < 29) return;
      disturb(p, .38);
      dragPoint = p;
    },
    leave() { dragPoint = null; },
    draw(ctx, dt, t) {
      if (!motion.matches) setup();
      surface.step(dt);
      if (water && (waterFrame < 0 || t - waterFrame >= 1 / 33)) {
        rendered = water(t, surface.encode());
        waterFrame = t;
      }
      ctx.clearRect(0, 0, width, height);
      if (!rendered || motion.matches) ctx.drawImage(backdrop, 0, 0, width, height);
      for (const r of ripples) {
        r.age += dt;
        if (!rendered || motion.matches) shimmer(ctx, r);
        else if (r.age < .32) {
          const radius = r.age * 88 + 1;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, radius, radius * .85, .3, .68, 5.39);
          ctx.strokeStyle = `rgba(221,233,200,${r.force * .35 * (1 - r.age / .32)})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
      ripples = ripples.filter(r => r.age < 2.5);
      for (const petal of objects) {
        const g = surface.gradient(petal.x, petal.y);
        const dx = Math.sin(petal.y / 125 + t * .27 + petal.seed * .14) * 4.2 + (width / 2 - petal.x) * .012;
        const dy = Math.cos(petal.x / 172 - t * .24 + petal.seed * .09) * 2.2 + (height / 2 - petal.y) * .011;
        petal.vx += (dx + g.dx * 2430) * dt;
        petal.vy += (dy + g.dy * 2430) * dt;
        petal.spin += (g.dx * Math.sin(petal.angle) - g.dy * Math.cos(petal.angle)) * dt * 36;
        const drag = Math.exp(-dt * 1.95);
        petal.vx *= drag;
        petal.vy *= drag;
        petal.spin *= drag;
        petal.x = clamp(petal.x + petal.vx * dt, 16, 784);
        petal.y = clamp(petal.y + petal.vy * dt, 16, 584);
        petal.angle += dt * (petal.spin + Math.sin(t * .61 + petal.seed) * .039);
        petal.lift += (g.lift * 17 - petal.lift) * Math.min(1, dt * 10);
        const flatten = .76 + Math.sin(t * .78 + petal.seed) * .04 + clamp(petal.lift * .021, -.14, .14);
        ellipse(ctx, petal.x + 2.3, petal.y + 4.8, petal.width * .40, petal.width * .12, '#14251b68', petal.angle);
        ctx.save();
        ctx.globalAlpha = .13;
        sprite(ctx, petal.image, petal.x - 1, petal.y + 6, petal.width, -petal.angle, .49);
        ctx.restore();
        sprite(ctx, petal.image, petal.x, petal.y - petal.lift, petal.width, petal.angle, flatten);
      }
    }
  });
}
