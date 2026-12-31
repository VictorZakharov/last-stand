// Three continuous takes at 15 fps. Open with Escape in a duel and use the visible controls at both other tables.
import { squareAt } from '../../../../src/chess/rules';
import { chessMatch, moveMatch, playAlone } from '../../../../src/net/chessMatch';
import { fourMatch } from '../../../../src/net/fourChess';
import { G } from '../../../../src/state';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { fourSeats, piecesMoving, seatSpot } from '../../../../src/world/chessTable';
import { goInto, goOut, standAt } from '../decorStand';
import { middleOf, type Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';
import { click, point } from './chessFour';
import { cells, part, sitDown, approach } from './wordwatch';

const frames: Pictured[] = [], lines: string[] = [], problems: string[] = [];
const missing = { name: 'Pause missed', what: 'omit Escape during the first move' };
const STATE: Steps = {
  order: 209,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = lines.length = problems.length = 0;
    const film = async (n: number) => {
      for (let i = 0; i < n; ++i) {
        await lab.step(4);
        frames.push(await lab.screenNow('table-' + String(frames.length).padStart(3, '0')));
      }
    };
    const pause = async (button?: Element) => {
      const chair = G.player.sitting.seat;
      const escape = () => lab.step(1, () => ({ keys: ['escape'] }));
      if (button) {
        await lab.mouseTo(middleOf(button));
        await film(7);
        await lab.click(middleOf(button));
      } else if (!asked.canary) await escape();
      lines.push('Pause at frame ' + frames.length);
      await film(1);
      if (!G.menuOpen || !G.paused) {
        problems.push(missing.name);
        return;
      }
      const time = G.time;
      await film(22);
      const resume = document.getElementById('btn-resume')!;
      if (button) await lab.mouseTo(middleOf(resume));
      await film(8);
      if (time !== G.time) throw Error('Simulation ran during solo pause');
      lines.push('Resume at frame ' + frames.length);
      if (button) await lab.click(middleOf(resume));
      else await escape();
      await film(1);
      if (G.menuOpen || G.paused || !chair || G.player.sitting.seat !== chair) throw Error('Lost seat on Resume');
    };

    await goInto(lab, 'tavern');
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    const spot = seatSpot(fourSeats()[0])!;
    await standAt(lab, spot.fx, spot.fz, spot.yaw);
    G.player.sitting.takeSeat(G.player, spot);
    await lab.until(chessOpen, 1200, 'Chess did not open');
    playAlone();
    await lab.step(90);
    await film(20);
    if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw Error('Opening move refused');
    await film(7);
    await pause();
    await film(42);
    if (chessMatch()?.game.moves.length !== 1 || piecesMoving()) throw Error('e4 did not finish');
    click('.ch-close');
    await lab.step(140);

    click('[data-mode="four"]');
    await lab.step(6);
    click('.ch-card.ch-action');
    await lab.step(10);
    click('.ch-b2');
    await lab.step(75);
    if (fourMatch()?.phase !== 'play') throw Error('Four-player game did not start');
    lines.push('Four seats at frame ' + frames.length);
    await film(16);
    point('pointerdown', 1, .027);
    point('pointerup', 1, .027);
    await film(8);
    point('pointerdown', 3);
    point('pointerup', 3);
    await film(12);
    await pause(document.querySelector('#chess .ch-pause')!);
    await film(65);
    if ((fourMatch()?.game.ply ?? 0) < 2) throw Error('Wisp never answered');
    click('.ch-close');
    await lab.step(8);
    click('.ch-x');
    await lab.step(90);
    await goOut(lab);

    await approach(lab);
    sitDown();
    await lab.step(185);
    lines.push('Wordwatch at frame ' + frames.length);
    const deal = cells().map(c => c.ariaLabel);
    await film(18);
    await pause(part('pause'));
    if (deal.length !== 25 || cells().some((c, i) => c.ariaLabel !== deal[i])) throw Error('Deal changed');
    await film(17);
    const middle = cells()[12];
    await lab.mouseTo(middleOf(middle));
    await film(6);
    await lab.tap(middleOf(middle));
    await film(28);
    if (!cells()[12].ariaLabel?.includes('revealed')) throw Error('Could not reveal card after resume');
    lines.push(frames.length + ' frames at 15 fps');
  },
  pictures: async () => frames,
  check: () => ({ lines, problems }),
  canary: caught(missing),
  async close(lab) {
    part('leave').click();
    if (G.arena.room) await goOut(lab);
  },
};
export default STATE;
