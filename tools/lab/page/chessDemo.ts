import { G } from '../../../src/state';
import { squareAt } from '../../../src/chess/rules';
import { useOf } from '../../../src/game/villageUses';
import { villageObject } from '../../../src/game/village';
import { saveKey } from '../../../src/loot/saveSlots';
import { chessMatch, myRating } from '../../../src/net/chessMatch';
import { visiting } from '../../../src/world/chessVisit';
import { piecesMoving } from '../../../src/world/chessTable';
import { goInto, standAt } from './decorStand';
import { boxOf, realWait, type Lab, type Report } from './lab';
import { checkGrip, mouse } from './uiStates/chessReach';

const get = (selector: string) => document.querySelector<HTMLElement>('#chess ' + selector)!;

/** Start standing beside the board. Exercise both visits, the actual chairs and the worker's first reply. */
export async function opening(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  const capture = (window as Window & { __chessFrame?: () => Promise<void> }).__chessFrame;
  if (options.film && !capture) throw new Error('Missing recorder');
  const chapters: string[] = [];
  let frame = 0;
  const mark = (what: string) => chapters.push(frame + ' ' + what);
  async function play(count: number) {
    for (let i = 0; i < count; i++) {
      await lab.step(2);
      lab.drawing = options.film;
      await lab.step(1);
      if (options.film) {
        await window.__labClock.realFrame();
        await capture!();
      }
      lab.drawing = false;
      frame++;
    }
  }
  async function click(selector: string) {
    const el = get(selector), rect = boxOf(el);
    await lab.mouseTo({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    await play(9);
    el.click();
    await lab.mouseTo({ x: 5, y: 5 });
  }
  await lab.reduceMotion(false);
  await goInto(lab, 'merchant');
  const board = villageObject('merchantChess')!;
  await standAt(lab, ...board.stand, Math.PI, 'top');
  await lab.step(90);
  const key = saveKey('last-stand.chess-com.v1'), old = localStorage.getItem(key);
  const original = window.fetch, drawing = lab.drawing, local = myRating().rating;
  let calls = 0;
  window.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.chess.com/')) return original(url, init);
    calls++;
    if (!String(url).endsWith('/rook_42/stats')) return new Response(null, { status: 404 });
    return Response.json({ chess_rapid: { last: { rating: 1472 } } });
  };
  try {
    localStorage.removeItem(key);
    await play(34);
    mark('open');
    useOf(board.use).use(board);
    await play(42);
    await click('.ch-ratings');
    mark('editor');
    await play(20);
    const field = get('.ch-editor input') as HTMLInputElement;
    for (const char of 'Rook_42') {
      field.value += char;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await play(4);
    }
    await play(14);
    await click('.ch-save');
    for (let i = 0; i < 25 && (get('.ch-save') as HTMLButtonElement).disabled; i++) await realWait(10);
    mark('saved');
    await play(34);
    const saved = () => get('.ch-public').textContent?.includes('Rapid 1472');
    if (!saved() || !localStorage.getItem(key)?.includes('rook_42')) throw new Error('Rating not saved');
    await click('.ch-close');
    mark('leave');
    await play(35);
    if (options.canary) localStorage.removeItem(key);
    useOf(board.use).use(board);
    mark('reopen');
    await play(42);
    if (options.canary) {
      return { text: 'Removed the stored name between visits', problems: saved() ? ['Missed missing rating'] : [] };
    }
    if (!saved() || calls !== 1 || get('.ch-name').textContent !== 'Odo') throw new Error('Wrong second visit');
    await click('.ch-card');
    mark('invited');
    for (let i = 0; i < 700 && !chessMatch()?.visitor; i++) await play(1);
    const m = chessMatch();
    if (m?.visitor?.id !== 'odo' || m.me !== 'w' || !visiting()?.seated || !G.player.sitting.sat) {
      throw new Error('Seats or match missing');
    }
    mark('seated');
    await play(52);
    const bar = get('.ch-us').textContent ?? '';
    if (!bar.includes('Last Stand ' + local) || !bar.includes('Chess.com Rapid 1472')) throw new Error(bar);
    mark('pick up');
    mouse('pointerdown', 'e2');
    mouse('pointermove', 'e4');
    await play(23);
    checkGrip('e2', 'e4');
    if (m.game.moves.length) throw new Error('Moved before release');
    mouse('pointerup', 'e4');
    if (m.game.last?.to !== squareAt('e4')) throw new Error('Missed e4');
    mark('release');
    for (let i = 0; i < 180 && m.game.moves.length < 2; i++) {
      await play(1);
      if (!options.film) await realWait(12);
    }
    if (m.game.moves.length !== 2) throw new Error('No reply');
    mark('reply');
    await play(10);
    for (let i = 0; i < 120 && (piecesMoving() || visiting()!.reach.busy); i++) await play(1);
    if (piecesMoving() || visiting()!.reach.busy) throw new Error('Unfinished reply');
    mark('your turn');
    await play(32);
    await click('[data-view="room"]');
    mark('room');
    await play(60);
    mark('end');
    return { text: chapters.join('\n'), problems: [] };
  } finally {
    window.fetch = original;
    lab.drawing = drawing;
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
}
