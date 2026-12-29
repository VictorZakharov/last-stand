// `lab chessdemo --chairs`: every board's chairs clicked from above (`chessClicks.ts`), and where something stands
// before one (`chessHidden.ts`); then the hero sent to those of the riders' table, in the castle's keep, by the mouse
// and the keyboard as a player goes: the chair clicked, the Wisp's Play pressed and a game begun with him sat at it,
// then each chair pointed at and sat on with E, which opens the board. `--reactions` opens the board by a call of the
// game's, and `castleseats` passes over a chess chair (a click on one is the board's), so nothing had asked for one:
// built in a worker, the keep's were looked for on the hall's floor, 4.5 m under them, and nobody could sit there. The
// village's tables are built on the page, on the floor, and `--reactions` sits him at each.
// `canary` has the chairs passed over by the pointer, and puts the keep's chairs' floor back there.
import { G } from '../../../src/state';
import { chessMatch } from '../../../src/net/chessMatch';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { boardWorker } from '../../../src/world/castle/boardAhead';
import { chessTable, tablesKept } from '../../../src/world/chessTable';
import type { Venue } from '../../../src/chess/villagers';
import type { Seat } from '../../../src/world/seats';
import { chessClicks } from './chessClicks';
import { clicksByCards, clicksFromUnder } from './chessHidden';
import { boardOf, control, framesUntil, leaveTable, onPage, openRound, SETTLES, standLooking } from './chessStands';
import type { Lab, Pictured, Report } from './lab';
import { goInto } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';
import { watchSeatWalk } from './seatWalk';

/** What `lab chessdemo --chairs` takes. */
export interface ChessChairsOptions { canary: boolean; venue?: Venue }

/** the room the table stands in */
const KEEP = 'castleKeep';

/** how far from the board he's stood to click its chair, past its reach, and to point at one (m) */
const CLICKED_FROM = [2.4, 2.1, 1.8];
const POINTED_FROM = [1.5, 1.7, 1.3];
/** how high over the chair's floor its cushion's middle is pointed at (m) */
const CUSHION = 0.46;
/** how far under the board's floor the canary has the chairs looked for: the riders' room over the hall (m) */
const UNDER = 4.5;
/** the frames he may take to the board, and to his chair and sat */
const COMES_WITHIN = 300;
const SITS_WITHIN = 900;

/** The middle of `seat`'s cushion, in the world. */
function cushionOf(seat: Seat, floor: number): Vec3 {
  return new Vec3(seat.ax, floor + CUSHION, seat.az);
}

/** The hero stood on open floor one of `offs` from the board (or `near`), with a short way to it, looking at it. */
async function standOff(lab: Lab, offs: readonly number[], near?: Seat): Promise<void> {
  const board = boardOf(KEEP);
  const at: readonly [number, number] = near ? [near.ax, near.az] : board.at;
  for (const off of offs) {
    const [open] = openRound(board, at, off);
    if (!open) continue;
    await standLooking(lab, open, at);
    return;
  }
  throw new Error(`lab: chessdemo: no open floor ${offs.join(', ')} m off the keep's board`);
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

/** the boards whose chairs are clicked, the keep's last: he's left there to sit down */
const VENUES: readonly Venue[] = ['tavern', 'merchant', 'library', 'home', KEEP];

/** `lab chessdemo --chairs`: every board's chairs clicked from above, or `venue`'s, and the keep's sat on. */
export async function chessChairs(lab: Lab, { canary, venue }: ChessChairsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const one of venue ? [venue] : VENUES) {
    const read = await chessClicks(lab, one, canary, moments);
    lines.push(...read.lines);
    if (!canary) problems.push(...read.problems);
    else if (!read.caught.missed) problems.push(`chessdemo: the canary's chairs went unseen at ${one}`);
    else if (one === 'home' && !read.caught.taken) problems.push('chessdemo: the canary\'s bookcase went unseen');
    if (one !== 'home' && one !== KEEP) continue;
    const hidden = one === 'home' ? await clicksByCards(lab, canary, moments) : await clicksFromUnder(lab, canary);
    lines.push(...hidden.lines);
    if (!canary) problems.push(...hidden.problems);
    else if (one === 'home' ? !hidden.caught.taken : !hidden.caught.missed) {
      problems.push(`chessdemo: the canary went unseen: ${hidden.lines[0]}`);
    }
  }
  if (venue && venue !== KEEP) return { text: lines.join('\n'), problems, moments };
  const keep = await keepChairs(lab, canary);
  return {
    text: [...lines, keep.text].join('\n'),
    problems: [...problems, ...keep.problems],
    moments: [...moments, ...keep.moments],
  };
}

/** The chairs of the keep's chess table sat on as a player asks: one clicked and Play pressed, each by E. */
async function keepChairs(lab: Lab, canary: boolean): Promise<Report & { moments: Pictured[] }> {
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
  const floor = boardOf(KEEP).floor ?? 0;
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
