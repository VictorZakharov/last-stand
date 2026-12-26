// The garden's flowers, by the clump: tulips, daisies, marigolds, irises and lavender, each on stems of its own with its
// leaves, coloured corner by corner (a heart, a petal's foot and its lip, green stems), so a clump is one instance of its
// kind; and a rose, shaded into its heart, whose colour is each one's own.
import { Attribute, Color, Geometry, Vec3 } from '../../engine/api/index.ts';
import { meshOf } from '../../engine/api/shapes/build.ts';
import { mulberry, TAU } from '../../util';

export type Bloom = 'tulip' | 'daisy' | 'marigold' | 'iris' | 'lavender';
/** each kind's petals: at their foot and their lip; and its heart */
export interface Dye { foot: number; lip: number; heart: number }
/** a clump: how many heads it has, how far out they stand, how high, and how big one is (m) */
interface Clump { heads: number; spread: number; high: number; size: number }
const CLUMPS: Record<Bloom, Clump> = {
  tulip: { heads: 4, spread: 0.12, high: 0.4, size: 0.082 },
  daisy: { heads: 4, spread: 0.14, high: 0.33, size: 0.068 },
  marigold: { heads: 3, spread: 0.12, high: 0.31, size: 0.07 },
  iris: { heads: 3, spread: 0.12, high: 0.47, size: 0.07 },
  lavender: { heads: 6, spread: 0.13, high: 0.44, size: 0.05 },
};
const STEM = 0x4d7030, BLADE = [0x3f6a2c, 0x6d9445];

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** Petals and leaves laid as faces, each corner its own colour and lit mostly from above, as thin things are. `afar`: a flower
 *  as it's seen from across the garden, its spare petals left out and the rest wider by `wider` for them. */
class Laying {
  constructor(readonly afar = false, readonly wider = 1) {}
  private readonly at: number[] = [];
  private readonly ways: number[] = [];
  private readonly colours: number[] = [];
  private readonly index: number[] = [];

  corner(at: Vec3, colour: Color, way: Vec3): number {
    this.at.push(at.x, at.y, at.z);
    this.ways.push(way.x, way.y, way.z);
    this.colours.push(colour.r, colour.g, colour.b);
    return this.at.length / 3 - 1;
  }

  face(...corners: number[]): void {
    for (let k = 2; k < corners.length; k++) this.index.push(corners[0], corners[k - 1], corners[k]);
  }

  geometry(): Geometry {
    const made = meshOf(this.index, this.at, this.ways, Array.from({ length: (this.at.length / 3) * 2 }, () => 0));
    made.setAttribute('color', new Attribute(new Float32Array(this.colours), 3));
    return made;
  }
}

/** A flower's own frame: where its heart is, and which way it looks. */
interface Head { at: Vec3; up: Vec3; across: Vec3; along: Vec3; size: number; shade: number }

function headAt(at: Vec3, up: Vec3, turn: number, size: number, shade: number): Head {
  const across = V(Math.cos(turn), 0, Math.sin(turn)).cross(up).normalize();
  return { at, up, across, along: up.clone().cross(across), size, shade };
}

/** A point of a head, `out` from its middle towards `way` (rad), `aside` across that and `high` over it, in its own size. */
const pointOf = ({ at, up, across, along, size }: Head, way: number, out: number, aside: number, high: number): Vec3 => at.clone()
  .addScaledVector(across, (Math.cos(way) * out - Math.sin(way) * aside) * size)
  .addScaledVector(along, (Math.sin(way) * out + Math.cos(way) * aside) * size)
  .addScaledVector(up, high * size);

/** One petal towards `way`: its foot, its belly and its lip, each how far out, how high and half how wide (the lip a point).
 *  `spare`: one that isn't missed from afar. */
function petal(laying: Laying, head: Head, way: number, rows: readonly (readonly [number, number, number])[], dye: Dye, spare: boolean): void {
  if (laying.afar && spare) return;
  const [foot, lip] = [new Color(dye.foot), new Color(dye.lip)];
  const colourAt = (share: number): Color => foot.clone().lerp(lip, share).multiplyScalar(head.shade);
  const lit = head.up.clone().multiplyScalar(0.9).add(pointOf(head, way, 0.6, 0, 0).sub(head.at).divideScalar(head.size)).normalize();
  let last: [number, number] | null = null;
  rows.forEach(([out, high, narrow], k) => {
    const colour = colourAt(k / (rows.length - 1)), half = narrow * laying.wider;
    if (half) {
      const pair = [-half, half].map((aside) => laying.corner(pointOf(head, way, out, aside, high), colour, lit)) as [number, number];
      if (last) laying.face(last[0], last[1], pair[1], pair[0]);
      last = pair;
    } else if (last) laying.face(last[0], last[1], laying.corner(pointOf(head, way, out, 0, high), colour, lit));
  });
}

/** A round heart to a flower: a low cone of `sides`. */
function heart(laying: Laying, head: Head, r: number, high: number, colour: number, sides = 6): void {
  const dark = new Color(colour).multiplyScalar(0.6), light = new Color(colour);
  const top = laying.corner(pointOf(head, 0, 0, 0, high), light, head.up);
  const ring = Array.from({ length: sides }, (_, k) => laying.corner(pointOf(head, (TAU * k) / sides, r, 0, high * 0.35), dark, head.up));
  ring.forEach((one, k) => laying.face(top, one, ring[(k + 1) % sides]));
}

/** A stem from `from` to `to`, two crossed ribbons. */
function stem(laying: Laying, from: Vec3, to: Vec3, half: number): void {
  const [dark, light] = [new Color(STEM).multiplyScalar(0.6), new Color(STEM)];
  for (const [dx, dz] of laying.afar ? [[half * 1.4, half * 1.4]] : [[half, 0], [0, half]]) {
    const off = V(dx, 0, dz), up = V(0, 1, 0);
    laying.face(...[from.clone().sub(off), from.clone().add(off), to.clone().add(off), to.clone().sub(off)].map((at, k) => laying.corner(at,
      k < 2 ? dark : light, up)));
  }
}

/** A long leaf from the root, arching out towards `way`. */
function blade(laying: Laying, root: Vec3, way: number, long: number, half: number, fall: number): void {
  const [dark, light] = BLADE.map((colour) => new Color(colour));
  const out = V(Math.cos(way), 0, Math.sin(way)), aside = V(-out.z, 0, out.x);
  const at = (share: number): Vec3 => root.clone().addScaledVector(out, long * fall * share * share).add(V(0, long * share * (1 - 0.35 * fall * share), 0));
  const lit = V(0, 1, 0).addScaledVector(out, 0.35).normalize();
  const row = (share: number, wide: number): number[] => {
    const colour = dark.clone().lerp(light, share);
    return [-wide, wide].map((side) => laying.corner(at(share).addScaledVector(aside, side), colour, lit));
  };
  const [foot, belly] = [row(0.05, half * 0.6), row(0.5, half)];
  laying.face(foot[0], foot[1], belly[1], belly[0]);
  laying.face(belly[0], belly[1], laying.corner(at(1), light, lit));
}

/** each kind's head, laid at `head` */
const HEADS: Record<Bloom, (laying: Laying, head: Head, dye: Dye) => void> = {
  tulip(laying, head, dye) {
    for (let k = 0; k < 6; k++) {
      const inner = k % 2, out = inner ? 0.86 : 1;
      petal(laying, head, (TAU * k) / 6, [[0.12, -0.1, 0.22], [0.55 * out, 0.42, 0.36], [0.38 * out, 1.24 - inner * 0.06, 0.07]], dye, !!inner);
    }
  },
  daisy(laying, head, dye) {
    for (let k = 0; k < 9; k++) petal(laying, head, (TAU * k) / 9, [[0.18, 0.06, 0.1], [0.96, 0.1, 0.2]], dye, k % 2 > 0);
    heart(laying, head, 0.32, 0.26, dye.heart);
  },
  marigold(laying, head, dye) {
    for (const [count, out, high, half, turn] of [[7, 1, 0.12, 0.38, 0], [5, 0.7, 0.36, 0.34, 0.4], [3, 0.4, 0.55, 0.3, 0.1]]) {
      for (let k = 0; k < count; k++) petal(laying, head, (TAU * k) / count + turn, [[0.08, high - 0.12, 0.12], [out, high, half]],
        { ...dye, lip: turn ? dye.lip : dye.foot }, k % 2 > 0);
    }
    heart(laying, head, 0.2, 0.62, dye.heart, 5);
  },
  iris(laying, head, dye) {
    for (let k = 0; k < 3; k++) {
      const way = (TAU * k) / 3;
      // (three falls hanging, a gold beard down each, and three standards folded up over them)
      petal(laying, head, way, [[0.1, 0.12, 0.12], [0.62, 0.2, 0.34], [1, -0.32, 0.3], [1.02, -0.6, 0]], dye, false);
      petal(laying, head, way, [[0.12, 0.18, 0.09], [0.74, 0.24, 0]], { ...dye, foot: dye.heart, lip: dye.heart }, true);
      petal(laying, head, way + Math.PI / 3, [[0.1, 0.1, 0.12], [0.5, 0.62, 0.34], [0.14, 1.14, 0]], { ...dye, foot: dye.lip, lip: dye.foot }, false);
    }
  },
  lavender(laying, head, dye) {
    for (let ring = 0; ring < 5; ring++) {
      const small = { ...head, at: pointOf(head, 0, 0, 0, -2.4 + ring * 0.72), size: head.size * (0.62 - ring * 0.085), shade: head.shade * (0.8 + ring * 0.07) };
      for (let k = 0; k < 4; k++) petal(laying, small, (TAU * k) / 4 + ring * 0.8, [[0.3, -0.5, 0.5], [0.95, 0.75, 0]], dye, k % 2 > 0);
    }
  },
};

/** how much wider each kind's petals are from afar, for those left out */
const WIDER: Record<Bloom, number> = { tulip: 1.5, daisy: 1.8, marigold: 1.7, iris: 1, lavender: 1.7 };

/** A clump of one kind, its root at 0, a metre its metre: `seed` sets how its heads stand. `afar`: the same clump on some half
 *  of its faces. */
export function bloomClump(kind: Bloom, dye: Dye, seed: number, afar = false): Geometry {
  const rng = mulberry(seed);
  const laying = new Laying(afar, afar ? WIDER[kind] : 1);
  const { heads, spread, high, size } = CLUMPS[kind];
  for (let k = 0; k < heads; k++) {
    const way = (TAU * k) / heads + rng() * 0.8, out = spread * (0.35 + 0.65 * Math.sqrt(rng()));
    const root = V(Math.cos(way) * out * 0.45, 0, Math.sin(way) * out * 0.45);
    const top = V(Math.cos(way) * out, high * (0.8 + rng() * 0.32), Math.sin(way) * out);
    const lean = kind === 'daisy' || kind === 'marigold' ? 0.75 : 0.22;
    const up = V(Math.cos(way) * lean * (0.4 + rng()), 1, Math.sin(way) * lean * (0.4 + rng())).normalize();
    stem(laying, root, top, 0.0045);
    HEADS[kind](laying, headAt(top, up, rng() * TAU, size * (0.86 + rng() * 0.28), 0.82 + rng() * 0.3), dye);
    if (kind === 'tulip' || kind === 'iris') blade(laying, root, way + 1.2 + rng(), high * (0.7 + rng() * 0.3), kind === 'iris' ? 0.013 : 0.022,
      kind === 'iris' ? 0.25 : 0.55);
  }
  return laying.geometry();
}

/** An open rose a metre across, looking up: three rounds of petals curled back at their lips about a bud wound tight,
 *  each round darker than the one outside it. White, to take a colour. `afar`: two rounds, each petal one bend. */
export function roseHead(afar = false): Geometry {
  const laying = new Laying(afar);
  const head = headAt(V(0, 0, 0), V(0, 1, 0), 0, 1, 1);
  if (afar) {
    cupped(laying, head, 5, 0, [[0.16, 0.02, 0.2, 0.36], [0.58, 0.17, 0.33, 0.86]], 0.09);
    cupped(laying, head, 3, 0.5, [[0.05, 0.12, 0.14, 0.2], [0.36, 0.42, 0.3, 0.72]], 0.08);
    return laying.geometry();
  }
  cupped(laying, head, 5, 0, [[0.05, 0, 0.1, 0.2], [0.34, 0.05, 0.33, 0.5], [0.53, 0.19, 0.31, 0.92], [0.61, 0.11, 0.15, 0.66]], 0.09);
  cupped(laying, head, 5, 0.5, [[0.05, 0.05, 0.09, 0.12], [0.27, 0.2, 0.27, 0.42], [0.38, 0.36, 0.22, 0.86], [0.42, 0.33, 0.1, 0.6]], 0.08);
  cupped(laying, head, 3, 0.2, [[0.03, 0.12, 0.06, 0.08], [0.17, 0.32, 0.18, 0.34], [0.18, 0.47, 0.12, 0.74]], 0.05);
  cupped(laying, head, 2, 0.6, [[0.02, 0.2, 0.05, 0.06], [0.08, 0.4, 0.09, 0.22], [0.05, 0.5, 0.05, 0.5]], 0.02);
  return laying.geometry();
}

/** A round of petals cupped to the heart: each row of one how far out, how high, half how wide and how light, its sides
 *  `curled` up past its middle and lighter, a shade between it and the next. */
function cupped(laying: Laying, head: Head, count: number, from: number, rows: readonly (readonly [number, number, number, number])[], curled: number): void {
  for (let k = 0; k < count; k++) {
    const way = (TAU * (k + from)) / count;
    const outward = pointOf(head, way, 1, 0, 0).sub(head.at).normalize(), sideways = pointOf(head, way, 0, 1, 0).sub(head.at).normalize();
    let last: number[] = [];
    rows.forEach(([out, high, half, light], row) => {
      const line = [-1, 0, 1].map((side) => {
        const grey = light * (side ? 1 : 0.72) * (row === 0 ? 1 : side > 0 ? 1 : 0.86);
        const lit = head.up.clone().multiplyScalar(0.6).addScaledVector(outward, side ? 0.35 : 0.75).addScaledVector(sideways, -side * 0.45).normalize();
        return laying.corner(pointOf(head, way, out - (side ? curled * 0.8 : 0), side * half, high + (side && row ? curled : 0)), new Color(grey, grey, grey), lit);
      });
      if (last.length) for (let side = 1; side < 3; side++) laying.face(last[side - 1], last[side], line[side], line[side - 1]);
      last = line;
    });
  }
}
