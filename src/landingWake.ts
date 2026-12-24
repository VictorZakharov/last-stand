// A small screen-space fluid for the home page's mouse. Backtrace the velocity and the luminous dye on a coarse grid,
// then project out divergence so a stroke curls back on itself.

export interface Wake {
  /** CSS pixels a cell is wide */
  readonly cell: number;
  /** cells across and down, a border of one included */
  readonly width: number;
  readonly height: number;
  /** how bright each cell is, 0 to 255, row by row from the top */
  readonly heat: Uint8Array;
  /** a stroke through `x`, `y` moving by `dx`, `dy`, in CSS pixels */
  inject(x: number, y: number, dx: number, dy: number): void;
  /** `dt` in frames of 60 Hz */
  step(dt: number): void;
}

export function makeWake(): Wake {
  const cell = Math.max(8, innerWidth / 210, innerHeight / 130);
  const width = Math.ceil(innerWidth / cell) + 2;
  const height = Math.ceil(innerHeight / cell) + 2;
  const heat = new Uint8Array(width * height);
  const field = () => new Float32Array(width * height);
  let across = field(), down = field(), dye = field();
  let nextAcross = field(), nextDown = field(), nextDye = field();
  const divergence = field();
  let pressure = field(), nextPressure = field();

  function inject(x: number, y: number, dx: number, dy: number): void {
    x /= cell;
    y /= cell;
    for (let j = Math.max(1, Math.floor(y) - 3); j < Math.min(height - 1, y + 4); j++) {
      for (let i = Math.max(1, Math.floor(x) - 3); i < Math.min(width - 1, x + 4); i++) {
        const at = j * width + i;
        const right = i - x, under = j - y;
        const weight = Math.exp(-.48 * (right * right + under * under));
        across[at] += (dx * .08 - under * .26) * weight;
        down[at] += (dy * .08 + right * .26) * weight;
        dye[at] = Math.min(1, dye[at] + weight);
      }
    }
  }

  function carry(dt: number): void {
    const drag = .94 ** dt;
    const decay = .90 ** dt;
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
        const warm = nextDye[at] = decay * (dye[corner] * topLeft + dye[corner + 1] * topRight
          + dye[below] * lowLeft + dye[below + 1] * lowRight);
        heat[at] = 255 * warm + .5;
      }
    }
    [across, nextAcross] = [nextAcross, across];
    [down, nextDown] = [nextDown, down];
    [dye, nextDye] = [nextDye, dye];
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
    cell, width, height, heat, inject,
    step(dt) {
      carry(dt);
      project();
    },
  };
}
