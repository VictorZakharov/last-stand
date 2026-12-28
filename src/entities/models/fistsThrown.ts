// Which of his bare fists is on its way to a foe, for the streak it leaves (`Model.swung`): not as it's drawn back, held or
// brought home, when it goes as fast and would streak too.
import type { ActionState } from '../../types';

/** each blow's shares of its pose's time from the fist leaving to its arm at full stretch */
const OUT = { punch: [0.38, 0.62], rampage: [0.2, 0.7], pounce: [0.55, 0.8], hook: [0.42, 0.78], slam: [0.48, 0.74] } as const;

const within = (share: number, [from, to]: readonly [number, number]): boolean => share >= from && share <= to;
const NONE = { left: false, right: false }, BOTH = { left: true, right: true };

/** `lead`: whether a punch now is his left hand's. */
export function fistsThrown(action: ActionState, lead: boolean): { left: boolean; right: boolean } {
  const { name, t } = action;
  if (name === 'punch') return within(t, OUT.punch) ? { left: lead, right: !lead } : NONE;
  if (name === 'rampage') {
    const beat = action.beat ?? 0, blow = Math.floor(beat), first = blow % 2 === 0;
    return within(beat - blow, OUT.rampage) ? { left: first, right: !first } : NONE;
  }
  if (name === 'pounce') return within(t, OUT.pounce) ? BOTH : NONE;
  if (name !== 'wrath') return NONE;
  if (action.form) return within(t, OUT.slam) ? BOTH : NONE;
  return within(t, OUT.hook) ? { left: false, right: true } : NONE;
}
