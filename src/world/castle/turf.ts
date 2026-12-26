// The short grass of the ward and the garden's lawn: sheets of blades standing out of the ground, thick where it's green and
// thinning to nothing where it's trodden, so turf ends in blades and not in a painted edge.
import { seeThrough } from '../../core/seeThrough';
import {
  Attribute, CanvasTexture, LitMaterial, RepeatWrapping, SRGBColorSpace, Vec3, type Node,
} from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { asGrass } from '../props';
import { walkedPast } from '../solids';
import { Laid } from './eased';
import { put } from './wallwork';

/** the picture of blades: its size (px) and how many stand in it */
const STRIP = { wide: 512, high: 96, blades: 172 };
/** how far apart the sheets are rooted, how much of the picture one shows, its width and its height at the thickest (m) */
const SHEET = { apart: 0.155, share: 0.17, wide: 0.17, high: 0.12 };
const UP = new Vec3(0, 1, 0);
/** how wide the squares are the sheets are laid as one mesh in (m) */
const CELL = 7;

/** A row of blades, cut out, paler to their tips. */
function bladesMap(): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [STRIP.wide, STRIP.high];
  const g = canvas.getContext('2d')!;
  const rng = mulberry(77);
  for (let k = 0; k < STRIP.blades; k++) {
    const x = ((k + rng()) / STRIP.blades) * STRIP.wide, high = STRIP.high * (0.4 + 0.48 * rng() ** 1.4);
    const lean = (rng() - 0.5) * 26, half = 2.6 + rng() * 1.8;
    const light = 0.62 + 0.38 * rng(), dry = rng() < 0.05 ? 0.7 : 0;
    // (each rooted at a height of its own: all on one line, a sheet leaning at the turf's edge ended in a cut bar)
    const foot = STRIP.high * (1 - 0.2 * rng());
    const shade = g.createLinearGradient(0, STRIP.high, 0, STRIP.high - high);
    const ink = (by: number): string => `rgb(${[170 + dry * 60, 208, 112].map((part) => Math.round(part * light * by)).join(',')})`;
    shade.addColorStop(0, ink(0.5));
    shade.addColorStop(0.45, ink(0.86));
    shade.addColorStop(1, ink(1.16));
    g.fillStyle = shade;
    for (const off of [-STRIP.wide, 0, STRIP.wide]) {
      g.beginPath();
      g.moveTo(x + off - lean * 0.12, foot);
      g.quadraticCurveTo(x + off - half * 1.2 + lean * 0.2, STRIP.high - high * 0.5, x + off + lean, STRIP.high - high);
      g.quadraticCurveTo(x + off + half * 1.2 + lean * 0.2, STRIP.high - high * 0.5, x + off - lean * 0.12, foot);
      g.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** What short grass is drawn in. One side only: a sheet is laid from both, each lit from above. */
export const turfMat = (): LitMaterial => seeThrough(new LitMaterial({ map: bladesMap(), alphaTest: 0.42, roughness: 0.9, vertexColors: true }), 'prop');

/** How thick grass stands at a spot, 0 for none, and its colour there. `sheets` is how many stand at a spot,
 *  as many as it's thick unless said: one alone every 15 cm reads from standing as combs set on green earth. */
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

/** Short grass over the box from (x0, z0) to (x1, z1), as `sward` has it, on ground `floor` high. */
export function* turf(parent: Node, material: LitMaterial, [x0, x1, z0, z1]: readonly [number, number, number, number], sward: Sward, seed: number,
  floor: (x: number, z: number) => number = () => 0): Generator<void> {
  const rng = mulberry(seed), more = mulberry(seed + 1);
  const cells = new Map<string, { laid: Laid; colours: number[] }>();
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
  }
  for (const { laid, colours } of cells.values()) {
    yield;
    const made = laid.geometry();
    made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
    const mesh = put(parent, made, material, 0, 0, 0);
    mesh.name = 'turf';
    mesh.castShadow = false;
    walkedPast(mesh);
    mesh.userData.trodden = true;
    asGrass(mesh);
  }
}
