import { Attribute, type Geometry, Vec3 } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';

/** how far apart the sheets are rooted, how much of the picture one shows, its width and its height at the thickest (m) */
// Wider strips cover the same soil with fewer seeds and vertices. Sample more of the blade atlas per strip.
const SHEET = { apart: 0.225, share: 0.32, wide: 0.32, high: 0.12 };
const UP = new Vec3(0, 1, 0);
/** how wide the squares are the sheets are laid as one mesh in (m) */
const CELL = 7;

/** How thick grass stands at a spot, 0 for none, and its colour there. `sheets` is how many stand at a spot,
 *  as many as it's thick unless specified. A single sheet per spot looks like rows of combs at eye level. */
export type Sward = (x: number, z: number) => { thick: number; tint: readonly [number, number, number]; sheets?: number } | null;

/** One sheet of blades rooted at (x, z), laid from both sides. */
function sheetAt({ laid, colours }: { laid: Laid; colours: number[] }, x: number, z: number, grown: NonNullable<ReturnType<Sward>>,
  { turn, lean, along, tall, light, y }: { turn: number; lean: number; along: number; tall: number; light: number; y: number }): void {
  const { thick } = grown, tint = grown.tint.map((part) => part * light);
  const high = SHEET.high * (0.3 + 0.7 * Math.min(1, thick)) * (0.6 + 0.8 * tall);
  // (narrower the closer they stand: a straight row of blades as wide as a hand reads as a comb)
  const wide = SHEET.wide * (0.8 + 0.4 * tall) * Math.min(1, 0.26 + thick) * Math.min(1, (2 / (grown.sheets ?? 1)) ** 0.4);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  // (paler and drier where it's sparse, as what's trodden is)
  const worn = 1 - Math.min(1, thick * 1.6);
  const corner = (across: number, share: number): number => {
    const out = Math.sin(lean) * high * share;
    colours.push(tint[0] * (1 + worn * 0.12), tint[1] * (1 - worn * 0.16), tint[2] * (1 - worn * 0.1));
    const at = new Vec3(x + c * across * wide / 2 + s * out, y - 0.004 + Math.cos(lean) * high * share, z - s * across * wide / 2 + c * out);
    // (short of the picture's top: there it wraps to the blades' feet, a line of black dots over every tuft)
    return laid.corner(at, UP, along + (across / 2) * SHEET.share * (wide / SHEET.wide), 0.02 + share * 0.9);
  };
  const [a, b, d, e] = [corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1)];
  const face = new Vec3(s, 0.6, c);
  laid.quad(a, b, d, e, face);
  laid.quad(a, b, d, e, face.clone().negate());
}

type Bounds = readonly [number, number, number, number];
interface Seed {
  x: number; z: number; row: number; column: number; across: number; on: number; pick: number;
  firstTurn: number; firstLean: number; firstAlong: number; firstTall: number;
  grown: NonNullable<ReturnType<Sward>>;
}

/** Sample the fixed ground before any buildings have been stood. The extra blades use a separate
 *  random stream after exclusion, so even their order stays identical to sowing around the buildings. */
export function* sow([x0, x1, z0, z1]: Bounds, sward: Sward, seed: number): Generator<void, Seed[]> {
  const rng = mulberry(seed);
  const seeds: Seed[] = [];
  for (let row = 0; row < (z1 - z0) / SHEET.apart; row++) {
    if (row % 3 === 0) yield;
    for (let column = 0; column < (x1 - x0) / SHEET.apart; column++) {
      const [across, on] = [rng(), rng()];
      const [x, z] = [x0 + (column + across) * SHEET.apart, z0 + (row + on) * SHEET.apart];
      const pick = rng(), firstTurn = rng(), firstLean = rng(), firstAlong = rng(), firstTall = rng();
      const grown = sward(x, z);
      if (!grown) continue;
      const sheets = grown.sheets ?? grown.thick;
      if (pick >= sheets) continue;
      seeds.push({ x, z, row, column, across, on, pick, firstTurn, firstLean, firstAlong, firstTall, grown });
    }
  }
  return seeds;
}

export function* grow([x0, , z0]: Bounds, seeds: Seed[], seed: number, floor: (x: number, z: number) => number,
  blocked?: (x: number, z: number) => boolean): Generator<void, Geometry[]> {
  const more = mulberry(seed + 1);
  const cells = new Map<string, { laid: Laid; colours: number[] }>();
  let count = 0;
  for (const { x, z, row, column, across, on, pick, firstTurn, firstLean, firstAlong, firstTall, grown } of seeds) {
    if (++count % 256 === 0) yield;
    if (blocked?.(x, z)) continue;
    const sheets = grown.sheets ?? grown.thick;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (!cells.has(key)) cells.set(key, { laid: new Laid(), colours: [] });
    // (what stands beside the first is drawn from a stream of its own, so no other blade moves for it, and is dealt evenly over
    //  the spot: drawn round the first, ten sheets were one clump with bare earth to the next)
    for (let k = 0; pick + k < sheets; k++) {
      const turn = k ? more() : firstTurn, lean = k ? more() : firstLean;
      const along = k ? more() : firstAlong, tall = k ? more() : firstTall;
      const [dealtX, dealtZ] = [(across + k * 0.7549) % 1, (on + k * 0.5698) % 1];
      // (every third lies low among the others where they close, in their shade: all upright, they're seen edge on from above,
      //  the earth between)
      const low = k % 3 === 2 && sheets > 5;
      const [px, pz] = [x0 + (column + dealtX) * SHEET.apart, z0 + (row + dealtZ) * SHEET.apart];
      sheetAt(cells.get(key)!, px, pz, grown, { turn: turn * TAU, lean: low ? 1.05 + lean * 0.3 : 0.12 + lean * 0.42 * Math.min(1, grown.thick * 1.5),
        along, tall, light: low ? 0.74 : 1, y: floor(px, pz) });
    }
  }
  const result: Geometry[] = [];
  for (const { laid, colours } of cells.values()) {
    yield;
    const made = laid.geometry();
    made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
    result.push(made);
  }
  return result;
}

export function* turfCells(bounds: Bounds, sward: Sward, seed: number, floor: (x: number, z: number) => number = () => 0) {
  return yield* grow(bounds, yield* sow(bounds, sward, seed), seed, floor);
}
