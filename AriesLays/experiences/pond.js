import { bindStage, clamp, ellipse, height, image, motion, random, sprite, TAU, width } from './canvas.js?v=audit';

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
  float wind = sin(p.x * 19. + p.y * 31. - time * 1.06);
  float drift = sin(p.x * 43. - p.y * 30. + time * .82 + wind * .67);
  float crosswind = cos(p.x * 14. - p.y * 28. + time * .71);
  // Fade displacement around the near bank so the lily pads retain their contours.
  float bank = smoothstep(.68, .79, uv.x) *
    (1. - smoothstep(.12, .22, uv.y - (uv.x - .73) * .62));
  float waterline = 1. - bank;
  vec2 ambient = vec2(wind * .0015 + crosswind * .00085, drift * .00125);
  vec2 normal = (slope * .072 + ambient) * waterline;
  vec3 reflection = texture2D(photograph, clamp(uv + normal, .002, .998)).rgb;
  vec3 bed = texture2D(photograph, clamp(uv - normal * .28, .002, .998)).rgb;
  float backlight = 1. - smoothstep(.08, .77, distance(uv, vec2(.22, .35)));
  float shallows = smoothstep(.23, .91, uv.y) * (1. - smoothstep(.29, .88, uv.x));
  float grazing = .19 + .70 * pow(1. - uv.y, 1.55);
  vec3 filtered = bed * mix(vec3(.80, .97, .99), vec3(.95, 1.01, .99), shallows)
    + vec3(.008, .026, .025) * (1. - shallows);
  vec3 water = mix(filtered, reflection, grazing);
  water = mix(water, reflection, bank);
  float illumination = dot(reflection, vec3(.299, .587, .114));
  float crest = clamp(dot(slope, vec2(-3.2, -4.65)), -.19, .55) * waterline;
  water *= 1. + crest * (.26 + illumination * .64);
  water += vec3(.76, .90, .72) * max(0., crest) * (.058 + backlight * .19);
  float caustic = pow(max(0., drift * .42 + crosswind * .37 + wind * .18), 5.);
  water += vec3(.72, .77, .48) * waterline * shallows * caustic * (.018 + illumination * .095);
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
    this.remaining = 0;
    this.dirty = true;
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

function shimmer(ctx, r) {
  const radius = 5 + r.age * 162;
  const color = Math.exp(-r.age * 1.47) * r.force;
  for (let i = 0; i < 3; i++) {
    const ring = radius - 9 * i;
    if (ring < 2) continue;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, ring, ring * (.94 - i * .018), .12, .15 + i * .23, TAU - .42 - i * .41);
    ctx.lineWidth = 1.38 - i * .26;
    ctx.strokeStyle = `rgba(221,238,207,${color * (.35 - i * .07)})`;
    ctx.stroke();
  }
}

export async function mount(canvas) {
  const waterCanvas = canvas.parentElement.querySelector('.pond-reflection');
  const [backdrop, ...petals] = await Promise.all(['pond', 'single-pink', 'single-ivory', 'single-berry'].map(name => image(name + '.webp?v=audit')));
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
    surface.dirty = true;
    waterFrame = -1;
    setup();
  });

  // Loose clusters stay clear of the strongest reflected light and leave open water.
  const composition = [
    [141,271,26,0,-.62], [198,389,33,1,.42], [231,422,25,2,-.31], [297,375,23,0,.86],
    [351,463,33,0,-.76], [386,511,42,1,.33], [549,292,27,1,-.19], [574,329,25,2,.84],
    [651,380,34,0,-.51], [686,441,39,2,.38], [614,514,33,0,1.22]
  ];
  const objects = composition.map(([x, y, width, type, angle], i) => ({
    x, y, vx: 0, vy: 0, angle, seed: i * 4.519, spin: 0, heave: 0, lift: 0, pitch: 0,
    width, image: petals[type], shape: [.66, .80, .76][type]
  }));
  let ripples = [], dragPoint = null, dragged = false;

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
    press() { dragPoint = null; dragged = false; },
    activate(p, _, event) {
      if (event.detail && dragged) { dragged = false; return; }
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
      disturb(p, .32);
      dragPoint = p;
      dragged = true;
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
      }
      ripples = ripples.filter(r => r.age < 2.5);
      for (const petal of objects) {
        const dx = surface.sample(petal.x - cell, petal.y) - surface.sample(petal.x + cell, petal.y);
        const dy = surface.sample(petal.x, petal.y - cell) - surface.sample(petal.x, petal.y + cell);
        const elevation = surface.sample(petal.x, petal.y);
        const eddy = .61 * Math.sin(t * .21 + petal.y / 160) + .39 * Math.cos(t * .29 - petal.x / 183);
        const currentX = 2.3 + eddy * 2.0 + (width / 2 - petal.x) * .012;
        const currentY = Math.sin(petal.x / 159 - t * .24) * 4.0 + (height / 2 - petal.y) * .009;
        const drag = Math.exp(-dt * 2.7);
        petal.vx = clamp((petal.vx + (currentX + dx * 1780) * dt) * drag, -52, 52);
        petal.vy = clamp((petal.vy + (currentY + dy * 1780) * dt) * drag, -52, 52);
        const pitch = dx * Math.sin(petal.angle) - dy * Math.cos(petal.angle);
        petal.spin = (petal.spin + pitch * dt * 23) * drag;
        petal.x = clamp(petal.x + petal.vx * dt, 18, width - 18);
        petal.y = clamp(petal.y + petal.vy * dt, 22, height - 18);
        petal.angle += dt * (petal.spin + eddy * .041 + Math.sin(t * .56 + petal.seed) * .033);
        petal.heave = (petal.heave + (elevation * 19 - petal.lift) * dt * 37) * Math.exp(-dt * 8.2);
        petal.lift = clamp(petal.lift + petal.heave * dt, -4.1, 4.1);
        petal.pitch += (clamp(pitch * .32, -.18, .18) - petal.pitch) * (1 - Math.exp(-dt * 7.2));
        const flatten = petal.shape + Math.sin(t * .72 + petal.seed) * .035 + petal.pitch;
        const x = petal.x, y = petal.y - petal.lift;
        // A narrow contact shadow anchors the petal to the surface.
        ellipse(ctx, x + 1, petal.y + 2.8, petal.width * .37, petal.width * .094, '#142a2561', petal.angle);
        ctx.save();
        ctx.globalAlpha = .092;
        sprite(ctx, petal.image, x - dx * 1.8, petal.y + 3.2, petal.width * .94, petal.angle, flatten * .60);
        ctx.restore();
        sprite(ctx, petal.image, x, y, petal.width, petal.angle, flatten);
      }
    }
  });
}
