// `lab ui`'s `chess` state (`../uiKit.ts` `Steps`): the chess panel at the tavern's round table (ui/screens/chess),
// a game against no one under way (Play both sides), the hero sat at white's side and the board seen from black's.
// Five moves are made (1. e4 e5 2. Bc4 Nc6 3. Bxf7+), so the moves' frame has rows under its sides' names and
// black's bar, to move in check, is lit with its Check.
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { goInto, goOut, SETTLE, standAt } from '../decorStand';
import { caught } from '../uiKit';
import { pauseAtTable } from '../tablePause';
import { G } from '../../../../src/state';
import { villageObject } from '../../../../src/game/village';
import { moveMatch, playAlone } from '../../../../src/net/chessMatch';
import { piecesMoving, pieceOn, squareWorld } from '../../../../src/world/chessTable';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { chessBox } from '../../../../src/ui/screens/chess/chessSheet';
import { squareAt } from '../../../../src/chess/rules';
import type { Lab } from '../lab';
import { checkTableMusic, pauseAtTable as checkPauseControls } from '../uiTablePause';
import type { Steps } from '../uiKit';

/** the chess panel, a game on: its views and its row's buttons, each side's bar and the moves' frame */
const CHESS: ScreenShown = {
  named: 'the chess panel',
  root: '#chess',
  box: '#chess .ch-box',
  controls: '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .btn',
  least: 5,
  also: ['#chess .ch-them', '#chess .ch-moves', '#chess .ch-us'],
};
/** the moves made in the game shown, each from and to: 1. e4 e5 2. Bc4 Nc6 3. Bxf7+ */
const MOVES: [string, string][] = [['e2', 'e4'], ['e7', 'e5'], ['f1', 'c4'], ['b8', 'c6'], ['c4', 'f7']];
/** frames the kit takes to follow a change of the page's, and the most the panel may take to show: E with a chair
 *  pointed at sits him down first, his weapon put by (4 to 6 s), and the board opens once he's sat */
const KIT_FRAMES = 4;
const SHOWN_FRAMES = 1200;

/** where the hero stood in the village before the state took him into the tavern */
let stoodAt: { x: number; z: number; facing: number } | null = null;

/** A button of the panel pressed, and the frames for the kit to follow. */
async function press(lab: Lab, selector: string): Promise<void> {
  document.querySelector<HTMLElement>(selector)?.click();
  await lab.step(KIT_FRAMES);
}

/** Into the tavern, E at the chess table, and a game against no one begun. */
export async function sitAtBoard(lab: Lab): Promise<void> {
  stoodAt = { x: G.player.pos.x, z: G.player.pos.z, facing: G.player.facing };
  await goInto(lab, 'tavern');
  await sitFromDoor(lab);
}

/** From the tavern's door to its chess table, E there, and a game against no one begun. */
export async function sitFromDoor(lab: Lab): Promise<void> {
  const table = villageObject('chessTable');
  if (!table) throw new Error('lab: ui: no village object "chessTable"');
  // (up from the last state's board first, his weapon taken back in hand: E is his no sooner)
  await lab.until(() => !G.player.sitting.under, 1200, 'he never got up from the last board');
  const [x, z] = table.stand;
  await standAt(lab, x, z, Math.atan2(table.at[0] - x, table.at[1] - z));
  await lab.step(1, () => ({ keys: ['e'] }));
  const shown = (): boolean => !(document.querySelector('#chess')?.classList.contains('hidden') ?? true);
  await lab.until(shown, SHOWN_FRAMES, 'the chess panel never showed');
  playAlone();
  await lab.until(() => G.player.sitting.sat, 1200, 'Not seated');
}

/** Both files and ranks must reverse, with the near corners clear of the panel. */
export function checkOpponentView(side: 'w' | 'b'): void {
  const box = chessBox();
  const corners = ['a1', 'h1', 'a8', 'h8'].map(s => squareWorld(squareAt(s)).project(G.camera));
  const [a1, h1, a8] = corners;
  const sign = side === 'w' ? 1 : -1;
  if (!document.querySelector('#chess [data-view="opponent"].on') ||
      (a1.x - h1.x) * sign < 0.1 || (a1.y - a8.y) * sign < 0.1) throw new Error('Wrong opponent view from ' + side);
  for (const p of corners) {
    const x = (p.x + 1) * innerWidth / 2, y = (1 - p.y) * innerHeight / 2;
    if (x < 0 || y < 0 || x > (box.left || innerWidth) || y > (box.top || innerHeight)) {
      throw new Error('Opponent view lost a corner ' + JSON.stringify({ x, y, box }));
    }
  }
}

async function openChess(lab: Lab): Promise<void> {
  await sitAtBoard(lab);
  await checkPauseControls(lab, 'chess');
  await checkTableMusic(true);
  await lab.step(1, () => ({ keys: ['5'] }));
  for (const square of ['b1', 'g1', 'b8', 'g8']) {
    const knight = pieceOn(squareAt(square))!;
    if (Math.cos(knight.rotation.y) * (square[1] === '1' ? -1 : 1) < 0.99) throw new Error('Knight facing sideways');
  }
  for (const [from, to] of MOVES) {
    const piece = pieceOn(squareAt(from))!, start = piece.position.clone();
    const victim = pieceOn(squareAt(to));
    if (!moveMatch(squareAt(from), squareAt(to))) throw new Error(`lab: ui: the chess move ${from}-${to} wasn't made`);
    await lab.step(2);
    if (victim) {
      await lab.until(() => !victim.userData.moving, 180, 'Capture never cleared');
      if (piece.position.distanceTo(start) > 0.001) throw new Error('Capture moved both pieces together');
    }
    await lab.until(() => !piecesMoving(), 240, 'Hand never set piece down');
    await lab.step(34);
  }
  await lab.step(KIT_FRAMES);
  // Let the camera settle before checking the opposite chair.
  await lab.step(SETTLE * 6);
  checkOpponentView('w');
  await pauseAtTable(lab, 'chess');
  checkOpponentView('w');
}

/** The game resigned and the panel put away, the hero back in the village where he stood. */
export async function closeChess(lab: Lab): Promise<void> {
  await press(lab, '#chess .ch-b2');
  await press(lab, '#chess .ch-b2');
  // (the first Escape goes back to the table's choice of opponents, the second leaves it: pressed once, he was
  // carried out with the panel open, its camera held, and first person never came back)
  for (const step of ['the choice of opponents', 'the village']) {
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
    if (chessOpen() !== (step !== 'the village')) throw new Error('Escape at the board never led to ' + step);
  }
  G.player.sitting.clear();
  await goOut(lab);
  if (stoodAt) await standAt(lab, stoodAt.x, stoodAt.z, stoodAt.facing);
  stoodAt = null;
}

const STATE: Steps = {
  order: 271,
  open: openChess,
  async close(lab) {
    await closeChess(lab);
    await checkTableMusic(false);
  },
  check: (canary, lab) => screenShown('chess', CHESS, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
