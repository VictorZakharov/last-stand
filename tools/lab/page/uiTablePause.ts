// Exercise both directions with real table controls, including two distinct Escape presses.
import { G } from '../../../src/state';
import { boxOf, middleOf, type Lab } from './lab';

export async function pauseAtTable(lab: Lab, id: 'chess' | 'wordwatch', picture?: string) {
  const root = document.getElementById(id)!;
  const pause = root.querySelector('button[aria-label="Pause"]')!;
  const resume = document.getElementById('btn-resume')!;
  const chair = G.player.sitting.seat;
  const key = () => lab.step(1, () => ({ keys: ['escape'] }));
  const check = (open: boolean) => {
    if (G.menuOpen !== open || G.paused !== open || root.inert !== open || root.classList.contains('hidden') ||
        G.player.sitting.seat !== chair || !chair) throw new Error(id + ' lost the seat or wrong pause state ' + open);
  };
  await key();
  check(true);
  const time = G.time;
  await lab.step(105);
  if (time !== G.time || boxOf(resume).width < 1 || boxOf(pause).width > 0) throw new Error(id + ' did not freeze behind Pause');
  const shot = picture ? await lab.screen(picture) : undefined;
  await key();
  await lab.step(3);
  check(false);
  if (boxOf(pause).width < 1) throw new Error('Missing ' + id + ' pause control');
  await lab.click(middleOf(pause));
  await lab.step(8);
  check(true);
  await lab.click(middleOf(resume));
  await lab.step(5);
  check(false);
  return shot;
}
