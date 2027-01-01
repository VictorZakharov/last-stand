// The studio has its own clock and can replace the live keys with a rough take.
import { swingOf as live } from '../../src/entities/models/greataxe';
import { active } from './strikeBody';
export { lifting, liftFrom } from '../../src/entities/models/greataxe';

/** Play the rough take at its own pace, falling back to the shipped motion outside the take. */
export const swingOf: typeof live = (weapon, cut, beat) => {
  if (!active) return live(weapon, cut, beat);
  if (!active.take) return;
  return { take: active.take, at: cut * 2 + beat, time: active.time, travelling: true };
};
