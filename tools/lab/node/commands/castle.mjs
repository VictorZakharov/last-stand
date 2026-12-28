// Touch entry, talk targets and the full return trip through Highwarden.
import { asText, problemsIn, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'take the touch controls from the village through both Castle doors and back, checking the speakers on arrival',
  options: {
    ...COMMON_OPTIONS,
    view: SETUP_OPTIONS.view,
    canary: { kind: 'switch', help: 'withhold the smith on arrival to test the missing speaker check' },
    key: { kind: 'switch', help: 'hold E at the keep instead of sending touch through the browser driver' },
    furniture: { kind: 'switch',
      help: 'check hip motion approaching beds and chairs on both floors without the trip from the arch' },
    entry: { kind: 'switch', help: 'stop after the keep opens, before the furniture and return route' },
    tune: SETUP_OPTIONS.tune,
  },
  each(side, options) {
    return side.command('castle', { canary: Boolean(options.canary), entry: Boolean(options.entry),
      key: Boolean(options.key), furnitureOnly: Boolean(options.furniture), view: options.view,
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
