// The rubble at the sunken stair's foot floating out of the stair as the ruins wake, read as drawn for `lab
// ruinswake` (round 25, Kenneth: the rocks on the way "disappear", "very underwhelming"; round 26, his picture of
// the door with red arrows: out to the left, up-right and right, the whole door area clear, nothing floating;
// world/trials/stairRubble.ts). The cutscene's clock is held at every frame of the rubble's span and a little
// either side, and each piece is read off its drawn matrix, in the stair's frame:
// - shown at every frame (none hidden on its way: what the old rubble did, gone in a frame);
// - its turn a frame, every axis at once, under the stone's cap (`STONE_TURN.most`), and its step's change from the
//   frame before under `JOLT` of its mean step (no strobing, no kick);
// - on its way, no point of it through the stair's side or back walls under their top (`WALLS`);
// - by the span's end, every point of it out of the stair and its door (`STAIR_AREA`, below `HIGH` over the ground),
//   and resting: its foot within `REST` of what's under it (the ground, a boulder, a piece laid before it);
// - at the start, some of it in the stair (the state is read: a rubble already aside measures nothing).
// Its canary (`--canary vanish`) hides the rubble as its span begins, as before: it must be caught.
import type { Lab, Pictured } from './lab';
import { boundsOf, Mat4, Quat, Vec3, type Mesh, type Node } from './sceneApi.ts';
import { STAIR } from '../../../src/data/trials';
import { STONE_TURN } from '../../../src/world/trials/stone';
import { ASIDE_CANARY } from '../../../src/world/trials/stairRubble';
import { STAIR_BACK } from '../../../src/world/trials/stair';
import { gapUnder, solidsIn } from '../../../src/world/trials/settle';

/** the stair and its door in its frame (m): across from its middle (its side walls' outer faces), and down it from a
 *  little over its top step's edge to past its back wall and the door's passage behind it */
const STAIR_AREA = { across: STAIR.half + STAIR.wall, top: 0.4, back: STAIR_BACK - STAIR.wall - 0.6 };
/** what stands higher than this over the ground (m) is over the stair, not in it: none should rest there */
const HIGH = 2.4;
/** the stair's walls in its frame (m): their top over the ground at the most (the parapet's courses) */
const WALLS = { top: 1.26 };
/** how far a resting piece's foot may stand over what's under it (m: a stone's worn underside) */
const REST = 0.035;
/** how much a piece's step may change from one frame to the next, against its mean step over its flight */
const JOLT = 0.25;
/** how far into a wall a piece's point may be (m: its worn surface's grain) */
const GRAIN = 0.01;
/** a step a frame (m) under which a piece is taken as still */
const STILL = 0.001;
/** a frame of the cutscene's clock (s), and how far before and after the span it's read */
const FRAME = 1 / 60;
const MARGIN = 0.2;

/** A piece's worst against the stair and its walls (m), from its points as drawn. */
interface Reach { inStair: number; inWall: number }

/** What the flight read. */
export interface FlightRead {
  lines: string[];
  faults: string[];
  /** whether any piece was hidden on its way (the canary's fault) */
  hidden: boolean;
}

/** Whether `node` and everything over it is shown. */
function shown(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** How far a point (the stair's frame) stands inside a box of it, along its nearest way out (m; 0 outside). */
function depthIn(v: Vec3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): number {
  return Math.max(0, Math.min(v.x - x0, x1 - v.x, v.y - y0, y1 - v.y, v.z - z0, z1 - v.z));
}

/** A piece's points as drawn, in the stair's frame (`toStair`: the world into it): how far into the stair's area and
 *  into its walls (its side walls and its back wall, under their top). */
function reachOf(mesh: Mesh, toStair: Mat4): Reach {
  const p = mesh.geometry.attributes.position, into = new Mat4().multiplyMatrices(toStair, mesh.matrixWorld);
  const v = new Vec3(), reach: Reach = { inStair: 0, inWall: 0 };
  const { across, top, back } = STAIR_AREA, half = STAIR.half, bottom = -STAIR.steps * STAIR.rise - 1;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(into);
    reach.inStair = Math.max(reach.inStair, depthIn(v, -across, across, bottom, HIGH, back, top));
    const sides = Math.max(depthIn(v, -across, -half, bottom, WALLS.top, back, top),
      depthIn(v, half, across, bottom, WALLS.top, back, top));
    const backWall = depthIn(v, -across, across, bottom, WALLS.top, STAIR_BACK - STAIR.wall, STAIR_BACK);
    reach.inWall = Math.max(reach.inWall, sides, backWall);
  }
  return reach;
}

/** The stair's frame from the world. */
const stairFrame = (stairNode: Node): Mat4 => new Mat4().copy(stairNode.matrixWorld).invert();

/** Whether any piece of the rubble stands in the stair or its door now, as drawn (`lab ruinswake`'s states). */
export function rubbleInWay(rubble: Node, stairNode: Node): boolean {
  const toStair = stairFrame(stairNode);
  return (rubble.children as Mesh[]).some((mesh) => shown(mesh) && reachOf(mesh, toStair).inStair > 0);
}

/** The top of the scene `node` stands in. */
function rootOf(node: Node): Node {
  let at = node;
  while (at.parent) at = at.parent;
  return at;
}

/** How far `mesh`'s foot stands over what's under it in `place` (m; null over nothing). */
function restingGap(mesh: Mesh, place: Node): number | null {
  const area = boundsOf(mesh);
  area.min.y -= 2;
  return gapUnder(mesh, solidsIn(place, area, new Set<Node>([mesh])));
}

/** One piece followed over the frames. */
interface Followed { mesh: Mesh; at: Vec3 | null; turn: Quat | null; step: number | null; steps: number[];
  jolts: number[]; joltAt: number; fastest: number; fastestAt: number; walled: number; walledAt: number }

/**
 * The rubble's span read frame by frame by the cutscene's own clock (`hold(t)`), `span` its start and end on the
 * song (s), pictured at `pictureAt` as the cutscene's camera shows it.
 */
export async function rubbleFlight(lab: Lab, hold: (t: number) => void, rubble: Node, stairNode: Node,
  span: readonly [number, number], pictureAt: readonly number[], moments: Pictured[]): Promise<FlightRead> {
  const lines: string[] = [], faults: string[] = [];
  const followed: Followed[] = (rubble.children as Mesh[]).map((mesh) => ({
    mesh, at: null, turn: null, step: null, steps: [], jolts: [], joltAt: 0, fastest: 0, fastestAt: 0,
    walled: 0, walledAt: 0,
  }));
  hold(span[0] - MARGIN);
  await lab.step(4);
  const toStair = stairFrame(stairNode);
  const before = followed.filter(({ mesh }) => shown(mesh) && reachOf(mesh, toStair).inStair > 0).length;
  let hiddenFrames = 0, firstHidden = '';
  const pictures = [...pictureAt];
  for (let t = span[0] - MARGIN; t <= span[1] + MARGIN; t += FRAME) {
    hold(t);
    await lab.step(1);
    if (pictures.length && t >= pictures[0]) {
      const at = pictures.shift() as number;
      moments.push(await lab.screen(`ruinswake-rubble-${at.toFixed(1)}`,
        [`${at.toFixed(1)} s: the rubble floating out of the stair, as the cutscene's camera shows it`]));
      hold(t);
      await lab.step(1);
    }
    for (const piece of followed) readFrame(piece, t, toStair, () => {
      hiddenFrames++;
      firstHidden ||= `${piece.mesh.name || 'a piece'} at ${t.toFixed(2)} s`;
    });
  }
  const place = rootOf(stairNode);
  const end = followed.map(({ mesh }) => reachOf(mesh, toStair));
  const gaps = followed.map(({ mesh }) => restingGap(mesh, place));
  const floating = gaps.filter((gap) => gap === null || gap > REST).length;
  const highest = Math.max(...gaps.map((gap) => (gap === null ? Infinity : gap)));
  const inStair = Math.max(...end.map((reach) => reach.inStair));
  const fastest = followed.reduce((p, q) => (q.fastest > p.fastest ? q : p));
  const jolter = followed.reduce((p, q) => (jolted(q) > jolted(p) ? q : p)), jolt = jolted(jolter);
  const waller = followed.reduce((p, q) => (q.walled > p.walled ? q : p));
  const cm = (m: number): string => (Number.isFinite(m) ? (m * 100).toFixed(1) : 'no ground');
  lines.push(`the rubble floating out of the stair, ${followed.length} pieces, ${span[0]} to ${span[1]} s: ${before} `
    + `in the stair before it; hidden on the way in ${hiddenFrames} piece-frames`
    + `${firstHidden ? ` (first ${firstHidden})` : ''}`);
  lines.push(`  turning at most ${fastest.fastest.toFixed(2)} rad a second (at ${fastest.fastestAt.toFixed(2)} s; `
    + `the cap ${STONE_TURN.most.toFixed(2)}), its steps jolting at most ${Math.round(jolt * 100)}% of their mean `
    + `(at ${jolter.joltAt.toFixed(2)} s); through the stair's walls on the way ${cm(waller.walled)} cm at most`
    + `${waller.walled > 0 ? ` (at ${waller.walledAt.toFixed(2)} s)` : ''}`);
  lines.push(`  by its end: ${end.filter((reach) => reach.inStair > 0).length} in the stair or its door `
    + `(${cm(inStair)} cm at most); ${floating} not resting (its foot ${cm(highest)} cm over what's under it at `
    + `most, ${cm(REST)} allowed)`);
  if (!before) faults.push('no piece of the rubble lay in the stair before it floated out: nothing measured');
  if (hiddenFrames) faults.push(`pieces of the rubble hidden on their way out (${firstHidden}): they vanish`);
  if (fastest.fastest > STONE_TURN.most + 0.05) {
    faults.push(`a piece turns ${fastest.fastest.toFixed(2)} rad a second, over the cap`);
  }
  if (jolt > JOLT) faults.push(`a piece's steps jolt ${Math.round(jolt * 100)}% of their mean`);
  if (waller.walled > GRAIN) {
    faults.push(`a piece flies ${cm(waller.walled)} cm through the stair's walls at ${waller.walledAt.toFixed(2)} s`);
  }
  if (inStair > 0) faults.push(`the rubble still stands ${cm(inStair)} cm into the stair or its door`);
  if (floating) faults.push(`${floating} pieces of the rubble rest in the air (up to ${cm(highest)} cm)`);
  return { lines, faults, hidden: hiddenFrames > 0 };
}

/** A piece read in the frame at `t`: its turn and step since the last and how far through a wall it is, or
 *  `onHidden` where it isn't shown. */
function readFrame(piece: Followed, t: number, toStair: Mat4, onHidden: () => void): void {
  if (!shown(piece.mesh)) {
    onHidden();
    piece.at = piece.turn = null;
    piece.step = null;
    return;
  }
  const walled = reachOf(piece.mesh, toStair).inWall;
  if (walled > piece.walled) {
    piece.walled = walled;
    piece.walledAt = t;
  }
  const at = new Vec3(), turn = new Quat(), size = new Vec3();
  piece.mesh.matrixWorld.decompose(at, turn, size);
  if (piece.at && piece.turn) {
    const rate = piece.turn.angleTo(turn) / FRAME, step = piece.at.distanceTo(at);
    if (rate > piece.fastest) {
      piece.fastest = rate;
      piece.fastestAt = t;
    }
    if (piece.step !== null && piece.step > STILL && step > STILL) {
      const change = Math.abs(step - piece.step);
      if (change > Math.max(0, ...piece.jolts)) piece.joltAt = t;
      piece.jolts.push(change);
    }
    if (step > STILL) piece.steps.push(step);
    piece.step = step;
  }
  piece.at = at;
  piece.turn = turn;
}

/** A piece's worst change of step from a frame to the next, against its mean step while it moved. */
function jolted(piece: Followed): number {
  if (piece.steps.length < 4) return 0;
  const mean = piece.steps.reduce((sum, step) => sum + step, 0) / piece.steps.length;
  return Math.max(0, ...piece.jolts) / mean;
}

/** The canary's fault planted and taken away: the rubble hidden as it was (`ASIDE_CANARY.vanish`). */
export function plantVanish(on: boolean): void {
  ASIDE_CANARY.vanish = on;
}
