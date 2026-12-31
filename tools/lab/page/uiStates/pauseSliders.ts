// Drag from Auto across unequal stops. Nothing expensive should be
// applied while sliding, including when the pointer crosses a seam.
import { drawnFor } from '../../../../src/ui/kit/press';
import { boxOf, middleOf } from '../lab';
import { openPause, closePause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const missed = { name: 'drag missed', what: 'pointer released short of the chosen level' };
const STATE: Steps = {
  order: 414,
  inRun: true,
  open: () => openPause('performance', false),
  close: closePause,
  async check(canary, lab) {
    const problems: string[] = [];
    for (const id of ['opt-quality', 'opt-resolution', 'opt-renderer']) {
      const track = document.getElementById(id)!;
      if (id === 'opt-renderer' && !boxOf(track).width) continue;
      const buttons = Array.from(track.querySelectorAll('button'));
      const from = buttons.find(b => b.classList.contains('active'))!;
      const to = from === buttons[0] ? buttons[buttons.length - 1] : buttons[0];
      const a = middleOf(from), b = middleOf(to);
      const before = buttons.map(boxOf);
      try {
        await lab.mouseDown(a);
        await lab.mouseTo({ x: (a.x + b.x) / 2, y: a.y });
        await lab.step(3);
        if (!track.hasAttribute('data-slide') || !from.classList.contains('active'))
          problems.push(id + ' applied early or stayed still');
        const mark = drawnFor(track)?.inside.find(p => p.said.startsWith('painted switch-track-'));
        if (!mark || mark.said.includes('track-null')) problems.push(id + ' brass face missing during drag');
        await lab.mouseTo(canary ? a : b);
        await lab.mouseUp(canary ? a : b);
        for (let frame = 0; frame < 5; frame++) {
          await lab.step(1);
          if (buttons.some((button, i) => {
            const after = boxOf(button);
            return (['x', 'y', 'width', 'height'] as const).some(k => Math.abs(after[k] - before[i][k]) > .1);
          })) {
            problems.push(id + ' moved on release');
            break;
          }
        }
        if (track.hasAttribute('data-slide') || !to.classList.contains('active')) problems.push(id + ' ' + missed.name);
      } finally {
        if (!from.classList.contains('active')) from.click();
        await lab.step(4);
      }
    }
    return { lines: ['  drag release on quality, resolution and renderer'], problems };
  },
  canary: caught(missed),
};
export default STATE;
