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
import { pieceIn } from '../pieceNamed';
import { bookPile } from './bound';
import { sideboard } from './casework';
import { washing, windowSeat } from './chamberPieces';
import { boots, cloakPegs, standard } from './clothing';
import { chair, chest, cot, press, stool, table } from './furniture';
import { hallBench } from './hallPieces';
import { tapestry } from './hangings';
import { breast, fireplace } from './hearths';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { rest } from './rest';
import { ridersTable } from './roomPieces';
import { rug } from './rugs';
import { suit } from './suits';
import { ridersTrunk } from './trunks';
import { candelabrum, chamberstick, CUP, jug, logs, mug, shield, sword, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
/** their hearth along the north wall (x), how wide it is, and their table (m) */
const HEARTH = { x: -12.6, wide: 1.6 };
const TABLE = { x: -10.9, z: -7.15 };

/** A light a fire asks for that lights nothing: the room's is its lamp's. */
export const unlit = (): PointLight => new PointLight(0xff9148, 0, 1, 2);

/** The riders' room. */
export function* ridersRoom(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.riders;
  // --- their fire, and where they pulled up to it ---
  fireplace(yard, "the riders' hearth", HEARTH.x, north, SOUTH, HEARTH.wide, unlit(), 0, 'plate');
  breast(shell.sides.north, HEARTH.x, HEARTH.wide, HALL.high - top, mats, { floor: top });
  passed(yard, 'hearth rug', HEARTH.x, north + 1.85, 0, (node) => rug(node, mats, 0, 0, 2.5, 1.5, 'madder'));
  stood(yard, 'the fire bench', HEARTH.x + 0.1, north + 2.6, EAST, (node) => {
    hallBench(node, mats, 2.0);
    rest(node, { kind: 'bench', height: 0.48, span: 0.65, yaw: Math.PI / 2 });
  });
  stood(yard, "a rider's chair", HEARTH.x + 1.65, north + 1.75, -0.95, (node) => chair(node, mats, 0, 0, NORTH, mats.crimson), { one: true });
  stood(yard, 'log basket', HEARTH.x - 1.28, north + 0.42, 0, (node) => logs(node, mats, 0.6, 3));
  yield;
  // --- their table: nine cups turned down, nine candles, and one lit ---
  passed(yard, 'the long rug', TABLE.x, TABLE.z, 0, (node) => rug(node, mats, 0, 0, 4.4, 2.7, 'indigo'));
  stood(yard, "the riders' table", TABLE.x, TABLE.z, 0, (node) => ridersTable(node, mats));
  for (const x of [-1.3, 0, 1.3]) for (const z of [-0.75, 0.75]) passed(yard, "the riders' stool", TABLE.x + x, TABLE.z + z, 0, (node) => stool(node, mats, 0, 0));
  yield;
  pieceIn('keep chess pieces');
  const carved = yield* carveSet('castleKeep');
  pieceIn('keep chess table');
  yield* gamesTableSteps({ g: yard.group, M: { oak: mats.planks, timber: mats.timber, pewter: mats.steel, brass: mats.gold },
    obstacles: yard.obstacles, seats: yard.seats! }, 'castleKeep', carved);
  yield;
  pieceIn('keep hanging');
  // --- along the west wall: their tapestry; to the north a seat in the window, a harness by it ---
  hungOn(shell.sides.west, "the riders' tapestry", west, -8.25, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.4, 2.6, 2.2, 'riders'));
  stood(yard, 'the tack chest', west + 0.42, -8.25, EAST, (node) => {
    chest(node, mats, 0, 0, 1.3);
    for (const [k, along] of [-0.3, 0.32].entries()) mug(node, along, 0.56, 0.02, k ? mats.pewter : mats.clay, k);
  });
  stood(yard, 'window seat', -9.3, north, SOUTH, (node) => windowSeat(node, mats, mats.crimson));
  stood(yard, 'harness', -7.35, north + 0.7, -0.5, (node) => suit(node, mats, 'brigandine'), { one: true });
  // --- by the hall's wall: their cloaks' pegs, what they left on them, and their colours ---
  hungOn(shell.above.west, 'cloaks', east, -8.3, WEST, top, mats, (node) => {
    cloakPegs(node, mats, 2.4, 1.9, [mats.blue, null, mats.leather, null, mats.madder]);
  });
  stood(yard, 'the boot bench', east - 0.32, -8.3, WEST, (node) => {
    table(node, mats, 1.9, 0.4, 0.42);
    for (const [k, along] of [-0.6, -0.1, 0.5].entries()) boots(node, mats, along, 0.04 - 0.02 * k, 0.3);
  });
  stood(yard, "the riders' standard", -10.95, north + 0.3, SOUTH, (node) => standard(node, mats, 'star', 0.95), { one: true });
  // --- the wall between: ale and bread, two shields and a sword over them ---
  stood(yard, "the riders' sideboard", -11.7, south, NORTH, (node) => sideboard(node, mats, 2.3));
  for (const [x, face] of [[-13.5, 'bars'], [-9.95, 'quarters']] as const) {
    hungOn(shell.above.between, "a rider's shield", x, south, NORTH, top, mats, (node) => shield(node, mats, 0, 2.15, 0.04, 0.34, face));
  }
  hungOn(shell.above.between, 'crossed swords', -11.7, south, NORTH, top, mats, (node) => {
    for (const side of [-1, 1]) sword(node, mats, side * 0.12, 2.3, 0.05 + side * 0.012, side * 0.62 + Math.PI);
  });
}

/** the riders' beds: five along the south wall, four along the wall to their room beside its door, heads to the wall (x). Two
 *  stand close together and the next well off, so there's a body's room and more along one side of each: spread evenly there
 *  was none by any, and nobody could lie down on one. */
const COTS = { south: [-15.43, -13.1, -11.9, -9.5, -7.1], north: [-15.43, -13.3, -12.1, -9.97] } as const;

/** The nine beds. */
export function* ridersBeds(yard: Yard, shell: Shell): Generator<void> {
  pieceIn('keep beds');
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.beds;
  let k = 0;
  const bed = (x: number, wall: number, turn: number): void => {
    const number = k++;
    const out = turn === SOUTH ? 1 : -1;
    stood(yard, "a rider's bed", x, wall + out * 1.06, turn, (node) => cot(node, mats, number % 2 ? 'red' : 'blue'));
    stood(yard, "a rider's trunk", x, wall + out * 2.42, turn, (node) => ridersTrunk(node, mats, number));
    hungOn(shell.above.between, "a rider's shield", x, wall, turn, top, mats, (node) => shield(node, mats, 0, 1.92, 0.04, 0.3, (['star', 'bars', 'quarters'] as const)[number % 3]));
    // (in each way in a stool at the head, with what was left on it, and a mat to put his feet down on; none by the door; the
    // stool well over to the next bed: beside its own it stood where he comes to lie down, and the bed was shut)
    const next = COTS[turn === SOUTH ? 'north' : 'south'].find((other) => other > x);
    if (next === undefined || next - x < 1.5) return;
    passed(yard, "a rider's mat", (x + next) / 2, wall + out * 1.25, EAST, (node) => rug(node, mats, 0, 0, 1.15, 0.6, number % 2 ? 'indigo' : 'madder'));
    stood(yard, "a rider's stool", (x + next) / 2, wall + out * 0.26, 0, (node) => {
      stool(node, mats, 0, 0);
      if (number % 3 === 0) bookPile(node, mats, 0, 0.46, 0, 1, number + 2);
      else if (number % 3 === 1) vessel(node, CUP, 0.03, 0.46, 0, mats.steel, 12);
      else chamberstick(node, mats, 0, 0.46, 0, 0.09);
    }, { one: true });
  };
  for (const x of COTS.north) { bed(x, north, SOUTH); yield; }
  for (const x of COTS.south) { bed(x, south, NORTH); yield; }
  const middle = (north + south) / 2;
  for (const x of [-13.2, -9.2]) passed(yard, 'the long rug', x, middle, 0, (node) => rug(node, mats, 0, 0, 3.7, 1.9, 'madder'));
  // --- between the west windows, where they washed; by the hall's wall, what they wore ---
  stood(yard, 'washstand', west + 0.34, middle, EAST, (node) => {
    table(node, mats, 1.5, 0.55, 0.8);
    washing(node, mats, 0.8);
    jug(node, 0.52, 0.8, 0.02, mats.clay, 0.7, 1.15);
  });
  stood(yard, 'the linen press', east, 1.75, WEST, (node) => press(node, mats, 1.7, 2.25));
  stood(yard, 'candelabrum', east - 0.45, 0.25, 0.4, candelabrum, { one: true });
  hungOn(shell.above.west, "the watch's shield", east, 0.25, WEST, top, mats, (node) => shield(node, mats, 0, 2.3, 0.04, 0.4, 'star'));
}
