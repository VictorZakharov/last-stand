// One held frame, changing only the maps of the ranger's accessory leather (#568).
import type { Lab, Report } from './lab';
import type { BracerOptions } from './commands/bracerCost';
import { holdAdaptation, render } from '../../../src/core/renderer';
import { qualityLevel } from '../../../src/core/quality';
import { costInTurns, drawnWhole, fenced } from './gpuTurns';
import { drawFrame, standIn, type Canvas } from './light';
import { levelDrawn } from './levelDrawn';
import { rangerLeather } from './rangerLeather';

/** Count pixels that changed by more than two steps in any colour channel. */
function changed(a: Canvas, b: Canvas): number {
  if (a.width !== b.width || a.height !== b.height) throw new Error('bracercost frame size changed');
  let count = 0;
  for (let i = 0; i < a.pixels.length; i += 4) {
    for (let j = i; j < i + 3; j++) {
      if (Math.abs(a.pixels[j] - b.pixels[j]) <= 2 / 255) continue;
      count++;
      break;
    }
  }
  return count;
}

/** Compare paired render times in the Crypt and check that restoring the maps restores the frame. */
export async function compareLeather(lab: Lab, { view, canary }: BracerOptions): Promise<Report> {
  await standIn(lab, { biome: 'crypt', facing: 0, view });
  await levelDrawn(lab);
  if (qualityLevel() !== 'verylow' || lab.player.cls.id !== 'ranger') throw new Error('Expected ranger at Very Low');
  const put = rangerLeather(lab.player.model.root);
  const drawing = lab.drawing;
  lab.drawing = true;
  holdAdaptation(true);
  try {
    const frame = async (full: boolean) => {
      put(full);
      await drawnWhole(render);
      return drawFrame(lab);
    };
    const current = await frame(true);
    const plain = await frame(canary);
    const again = await frame(true);
    const difference = changed(current, plain);
    const drift = changed(current, again);
    const name = 'Very Low ranger ' + view + ', ' + current.width + '×' + current.height;
    const text = name + ', ' + difference + ' changed pixels, ' + drift + ' after restoration';
    if (difference <= drift * 2) {
      const problems = canary ? [] : ['Leather change missing or smaller than frame drift'];
      return { text: text + (canary ? ', caught unchanged maps' : ''), problems };
    }
    if (canary) return { text, problems: ['Unchanged maps passed the visibility check'] };
    const cost = await costInTurns(put);
    const noise = await costInTurns(() => {});
    if (!cost || !noise || cost.on <= 0 || cost.off <= 0) return { text, problems: ['Frame timing missing'] };
    const ms = (value: number) => value.toFixed(3);
    const fps = (value: number) => (1000 / value).toFixed(1);
    const clock = fenced() ? 'fenced render' : 'GPU';
    const clear = cost.takes - 2 * cost.error > Math.abs(noise.takes) + 2 * noise.error;
    const lines = [
      text,
      clock + ' frame with maps ' + ms(cost.on) + ' ms, without ' + ms(cost.off) + ' ms',
      clock + ' throughput with maps ' + fps(cost.on) + ' FPS, without ' + fps(cost.off) + ' FPS',
      'Paired saving ' + ms(cost.takes) + ' ±' + ms(cost.error) + ' ms, unchanged control '
        + ms(noise.takes) + ' ±' + ms(noise.error) + ' ms',
      clear ? 'Above control noise, repeat to confirm' : 'No clear gain',
    ];
    return { text: lines.join('\n'), problems: [] };
  } finally {
    put(true);
    holdAdaptation(false);
    lab.drawing = drawing;
  }
}
