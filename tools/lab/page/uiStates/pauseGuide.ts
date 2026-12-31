// The four guide sections in the pause dialog, before opening the book.
import { closePause, openPause, PAUSE_CANARY, pauseShown } from '../uiPause';
import { boxOf, elementUnder, middleOf } from '../lab';
import { asked, caught, type Steps } from '../uiKit';
import { drawnFor } from '../../../../src/ui/kit/press';

// The icon is drawn above the title and description. Check the actual
// ornament, so a background change alone cannot pass for an animation.
const sealSize = (door: Element) => drawnFor(door)?.inside.find((p) => p.said.startsWith('mark seal-'))?.rect()?.w ?? 0;
const skipped = { name: 'Guide seal skipped the transition', what: 'instant hover' };

const STATE: Steps = {
  order: 445,
  inRun: true,
  open: () => openPause('guide', asked.canary),
  close: closePause,
  check: async (canary, lab) => {
    const found = await pauseShown(lab, 'guide');
    const doors = document.querySelectorAll('.pb-guide [data-guide-open]');
    if (doors.length !== 4) found.problems.push('Missing guide sections');
    for (const door of doors) {
      const at = middleOf(door);
      if (!boxOf(door).width || !door.contains(elementUnder(at.x, at.y))) {
        found.problems.push('Cannot open ' + door.textContent + ' from pause');
      }
    }
    const first = doors[0];
    if (!first) return found;
    const outside = { x: 1, y: 1 };
    await lab.mouseTo(outside);
    await lab.step(3);
    const rest = sealSize(first);
    await lab.reduceMotion(canary);
    try {
      await lab.mouseTo(middleOf(first));
      await lab.step(5);
      const rising = sealSize(first);
      await lab.step(22);
      const lit = sealSize(first);
      await lab.mouseTo(outside);
      await lab.step(18);
      const back = sealSize(first);
      found.lines.push('  Guide seal width on hover, px: ' + [rest, rising, lit, back].join(' → '));
      if (!rest || lit <= rest || Math.abs(back - rest) > 0.5)
        found.problems.push('Guide hover did not lift and return');
      if (!(rest < rising && rising < lit)) found.problems.push(skipped.name);
    } finally {
      await lab.reduceMotion(true);
    }
    return found;
  },
  async pictures(lab) {
    const heroes = document.querySelector('.pb-guide [data-guide-open="heroes"]');
    if (!heroes || asked.canary) return [];
    await lab.mouseTo(middleOf(heroes));
    await lab.step(3);
    const picture = await lab.screen('pause-guide-hover', ['Heroes under the pointer']);
    await lab.mouseTo({ x: 1, y: 1 });
    return [picture];
  },
  canary: caught(PAUSE_CANARY, skipped),
};
export default STATE;
