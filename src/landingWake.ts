// A low resolution velocity grid carries smoke particles and the fine wisps they shed.
// Coordinates are in cells, velocity in cells per second. The mouse adds momentum, never smoke.
export function makeWake(viewWidth: number, viewHeight: number, random = Math.random) {
  const cell = Math.max(10, viewWidth / 160, viewHeight / 100);
  const width = Math.ceil(viewWidth / cell) + 2;
  const height = Math.ceil(viewHeight / cell) + 2;
  const field = () => new Float32Array(width * height);
  let velocity = new Float32Array(width * height * 2), next = new Float32Array(velocity.length);
  let pressure = field(), temp = field();
  const divergence = field(), curl = field();
  const rise = 2.1;

  function inject(x: number, y: number, dx: number, dy: number): void {
    x = x / cell + 1;
    y = y / cell + 1;
    for (let j = Math.max(1, Math.floor(y) - 10); j < Math.min(height - 1, y + 11); j++) {
      for (let i = Math.max(1, Math.floor(x) - 10); i < Math.min(width - 1, x + 11); i++) {
        const at = 2 * (j * width + i);
        const right = i - x, under = j - y;
        const weight = Math.exp(-.065 * (right * right + under * under)) * 6 / cell;
        velocity[at] += dx * weight;
        velocity[at + 1] += dy * weight;
      }
    }
  }

  function sample(x: number, y: number, component: number) {
    const left = Math.floor(x), top = Math.floor(y);
    const corner = 2 * (top * width + left) + component, below = corner + 2 * width;
    const right = x - left, under = y - top;
    return (1 - under) * ((1 - right) * velocity[corner] + right * velocity[corner + 2])
      + under * ((1 - right) * velocity[below] + right * velocity[below + 2]);
  }

  function carry(dt: number) {
    const drag = Math.exp(-1.4 * dt);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1, at = y * width + x; x < width - 1; x++, at++) {
        const u = velocity[2 * at], v = velocity[2 * at + 1];
        const fromX = Math.max(0, Math.min(width - 1.01, x - u * dt));
        const fromY = Math.max(0, Math.min(height - 1.01, y - (v - rise) * dt));
        next[2 * at] = drag * sample(fromX, fromY, 0);
        next[2 * at + 1] = drag * sample(fromX, fromY, 1);
        curl[at] = .5 * (velocity[2 * at + 3] - velocity[2 * at - 1]
          - velocity[2 * (at + width)] + velocity[2 * (at - width)]);
      }
    }
    [velocity, next] = [next, velocity];
    // Vorticity confinement keeps the two rolls at the sides of a stroke from blurring away.
    for (let y = 1; y < height - 1; y++) for (let i = y * width + 1; i < (y + 1) * width - 1; i++) {
      const gx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]);
      const gy = Math.abs(curl[i + width]) - Math.abs(curl[i - width]);
      const force = 5 * dt * curl[i] / Math.sqrt(gx * gx + gy * gy + .01);
      velocity[2 * i] += gy * force;
      velocity[2 * i + 1] -= gx * force;
    }
  }

  // Solve for pressure and remove the compressing part of the flow.
  function project() {
    for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
      const i = 2 * at;
      divergence[at] = .5 * (velocity[i + 2] - velocity[i - 2]
        + velocity[i + 2 * width + 1] - velocity[i - 2 * width + 1]);
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
        temp[at] = .25 * (pressure[at - 1] + pressure[at + 1] + pressure[at - width] + pressure[at + width]
          - divergence[at]);
      }
      [pressure, temp] = [temp, pressure];
    }
    for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
      velocity[2 * at] -= .5 * (pressure[at + 1] - pressure[at - 1]);
      velocity[2 * at + 1] -= .5 * (pressure[at + width] - pressure[at - width]);
    }
  }

  // A fixed pool of rising puffs. Fade each in and out over its lifetime so recycling is invisible.
  const count = Math.ceil(width * height / 115);
  const particles = new Float32Array(count * 4);
  const age = new Float32Array(count), lifetime = new Float32Array(count);
  function spawn(i: number, initial: boolean) {
    particles[4 * i] = random() * width;
    particles[4 * i + 1] = random() * height + (initial ? 0 : 4);
    lifetime[i] = 3 + random() * 4;
    age[i] = initial ? random() * lifetime[i] : 0;
  }
  for (let i = 0; i < count; i++) spawn(i, true);

  return {
    cell, width, height, rise, particles, inject,
    get velocity() { return velocity; },
    step(dt: number) {
      for (let i = 0; i < count; i++) {
        age[i] += dt;
        if (age[i] >= lifetime[i]) spawn(i, false);
        const t = age[i] / lifetime[i], at = i * 4;
        const x = particles[at], y = particles[at + 1];
        const heat = Math.sin(t * Math.PI);
        particles[at + 2] = (13 + 2 * lifetime[i]) * (1 + .55 * t);
        particles[at + 3] = heat;
        if (x < 0 || x >= width - 1 || y < 0 || y >= height - 1) {
          particles[at + 1] -= rise * dt;
          continue;
        }
        const push = Math.sin(i * 47 + age[i] * 1.7);
        particles[at] += sample(x, y, 0) * dt;
        particles[at + 1] += (sample(x, y, 1) - rise) * dt;
        inject((x - 1) * cell, (y - 1) * cell, push * heat * dt * cell, -heat * dt * cell);
      }
      carry(dt);
      project();
    },
  };
}

export type Wake = ReturnType<typeof makeWake>;
