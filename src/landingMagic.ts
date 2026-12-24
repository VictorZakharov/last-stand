// The light a mouse leaves on the home page: a glow at the pointer, a wake that curls after it and sparks, all drawn
// by one WebGL canvas at the screen's own resolution. No game or WebGPU startup.
import { makeWake, type Wake } from './landingWake';

const QUAD = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1);
}`;
// Both programs give premultiplied light whose alpha is its brightest channel: laid over the page that is a `screen`
// blend, without asking the page for one.
const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D dye;
uniform vec3 pointer;      // in pixels from the top left, and the pixels of one CSS pixel
uniform vec3 field;        // the pixels of one cell of the wake, and how many cells it has
uniform float height;
out vec4 light;
// Cubic, from four linear reads: linear alone shows the cells of so coarse a field.
float heat(vec2 at) {
  vec2 cell = floor(at - .5) + .5, f = at - cell;
  vec2 low = (1. - f) * (1. - f) * (1. - f) / 6., high = f * f * f / 6.;
  vec2 second = (4. - 6. * f * f + 3. * f * f * f) / 6., third = 1. - low - second - high;
  vec2 left = cell - 1. + second / (low + second), right = cell + 1. + high / (third + high);
  vec2 weight = third + high;
  vec2 size = field.yz;
  return mix(
    mix(texture(dye, left / size).r, texture(dye, vec2(right.x, left.y) / size).r, weight.x),
    mix(texture(dye, vec2(left.x, right.y) / size).r, texture(dye, right / size).r, weight.x), weight.y);
}
vec4 tint(vec3 color, float alpha) { return vec4(color * alpha, alpha); }
void main() {
  vec2 at = vec2(gl_FragCoord.x, height - gl_FragCoord.y);
  float warm = heat(at / field.x);
  vec3 wake = min(vec3(1), vec3(.47, .184, .047) + vec3(.9, .596, .294) * warm) * warm * .334;
  float far = distance(at, pointer.xy) / (120. * pointer.z);
  vec4 core = tint(vec3(1, .95, .68), .24), ring = tint(vec3(.97, .616, .25), .12);
  vec4 rim = tint(vec3(.93, .459, .082), .041);
  vec4 glow = far < .13 ? mix(core, ring, far / .13)
    : far < .48 ? mix(ring, rim, (far - .13) / .35) : rim * max(0., 1. - (far - .48) / .52);
  vec3 sum = wake + glow.rgb * (1. - wake);
  // (half a step of noise: so dim a gradient shows its bands otherwise)
  float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  sum = max(vec3(0), sum + noise / 255. * step(.002, sum));
  light = vec4(sum, max(sum.r, max(sum.g, sum.b)));
}`;
const SPARK = `#version 300 es
in vec4 spark;             // where it is in CSS pixels, its size and how much of its life is left
uniform vec3 screen;       // CSS pixels across and down, and the pixels of one
out vec3 look;
void main() {
  float radius = spark.z * (.55 + .75 * spark.w);
  gl_Position = vec4(spark.x / screen.x * 2. - 1., 1. - spark.y / screen.y * 2., 0, 1);
  gl_PointSize = radius * 11. * screen.z + 2.;
  look = vec3(radius * screen.z, spark.w, step(1.8, spark.z));
}`;
const SPARKLE = `#version 300 es
precision highp float;
in vec3 look;
out vec4 light;
void main() {
  // (at least as wide as a pixel: a fainter spark, not a flickering one)
  float radius = max(look.x, .6), fade = min(1., look.x / .6);
  vec2 at = abs(gl_PointCoord - .5) * (look.x * 11. + 2.) / radius;
  vec2 along = exp(-at * 1.05), across = exp(-at * at * 3.2);
  float shape = max(exp(-dot(at, at) * 1.3), max(along.x * across.y, along.y * across.x));
  shape = (shape + .3 * exp(-dot(at, at) * .2)) * (1. - smoothstep(3.5, 5.5, length(at)));
  float alpha = min(1., shape) * look.y * fade;
  vec3 color = mix(vec3(1, .675, .263), vec3(1, 1, .81), look.z) * alpha;
  light = vec4(color, alpha);
}`;

const MOST_SPARKS = 160;
/** the canvas's most pixels: a little over 4K */
const MOST_PIXELS = 9e6;
/** how long the light stays after the mouse stops (ms) */
const LINGERS = 850;
/** how long the paintings take over most of a lean (ms) */
const LEAN_MS = 110;

interface Spark { x: number; y: number; vx: number; vy: number; life: number; size: number }
interface Brush {
  resize(): void;
  /** `wake` drawn with the pointer at `x`, `y` and the sparks, in CSS pixels */
  draw(wake: Wake, x: number, y: number, sparks: readonly Spark[]): void;
  clear(): void;
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

function makeBrush(canvas: HTMLCanvasElement): Brush | undefined {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return;
  const light = link(gl, QUAD, LIGHT), sparkle = link(gl, SPARK, SPARKLE);
  if (!gl.getProgramParameter(light, gl.LINK_STATUS) || !gl.getProgramParameter(sparkle, gl.LINK_STATUS)) return;
  const place = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name);
  const pointerAt = place(light, 'pointer'), fieldAt = place(light, 'field'), heightAt = place(light, 'height');
  const screenAt = place(sparkle, 'screen');
  const data = new Float32Array(MOST_SPARKS * 4);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const empty = gl.createVertexArray(), points = gl.createVertexArray();
  gl.bindVertexArray(points);
  const sparkAt = gl.getAttribLocation(sparkle, 'spark');
  gl.enableVertexAttribArray(sparkAt);
  gl.vertexAttribPointer(sparkAt, 4, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
    gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let ratio = 1, fieldWidth = 0, fieldHeight = 0;

  return {
    resize() {
      ratio = Math.min(devicePixelRatio, Math.sqrt(MOST_PIXELS / (innerWidth * innerHeight)));
      canvas.width = Math.round(innerWidth * ratio);
      canvas.height = Math.round(innerHeight * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(wake, x, y, sparks) {
      if (wake.width !== fieldWidth || wake.height !== fieldHeight) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, wake.width, wake.height, 0, gl.RED, gl.UNSIGNED_BYTE, wake.heat);
        [fieldWidth, fieldHeight] = [wake.width, wake.height];
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wake.width, wake.height, gl.RED, gl.UNSIGNED_BYTE, wake.heat);
      }
      gl.disable(gl.BLEND);
      gl.useProgram(light);
      gl.bindVertexArray(empty);
      gl.uniform3f(pointerAt, x * ratio, y * ratio, ratio);
      gl.uniform3f(fieldAt, wake.cell * ratio, wake.width, wake.height);
      gl.uniform1f(heightAt, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!sparks.length) return;
      let next = 0;
      for (const spark of sparks) {
        data[next++] = spark.x;
        data[next++] = spark.y;
        data[next++] = spark.size;
        data[next++] = spark.life;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, next);
      gl.enable(gl.BLEND);
      gl.useProgram(sparkle);
      gl.bindVertexArray(points);
      gl.uniform3f(screenAt, innerWidth, innerHeight, ratio);
      gl.drawArrays(gl.POINTS, 0, sparks.length);
    },
    clear() {
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}

export function installMagic(hero: HTMLElement, company: HTMLElement): void {
  const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const canvas = document.createElement('canvas');
  canvas.className = 'magic';
  const sparks: Spark[] = [];
  let brush: Brush | undefined, wake: Wake | undefined;
  let x = 0, y = 0, prevX = 0, prevY = 0, frame = 0, last = 0, moved = 0;
  let overHero = false, leaned = '', leanX = 0, leanY = 0;

  function prepare(): void {
    if (brush || !enabled.matches) return;
    brush = makeBrush(canvas);
    if (!brush) return;
    brush.resize();
    document.body.append(canvas);
  }

  // The paintings lean after the mouse, eased here rather than by a CSS transition: that would start again on every
  // painting for each move. Read before anything's written, once a frame, so no move lays the page out.
  // Returns whether they still move.
  function lean(ms: number): boolean {
    let toX = 0, toY = 0;
    if (overHero) {
      const rect = hero.getBoundingClientRect();
      toX = (x / rect.width - .5) * 32;
      toY = ((y - rect.top) / rect.height - .5) * 22;
    }
    const left = Math.exp(-ms / LEAN_MS);
    leanX = toX + (leanX - toX) * left;
    leanY = toY + (leanY - toY) * left;
    const arrived = Math.abs(leanX - toX) + Math.abs(leanY - toY) < .02;
    if (arrived) [leanX, leanY] = [toX, toY];
    const lean = leanX || leanY ? `--dx:${leanX.toFixed(2)}px;--dy:${leanY.toFixed(2)}px` : '';
    if (lean !== leaned) {
      if (lean) company.setAttribute('style', lean);
      else company.removeAttribute('style');
      leaned = lean;
    }
    return !arrived;
  }

  function spread(current: Wake, dt: number): void {
    const dx = x - prevX, dy = y - prevY;
    const steps = Math.min(36, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let i = 0; i < steps; i++) {
      const px = x - dx * i / steps, py = y - dy * i / steps;
      current.inject(px, py, dx / steps, dy / steps);
      if (sparks.length < MOST_SPARKS) sparks.push({
        x: px, y: py, vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1.4,
        life: 1, size: .7 + Math.random() * 1.5,
      });
    }
    prevX = x;
    prevY = y;
    current.step(dt);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i];
      spark.life -= dt * .024;
      if (spark.life <= 0) { sparks.splice(i, 1); continue; }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy -= .018 * dt;
    }
  }

  function draw(now: number): void {
    const ms = Math.min(34, Math.max(4, now - last));
    last = now;
    frame = 0;
    const leaning = lean(ms);
    if (wake && now - moved > LINGERS) quench();
    if (wake) {
      spread(wake, ms * .06);
      brush?.draw(wake, x, y, sparks);
    }
    if (wake || leaning) frame = requestAnimationFrame(draw);
  }

  function wakeUp(): void {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function quench(): void {
    wake = undefined;
    sparks.length = 0;
    brush?.clear();
  }
  function reset(): void {
    overHero = false;
    quench();
    wakeUp();
  }
  hero.addEventListener('pointerleave', () => {
    overHero = false;
    wakeUp();
  });
  document.addEventListener('pointermove', (event) => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    prepare();
    x = event.clientX;
    y = event.clientY;
    overHero = hero.contains(event.target as Node);
    if (brush && !wake) {
      prevX = x;
      prevY = y;
      wake = makeWake();
    }
    moved = performance.now();
    wakeUp();
  });
  enabled.addEventListener('change', reset);
  document.documentElement.addEventListener('pointerleave', reset);
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('resize', () => {
    brush?.resize();
    reset();
  });
  // (a lost context draws nothing more: the page is whole without it)
  canvas.addEventListener('webglcontextlost', () => { canvas.remove(); });
  // Its shaders are built while the page rests, not in the frame of the first move.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(prepare, { timeout: 2000 });
}
