// The ranger's bow as a working spring, and its arrows. Its limbs bend as the string is drawn: the string keeps its
// length, so as the nock goes back the tips come back and in, each limb bending along its working part and not in its
// stiff tip. Loosed, the limbs spring forward past rest and ring out. Each bow base is built to a style of its own
// (`models/bowStyles.ts`: its limbs' length and curve, its tips, its riser and its colours; `Bow.style`), on one frame
// (`models/bowFrame.ts`: the grip, the shelf and the window the same on every riser). The bow's own frame: the grip's
// pivot at the origin, +y up its limbs, +z its back (towards the target), +x the archer's left; metres at the model's
// scale.
import {
  Attribute, Color, DynamicDrawUsage, floats, Geometry, LitMaterial, Material, Maths, mergeGeometries, Mesh, Node,
  Outline, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { vertexNormals } from './shapes';
import { clamp } from '../../util';
import { capGeometry, fittingsOf, gripOf, merged, POCKET_Z, REST_Y, riserOf, SHAFT, sinewOf } from './bowFrame';
import { RECURVE, type BowRole, type BowStyle, type BowTint } from './bowStyles';

export { GRIP, GRIP_R, REST_Y } from './bowFrame';
/** a fan's arrows lie side by side in the window, all on its face, `FAN_PITCH` apart up the bow from the rest (m: their
 *  heads' sockets just apart), nocked as far apart along a stretch of string the fingers hold straight, so they lie
 *  parallel and fan out only in flight (fanned out from one nock across the flat bow's top, each lay on what it crossed,
 *  a limb, the riser or the fist, 2 to 5 cm higher or lower than the next) */
export const FAN_PITCH = 2 * 0.0066 + 0.0004;
/** half the string the fingers hold straight for `n` arrows side by side (m) */
export const fanHold = (n: number): number => (Math.max(1, n) - 1) / 2 * FAN_PITCH;
/** an arrow (38 in: as long as the hero's draw, which is what his arms reach, and its head out past the riser at full draw;
 *  at 30 in it stopped short of the riser) */
export const ARROW = 0.96;
const SEG = 18, RING = 12;
/** the serving's length up and down the string from where it's nocked (m) */
const SERVE = 0.0425;
/** the brass vine inlaid down each limb's belly (the face the archer sees, through his eyes all of the bow he does): from
 *  `from` to `to` of the limb, its stem waving `wave` (m) either side `turns` times, a leaf at each turn; `n` points along it */
const VINE = { from: 0.04, to: 0.64, wave: 0.0052, turns: 6, stem: 0.0012, leaf: [0.0105, 0.0028], n: 48 };
/** what's laid along a limb is quads of four points each (the vine's stem a quad a step, a leaf a quad; a band four, round
 *  the limb), as many as the vine's: a style with fewer leaves the rest folded to a point */
const QUADS = VINE.n + VINE.turns * 2;

/** how far the string is pulled (0..1 of the full draw) after `k` of the draw's time: quick at first, slowing into the
 *  anchor as the weight builds (a bow's draw force rises with the draw) */
export const pullAt = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 2;

/** The upper limb's centre line of `st` (y, z pairs from the pocket to the tip) with `bend` added (rad/m along its working
 *  part): at `s` along it the braced limb leans back from +y by its lean, curving back along the working part and on
 *  round its tip by `recurve` (forward where that's negative), kinked forward `knee` where the two meet, and the added
 *  bend reaches the stiff tip by `stiff` of itself. */
function limbLine(st: BowStyle, bend: number, out: Float64Array): Float64Array {
  const w = st.work * st.limb, ds = st.limb / SEG;
  let y = st.riser, z = POCKET_Z;
  out[0] = y; out[1] = z;
  for (let i = 0; i < SEG; i++) {
    const s = (i + 0.5) * ds;
    const braced = s < w ? st.lean + st.curve * s : st.lean + st.curve * w - st.knee + st.recurve * (s - w);
    const phi = braced + bend * (Math.min(s, w) + Math.max(0, s - w) * st.stiff);
    y += Math.cos(phi) * ds; z -= Math.sin(phi) * ds;
    out[i * 2 + 2] = y; out[i * 2 + 3] = z;
  }
  return out;
}

/** The resting string position for the road archer's unadorned recurve.
 * A server can place his nock without building the flexible limb meshes. */
export function recurveBrace(): number {
  return -limbLine(RECURVE, 0, new Float64Array(2 * (SEG + 1)))[SEG * 2 + 1];
}

/** `g` (made non-indexed) painted one colour, scaled by `shade` (of its local position) if given */
function paint(g: Geometry, c: number, shade?: (p: Vec3) => number): Geometry {
  const out = g.index ? g.toNonIndexed() : g, col = new Color(c), n = out.attributes.position.count, a = new Float32Array(n * 3), p = new Vec3();
  for (let i = 0; i < n; i++) {
    const k = shade ? shade(p.fromBufferAttribute(out.attributes.position, i)) : 1;
    a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k;
  }
  out.setAttribute('color', new Attribute(a, 3));
  for (const k of Object.keys(out.attributes)) if (k !== 'position' && k !== 'color') out.deleteAttribute(k);
  return out;
}
/** the arrow's colours: the shaft, the head's steel (its socket), its honed edges and its ridge, the thread, the nock, the
 *  cock feather and the other two */
const COL = { shaft: 0xb48a55, steel: 0xb9c1c8, edge: 0xe4e9ed, ridge: 0x7d868e, wrap: 0x2f4a2a, nock: 0x5a4030, cock: 0x9a2e22, hen: 0xcfc4a6 };
/** how far the head's socket and binding reach back from its point, and the feathers' and their binding's forward from the nock */
const HEAD_BACK = 0.108, REAR = 0.142;
/** a leaf-shaped broadhead along +z, its point at z 0: diamond in section, its edges honed bright and its ridge dark; then
 *  the steel socket it's set on, and the thread binding that on behind */
function headParts(): Geometry[] {
  const L = 0.07, rows = 10, pos: number[] = [], col: number[] = [];
  const e = new Color(COL.edge), r = new Color(COL.ridge);
  const ring = (i: number): [number, number, number, Color][] => {
    const t = i / rows, w = 0.0135 * Math.sin(Math.PI * Math.min(1, t * 1.15) ** 0.85) + (i === 0 ? 0.0045 : 0), d = 0.0022 * (1 - t) + 0.0004, z = -L + t * L;
    return [[w, 0, z, e], [0, d, z, r], [-w, 0, z, e], [0, -d, z, r]];
  };
  for (let i = 0; i < rows; i++) {
    const A = ring(i), B = ring(i + 1);
    for (let q = 0; q < 4; q++) {
      const q1 = (q + 1) % 4;
      for (const v of [A[q], B[q], A[q1], B[q], B[q1], A[q1]]) { pos.push(v[0], v[1], v[2]); col.push(v[3].r, v[3].g, v[3].b); }
    }
  }
  const blade = new Geometry();
  blade.setAttribute('position', floats(pos, 3));
  blade.setAttribute('color', floats(col, 3));
  return [blade,
    paint(shapes.cylinder(0.0058, 0.0066, 0.03, 8).rotateX(Math.PI / 2).translate(0, 0, -L - 0.012), COL.steel),
    paint(shapes.cylinder(SHAFT + 0.0011, SHAFT + 0.0011, 0.012, 8).rotateX(Math.PI / 2).translate(0, 0, -HEAD_BACK + 0.006), COL.wrap)];
}
/** the arrow's back end along +z from its nock (z 0): a horn nock with its slot for the string, three feathers cut to a
 *  shield's shape (the cock feather red, out from the bow: +x; darker towards the shaft), and the thread binding them on */
function rearParts(): Geometry[] {
  const parts = [paint(shapes.cylinder(0.0062, 0.0056, 0.016, 8).rotateX(Math.PI / 2).translate(0, 0, 0.008), COL.nock)];
  for (const x of [-0.0031, 0.0031]) parts.push(paint(shapes.box(0.0016, 0.0062, 0.0055).translate(x, 0, -0.0022), COL.nock));
  for (const z of [0.022, REAR - 0.007]) parts.push(paint(shapes.cylinder(SHAFT + 0.0011, SHAFT + 0.0011, 0.01, 8).rotateX(Math.PI / 2).translate(0, 0, z), COL.wrap));
  // (the feather's outline along the shaft (z) and out from it (h): low at its front, full along most of it, square at its back)
  const outline = [[0.027, 0], [0.13, 0], [0.13, 0.011], [0.124, 0.0178], [0.106, 0.019], [0.082, 0.0176], [0.062, 0.0145], [0.046, 0.0095], [0.034, 0.0045]];
  const shape = new Outline(outline.map(([z, h]) => new Vec2(z, h)));
  for (let i = 0; i < 3; i++) {
    const f = shapes.flat(shape), P = f.attributes.position;
    for (let k = 0; k < P.count; k++) P.setXYZ(k, 0, SHAFT + P.getY(k), P.getX(k));
    parts.push(paint(f, i ? COL.hen : COL.cock, (q) => 0.62 + 0.38 * Math.min(1, (q.y - SHAFT) / 0.016)).rotateZ(-Math.PI / 2 + i * Math.PI * 2 / 3));
  }
  return parts;
}
/** the shaft along +z, a unit long from z 0 */
const shaftPart = (): Geometry => paint(shapes.cylinder(SHAFT, SHAFT, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), COL.shaft);

/** An arrow along +z, centred on its middle: a wooden shaft, a steel broadhead on its socket, three feathers and a horn
 *  nock, each bound on with thread, in vertex colours (its material double-sided, for the feathers). */
let arrowGeo: Geometry | null = null;
export function arrowGeometry(): Geometry {
  if (arrowGeo) return arrowGeo;
  const h = ARROW / 2;
  arrowGeo = mergeGeometries([
    ...rearParts().map((g) => g.translate(0, 0, -h)),
    shaftPart().scale(1, 1, ARROW - REAR - HEAD_BACK + 0.02).translate(0, 0, -h + REAR - 0.01),
    ...headParts().map((g) => g.translate(0, 0, h)),
  ])!;
  arrowGeo.computeVertexNormals();
  return arrowGeo;
}

/** An arrow along +z as `arrowGeometry` has it, in 18 triangles for one seen from a few metres off (a spent arrow standing
 *  in the ground: a thousand of the whole one were half a million triangles): a four-sided shaft, the head as two crossed
 *  leaves, the three feathers as flat vanes, in its colours. */
let liteGeo: Geometry | null = null;
export function arrowLite(): Geometry {
  if (liteGeo) return liteGeo;
  const h = ARROW / 2, L = 0.07, parts: Geometry[] = [];
  const tri = (pts: number[][], c: number) => {
    const g = new Geometry();
    g.setAttribute('position', floats(pts.flat(), 3));
    return paint(g, c);
  };
  parts.push(paint(shapes.cylinder(SHAFT, SHAFT, ARROW - REAR * 0.2 - L, 4, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 0, -L / 2 + REAR * 0.1), COL.shaft));
  // (the head: a leaf across and one up, its point at the front)
  for (const [ax, ay] of [[1, 0], [0, 1]]) {
    const w = (k: number) => [0.0135 * ax * k, 0.0135 * ay * k];
    parts.push(tri([[0, 0, h], [...w(1), h - L * 0.45], [0, 0, h - L], [0, 0, h], [0, 0, h - L], [...w(-1), h - L * 0.45]], COL.steel));
  }
  // (the feathers: low at their front, full at their back)
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 3, cx = Math.cos(a), cy = Math.sin(a), r0 = SHAFT, r1 = SHAFT + 0.019;
    const at = (r: number, z: number) => [cx * r, cy * r, -h + z];
    parts.push(tri([at(r0, 0.027), at(r0, 0.13), at(r1, 0.12), at(r0, 0.027), at(r1, 0.12), at(SHAFT + 0.006, 0.04)], i ? COL.hen : COL.cock));
  }
  liteGeo = mergeGeometries(parts)!;
  liteGeo.computeVertexNormals();
  return liteGeo;
}

/** An arrow in pieces from its nock (z 0) forward along +z, for one drawn out of a quiver a part at a time: the nock and
 *  feathers (`rear`, 14 cm), the shaft a unit long (scaled to what's out), and the head (`head`, its point at z 0). */
export function arrowPieces(): { rear: Geometry; shaft: Geometry; head: Geometry } {
  const rear = mergeGeometries(rearParts())!, head = mergeGeometries(headParts())!, shaft = shaftPart();
  for (const g of [rear, head, shaft]) g.computeVertexNormals();
  return { rear, shaft, head };
}

export interface BowMaterials {
  riser: Material; grip: Material; string: Material; arrow: Material;
  /** the limbs (vertex-coloured: pale sapwood on the back, heartwood on the belly), their horn tips, the brass fittings,
   *  the dark serving and bindings, and the wool silencers on the string */
  limb: Material; horn: Material; brass: Material; serving: Material; yarn: Material;
  /** the gilt vine down the limbs' bellies (less of a mirror than the brass: in the belly's shade, brass showed the dark) */
  inlay: Material;
}

/** the bow wood maps' mean albedo (linear), which the limbs' colours are tinted against */
const WOOD_MEAN = [0.53, 0.53, 0.53];
/** what each of the bow's parts is, by its mesh's name, as a style tints its material */
const ROLE: Readonly<Record<string, BowRole>> = {
  bead: 'fittings', brass: 'fittings', grip: 'grip', horn: 'tips', limb: 'limb', riser: 'riser', serving: 'serving',
  sinew: 'serving', string: 'string', vine: 'inlay',
};
/** each tinted material's look as it was built, put back where a style doesn't tint it */
const asBuilt = new WeakMap<LitMaterial, { color: Color; metalness: number; roughness: number; emissive: Color }>();
/** `m` in `tint`'s look, or as it was built where `tint` doesn't say (colours alone: nothing compiles) */
function tintMaterial(m: LitMaterial, tint: BowTint | undefined): void {
  let built = asBuilt.get(m);
  if (!built) asBuilt.set(m, built = { color: m.color.clone(), metalness: m.metalness, roughness: m.roughness, emissive: m.emissive.clone() });
  if (tint?.color !== undefined) m.color.setHex(tint.color); else m.color.copy(built.color);
  if (tint?.emissive !== undefined) m.emissive.setHex(tint.emissive); else m.emissive.copy(built.emissive);
  const metalness = tint?.metalness ?? built.metalness, roughness = tint?.roughness ?? built.roughness;
  if (m.metalness !== metalness) m.metalness = metalness;
  if (m.roughness !== roughness) m.roughness = roughness;
}
/** a fittings mesh's key: the riser it's on and what's on it */
const fittingsKey = (st: BowStyle): string => `${st.riser}|${st.rings ? 1 : 0}|${st.leaf ? 1 : 0}`;

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3(), _up = new Vec3(0, 1, 0);

export class Bow {
  /** the bow's frame (see the file header): place it on the hand */
  readonly group = new Node();
  /** the string's rest from the grip's pivot (its brace height) and its length, for the style worn */
  brace = 0;
  private stringLen = 0;
  /** the string's nocking point as last set (the middle of what the fingers hold), and the limbs' tips (the bow's frame) */
  readonly nock = new Vec3();
  readonly tipU = new Vec3();
  readonly tipL = new Vec3();
  /** points along the lower limb's middle as last set, from its root to its tip (the bow's frame): what the coat's skirt
   *  lies behind */
  readonly lowerLimb = [new Vec3(), new Vec3(), new Vec3()];
  /** the limbs' added bend as last set (rad/m) */
  bend = 0;
  private st: BowStyle;
  private readonly line = new Float64Array(SEG * 2 + 2);
  private readonly limbGeo: Geometry;
  /** the limbs' meshes, the upper and the lower (mirrored) */
  private readonly limbs: Mesh[];
  /** every prepared style's riser (by its half length), brass (`fittingsKey`), sinew (by the riser it's on) and caps (by
   *  their kind, a pair: the upper limb's and the lower's), built before the hero is first drawn so a change of bow
   *  builds and compiles nothing and every part is among his from the start (his arms' list through the eyes, his glows,
   *  his meshes from afar: `prepare`); the worn style's shown (`style`) */
  private readonly risers = new Map<number, Mesh>();
  private readonly fittings = new Map<string, Mesh>();
  private readonly sinews = new Map<number, Mesh>();
  private readonly caps = new Map<BowStyle['cap'], Mesh[]>();
  private readonly strings: Mesh[];
  /** the serving on each half from the held stretch, and on that stretch */
  private readonly servings: Mesh[];
  private readonly held: Mesh;
  private readonly bead: Mesh;
  /** what's laid along the limbs (`BowStyle.inlay`): one geometry, shared by both limbs (each a child of its limb, the
   *  lower mirrored with it), and its meshes */
  private readonly vineGeo: Geometry;
  private readonly vines: Mesh[] = [];
  /** the silencers on the string's halves */
  private readonly silencers: Mesh[];
  /** the nocked arrows (one, or a fan) */
  readonly arrows: Mesh[] = [];
  /** half the string the draw fingers hold straight (m: `fanHold`), its middle the nocking point, a fan's arrows nocked side
   *  by side along it; the line through the rest is that much higher up the bow (`restY`). Set before `set` */
  hold = 0;
  private lastPull = NaN;
  private lastRing = NaN;
  private lastHold = NaN;

  /** A bow of `m`, worn as `first` (built for that style alone: `prepare` builds another's parts). */
  constructor(private readonly m: BowMaterials, first: BowStyle = RECURVE) {
    const g = this.group;
    g.name = 'bow';
    this.st = first;
    const add = (geo: Geometry, mat: Material, shadow = true, name = '') => this.add(geo, mat, shadow, name);
    this.prepareFrame(first);
    // the limbs: one shape, the lower its mirror (three flips the faces of a mirrored mesh)
    const n = (SEG + 2) * RING, pos = new Float32Array(n * 3), idx: number[] = [];
    for (let i = 0; i <= SEG; i++) for (let k = 0; k < RING; k++) {
      const a = i * RING + k, b = i * RING + (k + 1) % RING;
      idx.push(a, a + RING, b, b, a + RING, b + RING);
    }
    this.limbGeo = new Geometry();
    this.limbGeo.setAttribute('position', new Attribute(pos, 3).setUsage(DynamicDrawUsage));
    this.limbGeo.setAttribute('normal', new Attribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage));
    // (the grain along the limb; its colours by the style, `shape`: with no uvs the maps showed one texel)
    const uv = new Float32Array(n * 2);
    for (let i = 0; i <= SEG + 1; i++) for (let k = 0; k < RING; k++) {
      const o = i * RING + k;
      uv[o * 2] = k / RING; uv[o * 2 + 1] = Math.min(i, SEG) / SEG * 3;
    }
    this.limbGeo.setAttribute('uv', new Attribute(uv, 2));
    this.limbGeo.setAttribute('color', new Attribute(new Float32Array(n * 3), 3));
    this.limbGeo.setIndex(idx);
    const limbs = [add(this.limbGeo, m.limb, true, 'limb'), add(this.limbGeo, m.limb, true, 'limb')];
    limbs[1].scale.y = -1;
    this.limbs = limbs;
    this.prepareCaps(first);
    // what's laid along the limbs: quads of four points each (`QUADS`), laid as the style has it (`layInlay`)
    const nv = QUADS * 4, vIdx: number[] = [];
    for (let q = 0; q < QUADS; q++) { const a = q * 4; vIdx.push(a, a + 2, a + 1, a, a + 3, a + 2); }
    this.vineGeo = new Geometry();
    this.vineGeo.setAttribute('position', new Attribute(new Float32Array(nv * 3), 3).setUsage(DynamicDrawUsage));
    this.vineGeo.setAttribute('normal', new Attribute(new Float32Array(nv * 3), 3).setUsage(DynamicDrawUsage));
    this.vineGeo.setIndex(vIdx);
    for (const l of limbs) { const v = new Mesh(this.vineGeo, m.inlay); v.castShadow = false; v.name = 'vine'; l.add(v); this.vines.push(v); }
    this.strings = [0, 1].map(() => add(shapes.cylinder(0.0022, 0.0022, 1, 5, 1).translate(0, 0.5, 0), m.string, true, 'string'));
    for (const s of this.strings) s.castShadow = false;
    // the serving round the string where it's nocked, dark, from the stretch the fingers hold (`hold`) up and down each half,
    // with a brass bead above the nock; and a tuft of wool on each half
    const serve = shapes.cylinder(0.0031, 0.0031, SERVE, 8).translate(0, SERVE / 2, 0);
    this.servings = [0, 1].map(() => add(serve, m.serving, false, 'serving'));
    this.held = add(shapes.cylinder(0.0031, 0.0031, 1, 8, 1, true).translate(0, 0.5, 0), m.serving, false, 'serving');
    this.held.userData.drawsAlone = true;
    this.bead = add(shapes.sphere(0.0042, 10, 8), m.brass, false, 'bead');
    const tuft = merged([0, 1, 2, 3].map((i) => shapes.icosahedron(0.0085 - i * 0.0009, 1).scale(1, 1.5, 1).translate(Math.sin(i * 2.1) * 0.004, (i - 1.5) * 0.007, Math.cos(i * 2.1) * 0.004)));
    this.silencers = [0, 1].map(() => add(tuft, m.yarn, false, 'silencer'));
    for (let i = 0; i < 5; i++) { const a = add(arrowGeometry(), m.arrow, true, 'arrow'); a.castShadow = false; a.visible = false; a.userData.drawsAlone = true; this.arrows.push(a); }
    this.shape();
  }

  /** a mesh of `geo` in `mat` on the bow */
  private add(geo: Geometry, mat: Material, shadow = true, name = ''): Mesh {
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = shadow;
    mesh.name = name;
    this.group.add(mesh);
    return mesh;
  }

  /** `st`'s riser, the grip (the same on all of them), its brass and the sinew under its rings, where not built yet
   *  (hidden: `shape` shows the worn style's) */
  private prepareFrame(st: BowStyle): void {
    const m = this.m, hidden = (mesh: Mesh) => { mesh.visible = false; return mesh; };
    if (!this.risers.size) {
      this.risers.set(st.riser, this.add(riserOf(st.riser), m.riser, true, 'riser'));
      this.add(gripOf(), m.grip, true, 'grip');
    } else if (!this.risers.has(st.riser)) this.risers.set(st.riser, hidden(this.add(riserOf(st.riser), m.riser, true, 'riser')));
    const key = fittingsKey(st);
    if (!this.fittings.has(key)) this.fittings.set(key, hidden(this.add(fittingsOf(st.riser, st.rings, st.leaf), m.brass, false, 'brass')));
    if (st.rings && !this.sinews.has(st.riser)) this.sinews.set(st.riser, hidden(this.add(sinewOf(st.riser), m.serving, false, 'sinew')));
  }

  /** `st`'s caps on the limbs' ends, where not built yet */
  private prepareCaps(st: BowStyle): void {
    if (this.caps.has(st.cap)) return;
    const cap = capGeometry(st.cap), worn = st.cap === this.st.cap;
    this.caps.set(st.cap, this.limbs.map((l) => { const c = new Mesh(cap, this.m.horn); c.castShadow = false; c.name = 'horn'; c.visible = worn; l.add(c); return c; }));
  }

  /**
   * Builds what `st` wears that this bow doesn't have yet (its riser, brass, sinew and caps), hidden, so a change of bow
   * later builds and compiles nothing. Call for every style the bow may wear as the model is built, before anything takes
   * the model's meshes (its glows, its arms' list through the eyes, its meshes drawn from afar: a part added later is
   * left out of them); a style or two a step, as each takes a few ms.
   */
  prepare(st: BowStyle): void {
    this.prepareFrame(st);
    this.prepareCaps(st);
  }

  /** the style worn */
  get worn(): BowStyle { return this.st; }

  /**
   * Wear `st` (one it was built for): its riser, brass, caps and inlay shown, its limbs' shape and colours, its brace
   * and its string's length, the string drawn as it was; `tint`, its materials in its looks too (only where the bow's
   * materials are its own: the hero's, each a copy of the kit's for his weapon's glow, itemGlow.ts).
   */
  style(st: BowStyle, tint = false): void {
    if (st !== this.st) {
      this.st = st;
      this.shape();
    }
    if (tint) this.group.traverse((o) => {
      const mesh = o as Mesh, role = ROLE[mesh.name];
      if (mesh.isMesh && role && mesh.material instanceof LitMaterial) tintMaterial(mesh.material, st.tints[role]);
    });
  }

  /** the worn style's parts shown, its limbs' colours, brace and string, and the bow set again as it was drawn */
  private shape(): void {
    const st = this.st;
    for (const [r, mesh] of this.risers) mesh.visible = r === st.riser;
    for (const [key, mesh] of this.fittings) mesh.visible = key === fittingsKey(st);
    for (const [r, mesh] of this.sinews) mesh.visible = st.rings && r === st.riser;
    if (!this.caps.has(st.cap)) throw new Error(`bow: built without the caps of "${st.id}"`);
    for (const [kind, pair] of this.caps) for (const c of pair) {
      c.visible = kind === st.cap;
      // (sized to the limb's end: the caps are made for the first bow's, 9 mm half wide and 5 thick)
      c.scale.set(st.width[1] / 0.009, 1, st.thick[1] / 0.005);
    }
    if (!this.risers.has(st.riser) || !this.fittings.has(fittingsKey(st))) throw new Error(`bow: built without the frame of "${st.id}"`);
    for (const v of this.vines) v.visible = st.inlay.kind !== 'none';
    // the limbs' colours: pale sapwood on the back and heartwood on the belly, as a stave is cut from the trunk, and the
    // stiff tips' own where they're of another stuff (the weathered wood's brown under a dark tint was black)
    const col = this.limbGeo.attributes.color as Attribute, C = col.array as Float32Array, lin = new Color();
    const back = new Color(st.back), belly = new Color(st.belly), ears = st.ears === undefined ? null : new Color(st.ears);
    const knee = st.work * st.limb;
    for (let i = 0; i <= SEG + 1; i++) for (let k = 0; k < RING; k++) {
      const o = i * RING + k, sa = Math.sin((k / RING) * Math.PI * 2);
      lin.copy(belly).lerp(back, Maths.smoothstep(sa, -0.55, 0.05));
      if (ears) lin.lerp(ears, Maths.smoothstep(Math.min(i, SEG) / SEG * st.limb, knee - 0.01, knee + 0.03));
      lin.convertSRGBToLinear();
      C[o * 3] = lin.r / WOOD_MEAN[0]; C[o * 3 + 1] = lin.g / WOOD_MEAN[1]; C[o * 3 + 2] = lin.b / WOOD_MEAN[2];
    }
    col.needsUpdate = true;
    this.tips(0);
    this.brace = -this.line[SEG * 2 + 1];
    this.stringLen = 2 * this.line[SEG * 2];
    const pull = Number.isNaN(this.lastPull) ? 0 : this.lastPull, ring = Number.isNaN(this.lastRing) ? 0 : this.lastRing;
    this.lastPull = NaN;
    this.set(pull, ring);
  }

  /** the limbs' tips with `bend` added */
  private tips(bend: number): void {
    limbLine(this.st, bend, this.line);
    this.tipU.set(0, this.line[SEG * 2], this.line[SEG * 2 + 1]);
    this.tipL.set(0, -this.tipU.y, this.tipU.z);
    for (let k = 0; k < 3; k++) { const i = (k * SEG) >> 1; this.lowerLimb[k].set(0, -this.line[i * 2], this.line[i * 2 + 1]); }
  }

  /** points along a limb's middle as last set, from its root to its tip, every `step` of its segments (the bow's frame; `up`
   *  the top limb). Moonleap reuses its points through each draw and release. */
  limbLine(up: boolean, step = 2, out: Vec3[] = []): Vec3[] {
    const s = up ? 1 : -1;
    let k = 0;
    for (let i = 0; i <= SEG; i = i < SEG ? Math.min(SEG, i + step) : SEG + 1) {
      (out[k++] ??= new Vec3()).set(0, s * this.line[i * 2], this.line[i * 2 + 1]);
    }
    out.length = k;
    return out;
  }

  /**
   * Draw the string `pull` back past brace (m): the limbs bend just as far as keeps the string its length (as far as
   * the style's `most`). A loosed bow (`pull` 0) rings with `ring`, an added bend (rad/m, negative: forward past rest),
   * the string straight.
   */
  set(pull: number, ring = 0): void {
    // Skip redundant CPU geometry rebuilds, normal recomputation, and GPU buffer uploads when the bow hasn't flexed.
    if (pull === this.lastPull && ring === this.lastRing && this.hold === this.lastHold) return;
    this.lastPull = pull;
    this.lastRing = ring;
    this.lastHold = this.hold;
    const st = this.st;
    if (pull > 1e-4) {
      // (the string's two halves, tip to nock, against its length: the bend that matches by bisection)
      this.nock.set(0, REST_Y + this.hold, -this.brace - pull);
      const h = this.hold, n = this.nock;
      let lo = 0, hi = st.most;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        this.tips(mid);
        const len = Math.hypot(this.tipU.y - n.y - h, this.tipU.z - n.z) + Math.hypot(this.tipL.y - n.y + h, this.tipL.z - n.z) + 2 * h;
        if (len > this.stringLen) lo = mid; else hi = mid;
      }
      this.bend = (lo + hi) / 2;
    } else this.bend = ring;
    this.tips(this.bend);
    // a loose string runs straight, tip to tip
    const ny = REST_Y + this.hold;
    if (pull <= 1e-4) this.nock.set(0, ny, this.tipU.z + (this.tipL.z - this.tipU.z) * (this.tipU.y - ny) / (this.tipU.y - this.tipL.y));
    // the limb's cross-section: wide and flat (as the style has it), tapering to the tip, closed at its end
    const pos = this.limbGeo.attributes.position as Attribute, P = pos.array as Float32Array, L = this.line;
    const [w0, w1] = st.width, [t0, t1] = st.thick, [ex, ey] = st.section;
    for (let i = 0; i <= SEG + 1; i++) {
      const c = Math.min(i, SEG), s = c / SEG, y = L[c * 2], z = L[c * 2 + 1];
      const j0 = Math.max(0, c - 1), j1 = Math.min(SEG, c + 1), ty = L[j1 * 2] - L[j0 * 2], tz = L[j1 * 2 + 1] - L[j0 * 2 + 1], tl = Math.hypot(ty, tz);
      // (the normal in the limb's plane: square to the tangent, towards its back)
      const ny = -tz / tl, nz = ty / tl, w = i > SEG ? 0 : w0 + (w1 - w0) * s, th = i > SEG ? 0 : t0 + (t1 - t0) * s;
      for (let k = 0; k < RING; k++) {
        const a = (k / RING) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cx = Math.sign(ca) * Math.abs(ca) ** ex, cy = Math.sign(sa) * Math.abs(sa) ** ey;
        const o = (i * RING + k) * 3;
        P[o] = cx * w; P[o + 1] = y + ny * cy * th; P[o + 2] = z + nz * cy * th;
      }
    }
    pos.needsUpdate = true;
    vertexNormals(this.limbGeo);
    this.limbGeo.computeBoundingSphere();
    // the string's two halves, tip to the held stretch's ends, and that stretch, served
    [this.tipU, this.tipL].forEach((tip, i) => {
      const s = this.strings[i], end = _b.copy(this.nock).addScaledVector(_up, i ? -this.hold : this.hold), d = _a.copy(tip).sub(end);
      s.position.copy(end); s.scale.set(1, d.length(), 1); s.quaternion.setFromUnitVectors(_up, d.normalize());
      this.servings[i].position.copy(end); this.servings[i].quaternion.copy(s.quaternion);
      this.servings[i].scale.y = Math.max(0.05, 1 - this.hold / SERVE);
      if (!i) this.bead.position.copy(end).addScaledVector(d, 0.009);
    });
    this.held.visible = this.hold > 1e-4;
    this.held.position.copy(this.nock).addScaledVector(_up, -this.hold); this.held.scale.set(1, Math.max(1e-4, 2 * this.hold), 1);
    // what's laid along the limbs, and the caps on the limbs' ends, along them
    this.layInlay();
    const e = SEG * 2, ty = L[e] - L[e - 2], tz = L[e + 1] - L[e - 1];
    for (const c of this.caps.get(st.cap)!) { c.position.set(0, L[e], L[e + 1]); c.quaternion.setFromUnitVectors(_up, _a.set(0, ty, tz).normalize()); }
    // the silencers a sixth of the way down each half from its tip
    [this.tipU, this.tipL].forEach((tip, i) => { const q = this.silencers[i]; q.position.lerpVectors(tip, this.nock, 0.16); q.quaternion.copy(this.strings[i].quaternion); });
  }

  /** what's laid along the limb as it's bent now (`BowStyle.inlay`), each point a hair proud of the limb: the vine down
   *  the belly's middle (the cross-section is flat there), facing out of it, or bands bound round the limb */
  private layInlay(): void {
    const st = this.st, inlay = st.inlay;
    if (inlay.kind === 'none') return;
    const L = this.line, P = this.vineGeo.attributes.position as Attribute, N = this.vineGeo.attributes.normal as Attribute;
    const [w0, w1] = st.width, [t0, t1] = st.thick;
    // (the limb's centre line, its tangent, its belly's normal, and its half thickness and width at `f` of its length)
    const along = (f: number, o: { y: number; z: number; ty: number; tz: number; ny: number; nz: number; th: number; w: number }) => {
      const c = Math.min(SEG - 1e-6, f * SEG), i = Math.floor(c), t = c - i;
      o.y = L[i * 2] + (L[i * 2 + 2] - L[i * 2]) * t; o.z = L[i * 2 + 1] + (L[i * 2 + 3] - L[i * 2 + 1]) * t;
      const ty = L[i * 2 + 2] - L[i * 2], tz = L[i * 2 + 3] - L[i * 2 + 1], tl = Math.hypot(ty, tz);
      o.ty = ty / tl; o.tz = tz / tl; o.ny = tz / tl; o.nz = -ty / tl;
      o.th = t0 + (t1 - t0) * f + 0.00035; o.w = w0 + (w1 - w0) * f;
      return o;
    };
    const q = { y: 0, z: 0, ty: 0, tz: 0, ny: 0, nz: 0, th: 0, w: 0 };
    // (a point `x` across, `d` along the limb from `q`'s place and `lift` off its belly (negative: off its back))
    const at = (x: number, d: number, lift: number, out: Vec3): Vec3 => out.set(x, q.y + q.ty * d + q.ny * lift, q.z + q.tz * d + q.nz * lift);
    // (quad `k`: four points round it and their normals, wound to face the way the first point's normal does)
    let k = 0;
    const pts = [new Vec3(), new Vec3(), new Vec3(), new Vec3()], nrm = [new Vec3(), new Vec3(), new Vec3(), new Vec3()];
    const quad = () => {
      _a.subVectors(pts[2], pts[0]); _b.subVectors(pts[1], pts[0]);
      const order = _c.crossVectors(_a, _b).dot(nrm[0]) >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
      order.forEach((from, to) => { const p = pts[from], n = nrm[from]; P.setXYZ(k * 4 + to, p.x, p.y, p.z); N.setXYZ(k * 4 + to, n.x, n.y, n.z); });
      k++;
    };
    if (inlay.kind === 'vine') {
      // (the stem a quad a step, from point `i` to `i + 1` along it)
      const stem = (i: number, side: number, out: Vec3, n: Vec3) => {
        const u = i / VINE.n;
        along(VINE.from + (VINE.to - VINE.from) * u, q);
        n.set(0, q.ny, q.nz);
        return at(VINE.wave * Math.sin(u * VINE.turns * Math.PI * 2) + side * VINE.stem, 0, q.th, out);
      };
      for (let i = 0; i < VINE.n; i++) {
        stem(i, -1, pts[0], nrm[0]); stem(i, 1, pts[1], nrm[1]); stem(i + 1, 1, pts[2], nrm[2]); stem(i + 1, -1, pts[3], nrm[3]);
        quad();
      }
      // (a leaf at each turn of the stem, out from it and forward along the limb, a little proud of the stem; (dx, dd) its
      // way across and along the limb)
      for (let j = 0; j < VINE.turns * 2; j++) {
        const u = (j + 0.5) / (VINE.turns * 2), side = j % 2 ? -1 : 1, x = VINE.wave * side;
        along(VINE.from + (VINE.to - VINE.from) * u, q);
        const [l, w] = VINE.leaf, dx = side * 0.55, dd = 0.84, lift = q.th + 0.0001;
        at(x, 0, lift, pts[0]); at(x + dx * l * 0.5 + dd * w, dd * l * 0.5 - dx * w, lift, pts[1]);
        at(x + dx * l, dd * l, lift, pts[2]); at(x + dx * l * 0.5 - dd * w, dd * l * 0.5 + dx * w, lift, pts[3]);
        for (const n of nrm) n.set(0, q.ny, q.nz);
        quad();
      }
    } else {
      // (each band round the limb: its belly, its back and its two edges, a little wider and thicker than the limb)
      for (const f of inlay.at) {
        along(f, q);
        const W = q.w * 1.06 + 0.0005, T = q.th + 0.0004, h = inlay.len / 2;
        for (const face of [1, -1]) {
          at(-W, -h, face * T, pts[0]); at(W, -h, face * T, pts[1]); at(W, h, face * T, pts[2]); at(-W, h, face * T, pts[3]);
          for (const n of nrm) n.set(0, face * q.ny, face * q.nz);
          quad();
        }
        for (const side of [1, -1]) {
          at(side * W, -h, T, pts[0]); at(side * W, -h, -T, pts[1]); at(side * W, h, -T, pts[2]); at(side * W, h, T, pts[3]);
          for (const n of nrm) n.set(side, 0, 0);
          quad();
        }
      }
    }
    // (the quads this inlay doesn't use folded to a point at the limb's root)
    for (; k < QUADS; k++) for (let v = 0; v < 4; v++) { P.setXYZ(k * 4 + v, 0, L[0], L[1]); N.setXYZ(k * 4 + v, 0, 0, 1); }
    P.needsUpdate = true; N.needsUpdate = true;
    this.vineGeo.computeBoundingSphere();
  }

  /** where the string is `y` up the bow, on the stretch the fingers hold or on a half */
  private stringAt(y: number, o: Vec3): Vec3 {
    const n = this.nock, h = this.hold, up = y > n.y + h, tip = up ? this.tipU : this.tipL, ey = n.y + (up ? h : -h);
    if (Math.abs(y - n.y) <= h) return o.set(0, y, n.z);
    return o.set(0, y, n.z + (tip.z - n.z) * (y - ey) / (tip.y - ey));
  }

  /** `n` arrows on the string, lying in the window from the rest up, side by side, each nocked level with where it lies,
   *  so they're parallel (on the stretch the fingers hold, `fanHold(n)`, or above it up the string's half while it's less:
   *  nocked about the nocking point as it eased out, the lowest went into the grip). 0 takes them off. */
  nockArrows(n: number): void {
    this.arrows.forEach((a, i) => {
      a.visible = i < n;
      if (i >= n) return;
      const off = n > 1 ? i * FAN_PITCH : 0, nock = this.stringAt(REST_Y + off, _b);
      _a.set(0, REST_Y + off, 0).sub(nock).normalize();
      a.quaternion.setFromUnitVectors(FWD, _a);
      a.position.copy(nock).addScaledVector(_a, ARROW / 2 - 0.008);
    });
  }
}
const FWD = new Vec3(0, 0, 1);
