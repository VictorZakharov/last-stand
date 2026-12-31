// Follow the moving brass face itself, including a drag released on
// the other button. A class change alone cannot pass this check.
import { drawnFor } from '../../../../src/ui/kit/press';
import { middleOf, type Lab } from '../lab';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const snap = { name: 'switch snapped', what: 'instant change of position' };
const group = () => document.getElementById('opt-gear-glow')!;
function position(): number {
  const key = drawnFor(group())?.inside.find((p) => p.said.startsWith('painted switch-track-'))?.said;
  return Number(key?.split(' ')[1].slice('switch-track-'.length));
}
const STATE: Steps = {
  order: 411,
  inRun: true,
  open: () => openPause('settings', false),
  close: closePause,
  async check(canary, lab: Lab) {
    const track = group();
    const selected = track.querySelector<HTMLButtonElement>('.active')!;
    const other = track.querySelector<HTMLButtonElement>('button:not(.active)')!;
    const a = middleOf(selected), b = middleOf(other);
    const problems: string[] = [];
    const from = position();
    await lab.reduceMotion(canary);
    try {
      await lab.click(b);
      await lab.step(4);
      const moving = position();
      await lab.step(15);
      const to = position();
      if (!(moving > 0 && moving < 1)) problems.push(snap.name);
      if (Math.abs(to - from) !== 1 || !other.classList.contains('active')) problems.push('switch click missed');
      await lab.mouseDown(b);
      await lab.mouseTo({ x: (b.x + a.x) / 2, y: a.y });
      await lab.step(3);
      const middle = position();
      if (Math.abs(middle - 0.5) > 0.06 || !other.classList.contains('active'))
        problems.push('drag did not follow pointer');
      await lab.mouseTo(a);
      await lab.mouseUp(a);
      await lab.step(15);
      if (position() !== from || !selected.classList.contains('active')) problems.push('drag release missed');
      return { problems, lines: ['  switch click and drag: ' + [from, moving, to, middle, position()].join(' → ')] };
    } finally {
      if (!selected.classList.contains('active')) selected.click();
      await lab.reduceMotion(true);
      await lab.mouseTo({ x: 1, y: 1 });
    }
  },
  canary: caught(snap),
};
export default STATE;
