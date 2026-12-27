// Compare the ranger's accessory leather in one Very Low frame (#568).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

export default {
  help: 'compare the ranger’s accessory leather with and without texture maps at Very Low',
  summary: 'the ranger’s accessory leather at Very Low with and without its texture maps, alternating in one scene. '
    + 'Checks the pixels change and return, reports frame cost and a control with no change. '
    + 'Use --view first, third or top. With --canary the reduced version keeps its maps and must be caught.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    boot: { ...COMMON_OPTIONS.boot, default: 'verylow' },
    view: { kind: 'choice', choices: ['first', 'third', 'top'], default: 'first', usage: 'view', help: 'camera' },
    canary: { kind: 'switch', help: 'keep the maps on both sides' },
  },
  check(options) {
    if (options.class !== 'ranger' || options.boot !== 'verylow') {
      throw labError('bracercost needs the ranger at Very Low');
    }
  },
  each(side, options) {
    return side.command('bracerCost', { view: options.view, canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
