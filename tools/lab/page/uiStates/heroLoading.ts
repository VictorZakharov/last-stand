// Hold a real opening before the workers return. Check the clipping box the kit draws for each
// class, including after the view moves, and leave while the models are still outstanding.
import { hallFocus, hallSlots, hallOpen, hallReady } from '../../../../src/game/hall';
import { chill, markWarm } from '../../../../src/game/warm';
import { closeHeroSelect } from '../../../../src/ui/heroSelect';
import { askForHeroes } from '../uiHeroes';
import { boxOf, realWait, type Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';

const pictures: Pictured[] = [];
const layouts = [[1024, 700], [1920, 1080], [844, 390], [384, 832], [360, 740], [1180, 820], [820, 1180]];
const STATE: Steps = {
  order: 61,
  async open(lab) {
    pictures.length = 0;
    await askForHeroes(lab);
    for (let frame = 0; frame < 360 && !hallReady(); frame++) {
      await lab.step(1);
      await realWait(4);
    }
    if (!hallReady()) throw new Error('lab: missing reference models');
    await lab.step(8);
    await lab.madeWhole();
    pictures.push(await lab.screenNow('hero-loading-ready'));
    closeHeroSelect();
    chill('heroes');
    await askForHeroes(lab);
    if (!hallOpen()) throw new Error('lab: heroes: screen blocked on warm-up');
    for (const [i, slot] of hallSlots().entries()) slot.progress = [0.35, 0.57, 0.72][i] ?? 0.5;
    await lab.step(8);
  },
  async check(canary, lab) {
    const problems: string[] = [], lines: string[] = [];
    if (canary) {
      document.querySelector('.hs-form .hs-level')!.classList.add('hidden');
      await lab.step(3);
    }
    for (const [i, slot] of hallSlots().entries()) {
      const form = document.querySelector(`.hs-form[data-c="${slot.id}"]`)!;
      const mask = boxOf(form), level = boxOf(form.querySelector('.hs-level')!);
      const fill = level.height / mask.height;
      lines.push(`  ${slot.id} silhouette: ${Math.round(mask.height)} px, ${Math.round(fill * 100)}% filled`);
      if (!mask.height || Math.abs(fill - slot.progress) > 0.02) problems.push(`${slot.id}: wrong silhouette fill`);
      if (
        i === hallFocus() &&
        (mask.top < -1 || mask.bottom > innerHeight + 1 || mask.left < -1 || mask.right > innerWidth + 1)
      ) {
        problems.push(`${slot.id}: focused silhouette out of view`);
      }
    }
    const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const focused = hallSlots()[hallFocus()];
    const drawing = lab.drawing;
    try {
      lab.drawing = true;
      for (const [width, height] of layouts) {
        void window.__labProgress?.(`heroLoading: checking ${width}x${height}`);
        await lab.showOn({ width, height, ratio: 1 });
        await lab.step(5);
        const form = document.querySelector(`.hs-form[data-c="${focused.id}"]`)!;
        const mask = boxOf(form), panel = boxOf(document.querySelector('.hs-panel')!);
        const label = boxOf(document.querySelector('.hs-choose')!), tabs = boxOf(document.querySelector('.hs-tabs')!);
        if (label.top < 0 || label.bottom > mask.top + mask.height * 0.04 || mask.bottom > tabs.top + 1) {
          problems.push(
            `${width}x${height}: progress at ${Math.round(label.top)}–${Math.round(label.bottom)}, silhouette at ` +
            `${Math.round(mask.top)}–${Math.round(mask.bottom)}, names at ${Math.round(tabs.top)} overlap`
          );
        }
        if (
          mask.height <= 0 ||
          mask.top < -1 ||
          mask.bottom > height + 1 ||
          mask.left < -1 ||
          mask.right > width + 1 ||
          (mask.right > panel.left + 1 && mask.bottom > panel.top + 1)
        ) {
          problems.push(
            `${width}x${height}: silhouette ${Math.round(mask.left)},${Math.round(mask.top)}–` +
            `${Math.round(mask.right)},${Math.round(mask.bottom)} crosses panel ${Math.round(panel.left)},` +
            `${Math.round(panel.top)} or window`
          );
        }
        if (width === 384 || width === 844) pictures.push(await lab.screenNow('hero-loading-' + width));
      }
    } finally {
      lab.drawing = drawing;
      await lab.showOn(original);
      await lab.step(8);
    }
    lines.push(`  focused silhouette and labels checked across ${layouts.length} layouts`);
    return { lines, problems };
  },
  pictures: async () => pictures,
  canary: caught({ name: 'wrong silhouette fill', what: 'a missing fill' }),
  async close() {
    closeHeroSelect();
    markWarm('heroes');
  },
};
export default STATE;
