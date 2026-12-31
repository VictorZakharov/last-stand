// Sample the engine's actual artwork, not the picture key or the clock.
// The surroundings of the dialog include a moving village, so crop to the art.
import { drawnFor } from '../../../src/ui/kit/press';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import coopCreate from './uiStates/coopCreate';
import homestead from './uiStates/homestead';

const scenes = [
  { name: 'camp', state: coopCreate, selector: '.coop-create .coop-camp', control: '#btn-coop-host' },
  { name: 'house', state: homestead, selector: '.home-scene', control: '.home-row' },
];

// Read centres in the rendered frame. The light follows the tents in camp
// and the cottage behind the fence at home. The divider stays put.
async function sweep(lab: Lab, name: string, selector: string, area: DOMRect, still: boolean, problems: string[]) {
  const { x, y, width, height } = area;
  const layers = drawnFor(document.querySelector(selector + ' .scene-light')!)?.inside;
  if (!layers || layers.length !== 4) throw new Error(name + ': missing scenery');
  const centres = () => layers.map(panel => {
    const r = panel.rect()!;
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  });
  const rest = centres();
  const offset = () => centres().map((p, i) => ({ x: p.x - rest[i].x, y: p.y - rest[i].y }));
  const travel = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);
  for (const sign of [1, -1]) {
    await lab.mouseTo({ x: x + width * (.5 - .4 * sign), y: y + height * (.5 - .35 * sign) });
    await lab.step(22);
    const points = offset();
    const [far, near, glow, trim] = points;
    const source = name === 'house' ? far : near;
    if (still) {
      if (points.some(p => travel(p) > .1)) problems.push(name + ': parallax under reduced motion');
    } else if (!(near.x * sign > far.x * sign && far.x * sign > 0 && near.y * sign > 0
      && Math.abs(near.x) < width * .02 && Math.abs(near.y) < height * .03)) {
      problems.push(name + ': wrong parallax depth or direction ' + JSON.stringify(points));
    }
    if (travel(trim) > .1 || Math.hypot(glow.x - source.x, glow.y - source.y) > .6)
      problems.push(name + ': displaced trim or light');
  }
  await lab.mouseTo({ x: x + width / 2, y: y + height + 12 });
  await lab.step(1);
  if (!still && travel(offset()[1]) < 1) problems.push(name + ': snapped back on leave');
  await lab.step(55);
  if (offset().some(p => travel(p) > .4)) problems.push(name + ': failed to return to centre');
}

/** Sample the artwork the engine actually drew for each dialog. */
export async function checkDialogArt(lab: Lab, { canary, film }: { canary: boolean; film: boolean }): Promise<Report> {
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const { name, state, selector, control } of scenes) {
    for (const reduced of [true, false]) {
      try {
        await lab.reduceMotion(reduced || canary);
        await lab.mouseTo({ x: 1, y: 1 });
        await state.open(lab);
        await lab.step(36);
        const area = () => boxOf(document.querySelector(selector)!);
        const button = () => boxOf(document.querySelector(control)!);
        const { x, y, width, height } = area();
        if (width < 100 || height < 35) {
          problems.push(name + ': illustration missing (use a desktop viewport)');
          continue;
        }
        const position = () => [area(), button()].map(r => [r.x, r.y, r.width, r.height].join(',')).join('/');
        const start = position();
        await sweep(lab, name, selector, area(), reduced || canary, problems);
        const record = film && !reduced;
        // In the ordinary check sample only the focus of each illustration.
        // A moving cloud over the moon mustn't pass for a dancing fire.
        const clip = film ? { x, y, width, height } : { x: x + width * .42, y, width: width * .16, height };
        const count = record ? 120 : 6;
        const seen = new Set<string>();
        for (let i = 0; i < count; i++) {
          if (record) {
            const wave = Math.sin(i * 2 * Math.PI / count);
            await lab.mouseTo({ x: x + width * (.5 + wave * .44), y: y + height * (.5 + wave * .35) });
          }
          if (i) await lab.step(record ? 2 : 9);
          if (position() !== start) {
            problems.push(name + ': illustration or control moved');
            break;
          }
          const id = name + (reduced ? '-still-' : '-') + String(i).padStart(3, '0');
          const picture = await lab.screenNow(id, [], clip);
          seen.add(picture.tiles[0].png);
          if (record || !i) moments.push(picture);
        }
        const moving = seen.size > count / 2;
        if (reduced && seen.size !== 1) problems.push(name + ': moved under reduced motion');
        if (!reduced && moving === canary) problems.push(name + (canary ? ': freeze missed' : ': motion missing'));
        lines.push(name + (reduced ? ' reduced' : canary ? ' frozen canary' : ' moving')
          + ' ' + seen.size + ' distinct ' + (seen.size === 1 ? 'frame' : 'frames') + ' of ' + count);
      } finally {
        await state.close(lab);
        await lab.reduceMotion(still);
      }
    }
  }
  return { moments, problems, text: lines.join('\n') };
}
