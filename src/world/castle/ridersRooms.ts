// The riders' two rooms on the first floor (data/castleRooms.ts): their own room off the gallery, where the nine sat up, its
// fire still laid and lit, their table as they left it, the chess board by the west window; and past it the room of their
// nine beds, made up every morning.
//
// The frame of these and of every upper room: the keep's, its floor at y = 0 (`yard.group` stands on the upper floor);
// what's on a wall is hung on the wall itself (place.ts `hungOn`), so it's cut away with it.
import { HALL, UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { PointLight } from '../../engine/api/index.ts';
import { gamesTableSteps } from '../chessFurniture';
import { carveSet } from '../chessTable';
import { markRoom } from '../roomMarks';
import { placeBoard } from './boardAhead';
import { pieceIn } from '../pieceNamed';
import { chair, stool } from './furniture';
import { hallBench } from './hallPieces';
import { breast, fireplace } from './keepFire';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { passed, stood } from './place';
import { rest } from './rest';
import { ridersTable } from './roomPieces';
import { rug } from './rugs';
import { logs } from './wares';

const EAST = Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
/** their hearth along the north wall (x), how wide it is, and their table (m) */
const HEARTH = { x: -12.6, wide: 1.6 };
const TABLE = { x: -10.9, z: -7.15 };

/** A light a fire asks for that lights nothing: the room's is its lamp's. */
export const unlit = (): PointLight => new PointLight(0xff9148, 0, 1, 2);

/** The riders' room. */
export function* ridersRoom(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { north } = KEEP_ROOMS.riders;
  // --- their fire, and where they pulled up to it ---
  fireplace(yard, "the riders' hearth", HEARTH.x, north, SOUTH, HEARTH.wide, unlit(), 0, 'plate');
  breast(shell.sides.north, HEARTH.x, HEARTH.wide, HALL.high - top, mats, { floor: top });
  yield;
  passed(yard, 'hearth rug', HEARTH.x, north + 1.85, 0, (node) => rug(node, mats, 0, 0, 2.5, 1.5, 'madder'));
  stood(yard, 'the fire bench', HEARTH.x + 0.1, north + 2.6, EAST, (node) => {
    hallBench(node, mats, 2.0);
    rest(node, { kind: 'bench', height: 0.48, span: 0.65, yaw: Math.PI / 2 });
  });
  yield;
  stood(yard, "a rider's chair", HEARTH.x + 1.65, north + 1.75, -0.95, (node) => chair(node, mats, 0, 0, NORTH, mats.crimson), { one: true });
  stood(yard, 'log basket', HEARTH.x - 1.28, north + 0.42, 0, (node) => logs(node, mats, 0.6, 3));
  yield;
  // --- their table: nine cups turned down, nine candles, and one lit ---
  passed(yard, 'the long rug', TABLE.x, TABLE.z, 0, (node) => rug(node, mats, 0, 0, 4.4, 2.7, 'indigo'));
  stood(yard, "the riders' table", TABLE.x, TABLE.z, 0, (node) => ridersTable(node, mats));
  yield;
  for (const x of [-1.3, 0, 1.3]) for (const z of [-0.75, 0.75]) passed(yard, "the riders' stool", TABLE.x + x, TABLE.z + z, 0, (node) => stool(node, mats, 0, 0));
  yield;
  pieceIn('keep chess unpack');
  const supplied = yield* placeBoard(yard);
  markRoom('castleKeep', 'chess from worker ' + Number(supplied));
  if (supplied) return;
  pieceIn('keep chess pieces');
  const carved = yield* carveSet('castleKeep');
  pieceIn('keep chess table');
  yield* gamesTableSteps({ g: yard.group, M: { oak: mats.planks, timber: mats.timber, pewter: mats.steel, brass: mats.gold },
    obstacles: yard.obstacles, seats: yard.seats! }, 'castleKeep', carved);
}
