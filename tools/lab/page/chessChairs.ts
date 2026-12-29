// `lab chessdemo --chairs`: the hero sent to the chairs of the riders' chess table, in the castle's keep, by the mouse
// and the keyboard as a player goes: the chair clicked, the Wisp's Play pressed and a game begun with him sat at it;
// then each chair pointed at and sat on with E, which opens the board. `--reactions` opens the board by a call of the
// game's, and `castleseats` passes over a chess chair (a click on one is the board's), so nothing had asked for one:
// built in a worker, both were looked for on the hall's floor, 4.5 m under them, and nobody could sit there. The
// village's tables are built on the page, on the floor, and `--reactions` sits him at each.
// `canary` puts the chairs' floor back there: the click and both E's must fail.
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { chessMatch } from '../../../src/net/chessMatch';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { boardWorker } from '../../../src/world/castle/boardAhead';
import { chessTable, tablesKept } from '../../../src/world/chessTable';
import { groundHeight, standAt as standOn } from '../../../src/world/ground';
import { stands, walkLength } from '../../../src/world/walkPath';
import type { Seat } from '../../../src/world/seats';
import type { Lab, PagePoint, Pictured, Report } from './lab';
import { goInto, placeAt } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';
import { watchSeatWalk } from './seatWalk';

/** What `lab chessdemo --chairs` takes. */
export interface ChessChairsOptions { canary: boolean }

/** the room the table stands in */
const KEEP = 'castleKeep';

/** how far from the board he's stood to click its chair, past its reach, and to point at one (m) */
const CLICKED_FROM = [2.4, 2.1, 1.8];
const POINTED_FROM = [1.5, 1.7, 1.3];
/** how many ways round the board a stand is looked for, and the longest way from it to the board's own (m) */
const WAYS = 24;
const WAY_MOST = 5;
/** how high over the chair's floor its cushion's middle is pointed at (m) */
const CUSHION = 0.46;
/** how far under the board's floor the canary has the chairs looked for: the riders' room over the hall (m) */
const UNDER = 4.5;
/** the frames he may take to the board, to his chair and sat, and up from it again */
const COMES_WITHIN = 300;
const SITS_WITHIN = 900;
const LEAVES_WITHIN = 1200;
const SETTLES = 12;

/** The control of the chess panel `selector` names. */
function control(selector: string): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(`#chess:not(.hidden) ${selector}`);
}

/** The middle of `seat`'s cushion, in the world. */
function cushionOf(seat: Seat, floor: number): Vec3 {
  return new Vec3(seat.ax, floor + CUSHION, seat.az);
}

/** Where `point` of the world is on the page (css px). */
function onPage(point: Vec3): PagePoint {
  const seen = point.clone().project(G.camera);
  return { x: ((seen.x + 1) / 2) * innerWidth, y: ((1 - seen.y) / 2) * innerHeight };
}

/** The hero stood on open floor one of `offs` from the board, with a short way to it, looking at it, from above. */
async function standOff(lab: Lab, offs: readonly number[], near?: Seat): Promise<void> {
  const board = theBoard();
  const floor = board.floor ?? 0;
  const { radius } = G.player;
  const [x, z] = near ? [near.ax, near.az] : board.at;
  standOn(floor);
  for (const off of offs) {
    for (let way = 0; way < WAYS; way++) {
      const round = (way / WAYS) * Math.PI * 2;
      const at: [number, number] = [x + Math.sin(round) * off, z + Math.cos(round) * off];
      if (Math.abs(groundHeight(...at) - floor) > 0.1 || !stands(...at, radius)) continue;
      if (walkLength(...at, ...board.stand, radius, floor) > WAY_MOST) continue;
      placeAt(at, Math.atan2(x - at[0], z - at[1]));
      await lab.step(SETTLES);
      return;
    }
  }
  throw new Error(`lab: chessdemo: no open floor ${offs.join(', ')} m off the keep's board`);
}

function theBoard() {
  return villageObject(`${KEEP}Chess`)!;
}

/** The game given up, the panel shut and the hero up from the table. */
async function leaveTable(lab: Lab): Promise<void> {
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

/** `seat` clicked and the Wisp's Play pressed: why he wasn't sat in a game after it, if he wasn't. */
async function clickedAndPlayed(lab: Lab, seat: Seat, floor: number): Promise<string | null> {
  await lab.click(onPage(cushionOf(seat, floor)));
  const opened = await framesUntil(lab, () => chessOpen(), COMES_WITHIN);
  if (opened === null) return 'its click opened no board';
  await lab.clickOn(control('.ch-ghost-play')!);
  const walk = watchSeatWalk();
  const { sitting } = G.player;
  const sat = await framesUntil(lab, () => {
    walk.look();
    return chessMatch()?.phase === 'playing' && sitting.sat;
  }, SITS_WITHIN);
  if (sat === null) return `the game is ${chessMatch()?.phase ?? 'not on'} and he never sat: ${walk.said()}`;
  const { w, b } = chessTable()!.seats;
  if (sitting.seat !== w && sitting.seat !== b) return 'he sat on a seat that isn\'t the table\'s';
  if (chessMatch()!.venue !== KEEP) return `the game is at ${chessMatch()!.venue}'s table`;
  return null;
}

/** `seat` pointed at and E pressed: why he wasn't sat on it with the board open, if he wasn't. */
async function pointedAndSat(lab: Lab, seat: Seat, floor: number): Promise<string | null> {
  const { sitting } = G.player;
  const aim = cushionOf(seat, floor);
  await lab.step(SETTLES, () => ({ aim }));
  if (!sitting.pointed) return 'pointed at, it was never outlined to sit on';
  await lab.step(1, () => ({ aim, keys: ['e'] }));
  const walk = watchSeatWalk();
  const sat = await framesUntil(lab, () => {
    walk.look();
    return sitting.sat;
  }, SITS_WITHIN);
  if (sat === null) return `E sat him nowhere: ${walk.said()}`;
  if (sitting.seat !== seat) return 'E sat him on another seat';
  await lab.step(SETTLES);
  return chessOpen() ? null : 'sat on it, the board never opened';
}

/** The frames till `done`, or null past `limit`. */
async function framesUntil(lab: Lab, done: () => boolean, limit: number): Promise<number | null> {
  for (let frame = 1; frame <= limit; frame++) {
    await lab.step(1);
    if (done()) return frame;
  }
  return null;
}

/** `lab chessdemo --chairs`: the chairs of the keep's chess table asked for as a player asks. */
export async function chessChairs(lab: Lab, { canary }: ChessChairsOptions): Promise<Report> {
  await goInto(lab, KEEP);
  await lab.useView('top');
  // (the lab holds every hero it meets off his seats)
  G.player.sits = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const kept = tablesKept().find(([id]) => id === KEEP)?.[1];
  if (!kept) throw new Error('lab: chessdemo: no chess table stands in the keep');
  if (!kept.set.some((mesh) => boardWorker.assembled.has(mesh))) {
    throw new Error('lab: chessdemo: the page built the keep\'s board, not its worker: a player\'s is the worker\'s');
  }
  const { w, b } = kept.table.seats;
  const chairs = [['white', w], ['black', b]] as const;
  const floor = theBoard().floor ?? 0;
  if (canary) for (const [, seat] of chairs) seat.floor = floor - UNDER;
  const read = (what: string, wrong: string | null): void => {
    lines.push(`${what}: ${wrong ?? 'sat'}`);
    if (canary && !wrong) problems.push(`chessdemo: the canary's chair went unseen: ${what}`);
    if (!canary && wrong) problems.push(`${what}: ${wrong}`);
  };

  await standOff(lab, CLICKED_FROM);
  if (!canary) moments.push(await lab.screen('as the chair is clicked'));
  read('a chair clicked, then Play', await clickedAndPlayed(lab, w, floor));
  if (!canary) moments.push(await lab.screen('chair clicked, then Play'));
  await leaveTable(lab);

  for (const [side, seat] of chairs) {
    await standOff(lab, POINTED_FROM, seat);
    read(`the ${side} chair by E`, await pointedAndSat(lab, seat, floor));
    if (!canary) moments.push(await lab.screen(`${side} chair by E`));
    await leaveTable(lab);
  }
  lines.unshift(`the chairs' floor at ${w.floor ?? 0} and ${b.floor ?? 0} m, the board's at ${floor} m`);
  return { text: lines.join('\n'), problems, moments };
}
