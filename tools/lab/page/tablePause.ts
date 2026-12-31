import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { chessMatch } from '../../../src/net/chessMatch';

/** Pause the selected table game through its controls. */
export async function pauseAtTable(lab: Lab, id: 'chess' | 'wordwatch', moments?: Pictured[]) {
  const game = document.getElementById(id)!;
  const match = chessMatch();
  const before = game.querySelector('.ww-turn')?.textContent;
  async function escape() {
    await lab.press('Escape');
    await lab.step(10);
  }
  await escape();
  if (!G.menuOpen || document.getElementById('pause')!.classList.contains('hidden'))
    throw Error('Escape did not open the menu over ' + id);
  if (moments) moments.push(await lab.screenNow('Paused'));
  await escape();
  if (G.menuOpen || game.hidden || game.inert || game.classList.contains('table-covered'))
    throw Error('Escape did not resume ' + id);
  await escape();
  if (!G.menuOpen || !game.inert || !game.classList.contains('table-covered'))
    throw Error('Table still visible under pause in ' + id);
  await lab.clickOn(document.getElementById('btn-resume')!);
  await lab.step(10);
  if (G.menuOpen || game.hidden || game.inert || game.classList.contains('table-covered') ||
    game.classList.contains('hidden') || chessMatch() !== match ||
    game.querySelector('.ww-turn')?.textContent !== before || !G.player.sitting.sat)
    throw Error('Lost the seat or turn on resuming ' + id);
}
