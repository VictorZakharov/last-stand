// A pool of soft particles sheds smoke into a density texture. Each frame carries the smoke
// itself along the velocity field, so the fine filaments outlive the swirl that made them.
import { makeWake, type Wake } from './landingWake';

const QUAD = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(uv * 2. - 1., 0, 1);
}`;

const PARTICLE = `#version 300 es
layout(location=0) in vec4 puff;
uniform vec2 size;
uniform float scale;
out vec2 seed;
out float heat;
void main() {
  gl_Position = vec4((puff.xy - 1.) / size * 2. - 1., 0, 1);
  gl_PointSize = puff.z * scale;
  seed = vec2(float(gl_VertexID) * 17.2, puff.z * .42);
  heat = puff.w;
}`;

const NOISE = `
uniform sampler2D grain;
float noise(vec2 p) {
  vec2 f = fract(p);
  return texture(grain, (floor(p) + f*f*(3. - 2.*f) + .5) / 256.).r;
}`;

const SHED = `#version 300 es
precision highp float;
in float heat;
in vec2 seed;
out vec4 color;
uniform float amount;
${NOISE}
void main() {
  vec2 r = gl_PointCoord * 2. - 1.;
  vec2 p = r * 2. + seed;
  float n = 0., w = .54;
  for (int i = 0; i < 5; i++) {
    n += w * noise(p);
    p = mat2(1.64, 1.23, -1.23, 1.64) * p + 17.1;
    w *= .5;
  }
  float puff = smoothstep(.28, .83, n) * pow(max(0., 1. - dot(r,r)), 2.);
  float density = amount * heat * puff;
  color = vec4(density);
}`;

const ADVECT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform float dt, time, rise;
uniform sampler2D smoke, flow;
${NOISE}
// Small divergence-free eddies below the resolution of the pressure grid.
vec2 curl(vec2 p) {
  vec2 d = vec2(.28, 0.);
  return vec2(noise(p+d.yx) - noise(p-d.yx), noise(p-d.xy) - noise(p+d.xy));
}
void main() {
  vec2 pos = uv * size;
  vec2 wind = texture(flow, (pos + 1.5) / vec2(textureSize(flow, 0))).rg;
  vec2 p = pos + vec2(-.6, rise) * time;
  wind += 6. * curl(p / 5. + time * .22) + 2.6 * curl(p / 1.9 - time * .36);
  wind.y -= rise;
  vec2 from = (pos - dt * wind) / size;
  float mass = texture(smoke, from).r * exp(-.52 * dt);
  if (any(notEqual(clamp(from, 0., 1.), from))) mass = 0.;
  // Stochastic rounding lets very faint smoke dissipate even on an 8-bit render target.
  float dither = texture(grain, gl_FragCoord.xy / 256. + fract(time * 4.31)).r - .5;
  color = vec4(mass + dither / 255.);
}`;

const LIGHT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D smoke;
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y);
  float density = texture(smoke, p).r;
  float rim = max(0., density - texture(smoke, p + vec2(.003, .009)).r);
  float haze = smoothstep(.09, .62, density);
  float alpha = min(.27, (haze * .17 + rim * .57) * (.8 + .7 * abs(p.x - .5)));
  vec3 ash = mix(vec3(.62,.58,.56), vec3(.8,.63,.47), p.y);
  color = vec4(ash * alpha, alpha);
}`;

function renderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return;
  const program = (vertex: string, fragment: string) => {
    const id = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) return;
    gl.useProgram(id);
    const place = (name: string) => gl.getUniformLocation(id, name);
    gl.uniform1i(place('grain'), 1);
    gl.uniform1i(place('flow'), 2);
    return { id, size: place('size'), dt: place('dt'), time: place('time'), rise: place('rise'),
      amount: place('amount'), scale: place('scale') };
  };

  const carry = program(QUAD, ADVECT), shed = program(PARTICLE, SHED), light = program(QUAD, LIGHT);
  if (!carry || !shed || !light) return;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const texture = (unit: number, wrap: number = gl.CLAMP_TO_EDGE) => {
    gl.activeTexture(unit);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return texture;
  };
  texture(gl.TEXTURE1, gl.REPEAT);
  const grain = new Uint8Array(256 * 256);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 256;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
  texture(gl.TEXTURE2);
  const buffers = [0, 1].map(() => ({ texture: texture(gl.TEXTURE0), target: gl.createFramebuffer() }));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let first = true, index = 0;
  return {
    resize(wake: Wake) {
      const scale = Math.min(.55, Math.sqrt(360000 / (innerWidth * innerHeight)));
      canvas.width = Math.max(1, Math.round(innerWidth * scale));
      canvas.height = Math.max(1, Math.round(innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, wake.width, wake.height, 0, gl.RG, gl.FLOAT, null);
      gl.activeTexture(gl.TEXTURE0);
      for (const buffer of buffers) {
        gl.bindTexture(gl.TEXTURE_2D, buffer.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, canvas.width, canvas.height, 0, gl.RED, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, buffer.texture, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const pass of [carry, shed]) {
        gl.useProgram(pass.id);
        gl.uniform2f(pass.size, innerWidth / wake.cell, innerHeight / wake.cell);
      }
      gl.uniform1f(shed.scale, scale * wake.cell);
      gl.useProgram(carry.id);
      gl.uniform1f(carry.rise, wake.rise);
      first = true;
    },
    draw(wake: Wake, seconds: number, dt: number) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wake.width, wake.height, gl.RG, gl.FLOAT, wake.velocity);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, buffers[index].texture);
      index = 1 - index;
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffers[index].target);
      gl.useProgram(carry.id);
      gl.uniform1f(carry.dt, dt);
      gl.uniform1f(carry.time, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(shed.id);
      gl.uniform1f(shed.amount, first ? .56 : .38 * dt);
      first = false;
      gl.enable(gl.BLEND);
      gl.enableVertexAttribArray(0);
      gl.bufferData(gl.ARRAY_BUFFER, wake.particles, gl.STREAM_DRAW);
      gl.drawArrays(gl.POINTS, 0, wake.particles.length / 4);
      gl.disableVertexAttribArray(0);
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, buffers[index].texture);
      gl.useProgram(light.id);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Let smoke drift at rest and carry it along with a moving mouse. Leave touch gestures to the page. */
export function installSmoke(): void {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const canvas = document.createElement('canvas');
  canvas.className = 'smoke';
  canvas.setAttribute('aria-hidden', 'true');
  let render: ReturnType<typeof renderer>, wake: Wake;
  let frame = 0, last = 0, seconds = 0, width = 0, height = 0;
  let previous: PointerEvent | undefined;

  function draw(now: number): void {
    frame = requestAnimationFrame(draw);
    if (now - last < 32) return;
    const dt = Math.min(50, now - last);
    last = now;
    seconds += dt / 1000;
    wake.step(dt / 1000);
    render!.draw(wake, seconds, dt / 1000);
  }

  function reset(): void {
    previous = undefined;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (document.hidden || !motion.matches) {
      canvas.remove();
      return;
    }
    render ??= renderer(canvas);
    if (!render) return;
    if (!wake || width !== innerWidth || height !== innerHeight) {
      width = innerWidth;
      height = innerHeight;
      wake = makeWake(width, height);
      render.resize(wake);
    }
    if (!canvas.isConnected) document.body.prepend(canvas);
    frame = requestAnimationFrame(draw);
  }

  document.addEventListener('pointermove', event => {
    if (!frame || event.pointerType !== 'mouse') return;
    if (previous && event.timeStamp - previous.timeStamp < 150) {
      const dx = event.clientX - previous.clientX, dy = event.clientY - previous.clientY;
      const steps = Math.min(48, Math.ceil(Math.hypot(dx, dy) / (wake.cell * 2)));
      for (let i = 0; i < steps; i++) {
        wake.inject(event.clientX - dx * i / steps, event.clientY - dy * i / steps, dx / steps, dy / steps);
      }
    }
    previous = event;
  });
  document.documentElement.addEventListener('pointerleave', () => { previous = undefined; });
  window.addEventListener('resize', reset);
  motion.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.remove();
  });
  reset();
}
