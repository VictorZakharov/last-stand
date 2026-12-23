// A creature's body sculpted whole (models/sculpts/): its bones and its hide as distance fields
// (models/sdf.ts) in the frames of its rig's joints, meshed with surface nets and skinned to those joints, so a
// shoulder, a hip or an elbow is one skin that bends and never a ball between two tubes. It has two layers: what is
// bare (bones, teeth, what lies dried inside a chest) and the hide stretched over it, thin, torn away where a mask
// says so, the bone showing in the tear. A part is one of a few tones; a vertex's colour is the tones round it, its
// hollows dark, a mottle over it, so a whole body is one material.
//
// The body is meshed a box at a time, each on a grid of its own (a hand's and a face's fine, a thigh's coarse), all of
// one field, so where two boxes overlap their surfaces lie in one place and shade alike. Each net is then simplified
// to a count of triangles, its open edges kept.
import { Attribute, type Box3, Geometry, Mat4, Node, Quat, Euler, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { clamp } from '../../../util';
import { beyond, distanceOf, frameIn, smax, type Shape } from '../sdf';
import { surfaceNets, type Field, type Net } from '../surfaceNets';
import { joined, type Joined, type LaidPart } from './joined';
import { facingOut, withoutHollows } from './solid';
import { grown } from './strand';

/** A colour as a share of the material's own, linear. */
export type Tone = Vec3Tuple;

/** A part of a body: a shape on a joint, its tone, and how it lies in the hide. */
interface FormPart extends LaidPart { tone: Tone }

/** A stain on the surface: inside `shape` the tones are drawn towards `to`, wholly `soft` m in from its edge. */
interface Stain { shape: Shape; frame: Float64Array; to: Tone; soft: number; bone?: number }

/** How a part goes into the hide: how softly it joins the rest there, and how far the hide stands off it (m). */
export interface Under {
  blend: number;
  off?: number;
}

/** What a joint's parts are laid with (`BodyForm.on`): each shape in the joint's own frame, or its mirror image's. */
export class Brush {
  constructor(private readonly form: BodyForm, private readonly frame: Float64Array, private readonly bone: number,
    private tone: Tone, private readonly grown = 1) {}

  /** The tone of what is laid from here on. */
  in(tone: Tone): this {
    this.tone = tone;
    return this;
  }

  /** `shape` bare, joined to what is bare by `blend`; `under` lays the hide over it too. */
  bare(shape: Shape, blend: number, under?: Under): this {
    this.form.bare.push(this.part(shape, blend));
    if (under) {
      const part = this.part(grown(shape, under.off ?? 0.003), under.blend);
      this.form.hide.push({ ...part, tone: this.form.stretched });
    }
    return this;
  }

  /** `shape` in the hide alone: flesh, a sinew, a fold. */
  hide(shape: Shape, blend: number): this {
    this.form.hide.push(this.part(shape, blend));
    return this;
  }

  /** `shape` in the hide, laid after everything cut: an eyelid in its socket, a tongue in its mouth. */
  over(shape: Shape, blend: number): this {
    this.form.hide.push({ ...this.part(shape, blend), over: true });
    return this;
  }

  /** `shape` cut out of what is bare (`from` 'bare'), of the hide, or of both. */
  cut(shape: Shape, blend: number, from: 'bare' | 'hide' | 'both' = 'both'): this {
    const part = { ...this.part(shape, blend), cut: true };
    if (from !== 'hide') this.form.bare.push(part);
    if (from !== 'bare') this.form.hide.push(part);
    return this;
  }

  /** The surface within `shape` coloured towards `to`, wholly `soft` m in from its edge: a socket's dark, grime. With
   *  `own` only a net that holds this joint takes it, not a hand hanging by a stained thigh. */
  stain(shape: Shape, to: Tone, soft: number, own = false): this {
    this.form.stains.push({ shape, frame: this.frame, to, soft, ...(own && { bone: this.bone }) });
    return this;
  }

  /** A brush set at `at`, turned by `turn` (Euler XYZ), on the same joint. */
  placed(at: Vec3Tuple, turn: Vec3Tuple = [0, 0, 0], scale = 1): Brush {
    const place = new Mat4().compose(new Vec3(...at), new Quat().setFromEuler(new Euler(...turn)),
      new Vec3(scale, scale, scale));
    const frame = new Mat4().fromArray(this.frame).premultiply(place.invert());
    return new Brush(this.form, new Float64Array(frame.elements), this.bone, this.tone, this.grown * scale);
  }

  private part(shape: Shape, blend: number): FormPart {
    const { grown: by, form, frame, tone } = this;
    if (by !== 1 && form.wholeSize) {
      const own = frame.map((value, i) => (i % 4 < 3 ? value * by : value));
      return { shape: sized(shape, by), frame: own, blend: blend * by, bones: [[this.bone, 1]], tone };
    }
    if (by === 1 || !form.trueSize) return { shape, frame, blend, bones: [[this.bone, 1]], tone };
    return { shape: measured(shape, by), frame, blend: blend * by, bones: [[this.bone, 1]], tone };
  }
}

/** `shape`, drawn `by` times its size by its frame, with its distances as large. */
function measured(shape: Shape, by: number): Shape {
  const near = shape.near && ((x: number, y: number, z: number, reach: number): Shape | null => {
    const kept = shape.near!(x, y, z, reach);
    return kept && measured(kept, by);
  });
  return { ...shape, distance: (x, y, z) => shape.distance(x, y, z) * by, near };
}

/** `shape` made `by` times its size, its distances and its bounds with it. */
function sized(shape: Shape, by: number): Shape {
  const near = shape.near && ((x: number, y: number, z: number, reach: number): Shape | null => {
    const kept = shape.near!(x / by, y / by, z / by, reach / by);
    return kept && sized(kept, by);
  });
  return {
    distance: (x, y, z) => shape.distance(x / by, y / by, z / by) * by,
    centre: shape.centre.map((v) => v * by) as Vec3Tuple, radius: shape.radius * by, near,
  };
}

/** How a box of the body is meshed. */
export interface NetOptions {
  /** the grid's cell (m) */
  cell: number;
  /** the triangles kept, at the most */
  triangles: number;
  /** how far a kept triangle may lie from the net (m) */
  error?: number;
}

/** how far a joint's say in the skin falls off with the distance to its parts (m), and where it's none */
const SAY_FALLOFF = 0.012;
const SAY_REACH = 0.07;
/** the same between two joints of a trunk that bends far (`supple`), whose skin takes the bend over a wider band */
const SUPPLE_FALLOFF = 0.05;
const SUPPLE_REACH = 0.2;
/** the same for a part's tone */
const TONE_FALLOFF = 0.0022;
const TONE_REACH = 0.02;
/** the steps (m) out along a normal its hollow is read at, each one's share of the dark, and the darkest */
const HOLLOW_STEPS = [0.006, 0.013, 0.024, 0.042];
const HOLLOW_SHARE = [1, 0.8, 0.65, 0.5];

/** The simplifier's calls a body uses (meshoptimizer's own). */
export interface FormSimplifier {
  simplifyWithAttributes(index: Uint32Array, positions: Float32Array, stride: number, attributes: Float32Array,
    attributeStride: number, weights: number[], lock: Uint8Array | null, target: number, error: number,
    flags?: ('LockBorder' | 'ErrorAbsolute')[]): [Uint32Array, number];
}

let simplifier: FormSimplifier | null = null;
let loading: Promise<void> | null = null;

/** The simplifier, null until `readyForms` has loaded it. */
export const formSimplifier = (): FormSimplifier | null => simplifier;

/** The simplifier loaded, once: a body meshed before it is keeps every triangle of its nets. */
export function readyForms(): Promise<void> {
  loading ??= import('meshoptimizer/simplifier').then(async ({ MeshoptSimplifier }) => {
    await MeshoptSimplifier.ready;
    simplifier = MeshoptSimplifier as unknown as FormSimplifier;
  });
  return loading;
}

export class BodyForm {
  readonly bare: FormPart[] = [];
  readonly hide: FormPart[] = [];
  readonly stains: Stain[] = [];
  /** where the hide is torn away: over 0 there, about the distance to the tear's edge (m) */
  torn: (x: number, y: number, z: number) => number = () => -1;
  /** the surface's own lumps: added to the hide's distance (m) */
  lumps: (x: number, y: number, z: number) => number = () => 0;
  /** a tone's mottle at a point: what its colour is multiplied by */
  mottle: (x: number, y: number, z: number, out: Vec3) => void = (_x, _y, _z, out) => { out.set(1, 1, 1); };
  /** where a point of the surface lies on the material's maps that aren't read triplanar (its glow's) */
  mapped: (x: number, y: number, z: number) => [number, number] = () => [0, 0];
  /** the tone of the hide stretched over a bone */
  stretched: Tone = [1, 1, 1];
  /** the darkest a hollow goes */
  darkest = 0.72;
  /** edges rubbed and knocked pale: the surface by a ridge or a rim drawn towards `to`, `share` of the way at a square
   *  edge, as far in from it as `reach` (m; under half a plate's thickness). None: left as it is */
  worn: { to: Tone; reach: number; share: number } | null = null;
  /** how large it is against a man, for how far its tones and its joints' says run into each other and how deep its
   *  hollows are read */
  size = 1;
  /** what is laid at another size (a giant's hand, 2.6 times a man's) says its distances in the body's metres: in its
   *  own, lumps cut 2.6 times as deep there, and its hollows were read as dark. The first foes were tuned without it */
  trueSize = false;
  /** `trueSize`, and its bounds at that size too: with `trueSize` alone a part's holding sphere stays its own size, and
   *  a bone laid 3.6 times a man's had points no part was near */
  wholeSize = false;
  /** the trunk's joints that share a bend between them over a wide band: a stout body folded double as it falls
   *  drew its back out within a few centimetres otherwise, the marks on it smeared */
  private readonly supple = new Set<number>();
  /** each joint's neighbours on the rig: whose parts may move the skin that lies on its own */
  private kin: boolean[][] = [];

  /** `joints`: every joint a part may hang on, in the order the skin's bones are numbered. */
  constructor(private readonly root: Node, readonly joints: Node[]) {}

  /** A brush on `node`. */
  on(node: Node, tone: Tone = [1, 1, 1]): Brush {
    return new Brush(this, frameIn(node, this.root), this.boneOf(node), tone);
  }

  /** `nodes` bend into each other over a wide band of the skin. */
  bendSoftly(...nodes: Node[]): void {
    for (const node of nodes) this.supple.add(this.boneOf(node));
  }

  /** `lay` on `left`, and its mirror image on `right` (the same joint for a part that has both its sides). */
  pair(left: Node, right: Node, lay: (brush: Brush, side: 1 | -1) => void, tone: Tone = [1, 1, 1]): void {
    lay(this.on(left, tone), 1);
    const frame = frameIn(right, this.root);
    for (const at of [0, 4, 8, 12]) frame[at] = -frame[at];
    lay(new Brush(this, frame, this.boneOf(right), tone), -1);
  }

  /** One side of a limb laid by its own brush: `lay` on `node`, mirrored for the right (`side` -1). */
  sided(node: Node, side: 1 | -1, tone: Tone, lay: (brush: Brush) => void): void {
    if (side > 0) lay(this.on(node, tone));
    else this.pair(node, node, (brush, laid) => { if (laid < 0) lay(brush); }, tone);
  }

  /** The form of the parts on `nodes` alone, meshed apart from the rest: two limbs that touch at rest (a hand hanging by
   *  a thigh) run into one surface in a net that holds both, and it's drawn out between them as they part. */
  only(nodes: Node[]): BodyForm {
    const form = new BodyForm(this.root, this.joints);
    for (const bone of this.supple) form.supple.add(bone);
    const on = (part: FormPart): boolean => nodes.includes(this.joints[part.bones[0][0]]);
    form.bare.push(...this.bare.filter(on));
    form.hide.push(...this.hide.filter(on));
    form.stains.push(...this.stains.filter(({ bone }) => bone === undefined || nodes.includes(this.joints[bone])));
    const { torn, lumps, mottle, mapped, stretched, darkest, worn, size, trueSize, wholeSize } = this;
    return Object.assign(form, { torn, lumps, mottle, mapped, stretched, darkest, worn, size, trueSize, wholeSize });
  }

  private boneOf(node: Node): number {
    const bone = this.joints.indexOf(node);
    if (bone < 0) throw new Error('a part hung on a joint the body has not');
    return bone;
  }

  /** The body's surface: what is bare, and the hide over it where it isn't torn. */
  field(): Field {
    const [bare, hide] = [joined(this.bare), joined(this.hide)];
    const whole = this.fieldNear(bare, hide);
    // (a block a true distance could reach the surface from, and no more: the lumps and the flat ellipsoids, which say a
    // distance well over it, are followed from block to block. At 2.4, taken against the small square holes they left,
    // the grid was sampled ten cells either side of the skin)
    whole.farShare = 0.8;
    whole.within = (x, y, z, radius) => this.fieldNear(bare.near(x, y, z, radius), hide.near(x, y, z, radius));
    return whole;
  }

  /** The surface of the parts on `nodes` alone, for what is laid over them. */
  fieldOn(nodes: Node[]): Field {
    const on = (part: FormPart): boolean => nodes.includes(this.joints[part.bones[0][0]]);
    return this.fieldNear(joined(this.bare.filter(on)), joined(this.hide.filter(on)));
  }

  private fieldNear(bare: Joined, hide: Joined): Field {
    return (x, y, z) => {
      const over = hide(x, y, z);
      const under = bare(x, y, z);
      if (over > 0.05) return Math.min(over, under);
      return Math.min(under, smax(over + this.lumps(x, y, z), this.torn(x, y, z), 0.004));
    };
  }

  /** The body within `box`, meshed, simplified and skinned: its joints numbered as `joints`. */
  mesh(box: Box3, options: NetOptions, simplifier: FormSimplifier | null): Geometry {
    const field = this.field();
    const net = simplified(withoutHollows(surfaceNets(field, box, options.cell)), options, simplifier);
    this.kin = kinOf(this.joints);
    const count = net.positions.length / 3;
    const colours = new Float32Array(count * 3);
    const bones = new Float32Array(count * 4);
    const shares = new Float32Array(count * 4);
    const uvs = new Float32Array(count * 2);
    const local = new Map<number, Field>();
    const near = (x: number, y: number, z: number): Field => {
      const key = blockOf(x) + 512 * (blockOf(y) + 512 * blockOf(z));
      let made = local.get(key);
      const reach = BLOCK * 0.87 + HOLLOW_STEPS[HOLLOW_STEPS.length - 1] * this.size + 0.003;
      if (!made) local.set(key, made = field.within!(middleOf(x), middleOf(y), middleOf(z), reach));
      return made;
    };
    const [bare, hide] = [joined(this.bare), joined(this.hide)];
    const hidden = (x: number, y: number, z: number): boolean => (
      hide(x, y, z) + this.lumps(x, y, z) < bare(x, y, z) + 0.0004 && this.torn(x, y, z) < 0
    );
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [net.positions[i * 3], net.positions[i * 3 + 1], net.positions[i * 3 + 2]];
      const normal = _normal.fromArray(net.normals, i * 3).normalize();
      this.colourAt(x, y, z, hidden(x, y, z), _tone);
      if (this.worn) {
        const { to, reach, share } = this.worn;
        const inside = near(x, y, z)(x - normal.x * reach, y - normal.y * reach, z - normal.z * reach);
        _tone.lerp(_mottle.set(...to), clamp((1 + inside / reach) * share * 3.4, 0, share));
      }
      _tone.multiplyScalar(1 - this.darkest * hollow(near(x, y, z), x, y, z, normal, this.size));
      _tone.toArray(colours, i * 3);
      this.weightsAt(x, y, z, bones, shares, i * 4);
      uvs.set(this.mapped(x, y, z), i * 2);
    }
    const geometry = new Geometry();
    geometry.setAttribute('position', new Attribute(net.positions, 3));
    geometry.setAttribute('normal', new Attribute(net.normals, 3));
    geometry.setAttribute('color', new Attribute(colours, 3));
    geometry.setAttribute('uv', new Attribute(uvs, 2));
    geometry.setAttribute('skinIndex', new Attribute(bones, 4));
    geometry.setAttribute('skinWeight', new Attribute(shares, 4));
    geometry.setIndex(new Attribute(net.index, 1));
    return geometry;
  }

  /** The tones round a point on the surface (the hide's where it's `hidden` under it), the nearest's the most, mottled,
   *  into `out`. */
  private colourAt(x: number, y: number, z: number, hidden: boolean, out: Vec3): void {
    out.set(0, 0, 0);
    let total = 0;
    for (const part of hidden ? this.hide : this.bare) {
      if (part.cut || beyond(part, x, y, z, TONE_REACH * this.size)) continue;
      const say = Math.exp(-Math.max(0, distanceOf(part, x, y, z)) / (TONE_FALLOFF * this.size)) + 1e-9;
      out.x += part.tone[0] * say;
      out.y += part.tone[1] * say;
      out.z += part.tone[2] * say;
      total += say;
    }
    if (total > 0) out.multiplyScalar(1 / total);
    else out.set(...this.nearestTone(x, y, z));
    this.mottle(x, y, z, _mottle);
    out.multiply(_mottle);
    for (const { shape, frame, to, soft } of this.stains) {
      const inside = -distanceOf({ shape, frame, blend: 0, bones: [] }, x, y, z) / soft;
      if (inside > 0) out.lerp(_mottle.set(...to), Math.min(1, inside));
    }
  }

  /** The tone of the part nearest a point none reaches: on the swell where two run into each other. */
  private nearestTone(x: number, y: number, z: number): Tone {
    let nearest = Infinity;
    let tone: Tone = [1, 1, 1];
    for (const part of this.hide.length ? this.hide : this.bare) {
      if (part.cut) continue;
      const distance = distanceOf(part, x, y, z);
      if (distance >= nearest) continue;
      nearest = distance;
      tone = part.tone;
    }
    return tone;
  }

  /** The joints that move the point (x, y, z) of the skin, the four with most say: the nearest part's own joint and
   *  its neighbours on the rig alone, so a hand hanging by a thigh never pulls it along. */
  private weightsAt(x: number, y: number, z: number, bones: Float32Array, shares: Float32Array, at: number): void {
    const off = new Float64Array(this.joints.length).fill(Infinity);
    let owner = 0;
    let nearest = Infinity;
    for (const parts of [this.bare, this.hide]) {
      for (const part of parts) {
        const bone = part.bones[0][0];
        const reach = this.supple.has(bone) ? SUPPLE_REACH : SAY_REACH;
        if (part.cut || beyond(part, x, y, z, reach * this.size)) continue;
        const distance = distanceOf(part, x, y, z);
        if (distance < nearest) {
          nearest = distance;
          owner = bone;
        }
        off[bone] = Math.min(off[bone], distance);
      }
    }
    const say = off.map((distance, bone) => {
      const soft = this.supple.has(bone) && this.supple.has(owner);
      if (distance > (soft ? SUPPLE_REACH : SAY_REACH) * this.size) return 0;
      return Math.exp(-Math.max(0, distance) / ((soft ? SUPPLE_FALLOFF : SAY_FALLOFF) * this.size));
    });
    if (nearest === Infinity) throw new Error(`no part of the body near (${x}, ${y}, ${z})`);
    const most = [...say.keys()].filter((bone) => say[bone] > 0.02 && this.kin[owner][bone])
      .sort((a, b) => say[b] - say[a]).slice(0, 4);
    const total = most.reduce((sum, bone) => sum + say[bone], 0);
    most.forEach((bone, k) => {
      bones[at + k] = bone;
      shares[at + k] = say[bone] / total;
    });
  }
}

const _normal = new Vec3();
const _tone = new Vec3();
const _mottle = new Vec3();

/** the blocks a body's hollows are read in, each with a field of the parts near it (m) */
const BLOCK = 0.08;
const blockOf = (v: number): number => Math.floor(v / BLOCK) + 256;
const middleOf = (v: number): number => (Math.floor(v / BLOCK) + 0.5) * BLOCK;

/** How closed in the surface is at a point (0 open to 1 in a hollow). */
function hollow(field: Field, x: number, y: number, z: number, normal: Vec3, size: number): number {
  let closed = 0;
  let total = 0;
  HOLLOW_STEPS.forEach((at, i) => {
    const step = at * size;
    const open = field(x + normal.x * step, y + normal.y * step, z + normal.z * step);
    closed += HOLLOW_SHARE[i] * clamp((step - open) / step, 0, 1);
    total += HOLLOW_SHARE[i];
  });
  return Math.min(1, closed / total * 1.5);
}

/** For each joint, itself and the joints next to it on the rig (its nearest above and below that are in the body). */
function kinOf(joints: Node[]): boolean[][] {
  const above = joints.map((node) => {
    let parent = node.parent;
    while (parent && !joints.includes(parent)) parent = parent.parent;
    return parent ? joints.indexOf(parent) : -1;
  });
  return joints.map((_, a) => joints.map((__, b) => a === b || above[a] === b || above[b] === a));
}

/** what a normal turned aside counts for against a point moved, in the simplifier's error (m) */
const NORMAL_WEIGHTS = [0.012, 0.012, 0.012];

/** `net` in `options.triangles` triangles at the most, its open edges and its creases kept. */
function simplified(net: Net, options: NetOptions, simplifier: FormSimplifier | null): Net {
  if (!simplifier || net.index.length / 3 <= options.triangles) return net;
  const [fewer] = simplifier.simplifyWithAttributes(net.index, net.positions, 3, net.normals, 3, NORMAL_WEIGHTS,
    null, options.triangles * 3, options.error ?? 0.004, ['LockBorder', 'ErrorAbsolute']);
  // (a hollow that met the skin at a point is parted from it here)
  const kept = withoutHollows({ ...net, index: fewer }).index;
  const remap = new Int32Array(net.positions.length / 3).fill(-1);
  let count = 0;
  for (const vertex of kept) if (remap[vertex] < 0) remap[vertex] = count++;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  remap.forEach((to, from) => {
    if (to < 0) return;
    positions.set(net.positions.subarray(from * 3, from * 3 + 3), to * 3);
    normals.set(net.normals.subarray(from * 3, from * 3 + 3), to * 3);
  });
  return facingOut({ positions, normals, index: Uint32Array.from(kept, (vertex) => remap[vertex]) });
}
