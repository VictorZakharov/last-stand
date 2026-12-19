// The castle's stone as maps (engine/looks/castleStone.ts reads them): the millimetres of a dressed limestone face
// that triangles can't carry, baked once in code as the room is first built (in a worker: world/castleStones.ts),
// tiling every `TILE` metres. What's on it (the references: out/refs-style pictures of weathered limestone ashlar):
// - the drag's lines, grooves across the face a few millimetres apart, each of its own depth, breaking off where the
//   tool lifted, worn away in patches where the face was rubbed or weathered smooth (pecked fine there instead);
// - pits, crisp round holes a millimetre to a few across, where shell or softer stone fell out;
// - the stone's grain, and its colour within a stone: broad mottling, dark specks and pale flecks of shell.
// Two maps, RGBA bytes: the first the colour (a multiplier of the stone's tint, 0.5 for 1) and the roughness, the
// second the face's slope (its normal's x and y), its cavity (dark where light can't reach in) and its height.

/** the side of a tile (m) and of its maps (texels) */
export const TILE = 0.6, SIDE = 1024;
/** the drag's lines: how far apart (m) and how deep at most (m) */
const DRAG = { pitch: 0.004, deep: 0.0008 };

/** A hash of two integers and a seed to [0, 1). */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise in [0, 1) at (x, y), in cells, repeating every `period` cells. */
function noise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const at = (dx: number, dy: number): number =>
    hash(((ix + dx) % period + period) % period, ((iy + dy) % period + period) % period, seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * ux, bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * ux;
  return top + (bottom - top) * uy;
}

/** Noise over `octaves`, the first `cells` cells a tile, each finer twice as fine and half as strong, in [0, 1). */
function layered(u: number, v: number, cells: number, octaves: number, seed: number): number {
  let sum = 0, weight = 0.5, total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const period = cells << octave;
    sum += noise(u * period, v * period, period, seed + octave * 17) * weight;
    total += weight;
    weight /= 2;
  }
  return sum / total;
}

/** The stone's two maps, `SIDE` texels a side: colour and roughness, then slope, cavity and height. */
export function stoneMaps(): { colour: Uint8Array; relief: Uint8Array } {
  const height = new Float32Array(SIDE * SIDE);
  const shade = new Float32Array(SIDE * SIDE);
  const rough = new Float32Array(SIDE * SIDE);
  const lines = Math.round(TILE / DRAG.pitch);
  // --- pits, laid first: each a crisp round hole, as deep as half its width ---
  const pits = new Float32Array(SIDE * SIDE);
  // (in clusters where the stone was softer: most near one of a few places, a few anywhere)
  const clusters = Array.from({ length: 9 }, (_, i) => [hash(i, 8, 5) * SIDE, hash(i, 9, 5) * SIDE]);
  for (let pit = 0; pit < 700; pit++) {
    const [ox, oy] = clusters[pit % clusters.length];
    const spread = pit % 4 ? 0.12 * SIDE : SIDE;
    const angle = hash(pit, 1, 5) * Math.PI * 2, far = Math.pow(hash(pit, 2, 5), 1.6) * spread;
    const cx = ox + Math.cos(angle) * far, cy = oy + Math.sin(angle) * far;
    const r = (0.0006 + Math.pow(hash(pit, 3, 5), 3) * 0.0025) / TILE * SIDE;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d >= 1) continue;
        const x = (Math.floor(cx) + dx + SIDE) % SIDE, y = (Math.floor(cy) + dy + SIDE) % SIDE;
        pits[y * SIDE + x] = Math.max(pits[y * SIDE + x], Math.sqrt(1 - d * d) * r / SIDE * TILE * 0.5);
      }
    }
  }
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const u = x / SIDE, v = y / SIDE, at = y * SIDE + x;
      // (rubbed: where the drag's lines are gone, in patches a hand or two across)
      const rubbed = Math.min(1, Math.max(0, (layered(u, v, 4, 3, 11) - 0.56) * 6));
      // (the drag's lines: across v, each wandering a little and of its own depth, broken where the tool lifted)
      const across = v * lines + (layered(u, v, 6, 2, 12) - 0.5) * 0.8;
      const line = Math.floor(across), within = across - line - 0.5;
      const lifted = noise(u * 40 + line * 0.37, line * 0.5, 40, 13) > 0.62 ? 0 : 1;
      const groove = Math.pow(Math.max(0, 1 - Math.abs(within) / 0.42), 1.5) * DRAG.deep
        * (0.35 + 0.65 * hash(line, 7, 14)) * lifted * (1 - rubbed);
      const pecked = noise(u * 380, v * 380, 380, 15) * 0.00025 * rubbed;
      const grain = (layered(u, v, 96, 3, 16) - 0.5) * 0.00012;
      const pit = pits[at];
      height[at] = -groove - pecked + grain - pit;
      // (colour: broad mottling, dark specks, pale flecks of shell; darker down in what's cut)
      const mottle = (layered(u, v, 5, 4, 21) - 0.5) * 0.18;
      const speck = noise(u * 300, v * 300, 300, 22) > 0.93 ? -0.18 : 0;
      const shell = noise(u * 90, v * 220, 90, 23) > 0.9 ? 0.1 : 0;
      shade[at] = 1 + mottle + speck + shell;
      rough[at] = 0.82 + rubbed * -0.06 + (pit > 0 ? 0.1 : 0);
    }
  }
  const colour = new Uint8Array(SIDE * SIDE * 4), relief = new Uint8Array(SIDE * SIDE * 4);
  const texel = TILE / SIDE;
  // (the cavity: how far below the height round it a texel lies, over about 3 mm)
  const blurred = blur(height, 5);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const at = y * SIDE + x;
      const h = (dx: number, dy: number): number => height[((y + dy + SIDE) % SIDE) * SIDE + (x + dx + SIDE) % SIDE];
      const sx = (h(1, 0) - h(-1, 0)) / (2 * texel), sy = (h(0, 1) - h(0, -1)) / (2 * texel);
      const length = Math.hypot(sx, sy, 1);
      const cavity = Math.min(1, Math.max(0, 1 - (blurred[at] - height[at]) / 0.0006));
      const lit = 0.75 + 0.25 * cavity;
      colour[at * 4] = byte(shade[at] * lit * 0.5 * 1.0);
      colour[at * 4 + 1] = byte(shade[at] * lit * 0.5 * 1.0);
      colour[at * 4 + 2] = byte(shade[at] * lit * 0.5 * 1.01);
      colour[at * 4 + 3] = byte(rough[at]);
      relief[at * 4] = byte(0.5 - sx / length / 2);
      relief[at * 4 + 1] = byte(0.5 - sy / length / 2);
      relief[at * 4 + 2] = byte(cavity);
      relief[at * 4 + 3] = byte(0.5 + height[at] / 0.004);
    }
  }
  return { colour, relief };
}

const byte = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 255);

/** `field` blurred by a box `radius` texels each way, twice (near a Gaussian), wrapping round its edges. */
function blur(field: Float32Array, radius: number): Float32Array {
  let from = field;
  for (let pass = 0; pass < 2; pass++) {
    for (const vertical of [false, true]) {
      const to = new Float32Array(from.length);
      for (let line = 0; line < SIDE; line++) {
        let sum = 0;
        const read = (i: number): number => {
          const along = (i + SIDE) % SIDE;
          return vertical ? from[along * SIDE + line] : from[line * SIDE + along];
        };
        for (let i = -radius; i <= radius; i++) sum += read(i);
        for (let i = 0; i < SIDE; i++) {
          if (vertical) to[i * SIDE + line] = sum / (2 * radius + 1);
          else to[line * SIDE + i] = sum / (2 * radius + 1);
          sum += read(i + radius + 1) - read(i - radius);
        }
      }
      from = to;
    }
  }
  return from;
}
