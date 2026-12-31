// Power Strike against a second slam and the other enemies' windups.
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** Check attack cancellation and a clean strike on the same hero. */
export default {
  summary: 'Power Strike against a second Brute slam and the other enemies’ windups (`commands/interrupt.md`)',
  help: 'check that a Power Strike stops pending enemy hits',
  options: {
    canary: { kind: 'switch', help: 'restore a cancelled slam before its impact' },
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
  },
  each(side, options) {
    return side.command('interrupt', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
