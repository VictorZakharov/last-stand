// `npm run lab -- aimline`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab aimline`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ranger\'s aim line against the arrow it starts from (from the owner\'s screenshots of the line '
    + 'crossing his torso, off the arrow): each bow base drawn and the aim whipped across 120, -100 and 40 degrees; '
    + 'on every frame the line\'s first point must stand within 3 cm of the nocked arrow\'s middle as posed that frame, '
    + 'and once the pose has settled its direction within 1 degree of the arrow\'s (`--canary`: the line made before '
    + 'the pose, as it was, which must be caught)',
  help: 'the aim line of each bow base must start on the arrow, frame by frame, through a quick turn of the aim',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    canary: {
      kind: 'switch',
      help: 'make the aim line before the pose is made each frame, as it was: its origin lags the arrow, and must be caught',
    },
  },
  each(side, options) {
    return side.command('aimLine', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
