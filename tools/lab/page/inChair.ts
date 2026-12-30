// How deep a hero goes into a chessboard's high-backed chair as he draws it out, steps round it, sits and gets up
// (tools/lab `sit` and `sitmotions`), and into the table before it. From a blind review of a clip of him sitting down:
// his whole hanging right arm went through the back's corner and its slats for a fifth of a second as he stepped round
// it, with part of his body and the mage's robe. His arms and legs are read as capsules round their bones and his
// trunk by its two solids (`bodyShape`), and all that's drawn of him but his hands by its points, his robe with it.
// The back is read as one block, as drawn: an arm between two slats is through it all the same.
import { Mat4, Mesh, Node, Vec3 } from './sceneApi.ts';
import { bodyShape, type BodyShape } from '../../../src/entities/models/anatomy';
import { BODIES } from '../../../src/entities/models/person/heroBody';
import type { Joints } from '../../../src/entities/models/rig';
import type { Model } from '../../../src/types';
import type { Seat } from '../../../src/world/seats';
import { legsOf } from './armsInLegs';
import { hangsOn } from './grownBones';
import { ellipsoidDepth } from './bodyDepth';
import { blockDepth, frontDepth, roundTopDepth, type Block, type RoundTop } from './blockDepth';

/** how deep each of him may go before it counts (m): his limbs and trunk are rounder than they're drawn, and his
 *  clothes give against what he leans on. A hem swung ahead by his stride brushes the table's edge as he steps in
 *  before it: the ranger's tunic 2.3 to 2.5 cm for a few frames, by whichever of seven ways round he came */
export const INTO_CHAIR = { limb: 0.015, trunk: 0.03, drawn: 0.02, brushes: 0.03 };
/** and what may rest on it, how deep (m): his thighs press into the cushion and his back leans on the chair's, from
 *  when he's this far down; and his hands hold its rail and its seat's edges */
const RESTS = { from: 0.6, cushion: 0.07, back: 0.055, hand: 0.035 };
/** a knob on the back's posts, as its narrowest block (m: half as wide, a cone's middle), and how deep his hand's skin
 *  or glove may go into it. Laid on the rail there, his palm had the knob through it (seen in a blind review) */
const KNOB = { half: 0.018, most: 0.01 };
/** what hangs from his hips. It hangs straight down through any seat he sits on, a stool's too (the mage's robe to the
 *  floor behind him), so against the chair's seat it's judged on his feet alone, never as he sits or gets up */
const HANGS = /hips|hem|skirt|robe/;
/** the points read along a limb's bone, and how far apart those of the chair's back read in his trunk are (m) */
const LIMB_POINTS = 9;
const BACK_APART = 0.04;
/** about this many of a mesh's points are read, one frame in so many: it's most of what a frame costs to read */
const DRAWN_POINTS = 400;
const DRAWN_EVERY = 3;
/** what stands this far over the cushion is the chair's back, and the seat's frame is this deep under it (m) */
const OVER_CUSHION = 0.05;
const SEAT_DEEP = 0.17;
/** the table's top: how far it runs past its circle on the floor, and how thick it is (m) */
const TABLE = { past: 0.005, thick: 0.05 };
/** the canary's arm in the middle of the back must read at least this deep (m) */
const CANARY_DEEP = 0.05;

/** A part of him in a part of the furniture on a frame, and how deep (m). */
export interface Into {
  part: string;
  into: string;
  depth: number;
}

/** What he may go into: the chair's back and its seat, each in the chair's own frame, and the table, in the world. */
interface Furniture {
  slide: Node;
  back: Block;
  knobs: Block[];
  seat: Block;
  table: RoundTop | null;
}

/** A limb of his in the world: the points along its bone, and its radius (m). */
interface Limb {
  part: string;
  points: Vec3[];
  radius: number;
}

const IN_KNOB = 'a knob on its back';

const _point = new Vec3();

/** The block round every one of `points`. */
function blockRound(points: readonly Vec3[]): Block {
  const min = new Vec3(Infinity, Infinity, Infinity), max = new Vec3(-Infinity, -Infinity, -Infinity);
  for (const point of points) {
    min.min(point);
    max.max(point);
  }
  return { min, max };
}

/** Every corner drawn under `root`, in the frame of `frame`. */
function cornersIn(root: Node, frame: Node): Vec3[] {
  const corners: Vec3[] = [];
  const into = new Mat4().copy(frame.matrixWorld).invert();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { position } = node.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      corners.push(new Vec3().fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).applyMatrix4(into));
    }
  });
  return corners;
}

/** The chair of `seat` and its table, as they're drawn. */
function furnitureOf(seat: Seat): Furniture {
  const slide = seat.entry!.slide!;
  slide.updateWorldMatrix(true, true);
  const cushion = blockRound(cornersIn(seat.meshes[0], slide));
  const top = cushion.max.y;
  const back = blockRound(cornersIn(slide, slide).filter(({ y }) => y > top + OVER_CUSHION));
  back.min.y = top;
  // (up to its rail, which his hand lies on: filled to the knobs on its posts, or to a crest's peak, a hand on the rail
  // beside them read as 6 to 8 cm in the back)
  back.max.y = Math.min(back.max.y, seat.entry!.rail ?? Infinity);
  // (its second circle is the table's foot: `gamesTable` in world/chessFurniture.ts)
  const foot = seat.circles[1];
  const high = foot?.h ?? 0;
  const table = foot && { x: foot.x, z: foot.z, radius: foot.r + TABLE.past, low: high - TABLE.thick, high };
  const knobs = knobsOf(seat, (back.min.z + back.max.z) / 2);
  return { slide, back, knobs, seat: { min: { ...cushion.min, y: top - SEAT_DEEP }, max: cushion.max }, table };
}

/** The knobs on the back's posts, `z` along the chair. */
function knobsOf(seat: Seat, z: number): Block[] {
  const { rail = 0, knobs } = seat.entry!;
  if (!knobs) return [];
  return [-knobs.across, knobs.across].map((x) => ({
    min: new Vec3(x - KNOB.half, rail, z - KNOB.half), max: new Vec3(x + KNOB.half, rail + knobs.high, z + KNOB.half),
  }));
}

/** His arms and legs in the world. */
function limbsOf(model: Model, shape: BodyShape): Limb[] {
  const joints = model.joints!, scale = joints.root.scale.x;
  const along = (from: Vec3, to: Vec3) => Array.from({ length: LIMB_POINTS }, (_, i) => (
    from.clone().lerp(to, i / (LIMB_POINTS - 1))));
  const arms = shape.limbs.map(({ name, a, pa, b, pb, r }) => ({
    part: `his ${name.replace(/(.*) ([LR])$/, (_, limb, side) => `${side === 'L' ? 'left' : 'right'} ${limb}`)}`,
    points: along(pa.clone().applyMatrix4(a.matrixWorld), pb.clone().applyMatrix4(b.matrixWorld)),
    radius: r * scale,
  }));
  const legs = legsOf(joints).map(({ name, from, to, radius }) => (
    { part: `his ${name}`, points: along(from, to), radius }));
  return [...arms, ...legs];
}

/** The points of `block` read in his trunk: `BACK_APART` apart over its middle. */
function pointsIn({ min, max }: Block): Vec3[] {
  const points: Vec3[] = [];
  const z = (min.z + max.z) / 2;
  for (let x = min.x; x <= max.x; x += BACK_APART) {
    for (let y = min.y; y <= max.y; y += BACK_APART) points.push(new Vec3(x, y, z));
  }
  return points;
}

/** What a mesh of his is called: its own name, or the nearest above it. */
function nameOf(node: Node, joints: Joints): string {
  const nodes = Object.entries(joints).filter(([, joint]) => joint instanceof Node);
  const named = new Map(nodes.map(([name, joint]) => [joint, name]));
  for (let at: Node | null = node; at; at = at.parent) {
    const name = at.name || named.get(at);
    if (name) return at === node ? name : `${name}'s`;
  }
  return 'his body';
}

/** Whether `node` is under one of `roots`, or is one. */
function isUnder(node: Node, roots: readonly Node[]): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (roots.includes(at)) return true;
  return false;
}

/** The points of a hand's skin (0 his left) in the world, where he's in a grown body of his own; none, he's in the
 *  rig's. */
function grownHand(joints: Joints, hand: 0 | 1): Vec3[] {
  const skin = BODIES.get(joints)?.body.skinOfHand(hand) ?? [];
  return skin.flatMap(({ bone, at }) => at.map((point) => point.clone().applyMatrix4(bone.matrixWorld)));
}

/** What of him a grown body's bone carries, as the parts are told apart here: what hangs, his thighs and hips, or
 *  nothing said. */
const GROWN: [RegExp, string][] = [[/^cell/, ' skirt'], [/^thigh/, ' thigh'], [/^(hips|pelvis|root)/, ' hips']];

/** All of him in the chair and the table now, the deepest of each part first, with what's drawn of him or not. */
function intoChair(model: Model, furniture: Furniture, shape: BodyShape, withDrawn: boolean): Into[] {
  const joints = model.joints!, { slide, back, knobs, seat, table } = furniture;
  slide.updateWorldMatrix(true, false);
  joints.root.updateMatrixWorld(true);
  const toChair = new Mat4().copy(slide.matrixWorld).invert();
  const deepest = new Map<string, Into>();
  const see = (part: string, into: string, depth: number) => {
    const key = `${part} ${into}`;
    if (depth > (deepest.get(key)?.depth ?? 0)) deepest.set(key, { part, into, depth });
  };
  const seePoint = (part: string, world: Vec3, radius: number, inBack = blockDepth) => {
    if (table) see(part, 'the table', roundTopDepth(world, table) + radius);
    _point.copy(world).applyMatrix4(toChair);
    see(part, 'the chair\'s back', inBack(_point, back) + radius);
    see(part, 'the chair\'s seat', blockDepth(_point, seat) + radius);
  };
  for (const { part, points, radius } of limbsOf(model, shape)) {
    for (const point of points) seePoint(part, point, radius);
  }
  // (his trunk is broader than the back is thick: how deep the back is in it, and half its own thickness)
  const half = (back.max.z - back.min.z) / 2;
  for (const { name, at, c, r } of shape.solids.filter((solid) => ['chest', 'belly'].includes(solid.name))) {
    const toSolid = new Mat4().copy(at.matrixWorld).invert().multiply(slide.matrixWorld);
    for (const point of pointsIn(back)) {
      const depth = ellipsoidDepth(_point.copy(point).applyMatrix4(toSolid).sub(c), r);
      if (depth > 0) see(`his ${name}`, 'the chair\'s back', depth * joints.root.scale.x + half);
    }
  }
  // (his hands hold the rail and the seat's edges, and are read as limbs; as drawn, against the knobs alone)
  const hands = [joints.handL, joints.handR];
  const inKnobs = (hand: number, world: Vec3) => {
    for (const knob of knobs) {
      see(`his ${hand ? 'right' : 'left'} hand's skin`, IN_KNOB,
        blockDepth(_point.copy(world).applyMatrix4(toChair), knob));
    }
  };
  if (withDrawn && knobs.length) {
    for (const hand of [0, 1] as const) for (const point of grownHand(joints, hand)) inKnobs(hand, point);
  }
  if (withDrawn) model.root.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const hand = hands.findIndex((each) => isUnder(node, [each]));
    if (hand >= 0 && !knobs.length) return;
    const { count } = node.geometry.attributes.position;
    const every = Math.max(1, Math.floor(count / DRAWN_POINTS));
    const world = new Vec3();
    const part = `${nameOf(node, joints)}, as drawn,`;
    for (let i = 0; i < count; i += every) {
      const on = hangsOn(node, i);
      if (/^(hand|finger)/.test(on)) continue;
      node.getVertexPosition(i, world).applyMatrix4(node.matrixWorld);
      if (hand < 0) {
        const told = on ? part.replace(',', `${GROWN.find(([bone]) => bone.test(on))?.[1] ?? ''},`) : part;
        seePoint(told, world, 0, frontDepth);
      }
      else inKnobs(hand, world);
    }
  });
  return [...deepest.values()].sort((a, b) => b.depth - a.depth);
}

/** How deep a part of him may go into a part of the furniture, `down` as far as he is (0..1). */
function mostFor({ part, into }: Into, down: number): number {
  if (into === IN_KNOB) return KNOB.most;
  if (part.endsWith('hand') && into !== 'the table') return RESTS.hand;
  const worn = part.endsWith('as drawn,');
  if (down > 0 && into === 'the chair\'s seat' && worn && HANGS.test(part)) return Infinity;
  if (down >= RESTS.from && into === 'the chair\'s seat' && /thigh|hips/.test(part)) return RESTS.cushion;
  if (down >= RESTS.from && into === 'the chair\'s back' && /hips|spine|chest|belly/.test(part)) return RESTS.back;
  if (worn) {
    return into === 'the table' && /hem|skirt|robe/.test(part) ? INTO_CHAIR.brushes : INTO_CHAIR.drawn;
  }
  return ['his chest', 'his belly'].includes(part) ? INTO_CHAIR.trunk : INTO_CHAIR.limb;
}

const cm = (metres: number): string => (metres * 100).toFixed(1);

/** The deepest a part of him went into a part of the chair and when, on how many frames it was past its most, and the
 *  deepest of those and when. */
interface Worst extends Into {
  at: string;
  frames: number;
  past: number;
  pastAt: string;
}

/** A part of him that went into a part of the furniture deeper than it may: how deep at most (m), when, and on how many
 *  frames it was too deep. */
export interface TooDeep extends Into {
  at: string;
  frames: number;
}

/** A hero followed into the chair of `seat` and out of it. */
export class InChair {
  private readonly furniture: Furniture;
  private readonly shape: BodyShape;
  private readonly worst = new Map<string, Worst>();
  private frames = 0;
  /** each frame's own line, the deepest of each part past its most (`--frames`) */
  readonly listed: string[] = [];

  constructor(private readonly model: Model, seat: Seat) {
    this.furniture = furnitureOf(seat);
    this.shape = bodyShape(model.joints!, { L: model.hands?.L.vis, R: model.hands?.R.vis });
  }

  /** This frame of him read, `down` as far as he is (0 standing, 1 sat). */
  observe(when: string, down: number): void {
    const found = intoChair(this.model, this.furniture, this.shape, this.frames++ % DRAWN_EVERY === 0);
    const past = found.filter((each) => each.depth > mostFor(each, down));
    for (const each of found) {
      const { part, into, depth } = each;
      const key = `${part} ${into}`;
      const worst = this.worst.get(key) ?? { part, into, depth: 0, at: when, frames: 0, past: 0, pastAt: when };
      this.worst.set(key, worst);
      if (depth > worst.depth) Object.assign(worst, { depth, at: when });
      if (!past.includes(each)) continue;
      worst.frames++;
      if (depth > worst.past) Object.assign(worst, { past: depth, pastAt: when });
    }
    if (!past.length) return;
    this.listed.push(`${when}: ${past.map(({ part, into, depth }) => `${part} ${cm(depth)} in ${into}`).join('; ')}`);
  }

  /** The deepest of his arms, his legs, his trunk and what's drawn of him in the chair's back, as words. */
  summary(): string {
    const groups: [string, (part: string) => boolean][] = [
      ['his arms', (part) => /arm|hand/.test(part)],
      ['his legs', (part) => /^his (left|right) (thigh|shin)/.test(part)],
      ['his trunk', (part) => /^his (chest|belly)$/.test(part)],
      ['what\'s drawn of him', (part) => part.endsWith('as drawn,')],
    ];
    const deepest = (into: string) => groups.map(([name, has]) => {
      const depths = [...this.worst.values()].filter((each) => each.into === into && has(each.part));
      return `${name} ${cm(Math.max(0, ...depths.map(({ depth }) => depth)))}`;
    }).join(', ');
    const ofKnobs = [...this.worst.values()].filter(({ into }) => into === IN_KNOB);
    const inKnobs = Math.max(0, ...ofKnobs.map(({ depth }) => depth));
    return `deepest in the chair's back (cm): ${deepest('the chair\'s back')}; `
      + `in its seat: ${deepest('the chair\'s seat')}; `
      + `in the table: ${deepest('the table')}; his hands in the knobs ${cm(inKnobs)} (${this.frames} frames read)`;
  }

  /** What went in deeper than it may, the deepest first. */
  problems(): string[] {
    return this.tooDeep().map(({ part, into, depth, at, frames }) => (
      `${part} ${cm(depth)} cm into ${into} (${at}), on ${frames} frames`));
  }

  /** What went in deeper than it may, the deepest first, each with how deep, when, and on how many frames. */
  tooDeep(): TooDeep[] {
    return [...this.worst.values()].filter(({ frames }) => frames > 0).sort((a, b) => b.past - a.past)
      .map(({ part, into, past, pastAt, frames }) => ({ part, into, depth: past, at: pastAt, frames }));
  }

  /** The canary: he's moved so his right elbow is in the middle of the chair's back, which must read his arm and what's
   *  drawn of him in it, then so his right hand's skin is in the middle of each knob, and put back. */
  caught(): boolean {
    const { back, knobs } = this.furniture;
    const elbow = this.model.joints!.elbowR.getWorldPosition(new Vec3());
    const inBack = this.movedTo(back, elbow).filter(({ into }) => into === 'the chair\'s back');
    const deepOf = (named: RegExp) => {
      const parts = inBack.filter(({ part }) => named.test(part));
      return Math.max(0, ...parts.map(({ depth }) => depth));
    };
    if (deepOf(/right (upper arm|forearm)/) < CANARY_DEEP || deepOf(/as drawn,$/) < INTO_CHAIR.drawn) return false;
    return knobs.every((knob) => this.movedTo(knob, this.rightHandSkin())
      .some(({ part, into, depth }) => part.startsWith('his right hand') && into === IN_KNOB && depth > KNOB.most));
  }

  /** A point of his right hand's skin as it's drawn, in the world. */
  private rightHandSkin(): Vec3 {
    const [grown] = grownHand(this.model.joints!, 1);
    if (grown) return grown;
    let skin: Mesh | null = null;
    this.model.joints!.handR.traverseVisible((node) => {
      if (!skin && node instanceof Mesh) skin = node;
    });
    if (!skin) throw new Error('nothing is drawn of his right hand');
    const drawn: Mesh = skin;
    return drawn.getVertexPosition(0, new Vec3()).applyMatrix4(drawn.matrixWorld);
  }

  /** What's in the chair with him moved whole so `point` of his is in the middle of `block`; he's put back. */
  private movedTo(block: Block, point: Vec3): Into[] {
    const { root } = this.model;
    const was = root.position.clone();
    const { min, max } = block;
    const middle = new Vec3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
    const by = this.furniture.slide.localToWorld(middle).sub(point);
    const at = root.getWorldPosition(new Vec3()).add(by);
    root.position.copy(root.parent ? root.parent.worldToLocal(at) : at);
    root.updateMatrixWorld(true);
    const found = intoChair(this.model, this.furniture, this.shape, true);
    root.position.copy(was);
    root.updateMatrixWorld(true);
    return found;
  }
}
