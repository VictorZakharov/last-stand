// Advect the smoke's displacement through the mouse's velocity field. Project out divergence so a
// stroke rolls the smoke into curls on either side, without creating new smoke at the pointer.

export interface Wake {
  /** CSS pixels a cell is wide */
  readonly cell: number;
  /** cells across and down, a border of one included */
  readonly width: number;
  readonly height: number;
  /** Interleaved x/y travel in grid cells. This is the last settled shape while the grid sleeps. */
  readonly offsets: Float32Array;
  /** a stroke through `x`, `y` moving by `dx`, `dy`, in CSS pixels */
  inject(x: number, y: number, dx: number, dy: number): void;
  /** `dt` in frames of 60 Hz */
  step(dt: number): void;
}

export function makeWake(): Wake {
  const cell = Math.max(8, innerWidth / 210, innerHeight / 130);
  const width = Math.ceil(innerWidth / cell) + 2;
  const height = Math.ceil(innerHeight / cell) + 2;
  const field = () => new Float32Array(width * height);
  let across = field(), down = field(), nextAcross = field(), nextDown = field();
  let offsets = new Float32Array(width * height * 2), nextOffsets = new Float32Array(offsets.length);
  const divergence = field();
  let pressure = field(), nextPressure = field();

  function inject(x: number, y: number, dx: number, dy: number): void {
    x = x / cell + 1;
    y = y / cell + 1;
    for (let j = Math.max(1, Math.floor(y) - 10); j < Math.min(height - 1, y + 11); j++) {
      for (let i = Math.max(1, Math.floor(x) - 10); i < Math.min(width - 1, x + 11); i++) {
        const at = j * width + i;
        const right = i - x, under = j - y;
        const weight = Math.exp(-.043 * (right * right + under * under)) * .12 / cell;
        across[at] += dx * weight;
        down[at] += dy * weight;
      }
    }
  }

  function carry(dt: number): void {
    // Dissipate momentum only. Relaxing the sampling coordinates pulls the smoke back like rubber.
    const drag = .945 ** dt;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1, at = y * width + x; x < width - 1; x++, at++) {
        const fromX = Math.max(0, Math.min(width - 1.01, x - across[at] * dt));
        const fromY = Math.max(0, Math.min(height - 1.01, y - down[at] * dt));
        const left = Math.floor(fromX), top = Math.floor(fromY);
        const corner = top * width + left, below = corner + width;
        const right = fromX - left, under = fromY - top;
        const topLeft = (1 - right) * (1 - under), topRight = right * (1 - under);
        const lowLeft = (1 - right) * under, lowRight = right * under;
        nextAcross[at] = drag * (across[corner] * topLeft + across[corner + 1] * topRight
          + across[below] * lowLeft + across[below + 1] * lowRight);
        nextDown[at] = drag * (down[corner] * topLeft + down[corner + 1] * topRight
          + down[below] * lowLeft + down[below + 1] * lowRight);
        nextOffsets[2 * at] = offsets[2 * corner] * topLeft + offsets[2 * corner + 2] * topRight
          + offsets[2 * below] * lowLeft + offsets[2 * below + 2] * lowRight + (x - fromX);
        nextOffsets[2 * at + 1] = offsets[2 * corner + 1] * topLeft + offsets[2 * corner + 3] * topRight
          + offsets[2 * below + 1] * lowLeft + offsets[2 * below + 3] * lowRight + (y - fromY);
      }
    }
    [across, nextAcross] = [nextAcross, across];
    [down, nextDown] = [nextDown, down];
    [offsets, nextOffsets] = [nextOffsets, offsets];
  }

  function project(): void {
    for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
      divergence[at] = .5 * (across[at + 1] - across[at - 1] + down[at + width] - down[at - width]);
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
        nextPressure[at] = .25 * (pressure[at - 1] + pressure[at + 1] + pressure[at - width] + pressure[at + width]
          - divergence[at]);
      }
      [pressure, nextPressure] = [nextPressure, pressure];
    }
    for (let y = 1; y < height - 1; y++) for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
      across[at] -= .5 * (pressure[at + 1] - pressure[at - 1]);
      down[at] -= .5 * (pressure[at + width] - pressure[at - width]);
    }
  }

  return {
    cell, width, height, inject,
    get offsets() { return offsets; },
    step(dt) {
      project();
      carry(dt);
    },
  };
}
