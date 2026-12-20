// A small screen-space fluid. Backtrace the velocity and the luminous dye on a coarse grid,
// then project out divergence so a stroke curls back on itself. No game or WebGPU startup.
function makeWake(canvas: HTMLCanvasElement) {
  const cell = Math.max(8, innerWidth / 210, innerHeight / 130);
  const w = canvas.width = Math.ceil(innerWidth / cell) + 2;
  const h = canvas.height = Math.ceil(innerHeight / cell) + 2;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(w, h);
  const field = () => new Float32Array(w * h);
  let u = field(), v = field(), dye = field();
  let nextU = field(), nextV = field(), nextDye = field();
  const divergence = field();
  let p = field(), nextP = field();

  function inject(x: number, y: number, dx: number, dy: number): void {
    x /= cell;
    y /= cell;
    for (let j = Math.max(1, Math.floor(y) - 3); j < Math.min(h - 1, y + 4); j++) {
      for (let i = Math.max(1, Math.floor(x) - 3); i < Math.min(w - 1, x + 4); i++) {
        const k = j * w + i;
        const a = i - x, b = j - y;
        const weight = Math.exp(-.48 * (a * a + b * b));
        u[k] += (dx * .08 - b * .26) * weight;
        v[k] += (dy * .08 + a * .26) * weight;
        dye[k] = Math.min(1, dye[k] + weight);
      }
    }
  }

  function step(dt: number): void {
    const drag = .94 ** dt;
    const decay = .90 ** dt;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1, k = y * w + x; x < w - 1; x++, k++) {
        const a = Math.max(0, Math.min(w - 1.01, x - u[k] * dt));
        const b = Math.max(0, Math.min(h - 1.01, y - v[k] * dt));
        const id = Math.floor(b) * w + Math.floor(a);
        const fx = a % 1, fy = b % 1;
        const sample = (f: Float32Array) => (f[id] * (1 - fx) + f[id + 1] * fx) * (1 - fy)
          + (f[id + w] * (1 - fx) + f[id + w + 1] * fx) * fy;
        nextU[k] = sample(u) * drag;
        nextV[k] = sample(v) * drag;
        const heat = nextDye[k] = sample(dye) * decay;
        const i = 4 * k;
        pixels.data[i] = 120 + 230 * heat;
        pixels.data[i + 1] = 47 + 152 * heat;
        pixels.data[i + 2] = 12 + 75 * heat;
        pixels.data[i + 3] = 155 * heat;
      }
    }
    [u, nextU] = [nextU, u];
    [v, nextV] = [nextV, v];
    [dye, nextDye] = [nextDye, dye];
    for (let y = 1; y < h - 1; y++) for (let k = y * w + 1; k < (y + 1) * w - 1; k++) {
      divergence[k] = .5 * (u[k + 1] - u[k - 1] + v[k + w] - v[k - w]);
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let y = 1; y < h - 1; y++) for (let k = y * w + 1; k < (y + 1) * w - 1; k++) {
        nextP[k] = .25 * (p[k - 1] + p[k + 1] + p[k - w] + p[k + w] - divergence[k]);
      }
      [p, nextP] = [nextP, p];
    }
    for (let y = 1; y < h - 1; y++) for (let k = y * w + 1; k < (y + 1) * w - 1; k++) {
      u[k] -= .5 * (p[k + 1] - p[k - 1]);
      v[k] -= .5 * (p[k + w] - p[k - w]);
    }
    context.putImageData(pixels, 0, 0);
  }
  return { inject, step };
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; size: number }

export function installMagic(hero: HTMLElement, company: HTMLElement): void {
  const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const glow = document.createElement('div');
  const mist = document.createElement('canvas');
  const sparks = document.createElement('canvas');
  glow.className = 'cursor-light';
  mist.className = 'wake';
  sparks.className = 'sparks';
  const context = sparks.getContext('2d');
  if (!context) return;
  const ctx = context;
  const particles: Spark[] = [];
  let wake: ReturnType<typeof makeWake> | undefined;
  let x = 0, y = 0, prevX = 0, prevY = 0, frame = 0, last = 0, moved = 0;

  function draw(now: number): void {
    frame = 0;
    if (!wake) return;
    const dt = Math.min(2, Math.max(.25, (now - last) * .06));
    last = now;
    const dx = x - prevX, dy = y - prevY;
    const n = Math.min(36, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let i = 0; i < n; i++) {
      const px = x - dx * i / n, py = y - dy * i / n;
      wake.inject(px, py, dx / n, dy / n);
      if (particles.length < 160) particles.push({
        x: px, y: py, vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1.4,
        life: 1, size: .7 + Math.random() * 1.5,
      });
    }
    prevX = x;
    prevY = y;
    if (now - moved > 850) {
      mist.getContext('2d')!.clearRect(0, 0, mist.width, mist.height);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      return;
    }
    wake.step(dt);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const spark = particles[i];
      spark.life -= dt * .024;
      if (spark.life <= 0) { particles.splice(i, 1); continue; }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy -= .018 * dt;
      const r = spark.size * spark.life;
      ctx.globalAlpha = spark.life;
      ctx.fillStyle = spark.size > 1.8 ? '#ffffcf' : '#ffac43';
      ctx.fillRect(spark.x - r / 2, spark.y - r * 2, r, r * 4);
      ctx.fillRect(spark.x - r * 2, spark.y - r / 2, r * 4, r);
    }
    frame = requestAnimationFrame(draw);
  }

  function center(): void {
    company.style.removeProperty('--dx');
    company.style.removeProperty('--dy');
  }
  function reset(): void {
    center();
    cancelAnimationFrame(frame);
    frame = 0;
    particles.length = 0;
    wake = undefined;
    glow.remove();
    mist.remove();
    sparks.remove();
  }
  hero.onpointermove = (event) => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    company.style.setProperty('--dx', (event.clientX / rect.width - .5) * 32 + 'px');
    company.style.setProperty('--dy', ((event.clientY - rect.top) / rect.height - .5) * 22 + 'px');
  };
  hero.onpointerleave = center;
  document.addEventListener('pointermove', (event) => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    x = event.clientX;
    y = event.clientY;
    if (!wake) {
      prevX = x;
      prevY = y;
      wake = makeWake(mist);
      const ratio = Math.min(1, 1920 / innerWidth);
      sparks.width = innerWidth * ratio;
      sparks.height = innerHeight * ratio;
      ctx.scale(ratio, ratio);
      document.body.append(mist, sparks, glow);
    }
    glow.style.transform = `translate3d(${x}px,${y}px,0)`;
    moved = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  });
  enabled.addEventListener('change', reset);
  document.documentElement.addEventListener('pointerleave', reset);
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
}
