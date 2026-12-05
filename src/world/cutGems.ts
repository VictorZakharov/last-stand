// Cut gemstones as a lapidary cuts them, for Odo's shop (its bowl, tray, rings and amulet): a round or oval brilliant
// (a flat table, star and kite facets round its crown, a thin girdle, a pavilion to a point), an emerald's step cut (an
// oblong with its corners cut, stepped down to its table and to a keel under it) and a cabochon (a domed oval polished
// in a few broad facets). Every facet is flat and a shade of its own, baked into its vertices' colour: deep in the
// pavilion and dark at the girdle, a few crown facets glinting near white and a few pavilion facets lit as light through
// the stone would light them. Round, smooth and lit alike, the shop's first gems read as sweets (from Victor's review of
// #1114: "Gems look like candy"). The shop is lit by candles, so a stone glows a little of its own to be seen there,
// each facet by its own share (its uv on a grey ramp, the glow's map: the engine's glow is the material's colour times
// its map, never its vertices'): a glow even over the stone, as the old ones had, is what made them sweets.
// A facet is deep or bright, never between (a cut stone looked into is dark, saturated colour broken by a few bright
// flashes); a brilliant's table is a mosaic of the pavilion's reflections, its facets of no even shape or shade, and a
// few facets of a brilliant flash a colour of the spectrum (its fire, the most in a diamond); an oval shows the dark
// bow-tie across its middle, and a step cut its steps light and dark in turn. Its table's even dark wedges, one to
// each corner, read as a pinwheel sweet still (from Kenneth's play, after the tray: "yeah fix the gems").
import { Color, Geometry, LitMaterial, Vec3, floats, type Texture } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry, TAU } from '../util';

/** the cuts: a round brilliant, an oval one, an emerald's step cut and a cabochon */
export type GemCut = 'brilliant' | 'oval' | 'emerald' | 'cabochon';

/** A ring of a stone's outline: its size against the girdle's (`r`), its height (`y`, of the girdle's radius) and its
 *  turn (a share of a side: a half sets its corners between the next ring's, making kites and stars). */
interface Ring {
  r: number;
  y: number;
  turn: number;
}

/** What a facet is, for its shade: the table, a crown facet by the table and one by the girdle, the girdle's band, a
 *  pavilion facet, a cabochon's dome or its flat back. Only the crown and the table show from above: a stone's dark
 *  edge there is its crown's lower facets. */
type Part = 'table' | 'crown' | 'lowerCrown' | 'girdle' | 'pavilion' | 'dome' | 'back';

/** A part's shades, shares of the stone's colour: a facet is deep (`deep`, its least and most) or, by the chance
 *  `bright`, bright (`lit`, then `white` of the way to white: light off it or through the stone); a deep facet glows
 *  by `glow` of its shade, a bright one whole (of `GLOW`); `fire` is a brilliant's chance of a spectral flash. */
interface Shade {
  deep: [number, number];
  lit: [number, number];
  bright: number;
  white: number;
  glow: number;
  fire: number;
}
const SHADES: Record<Part, Shade> = {
  table: { deep: [0.22, 0.45], lit: [0.85, 1], bright: 0.38, white: 0.28, glow: 0.35, fire: 0.1 },
  crown: { deep: [0.28, 0.5], lit: [0.8, 1], bright: 0.32, white: 0.35, glow: 0.3, fire: 0.12 },
  lowerCrown: { deep: [0.1, 0.26], lit: [0.5, 0.7], bright: 0.14, white: 0.3, glow: 0.15, fire: 0 },
  girdle: { deep: [0.04, 0.08], lit: [0.04, 0.08], bright: 0, white: 0, glow: 0, fire: 0 },
  pavilion: { deep: [0.07, 0.22], lit: [0.4, 0.6], bright: 0.16, white: 0.15, glow: 0.15, fire: 0 },
  dome: { deep: [0.32, 0.55], lit: [0.85, 1], bright: 0.25, white: 0.5, glow: 0.35, fire: 0 },
  back: { deep: [0.06, 0.1], lit: [0.06, 0.1], bright: 0, white: 0, glow: 0, fire: 0 },
};
/** how much of a spectral colour a facet of fire takes (a coloured stone's; a stone of little colour, a diamond, takes
 *  `WHITE_FIRE` and flashes it twice as often) */
const FIRE = 0.4;
const WHITE_FIRE = 0.7;
/** a stone this little coloured (its colour's saturation) is white, a diamond */
const WHITE_UNDER = 0.25;
/** an oval's bow-tie: the table's and crown's facets within this share of its half length of its middle, darkened by
 *  this */
const BOW_TIE = { within: 0.28, dark: 0.4 };
/** a step cut's steps by turns: each second band darkened by this */
const STEP_DARK = 0.5;
/** how much of its colour a stone glows by at its brightest facet (each tint's material's emissive) */
const GLOW = 0.6;
/** the glow's ramp: its steps, black to white along u */
const RAMP = 16;

/** the brilliant's outline, girdle 1: table, star points, the girdle's two edges, the pavilion's mains, the culet */
const BRILLIANT: Ring[] = [
  { r: 0.55, y: 0.34, turn: 0 },
  { r: 0.8, y: 0.2, turn: 0.5 },
  { r: 1, y: 0.03, turn: 0 },
  { r: 1, y: -0.03, turn: 0 },
  { r: 0.48, y: -0.5, turn: 0.5 },
];
const BRILLIANT_CULET = -0.86;
/** the step cut's outline: its table, a step down to the girdle, one step down the pavilion to its keel (a second,
 *  under the stone and unseen on the velvet, went for its table's frame of steps: the room's triangles, `lab shop`) */
const STEPS: Ring[] = [
  { r: 0.62, y: 0.3, turn: 0 },
  { r: 0.84, y: 0.2, turn: 0 },
  { r: 1, y: 0.03, turn: 0 },
  { r: 1, y: -0.03, turn: 0 },
  { r: 0.38, y: -0.5, turn: 0 },
];
const STEP_KEEL = -0.58;
/** the cabochon's outline: its flat back's edge, then its dome rising to its crown */
const DOME: Ring[] = [
  { r: 1, y: 0, turn: 0 },
  { r: 0.94, y: 0.2, turn: 0.5 },
  { r: 0.76, y: 0.38, turn: 0 },
  { r: 0.44, y: 0.5, turn: 0.5 },
];
const DOME_TOP = 0.55;
/** the sides of each cut round its girdle, and how much longer than wide it is */
const CUTS: Record<GemCut, { sides: number; long: number }> = {
  brilliant: { sides: 8, long: 1 },
  oval: { sides: 8, long: 1.35 },
  emerald: { sides: 8, long: 1.4 },
  cabochon: { sides: 10, long: 1.25 },
};

/** A point of `ring` at corner `k` (and its turn) round a stone `r` across its girdle, `long` times as long along x;
 *  the step cut's corners are an oblong's with its corners cut, not a circle's. */
function corner(ring: Ring, k: number, sides: number, r: number, long: number, stepped: boolean): Vec3 {
  const a = ((k + ring.turn) / sides) * TAU + (stepped ? TAU / 16 : 0);
  let x = Math.cos(a), z = Math.sin(a);
  if (stepped) {
    // (pushed out to an octagon's sides, the oblong's corners cut at 45 degrees)
    const square = 1 / Math.max(Math.abs(x), Math.abs(z));
    x *= square * 0.88;
    z *= square * 0.88;
  }
  return new Vec3(x * ring.r * r * long, ring.y * r, z * ring.r * r);
}

/** What else a stone's facets are shaded by: whether it's a brilliant (it has fire), and an oval's half length (its
 *  bow-tie; 0 for none). */
interface Cut {
  fiery: boolean;
  bowTie: number;
}

/** The facets of a stone, wound out, each its own shade from `rng`. */
class Facets {
  readonly points: number[] = [];
  readonly colours: number[] = [];
  readonly uvs: number[] = [];
  private readonly shade = new Color();
  private readonly white = new Color(1, 1, 1);
  private readonly spectral = new Color();
  private readonly cross = new Vec3();
  private readonly edge = new Vec3();
  private readonly middle = new Vec3();
  /** whether the stone is white (a diamond: its fire the most) */
  private readonly colourless: boolean;

  constructor(private readonly tint: Color, private readonly rng: () => number, private readonly cut: Cut) {
    this.colourless = tint.getHSL({ h: 0, s: 0, l: 0 }).s < WHITE_UNDER;
  }

  /** A facet of `part`: the triangles of one flat face (a quad's two, a table's fan), shaded alike, by `tone` more
   *  (a step cut's darker steps). */
  add(part: Part, triangles: [Vec3, Vec3, Vec3][], tone = 1): void {
    const look = SHADES[part];
    const bright = this.rng() < look.bright;
    const [least, most] = bright ? look.lit : look.deep;
    const level = (least + this.rng() * (most - least)) * tone * this.bowTieOf(part, triangles);
    this.shade.copy(this.tint).multiplyScalar(level);
    if (bright) this.shade.lerp(this.white, look.white);
    const fire = this.cut.fiery && this.rng() < look.fire * (this.colourless ? 2 : 1);
    if (fire) {
      this.spectral.setHSL(this.rng(), 1, 0.6);
      this.shade.lerp(this.spectral, this.colourless ? WHITE_FIRE : FIRE);
    }
    // (its glow a step of the ramp, read at that texel's middle: the light seems to come from within the bright ones)
    const glow = bright || fire ? 1 : look.glow * level * 2;
    const u = (Math.round(Math.min(1, glow) * (RAMP - 1)) + 0.5) / RAMP;
    for (const [a, b, c] of triangles) {
      // (wound out from the stone's middle: it's convex about it)
      this.cross.subVectors(b, a).cross(this.edge.subVectors(c, a));
      const out = this.cross.dot(this.edge.copy(a).add(b).add(c)) > 0;
      for (const p of out ? [a, b, c] : [a, c, b]) {
        this.points.push(p.x, p.y, p.z);
        this.colours.push(this.shade.r, this.shade.g, this.shade.b);
        this.uvs.push(u, 0.5);
      }
    }
  }

  /** An oval's bow-tie: its table's and crown's facets across its middle darkened (1 elsewhere). */
  private bowTieOf(part: Part, triangles: [Vec3, Vec3, Vec3][]): number {
    if (!this.cut.bowTie || (part !== 'table' && part !== 'crown')) return 1;
    this.middle.set(0, 0, 0);
    for (const [a, b, c] of triangles) this.middle.add(a).add(b).add(c);
    this.middle.multiplyScalar(1 / (triangles.length * 3));
    return Math.abs(this.middle.x) < BOW_TIE.within * this.cut.bowTie ? BOW_TIE.dark : 1;
  }
}

/** The facets between two rings: kites and stars where one's corners lie between the other's, else steps; by `tone`
 *  more (a step cut's darker steps). */
function band(facets: Facets, part: Part, upper: Vec3[], lower: Vec3[], between: boolean, tone = 1): void {
  const sides = upper.length;
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    if (between) {
      facets.add(part, [[upper[k], lower[k], upper[next]]], tone);
      facets.add(part, [[upper[next], lower[k], lower[next]]], tone);
    } else {
      facets.add(part, [[upper[k], lower[k], lower[next]], [upper[k], lower[next], upper[next]]], tone);
    }
  }
}

/** a table's mosaic: how far off the table's middle its facets meet (a share of the table's radius), and where on each
 *  side's edge its two cuts fall (a share of the side, each way from the first and the second's middle) */
const MOSAIC = { off: 0.3, cuts: [0.33, 0.67], wander: 0.12 };

/** A flat face closing `ring` (a back), one shade; or, as a `mosaic` (a table), the pavilion's reflections seen
 *  through it: from a point off its middle to three pieces of each side, each its own shade, no two alike in shape.
 *  (A dark wedge to each corner, the table's own shade between, read as a pinwheel.) */
function cap(facets: Facets, part: Part, ring: Vec3[], y: number, rng: () => number, mosaic = false): void {
  if (!mosaic) {
    const middle = new Vec3(0, y, 0);
    facets.add(part, ring.map((p, k) => [middle, p, ring[(k + 1) % ring.length]] as [Vec3, Vec3, Vec3]));
    return;
  }
  const reach = Math.hypot(ring[0].x, ring[0].z) * MOSAIC.off;
  const turn = rng() * Math.PI * 2;
  const middle = new Vec3(Math.cos(turn) * reach, y, Math.sin(turn) * reach);
  ring.forEach((from, k) => {
    const to = ring[(k + 1) % ring.length];
    const cuts = MOSAIC.cuts.map((at) => from.clone().lerp(to, at + (rng() * 2 - 1) * MOSAIC.wander));
    const points = [from, ...cuts, to];
    for (let p = 0; p + 1 < points.length; p++) facets.add(part, [[middle, points[p], points[p + 1]]]);
  });
}

/** a step cut's table's inner panel, a share of the table's size: the steps' reflections frame it */
const STEP_TABLE = 0.6;

/** A step cut's table: the steps below seen through it as a frame of facets round it, each its own shade, round an
 *  inner panel of one (its hall of mirrors). Flat and one shade, it read as a dark green slab. */
function steppedTable(facets: Facets, ring: Vec3[], y: number, rng: () => number): void {
  const inner = ring.map((p) => new Vec3(p.x * STEP_TABLE, y, p.z * STEP_TABLE));
  band(facets, 'table', ring, inner, false);
  cap(facets, 'table', inner, y, rng);
}

/** A point closing `ring` (a culet, a keel, a dome's crown), each face its own shade. */
function point(facets: Facets, part: Part, ring: Vec3[], y: number): void {
  const tip = new Vec3(0, y, 0);
  ring.forEach((p, k) => facets.add(part, [[tip, p, ring[(k + 1) % ring.length]]]));
}

/** A stone of `cut`, `r` across its girdle's narrow way, in `tint`, its facets shaded from `seed` (its table up). */
export function gemGeometry(cut: GemCut, r: number, tint: number, seed: number): Geometry {
  const { sides, long } = CUTS[cut];
  const rng = mulberry(seed);
  const facets = new Facets(new Color(tint), rng, { fiery: cut === 'brilliant' || cut === 'oval',
    bowTie: cut === 'oval' ? r * long : 0 });
  const stepped = cut === 'emerald';
  const ringsOf = (rings: Ring[]): Vec3[][] =>
    rings.map((ring) => Array.from({ length: sides }, (_, k) => corner(ring, k, sides, r, long, stepped)));
  if (cut === 'cabochon') {
    const rings = ringsOf(DOME);
    cap(facets, 'back', rings[0], 0, rng);
    for (let k = 0; k + 1 < rings.length; k++) band(facets, 'dome', rings[k + 1], rings[k], DOME[k].turn !== DOME[k + 1].turn);
    point(facets, 'dome', rings[rings.length - 1], DOME_TOP * r);
  } else {
    const outline = stepped ? STEPS : BRILLIANT;
    const rings = ringsOf(outline);
    if (stepped) steppedTable(facets, rings[0], outline[0].y * r, rng);
    else cap(facets, 'table', rings[0], outline[0].y * r, rng, true);
    const girdle = 2;
    for (let k = 0; k + 1 < rings.length; k++) {
      const part: Part = k === 0 ? 'crown' : k < girdle ? 'lowerCrown' : k === girdle ? 'girdle' : 'pavilion';
      const tone = stepped && k % 2 === 1 ? STEP_DARK : 1;
      band(facets, part, rings[k], rings[k + 1], outline[k].turn !== outline[k + 1].turn, tone);
    }
    point(facets, 'pavilion', rings[rings.length - 1], (stepped ? STEP_KEEL : BRILLIANT_CULET) * r);
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(facets.points, 3));
  geo.setAttribute('color', floats(facets.colours, 3));
  geo.setAttribute('uv', floats(facets.uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** The stones' materials, one a tint, made as asked and shared (their colour is their facets', their glow the tint's). */
export class GemMaterials {
  private readonly made = new Map<number, LitMaterial>();
  /** the glow's ramp, shared by every tint's material (16 texels) */
  private readonly ramp: Texture = glowRamp();

  /** The material of a stone in `tint`. */
  of(tint: number): LitMaterial {
    let material = this.made.get(tint);
    if (!material) {
      material = new LitMaterial({
        color: 0xffffff, vertexColors: true, roughness: 0.12, metalness: 0.5, envMapIntensity: 3,
        emissive: new Color(tint).multiplyScalar(GLOW), emissiveMap: this.ramp,
      });
      this.made.set(tint, material);
    }
    return material;
  }
}

/** The glow's ramp: `RAMP` texels black to white, linear, read at a texel's middle by each facet's u. */
function glowRamp(): Texture {
  const canvas = canvasOf(RAMP, 1);
  const g = ctx2d(canvas);
  for (let k = 0; k < RAMP; k++) {
    const level = Math.round((k / (RAMP - 1)) * 255);
    g.fillStyle = `rgb(${level}, ${level}, ${level})`;
    g.fillRect(k, 0, 1, 1);
  }
  return textureFromCanvas(canvas, false);
}
