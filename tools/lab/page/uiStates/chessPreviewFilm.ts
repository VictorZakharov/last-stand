// One continuous take of both mode switches before choosing a game. Encode preview-%03d.png at 30 fps.
import { fourMatch } from '../../../../src/net/fourChess';
import { isViewModelActive } from '../../../../src/entities/viewModel';
import { G } from '../../../../src/state';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { cameraGliding } from '../../../../src/ui/screens/chess/chessShot';
import { chessTable, fourSeats, seatSpot } from '../../../../src/world/chessTable';
import { goInto, goOut, standAt } from '../decorStand';
import type { Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';
import { click } from './chessFour';

const missing = { name: 'No cross', what: 'skip Four players' };
const frames: Pictured[] = [];
const problems: string[] = [];
const STATE: Steps = {
  order: 204,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = 0;
    problems.length = 0;
    await goInto(lab, 'tavern');
    const spot = seatSpot(fourSeats()[0])!;
    await standAt(lab, spot.fx, spot.fz, spot.yaw);
    G.player.sitting.takeSeat(G.player, spot);
    await lab.until(chessOpen, 1200, 'Chess did not open');
    const board = chessTable()!.board;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dismiss = () => document.querySelector<HTMLButtonElement>('#perf-ask.asking .pa-later')?.click();
    async function film(count: number) {
      for (let i = 0; i < count; i++) {
        await lab.step(2);
        dismiss();
        if (fourMatch()) throw new Error('The preview started a match');
        if (cameraGliding(performance.now()) && !isViewModelActive(G.player.model)) {
          problems.push('Head exposed during the camera glide at frame ' + frames.length);
        }
        frames.push(await lab.screenNow('preview-' + String(frames.length).padStart(3, '0')));
      }
    }
    await lab.reduceMotion(false);
    try {
      dismiss();
      await lab.step(100);
      await film(36);
      if (!board.visible) throw new Error('Missing duel board at the start of the film');
      if (!asked.canary) click('[data-mode="four"]');
      await film(84);
      if (board.visible) problems.push(missing.name);
      click('[data-mode="duel"]');
      await film(60);
      if (!board.visible || !chessOpen()) problems.push('Duel picker did not return');
    } finally {
      await lab.reduceMotion(reduced);
    }
  },
  pictures: async () => frames,
  check: () => ({ lines: [frames.length + ' frames at 30 fps'], problems }),
  canary: caught(missing),
  async close(lab) {
    click('.ch-x');
    await lab.step(80);
    await goOut(lab);
  },
};
export default STATE;
