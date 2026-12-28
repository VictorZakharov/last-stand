// The keep's ceilings: over the great hall six oak trusses, each on a corbel at either wall, its braces pierced and its
// tie carved, with purlins between them under the boards; over the rooms their joists on the walls' plates (panelling.ts).
import { HALL, INSIDE } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, Path } from '../../engine/api/index.ts';
import { newOutline, quatrefoil, sawnOut } from './eased';
import { board, boss, fine, framed, frieze, turned } from './joinery';
import { add, block } from './kit';
import type { CastleMats } from './mats';
import { headBoards } from './roomCeilings';
import { corbel } from './stonework';

/** the trusses (z), a wall post's foot under the ceiling and its size, and a brace's reach along its tie (m) */
const TRUSSES = [-10, -6, -2, 2, 6, 10];
const POST = { low: 1.5, wide: 0.24, deep: 0.2 };
const TIE = { high: 0.34, thick: 0.26 };
const BRACE = { reach: 1.7, thick: 0.13 };

/** the rooms' joists, over them and under the upper ones (z): a window at ±3.4 or ±8.6 has one either side of it, none over it */
export const JOISTS = [-6.5, -5.5, -4.5, -3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map((k) => k * 1.733);

/** A brace from its post's foot up to its tie (its frame: the post's face at x = 0, the hall to +x, the tie's foot at
 *  y = 0), an arch under it and a quatrefoil through it. */
function brace(node: Node, mats: CastleMats): void {
  const drop = POST.low - TIE.high;
  const outline = newOutline();
  outline.moveTo(0, -drop);
  outline.lineTo(0.13, -drop);
  outline.quadraticCurveTo(0.2, -0.17, BRACE.reach, -0.09);
  outline.lineTo(BRACE.reach, 0);
  outline.lineTo(0, 0);
  outline.lineTo(0, -drop);
  outline.holes.push(quatrefoil(0.3, -0.29, 0.15) as InstanceType<typeof Path>);
  add(node, sawnOut(outline, BRACE.thick, 7), mats.timber);
}

/** One truss across the hall at z. */
function truss(node: Node, mats: CastleMats, z: number): void {
  const frame = framed(node, 0, HALL.high, z);
  const span = HALL.half * 2 - 0.004;
  board(frame, span, TIE.high, TIE.thick, 0, -TIE.high - 0.02, 0, mats.timber);
  for (const turn of [0, Math.PI]) {
    frieze(frame, mats, 'vine', span - (POST.deep + BRACE.reach) * 2, 0.16, 0, -TIE.high / 2 - 0.02, (turn ? -1 : 1) * TIE.thick / 2, { turn });
  }
  for (const side of [-1, 1]) {
    board(frame, POST.deep, POST.low - TIE.high - 0.02, POST.wide, side * (HALL.half - POST.deep / 2), -POST.low, 0, mats.timber);
    const braced = framed(frame, side * (HALL.half - POST.deep), -TIE.high - 0.02, 0, side > 0 ? Math.PI : 0);
    brace(braced, mats);
    corbel(framed(frame, side * HALL.half, -POST.low, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2), mats, 0, 0, 0.23, 0.46);
  }
  // (a gilt pendant under its middle, and a star where each brace meets it)
  const drop = turned(frame, 'finial', 0.09, 0.26, 0, -TIE.high - 0.02, 0, mats.gold, 10);
  drop.rotation.x = Math.PI;
  for (const x of [-1, 1]) {
    for (const turn of [0, Math.PI]) {
      const at = x * (HALL.half - POST.deep - BRACE.reach - 0.02);
      boss(frame, mats, 'rosette', 0.15, at, -TIE.high / 2 - 0.02, (turn ? -1 : 1) * (TIE.thick / 2 + 0.004), { turn });
    }
  }
}

/** The ceilings built under `group`. */
export function* ceilings(group: Node, mats: CastleMats): Generator<void, Node> {
  const ceiling = new Node();
  ceiling.name = 'keep ceiling';
  group.add(ceiling);
  const { x: halfX, z: halfZ } = INSIDE;
  block(ceiling, HALL.half * 2 + 1, 0.12, halfZ * 2 + 1, 0, HALL.high, 0, mats.ceiling).castShadow = false;
  for (const z of TRUSSES) {
    truss(ceiling, mats, z);
    yield;
  }
  // (the purlins, a length from truss to truss, and the common joists over them)
  const ends = [-halfZ, ...TRUSSES, halfZ];
  for (const x of [-4, -2, 0, 2, 4]) {
    for (let k = 0; k + 1 < ends.length; k++) {
      const [from, to] = [ends[k] + (k ? TIE.thick / 2 : 0), ends[k + 1] - (k + 2 < ends.length ? TIE.thick / 2 : 0)];
      fine(board(ceiling, x ? 0.14 : 0.2, x ? 0.16 : 0.22, to - from, x, HALL.high - (x ? 0.16 : 0.22), (from + to) / 2, mats.timber));
    }
  }
  const wide = halfX - HALL.half;
  yield;
  for (const side of [-1, 1]) {
    const x = side * (HALL.half + wide / 2);
    block(ceiling, wide, 0.12, halfZ * 2 + 1, x + side * 0.5, HALL.high, 0, mats.ceiling).castShadow = false;
    for (const z of JOISTS) board(ceiling, wide - 0.04, 0.22, 0.18, x, HALL.high - 0.22, z, mats.beams);
  }
  yield;
  for (const room of Object.values(KEEP_ROOMS)) if (room.up) headBoards(ceiling, mats, room, HALL.high);
  return ceiling;
}
