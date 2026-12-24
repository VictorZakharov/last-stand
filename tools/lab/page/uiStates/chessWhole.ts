// `lab ui`'s `chessWhole` state (`../uiKit.ts` `Steps`): a chess set is drawn from every triangle for the player sat
// over it, however he came to sit. From its room's door the game draws it from fewer (src/world/chessFar.ts); each of
// the four sets is met from its door first, till it's drawn so, and then from the seat, the tavern's by sitting down at
// it with E and a game begun, the others by the chess screen's own camera at white's side. Read from the seat, a set
// must have as many triangles as with the fewer never drawn, and from the door under `FEWER_MOST` of them, or the check
// met it whole all along and says nothing. `--canary` holds every set to its fewer triangles.
import { stageCamera } from '../../../../src/core/renderer';
import type { RoomId } from '../../../../src/data/houses';
import * as shadowDetail from '../../../../src/entities/models/shadowDetail';
import { chessShot } from '../../../../src/ui/screens/chess/chessShot';
import { tablesKept } from '../../../../src/world/chessTable';
import { drawnNow, drawsFewer, holdSets } from '../chessset/fewer';
import { goInto, goOut } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import { closeChess, sitFromDoor } from './chess';

/** the sets met by the chess screen's camera at the seat, besides the tavern's, which he sits down at */
const BY_CAMERA: readonly RoomId[] = ['library', 'merchant', 'home'];
/** the sets pictured from the seat */
const PICTURED: readonly RoomId[] = ['tavern', 'library'];
/** the most of a set's triangles it may be drawn from at its door, as a share (a fifth, drawn from its fewer) */
const FEWER_MOST = 0.5;
/** rounds of frames given to the fewer triangles as they're made, and the frames a view settles for */
const DETAIL_ROUNDS = 60;
const VIEW_FRAMES = 4;

/** The chess screen's own camera at white's side of the board he's in the room of, or let go. */
const seatCamera = (on: boolean): void =>
  stageCamera(on ? chessShot('seat', 'w', innerWidth / innerHeight, { side: 0, foot: 0 }) : null, true);

/** Rooms' sets as the game draws them for the player come in by the door and sat at the board. */
async function seenFromSeat(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  for (const room of PICTURED) {
    await goInto(lab, room);
    if (drawsFewer()) await fromDoor(lab, room);
    seatCamera(true);
    await lab.step(VIEW_FRAMES * 10);
    moments.push(await lab.screen(`chess-seat-${room}`, []));
    seatCamera(false);
    await goOut(lab);
  }
  return moments;
}

/** The triangles room `room`'s set is drawn from now. */
function trianglesIn(room: RoomId): number {
  const kept = tablesKept().find(([venue]) => venue === room);
  if (!kept) throw new Error(`lab: ui: chessWhole: no chess table in the ${room}`);
  return drawnNow(kept[1].table.board).triangles;
}

/** The triangles room `room`'s set is drawn from at its door, once the fewer it asks for there are made. */
async function fromDoor(lab: Lab, room: RoomId): Promise<number> {
  await lab.step(2);
  for (let round = 0; round < DETAIL_ROUNDS && shadowDetail.detailPending(); round++) {
    shadowDetail.makeWaitingNow();
    await lab.step(2);
  }
  await lab.step(2);
  return trianglesIn(room);
}

/** Room `room`'s set read where the camera stands now, over it, and again with the fewer never drawn: judged. */
async function readSeat(lab: Lab, room: RoomId, door: number, canary: boolean, found: Found): Promise<void> {
  const letGo = canary ? holdSets('fewer') : () => {};
  await lab.step(VIEW_FRAMES);
  const seat = trianglesIn(room);
  letGo();
  const letWhole = holdSets('whole');
  await lab.step(VIEW_FRAMES);
  const every = trianglesIn(room);
  letWhole();
  await lab.step(VIEW_FRAMES);
  found.lines.push(`chessWhole: ${room}: ${door} triangles from the door, ${seat} of ${every} from the seat`);
  if (door > every * FEWER_MOST) {
    found.problems.push(`chessWhole: ${room}: ${door} of ${every} from the door: met whole, so nothing is read`);
  }
  if (seat < every) {
    found.problems.push(`chessWhole: ${room}: the player sat at the board sees its simple pieces, ${seat} of ${every}`);
  }
}

const STATE: Steps = {
  order: 199,
  open() {},
  async check(canary, lab) {
    const found: Found = { lines: [], problems: [] };
    if (!drawsFewer()) {
      found.lines.push('chessWhole: no set drawn from fewer triangles in this tree');
      return found;
    }
    await goInto(lab, 'tavern');
    const door = await fromDoor(lab, 'tavern');
    await sitFromDoor(lab);
    await readSeat(lab, 'tavern', door, canary, found);
    await closeChess(lab);
    for (const room of BY_CAMERA) {
      await goInto(lab, room);
      const there = await fromDoor(lab, room);
      seatCamera(true);
      await readSeat(lab, room, there, canary, found);
      seatCamera(false);
      await goOut(lab);
    }
    return found;
  },
  pictures: seenFromSeat,
  close() {},
  canary: caught({ name: 'sees its simple pieces', what: 'sets held to their fewer triangles at the seat' }),
};
export default STATE;
