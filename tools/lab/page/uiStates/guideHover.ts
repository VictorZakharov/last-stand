// The moving highlights belong to the pictures themselves, including
// the index portrait when hovering its row. Neither should stick on exit.
import { drawnFor } from '../../../../src/ui/kit/press';
import { middleOf } from '../lab';
import boss from './guideBoss';
import { caught, type Steps } from '../uiKit';
import { inGuide } from '../guideShown';

const missing = { name: 'portrait hover missed', what: 'the pointer left outside the portrait' };
const large = () => inGuide('.gd-portrait')!;
function light(el: Element) {
  const key = drawnFor(el)?.inside.find(p => p.said.startsWith('painted guide pic '))?.said;
  return Number(key?.split(' light ')[1]?.split(' ')[0]);
}

const STATE: Steps = {
  order: 49,
  open: boss.open,
  close: boss.close,
  async check(canary, lab) {
    const problems: string[] = [];
    const away = { x: 3, y: 3 };
    await lab.reduceMotion(false);
    try {
      for (const target of [large(), inGuide('.gd-entry.active .gd-mini')!]) {
        await lab.mouseTo(away);
        await lab.step(14);
        await lab.mouseTo(canary ? away : middleOf(target));
        await lab.step(4);
        const moving = light(target);
        await lab.step(14);
        if (!(moving > 0 && moving < 1 && light(target) === 1))
          problems.push(missing.name + ' ' + target.className + ' ' + moving + ' to ' + light(target));
        await lab.mouseTo(away);
        await lab.step(14);
        if (light(target) !== 0) problems.push('hover stuck ' + target.className);
      }
    } finally {
      await lab.reduceMotion(true);
    }
    return { lines: ['  portrait hover and exit, index and full page'], problems };
  },
  async pictures(lab) {
    await lab.reduceMotion(false);
    await lab.mouseTo(middleOf(large()));
    await lab.step(18);
    const shot = await lab.screenNow('guide-lit');
    await lab.mouseTo({ x: 3, y: 3 });
    await lab.reduceMotion(true);
    return [shot];
  },
  canary: caught(missing),
};
export default STATE;
