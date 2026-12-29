// What `lab chessdemo --chairs`'s two measures share (`chessChairs.ts`, `chessClicks.ts`): a board as its room's
// object, open floor round it to stand him on, the chess panel's controls, and leaving the table.
import { G } from '../../../src/state';
import type { VillageObject } from '../../../src/data/village';
import type { Venue } from '../../../src/chess/villagers';
import { villageObject } from '../../../src/game/village';
import { chessMatch } from '../../../src/net/chessMatch';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { groundHeight, standAt as standOn } from '../../../src/world/ground';
import { stands, walkLength } from '../../../src/world/walkPath';
import type { Lab, PagePoint } from './lab';
import { placeAt } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';

/** how many ways round a place a stand is looked for, and the longest way from it to the board's own (m) */
const WAYS = 24;
const WAY_MOST = 5;
/** the frames he may take up from the table */
const LEAVES_WITHIN = 1200;
/** the frames he's given once stood, before anything is asked of him */
export const SETTLES = 12;

/** The board of `venue` as its room's object. */
export function boardOf(venue: Venue): VillageObject {
  return villageObject(venue === 'tavern' ? 'chessTable' : `${venue}Chess`)!;
}

/** Where the open floor is `off` m from (`x`, `z`), each with a short way to `board`, dealt evenly round it. */
export function openRound(board: VillageObject, [x, z]: readonly [number, number], off: number): [number, number][] {
  const floor = board.floor ?? 0;
  const { radius } = G.player;
  const open: [number, number][] = [];
  standOn(floor);
  for (let way = 0; way < WAYS; way++) {
    const round = (way / WAYS) * Math.PI * 2;
    const at: [number, number] = [x + Math.sin(round) * off, z + Math.cos(round) * off];
    if (Math.abs(groundHeight(...at) - floor) > 0.1 || !stands(...at, radius)) continue;
    if (walkLength(...at, ...board.stand, radius, floor) <= WAY_MOST) open.push(at);
  }
  return open;
}

/** The hero stood at `at` looking at (`x`, `z`), on the floor there. */
export async function standLooking(lab: Lab, at: [number, number], [x, z]: readonly [number, number]): Promise<void> {
  placeAt(at, Math.atan2(x - at[0], z - at[1]));
  await lab.step(SETTLES);
}

/** The control of the chess panel `selector` names. */
export function control(selector: string): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(`#chess:not(.hidden) ${selector}`);
}

/** Where `point` of the world is on the page (css px). */
export function onPage(point: Vec3): PagePoint {
  const seen = point.clone().project(G.camera);
  return { x: ((seen.x + 1) / 2) * innerWidth, y: ((1 - seen.y) / 2) * innerHeight };
}

/** The frames till `done`, or null past `limit`. */
export async function framesUntil(lab: Lab, done: () => boolean, limit: number): Promise<number | null> {
  for (let frame = 1; frame <= limit; frame++) {
    await lab.step(1);
    if (done()) return frame;
  }
  return null;
}

/** The game given up, the panel shut and the hero up from the table. */
export async function leaveTable(lab: Lab): Promise<void> {
  if (chessMatch()?.phase === 'playing') {
    control('.ch-b2')?.click();
    control('.ch-b2')?.click();
  }
  await lab.step(2);
  control('.ch-close')?.click();
  await lab.step(2);
  if (chessOpen()) control('.ch-close')?.click();
  if (G.player.sitting.under) G.player.sitting.stand();
  await lab.until(() => !chessOpen() && !chessMatch() && !G.player.sitting.under, LEAVES_WITHIN, 'still at the table');
}
