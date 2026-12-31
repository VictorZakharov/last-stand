// A thin layer of backlit smoke behind the page. The coarse fluid grid only runs while a stroke settles.
import { makeWake, type Wake } from './landingWake';

const QUAD = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0, 1);
}`;

const SMOKE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform float cell, time;
uniform sampler2D grain, flow;

float noise(vec2 p) {
  vec2 f = fract(p);
  return texture(grain, (floor(p) + f*f*(3. - 2.*f) + .5) / 256.).r;
}
float clouds(vec2 p) {
  mat2 turn = mat2(1.64, 1.23, -1.23, 1.64);
  float n = 0., w = .52;
  for (int i = 0; i < 5; i++) {
    n += w * noise(p);
    p = turn * p + 17.1;
    w *= .51;
  }
  return n;
}
void main() {
  vec2 pos = uv * size;
  vec2 grid = (pos / cell + 1.5) / vec2(textureSize(flow, 0));
  vec2 shift = texture(flow, grid).rg * cell;
  vec2 p = (pos - shift) / clamp(size.y * .42, 230., 440.);
  p.y *= 1.36;
  p += vec2(-.032, .064) * time;
  // Two different currents draw out the fine folds as the broad plumes rise.
  vec2 eddy = vec2(clouds(p + vec2(.041*time, 3.)),
                   clouds(p + vec2(7., -.049*time))) - .5;
  vec2 q = p + 1.35 * eddy;
  float broad = clouds(q + 8.);
  float fine = clouds(q * 2.4 + 2.8*broad + vec2(time * .056, 0.));
  float smoke = smoothstep(.37, .78, broad * .62 + fine * .38);
  float edge = smoothstep(.15, .55, abs(uv.x - .5));
  float alpha = smoke * (.18 + .1 * edge + .03 * uv.y);
  vec3 ash = mix(vec3(.50,.40,.35), vec3(.86,.57,.33), broad * uv.y);
  color = vec4(ash * alpha, alpha);
}`;

function renderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, SMOKE]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const place = (name: string) => gl.getUniformLocation(program, name);
  const clock = place('time');
  // Repeat a tile of random values. Interpolation in the shader gives seamless noise at every scale.
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const grain = new Uint8Array(256 * 256);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 256;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform1i(place('flow'), 1);
  return {
    resize(wake: Wake) {
      const scale = Math.min(.66, Math.sqrt(540000 / (innerWidth * innerHeight)));
      canvas.width = Math.max(1, Math.round(innerWidth * scale));
      canvas.height = Math.max(1, Math.round(innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(place('size'), innerWidth, innerHeight);
      gl.uniform1f(place('cell'), wake.cell);
      // Settled strokes accumulate. RG8 used to clip their travel and step by a whole pixel.
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, wake.width, wake.height, 0, gl.RG, gl.FLOAT, wake.offsets);
    },
    draw(seconds: number, wake?: Wake) {
      if (wake) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wake.width, wake.height, gl.RG, gl.FLOAT, wake.offsets);
      gl.uniform1f(clock, seconds);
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
  let frame = 0, last = 0, seconds = 0, moving = 0, width = 0, height = 0;
  let previous: PointerEvent | undefined;

  function draw(now: number): void {
    frame = requestAnimationFrame(draw);
    if (now - last < 32) return;
    const dt = Math.min(50, now - last);
    last = now;
    seconds += dt / 1000;
    if (moving > 0) {
      moving -= dt;
      wake.step(dt * .06);
      render!.draw(seconds, wake);
    } else render!.draw(seconds);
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
      moving = 0;
      wake = makeWake();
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
      // Retain the final flow texture as the starting point for the next stroke.
      moving = 2000;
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
