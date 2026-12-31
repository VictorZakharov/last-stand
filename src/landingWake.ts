// Advect the smoke's displacement through the mouse's velocity field. Project out divergence so a
// stroke rolls the smoke into curls on either side, without creating new smoke at the pointer.

export interface Wake {
  /** CSS pixels a cell is wide */
  readonly cell: number;
  /** cells across and down, a border of one included */
  readonly width: number;
  readonly height: number;
  /** offsets to sample the drifting smoke at, in cell eighths, centred on 128 */
  readonly offsets: Uint8Array;
  /** a stroke through `x`, `y` moving by `dx`, `dy`, in CSS pixels */
  inject(x: number, y: number, dx: number, dy: number): void;
  /** `dt` in frames of 60 Hz */
  step(dt: number): void;
}

export function makeWake(): Wake {
  const cell = Math.max(8, innerWidth / 210, innerHeight / 130);
  const width = Math.ceil(innerWidth / cell) + 2;
  const height = Math.ceil(innerHeight / cell) + 2;
  const offsets = new Uint8Array(width * height * 2).fill(128);
  const field = () => new Float32Array(width * height);
  let across = field(), down = field(), u = field(), v = field();
  let nextAcross = field(), nextDown = field(), nextU = field(), nextV = field();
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
    const drag = .957 ** dt;
    const decay = .976 ** dt;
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
        const du = nextU[at] = decay * (u[corner] * topLeft + u[corner + 1] * topRight
          + u[below] * lowLeft + u[below + 1] * lowRight) + x - fromX;
        const dv = nextV[at] = decay * (v[corner] * topLeft + v[corner + 1] * topRight
          + v[below] * lowLeft + v[below + 1] * lowRight) + y - fromY;
        offsets[2 * at] = Math.max(0, Math.min(255, 128.5 + du * 8));
        offsets[2 * at + 1] = Math.max(0, Math.min(255, 128.5 + dv * 8));
      }
    }
    [across, nextAcross] = [nextAcross, across];
    [down, nextDown] = [nextDown, down];
    [u, nextU] = [nextU, u];
    [v, nextV] = [nextV, v];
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
    cell, width, height, offsets, inject,
    step(dt) {
      project();
      carry(dt);
    },
  };
}
