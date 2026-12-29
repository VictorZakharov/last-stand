import { pictureKept } from '../../core/keptPictures';
import { mapOfRecipe } from '../../core/textures';
import { Mesh, type Material } from '../../engine/api/index.ts';
import { acceptKnight, knightReady } from '../chessKnight';
import { keepTables } from '../chessTable';
import { picturesOf, unpackSteps } from '../roomPack/unpack';
import { seatWoods } from '../stool';
import type { boardKit } from './boardWorker';
import type { Yard } from './kit';
import { prepare } from './wardPrep';

/** The castle lab can exercise a refused board worker. */
export const boardWorker = { enabled: true, assembled: new WeakSet<Mesh>() };

async function readBoard() {
  const packed = boardWorker.enabled && typeof OffscreenCanvas !== 'undefined' ? await prepare('board') : null;
  return packed && { packed, pictures: await picturesOf(packed) };
}

let pending: Promise<void> | undefined;
let ready: Awaited<ReturnType<typeof readBoard>> = null;

export function boardAhead(): Promise<void> | undefined {
  if (typeof Worker === 'undefined') return;
  return pending ??= readBoard().then(result => { ready = result; })
    .catch(error => { console.warn('Highwarden chess:', error); })
    .then(async () => {
      // The older single-carving worker also works without OffscreenCanvas.
      if (!ready && !knightReady()) acceptKnight(await prepare('knight'));
    });
}

/** Keep the board, its moving pieces and chairs in a single unpack so that
 *  seats refer to the exact obstacles and meshes attached in the room. */
export function* placeBoard(yard: Yard): Generator<void, boolean> {
  const board = ready;
  pending = undefined;
  ready = null;
  if (!board) return false;
  let kit: ReturnType<typeof boardKit>;
  try {
    kit = (yield* unpackSteps(board.packed, board.pictures,
      key => 'kept' in key ? pictureKept(key.kept) : mapOfRecipe(key))) as ReturnType<typeof boardKit>;
  } catch (error) {
    console.warn('Highwarden chess:', error);
    return false;
  }
  const { frame, seat } = seatWoods({ oak: yard.mats.planks, timber: yard.mats.timber });
  const local = (m: Material) => m === kit.frame ? frame : m === kit.seat ? seat : m === kit.trim ? yard.mats.gold : m;
  kit.group.traverse(node => {
    if (node instanceof Mesh) node.material = Array.isArray(node.material) ? node.material.map(local) : local(node.material);
  });
  for (const piece of [...kit.group.children]) yard.group.add(piece);
  yard.obstacles.push(...kit.obstacles);
  // The worker built the chairs in a group of its own at y = 0, and a seat's floor is in world units. Left at 0 the
  // chairs were looked for on the hall's floor below: no seat was found, and he never set off for one.
  for (const seat of kit.seats) seat.floor = yard.group.position.y;
  yard.seats!.push(...kit.seats);
  if (import.meta.env.DEV) {
    for (const [, { set }] of kit.tables) for (const mesh of set) boardWorker.assembled.add(mesh);
  }
  keepTables(kit.tables);
  return true;
}
