// Exercise both directions with real table controls, including two distinct Escape presses.
import { G } from '../../../src/state';
import { musicOutput, setVolumes, volumeSettings } from '../../../src/core/audio';
import { boxOf, middleOf, type Lab } from './lab';
import { audioRanFor } from './uiPause';

/** Read the live Web Audio gain after its ramp, independently of the simulated clock. */
export async function checkTableMusic(playing: boolean, slider = volumeSettings().music) {
  if (!await audioRanFor(playing ? .7 : 1)) throw Error('Table music clock stopped');
  const output = musicOutput() as GainNode | null;
  const expected = slider ** 2 * (playing ? 10 ** (-4 / 20) : 1);
  if (!output || Math.abs(output.gain.value - expected) > .01 || volumeSettings().music !== slider) {
    throw Error(`Table music at ${slider}: expected ${expected}, heard ${output?.gain.value}`);
  }
}

/** Exercise pause from the selected table game. */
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
  if (time !== G.time || boxOf(resume).width < 1 || boxOf(pause).width > 0)
    throw new Error(id + ' did not freeze behind Pause');
  const shot = picture ? await lab.screen(picture) : undefined;
  const { music } = volumeSettings();
  await checkTableMusic(true, music);
  try {
    setVolumes({ music: 0 });
    await checkTableMusic(true, 0);
    setVolumes({ music: .5 });
    await checkTableMusic(true, .5);
  } finally {
    setVolumes({ music });
  }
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
