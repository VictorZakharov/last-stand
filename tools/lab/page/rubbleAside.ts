// The rubble at the sunken stair's foot floating aside as the ruins wake, read as drawn for `lab ruinswake` (round
// 25, Kenneth: the rocks on the way "disappear", "very underwhelming"; world/trials/stairRubble.ts). The cutscene's
// clock is held at every frame of the rubble's span and a little either side, and each piece is read off its drawn
// matrix, in the stair's frame:
// - shown at every frame (none hidden on its way: what the old rubble did, gone in a frame);
// - its turn a frame, every axis at once, under the stone's cap (`STONE_TURN.most`), and its step's change from the
//   frame before under `JOLT` of its mean step (no strobing, no kick);
// - by the span's end, every point of it out of the way down the middle (`ASIDE.way`) below a man's head over the
//   floor, none past the side walls' faces or the back wall's, none under the floor under it;
// - at the start, some of it in the way (the state is read: a rubble already aside measures nothing).
// Its canary (`--canary vanish`) hides the rubble as its span begins, as before: it must be caught.
import type { Lab, Pictured } from './lab';
import { Mat4, Quat, Vec3, type Mesh, type Node } from './sceneApi.ts';
import { STAIR } from '../../../src/data/trials';
import { STONE_TURN } from '../../../src/world/trials/stone';
import { ASIDE, ASIDE_CANARY, floorAt } from '../../../src/world/trials/stairRubble';
import { STAIR_BACK } from '../../../src/world/trials/stair';

/** a man's head over the floor (m): what stands higher over the way is over him, not in it */
const HEAD = 2.1;
/** how much a piece's step may change from one frame to the next, against its mean step over its flight */
const JOLT = 0.25;
/** how far into a wall or the floor a piece's point may be (m: its worn surface's grain) */
const GRAIN = 0.01;
/** a step a frame (m) under which a piece is taken as still (its bob hanging is half a millimetre) */
const STILL = 0.001;
/** a frame of the cutscene's clock (s), and how far before and after the span it's read */
const FRAME = 1 / 60;
const MARGIN = 0.2;

/** A piece's worst against the way, the walls and the floor (m), from its points as drawn. */
interface Reach { inWay: number; inWall: number; underFloor: number }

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

/** A piece's points as drawn, in the stair's frame (`toStair`: the world into it). */
function reachOf(mesh: Mesh, toStair: Mat4): Reach {
  const p = mesh.geometry.attributes.position, into = new Mat4().multiplyMatrices(toStair, mesh.matrixWorld);
  const v = new Vec3(), reach: Reach = { inWay: 0, inWall: 0, underFloor: 0 };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(into);
    const floor = floorAt(v.z);
    if (Math.abs(v.x) < ASIDE.way && v.y < floor + HEAD) reach.inWay = Math.max(reach.inWay, ASIDE.way - Math.abs(v.x));
    reach.inWall = Math.max(reach.inWall, Math.abs(v.x) - STAIR.half, STAIR_BACK - v.z);
    reach.underFloor = Math.max(reach.underFloor, floor - v.y);
  }
  return reach;
}

/** The stair's frame from the world. */
const stairFrame = (stairNode: Node): Mat4 => new Mat4().copy(stairNode.matrixWorld).invert();

/** Whether any piece of the rubble stands in the way now, as drawn (`lab ruinswake`'s states). */
export function rubbleInWay(rubble: Node, stairNode: Node): boolean {
  const toStair = stairFrame(stairNode);
  return (rubble.children as Mesh[]).some((mesh) => shown(mesh) && reachOf(mesh, toStair).inWay > 0);
}

/** One piece followed over the frames. */
interface Followed { mesh: Mesh; at: Vec3 | null; turn: Quat | null; step: number | null; steps: number[];
  jolts: number[]; joltAt: number; fastest: number; fastestAt: number }

/**
 * The rubble's span read frame by frame by the cutscene's own clock (`hold(t)`), `span` its start and end on the
 * song (s), pictured at `pictureAt` as the cutscene's camera shows it.
 */
export async function rubbleFlight(lab: Lab, hold: (t: number) => void, rubble: Node, stairNode: Node,
  span: readonly [number, number], pictureAt: readonly number[], moments: Pictured[]): Promise<FlightRead> {
  const lines: string[] = [], faults: string[] = [];
  const followed: Followed[] = (rubble.children as Mesh[]).map((mesh) => ({
    mesh, at: null, turn: null, step: null, steps: [], jolts: [], joltAt: 0, fastest: 0, fastestAt: 0,
  }));
  hold(span[0] - MARGIN);
  await lab.step(4);
  const toStair = stairFrame(stairNode);
  const before = followed.filter(({ mesh }) => shown(mesh) && reachOf(mesh, toStair).inWay > 0).length;
  let hiddenFrames = 0, firstHidden = '';
  const pictures = [...pictureAt];
  for (let t = span[0] - MARGIN; t <= span[1] + MARGIN; t += FRAME) {
    hold(t);
    await lab.step(1);
    if (pictures.length && t >= pictures[0]) {
      const at = pictures.shift() as number;
      moments.push(await lab.screen(`ruinswake-rubble-${at.toFixed(1)}`,
        [`${at.toFixed(1)} s: the rubble floating aside, as the cutscene's camera shows it`]));
      hold(t);
      await lab.step(1);
    }
    for (const piece of followed) readFrame(piece, t, () => {
      hiddenFrames++;
      firstHidden ||= `${piece.mesh.name || 'a piece'} at ${t.toFixed(2)} s`;
    });
  }
  const end = followed.map(({ mesh }) => reachOf(mesh, toStair));
  const worst = (key: keyof Reach): number => Math.max(...end.map((reach) => reach[key]));
  const fastest = followed.reduce((p, q) => (q.fastest > p.fastest ? q : p));
  const jolter = followed.reduce((p, q) => (jolted(q) > jolted(p) ? q : p)), jolt = jolted(jolter);
  const cm = (m: number): string => (m * 100).toFixed(1);
  lines.push(`the rubble floating aside, ${followed.length} pieces, ${span[0]} to ${span[1]} s: ${before} in the way `
    + `before it; hidden on the way in ${hiddenFrames} piece-frames${firstHidden ? ` (first ${firstHidden})` : ''}`);
  lines.push(`  turning at most ${fastest.fastest.toFixed(2)} rad a second (at ${fastest.fastestAt.toFixed(2)} s; `
    + `the cap ${STONE_TURN.most.toFixed(2)}), its steps jolting at most ${Math.round(jolt * 100)}% of their mean `
    + `(at ${jolter.joltAt.toFixed(2)} s)`);
  lines.push(`  by its end: ${end.filter((reach) => reach.inWay > 0).length} in the way (${cm(worst('inWay'))} cm at `
    + `most, the way ${ASIDE.way * 2} m wide), into a wall ${cm(worst('inWall'))} cm, under the floor `
    + `${cm(worst('underFloor'))} cm at most`);
  if (!before) faults.push('no piece of the rubble lay in the way before it floated aside: nothing measured');
  if (hiddenFrames) faults.push(`pieces of the rubble hidden on their way aside (${firstHidden}): they vanish`);
  if (fastest.fastest > STONE_TURN.most + 0.05) {
    faults.push(`a piece turns ${fastest.fastest.toFixed(2)} rad a second, over the cap`);
  }
  if (jolt > JOLT) faults.push(`a piece's steps jolt ${Math.round(jolt * 100)}% of their mean`);
  if (worst('inWay') > 0) faults.push(`the rubble still stands ${cm(worst('inWay'))} cm into the way`);
  if (worst('inWall') > GRAIN) faults.push(`a piece stands ${cm(worst('inWall'))} cm into a wall`);
  if (worst('underFloor') > GRAIN * 3) faults.push(`a piece sinks ${cm(worst('underFloor'))} cm under the floor`);
  return { lines, faults, hidden: hiddenFrames > 0 };
}

/** A piece read in the frame at `t`: its turn and step since the last, or `onHidden` where it isn't shown. */
function readFrame(piece: Followed, t: number, onHidden: () => void): void {
  if (!shown(piece.mesh)) {
    onHidden();
    piece.at = piece.turn = null;
    piece.step = null;
    return;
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
