// Cut gemstones as a lapidary cuts them, for Odo's shop (its bowl, tray, rings and amulet): a round or oval brilliant
// (a flat table, star and kite facets round its crown, a thin girdle, a pavilion to a point), an emerald's step cut (an
// oblong with its corners cut, stepped down to its table and to a keel under it) and a cabochon (a domed oval polished
// in a few broad facets). Every facet is flat and a shade of its own, baked into its vertices' colour: deep in the
// pavilion and dark at the girdle, a few crown facets glinting near white and a few pavilion facets lit as light through
// the stone would light them. Round, smooth and lit alike, the shop's first gems read as sweets (from Victor's review of
// #1114: "Gems look like candy"). The shop is lit by candles, so a stone glows a little of its own to be seen there,
// each facet by its own share (its uv on a grey ramp, the glow's map: the engine's glow is the material's colour times
// its map, never its vertices'): a glow even over the stone, as the old ones had, is what made them sweets.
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

/** What a facet is, for its shade: the table, a brilliant's pavilion seen through its table (its star, as a cut stone
 *  shows its pavilion's facets under its table), a crown facet by the table and one by the girdle, the girdle's band, a
 *  pavilion facet, a cabochon's dome or its flat back. Only the crown and the table show from above: a stone's dark
 *  edge there is its crown's lower facets. */
type Part = 'table' | 'through' | 'crown' | 'lowerCrown' | 'girdle' | 'pavilion' | 'dome' | 'back';

/** each part's shade, a share of the stone's colour: its least and most, its chance of a glint and how near white one
 *  goes (a crown's glint is the light off it, a pavilion's the light through the stone from behind); and its glow, a
 *  share of the stone's (`GLOW`), a glint glowing its most */
const SHADES: Record<Part, { least: number; most: number; glints: number; white: number; glow: number }> = {
  table: { least: 0.7, most: 0.9, glints: 0.35, white: 0.45, glow: 0.45 },
  through: { least: 0.18, most: 0.32, glints: 0.08, white: 0.3, glow: 0.08 },
  crown: { least: 0.5, most: 1, glints: 0.18, white: 0.6, glow: 0.4 },
  lowerCrown: { least: 0.16, most: 0.5, glints: 0.08, white: 0.5, glow: 0.12 },
  girdle: { least: 0.06, most: 0.1, glints: 0, white: 0, glow: 0 },
  pavilion: { least: 0.12, most: 0.45, glints: 0.22, white: 0.15, glow: 0.12 },
  dome: { least: 0.4, most: 0.95, glints: 0.12, white: 0.5, glow: 0.35 },
  back: { least: 0.08, most: 0.12, glints: 0, white: 0, glow: 0 },
};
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
/** the step cut's outline: its table, a step down to the girdle, two steps down the pavilion to its keel */
const STEPS: Ring[] = [
  { r: 0.62, y: 0.3, turn: 0 },
  { r: 0.84, y: 0.2, turn: 0 },
  { r: 1, y: 0.03, turn: 0 },
  { r: 1, y: -0.03, turn: 0 },
  { r: 0.7, y: -0.3, turn: 0 },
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

/** The facets of a stone, wound out, each its own shade from `rng`. */
class Facets {
  readonly points: number[] = [];
  readonly colours: number[] = [];
  readonly uvs: number[] = [];
  private readonly shade = new Color();
  private readonly white = new Color(1, 1, 1);
  private readonly cross = new Vec3();
  private readonly edge = new Vec3();

  constructor(private readonly tint: Color, private readonly rng: () => number) {}

  /** A facet of `part`: the triangles of one flat face (a quad's two, a table's fan), shaded alike. */
  add(part: Part, triangles: [Vec3, Vec3, Vec3][]): void {
    const look = SHADES[part];
    this.shade.copy(this.tint).multiplyScalar(look.least + this.rng() * (look.most - look.least));
    const glint = this.rng() < look.glints;
    if (glint) this.shade.lerp(this.white, look.white);
    // (its glow a step of the ramp, read at that texel's middle)
    const glow = glint ? 1 : look.glow * (0.6 + this.rng() * 0.8);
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
}

/** The facets between two rings: kites and stars where one's corners lie between the other's, else steps. */
function band(facets: Facets, part: Part, upper: Vec3[], lower: Vec3[], between: boolean): void {
  const sides = upper.length;
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    if (between) {
      facets.add(part, [[upper[k], lower[k], upper[next]]]);
      facets.add(part, [[upper[next], lower[k], lower[next]]]);
    } else {
      facets.add(part, [[upper[k], lower[k], lower[next]], [upper[k], lower[next], upper[next]]]);
    }
  }
}

/** how wide a brilliant's arrows are at its table's edge, a share of a side each way from its corner */
const ARROW = 0.22;

/** A flat face closing `ring` (a table, a back), one shade; or, `through` it, the pavilion's arrows seen through the
 *  table: a dark wedge from its middle to each corner, the table's own shade between. (Each fan triangle in turn dark
 *  read as a pinwheel.) */
function cap(facets: Facets, part: Part, ring: Vec3[], y: number, through = false): void {
  const middle = new Vec3(0, y, 0);
  const fan = ring.map((p, k) => [middle, p, ring[(k + 1) % ring.length]] as [Vec3, Vec3, Vec3]);
  if (!through) {
    facets.add(part, fan);
    return;
  }
  for (const [, from, to] of fan) {
    const after = from.clone().lerp(to, ARROW), before = from.clone().lerp(to, 1 - ARROW);
    facets.add('through', [[middle, from, after]]);
    facets.add(part, [[middle, after, before]]);
    facets.add('through', [[middle, before, to]]);
  }
}

/** A point closing `ring` (a culet, a keel, a dome's crown), each face its own shade. */
function point(facets: Facets, part: Part, ring: Vec3[], y: number): void {
  const tip = new Vec3(0, y, 0);
  ring.forEach((p, k) => facets.add(part, [[tip, p, ring[(k + 1) % ring.length]]]));
}

/** A stone of `cut`, `r` across its girdle's narrow way, in `tint`, its facets shaded from `seed` (its table up). */
export function gemGeometry(cut: GemCut, r: number, tint: number, seed: number): Geometry {
  const { sides, long } = CUTS[cut];
  const facets = new Facets(new Color(tint), mulberry(seed));
  const stepped = cut === 'emerald';
  const ringsOf = (rings: Ring[]): Vec3[][] =>
    rings.map((ring) => Array.from({ length: sides }, (_, k) => corner(ring, k, sides, r, long, stepped)));
  if (cut === 'cabochon') {
    const rings = ringsOf(DOME);
    cap(facets, 'back', rings[0], 0);
    for (let k = 0; k + 1 < rings.length; k++) band(facets, 'dome', rings[k + 1], rings[k], DOME[k].turn !== DOME[k + 1].turn);
    point(facets, 'dome', rings[rings.length - 1], DOME_TOP * r);
  } else {
    const outline = stepped ? STEPS : BRILLIANT;
    const rings = ringsOf(outline);
    cap(facets, 'table', rings[0], outline[0].y * r, !stepped);
    const girdle = 2;
    for (let k = 0; k + 1 < rings.length; k++) {
      const part: Part = k === 0 ? 'crown' : k < girdle ? 'lowerCrown' : k === girdle ? 'girdle' : 'pavilion';
      band(facets, part, rings[k], rings[k + 1], outline[k].turn !== outline[k + 1].turn);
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
        color: 0xffffff, vertexColors: true, roughness: 0.05, metalness: 0.3, envMapIntensity: 2.4,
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
