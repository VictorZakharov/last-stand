// The keep's inner walls over the shoulder: the one between the camera and him fades away over its lowest courses, with all
// that hangs on it, and so does a tall piece against a wall (a dresser, a bookcase) where the line to him meets it. The rooms behind others are 4.5 m across, less than the camera stands off him, so it's through a wall
// at most turns; stopped by them, it would come in close behind him at each (from the owner, of the cottages: "camera should be
// see through, not zoom/in constantly.. its annoying"). A turret's arch across a corner goes the same way: he comes out of a stair
// with his back to it, the camera in the arch, and its stones hung in the air before him.
import { DOORWAY } from '../../data/castleKeep';
import type { FloorPlan, InnerWall } from '../../data/castlePlans';
import { archOf, CUT } from '../../data/castleStairs';
import { boundsOf, Node, Vec3, type Box3 } from '../../engine/api/index.ts';
import type { InnerNodes } from './innerWalls';
import type { CornerNode, Side } from './outerWalls';
import type { Gathered } from './roomed';
import { fading } from './stairFade';

/** how long a wall takes to go or come back (s) */
const FADE = 0.25;
/** how near a wall's face the eye comes before it goes, with what hangs on it (m), and how far past a wall's end counts */
const NEAR = 0.15, PAST_END = 0.3;
/** how clear of a doorway's jamb the line to him comes in (m) */
const JAMB = 0.12;
/** how far the eye goes in a frame when it's put somewhere else, the walls with it at once (m) */
const JUMP = 1;

/** the heights of him a tall piece may hide, how near him the line to them ends, and how near it a piece counts (m) */
const LOOKED_AT = [1.3, 1.7], SHORT = 0.4, BESIDE = 0.12;

/** What goes and comes back: how much of it's there, and whether it's going. */
interface Fades { name: string; node: Node; fade(share: number): void; share: number; goes: boolean }
interface Cut<Id> extends Fades { wall: InnerWall; rooms: readonly Id[] }
interface Tall extends Fades { box: Box3 }
interface Arch extends Fades { of: CornerNode }
type Spot = Readonly<{ x: number; y: number; z: number }>;

let held = false;
/** For a harness: the walls left whole whatever stands behind them (`lab castlecamera --keep --canary`). */
export function holdInnerWalls(on: boolean): void { held = on; }

/** Whether `wall` stands between the eye and him, a jamb of the doorway he's in too. */
function isBetween({ along, at, from, to, thick, doors }: InnerWall, eye: Spot, him: Spot): boolean {
  const [eyeOff, himOff, eyeAlong, himAlong] = along === 'x' ? [eye.z - at, him.z - at, eye.x, him.x] : [eye.x - at, him.x - at, eye.z, him.z];
  const face = thick / 2;
  if (Math.abs(himOff) < face) {
    // (in its thickness: seen past the jamb where the line comes in by the opening)
    const off = Math.abs(eyeOff);
    const comesIn = off > face + NEAR ? himAlong + ((eyeAlong - himAlong) * (face - himOff * Math.sign(eyeOff))) / (off - himOff * Math.sign(eyeOff)) : Infinity;
    return !doors.some((door) => Math.abs(comesIn - door) < DOORWAY.half - JAMB) && himAlong > from && himAlong < to;
  }
  const side = himOff < 0 ? -1 : 1;
  if (eyeOff * side > face + NEAR) return false;
  const crossed = eyeOff * side >= 0 ? eyeAlong : eyeAlong + ((himAlong - eyeAlong) * eyeOff) / (eyeOff - himOff);
  return crossed > from - PAST_END && crossed < to + PAST_END;
}

/** Whether the arch across a corner stands between the eye and him, out in the room before it. */
function isPastArch({ corner }: CornerNode, eye: Spot, him: Spot): boolean {
  const { x, z, turn } = archOf(corner);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const [eyeOut, himOut] = [eye, him].map((one) => (one.x - x) * sin + (one.z - z) * cos);
  if (eyeOut > NEAR || himOut < 0) return false;
  const [eyeAside, himAside] = [eye, him].map((one) => (one.x - x) * cos - (one.z - z) * sin);
  const crossed = eyeOut >= 0 ? eyeAside : eyeAside + ((himAside - eyeAside) * eyeOut) / (eyeOut - himOut);
  return Math.abs(crossed) < CUT / Math.SQRT2 + PAST_END;
}

const AXES = ['x', 'y', 'z'] as const;
/** Whether the line from the eye to `high` up him meets `box` short of him. */
function meets({ min, max }: Box3, eye: Spot, him: Spot, high: number): boolean {
  const to = { x: him.x, y: him.y + high, z: him.z };
  let [enters, leaves] = [0, 1 - SHORT / Math.max(SHORT, Math.hypot(to.x - eye.x, to.y - eye.y, to.z - eye.z))];
  for (const axis of AXES) {
    const [from, way, low, top] = [eye[axis], to[axis] - eye[axis], min[axis] - BESIDE, max[axis] + BESIDE];
    if (Math.abs(way) < 1e-6) {
      if (from < low || from > top) return false;
      continue;
    }
    const [one, other] = [(low - from) / way, (top - from) / way];
    enters = Math.max(enters, Math.min(one, other));
    leaves = Math.min(leaves, Math.max(one, other));
  }
  return enters < leaves;
}

/** Whether `box` hides him, and isn't what he's in (a bed under its canopy). */
function hides(box: Box3, eye: Spot, him: Spot): boolean {
  const isIn = him.x > box.min.x && him.x < box.max.x && him.z > box.min.z && him.z < box.max.z;
  return !isIn && LOOKED_AT.some((high) => meets(box, eye, him, high));
}

/** What hangs between the rooms put under a node for each wall it's on: they were built on one for each floor. */
function* splitBetween(plan: FloorPlan, all: Node, up: boolean): Generator<void, Map<InnerWall, Node>> {
  const nodes = new Map(plan.walls.filter((wall) => wall.up === up && wall.node === 'between').map((wall) => {
    const node = new Node();
    node.name = plan.nameOf(wall);
    node.userData.mergeApart = true;
    return [wall, node] as const;
  }));
  // Each piece and its children need their original world matrices only until
  // they change parent. Keep the order, but don't visit both storeys in a tick.
  all.updateWorldMatrix(false, false);
  const middle = new Vec3();
  let count = 0;
  for (const piece of [...all.children]) {
    piece.updateMatrixWorld(true);
    const box = boundsOf(piece);
    if (box.isEmpty()) piece.getWorldPosition(middle);
    else box.getCenter(middle);
    let nearest: Node | null = null;
    let least = 1;
    for (const [{ along, at, from, to }, node] of nodes) {
      const [off, on] = along === 'x' ? [middle.z - at, middle.x] : [middle.x - at, middle.z];
      const away = Math.abs(off) + Math.max(0, from - on, on - to);
      if (away < least) [least, nearest] = [away, node];
    }
    if (!nearest) throw new Error(`the keep: ${piece.name || 'a piece'} hangs on no wall between its rooms`);
    nearest.add(piece);
    if (++count % 12 === 0) yield;
  }
  delete all.userData.mergeApart;
  for (const node of nodes.values()) all.add(node);
  return nodes;
}

/** The inner walls as they go and come back. Made once all that hangs on them is hung. */
export class InnerCut<Id extends string> {
  private readonly cuts: Cut<Id>[];
  private readonly tall: Tall[];
  private readonly arches: Arch[];
  private readonly all: Fades[];
  private readonly last = new Vec3(Infinity, 0, 0);

  /** `nodes`: what's over the inner walls' lowest courses, and over those of the upper floor where there's one */
  static *build<Id extends string>(plan: FloorPlan<Id>, nodes: readonly InnerNodes[],
    tall: readonly Gathered<Id>[], corners: readonly CornerNode[]): Generator<void, InnerCut<Id>> {
    const between = new Map<InnerWall, Node>();
    for (const [nth, floor] of nodes.entries()) {
      const pieces = yield* splitBetween(plan, floor.between, nth > 0);
      for (const [wall, node] of pieces) between.set(wall, node);
      yield;
    }
    return new InnerCut(plan, nodes, tall, corners, between);
  }

  private constructor(plan: FloorPlan<Id>, nodes: readonly InnerNodes[], tall: readonly Gathered<Id>[],
    corners: readonly CornerNode[], between: ReadonlyMap<InnerWall, Node>) {
    this.cuts = plan.walls.map((wall) => {
      const node = wall.node === 'between' ? between.get(wall)! : nodes[wall.up ? 1 : 0][wall.node];
      return { wall, name: plan.nameOf(wall), rooms: plan.roomsBy(wall), node, fade: fading([node]), share: 1, goes: false };
    });
    this.tall = tall.map(({ node, pieces: [box] }) => ({ name: node.name, box, node, fade: fading([node]), share: 1, goes: false }));
    this.arches = corners.map((of) => ({ of, name: `keep ${of.corner} turret`, node: of.node, fade: fading([of.node, of.stump]), share: 1, goes: false }));
    this.all = [...this.cuts, ...this.tall, ...this.arches];
  }

  /** The walls and arches between the eye and him, on his floor, and the tall pieces that hide him told to go, and the rest to come back. */
  look(eye: Spot, him: Spot, up: boolean): void {
    for (const cut of this.cuts) cut.goes = !held && cut.wall.up === up && isBetween(cut.wall, eye, him);
    for (const one of this.tall) one.goes = !held && hides(one.box, eye, him);
    for (const one of this.arches) one.goes = !held && one.of.up === up && isPastArch(one.of, eye, him);
    if (this.last.distanceTo(eye as Vec3) > JUMP) this.step(FADE);
    this.last.copy(eye as Vec3);
  }

  /** The walls faded on by `dt`. */
  step(dt: number): void {
    for (const one of this.all) one.share = one.goes ? Math.max(0, one.share - dt / FADE) : Math.min(1, one.share + dt / FADE);
  }

  /** Each wall shown as far as it's there, on a floor whose walls are shown at all (`below`, `above`), and each arch whose two
   *  outer walls are (`sides`). */
  show(below: boolean, above: boolean, sides: Readonly<Record<Side, boolean>>): void {
    for (const { wall, node, fade, share } of this.cuts) {
      node.visible = (wall.up ? above : below) && share > 0;
      fade(share);
    }
    for (const { node, fade, share } of this.tall) {
      node.visible = share > 0;
      fade(share);
    }
    for (const { of, fade, share } of this.arches) {
      of.node.visible = share > 0 && of.sides.every((side) => sides[side]);
      of.stump.visible = share > 0;
      fade(share);
    }
  }

  /** Every wall back at once. */
  whole(): void {
    for (const one of this.all) {
      one.goes = false;
      one.share = 1;
      one.fade(1);
    }
  }

  /** Every wall whole while `draw` runs, and as far gone as each was after it. */
  held(draw: () => void): void {
    const were = this.all.map(({ share }) => share);
    for (const one of this.all) one.share = 1;
    try { draw(); } finally { this.all.forEach((one, nth) => { one.share = were[nth]; }); }
  }

  /** The rooms seen into through a wall that's gone, or going. */
  opened(): Id[] {
    return this.cuts.flatMap(({ share, rooms }) => (share < 1 ? rooms : []));
  }

  /** The walls that are gone, by name. */
  now(): string[] {
    return [...this.cuts, ...this.arches].filter(({ share }) => share === 0).map(({ name }) => name);
  }
}
