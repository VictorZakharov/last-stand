import keys from './greataxe.json' with { type: 'json' };
import { prepareStrike, type GreatStep, type StrikeBody } from './greatStep';
import type { ActionState } from '../../types';
import { curve, type Keys } from './motion';

const take = prepareStrike(keys as StrikeBody);
const pace = take.keys.pace!;
// The take starts 0.2 s before the first tap. The game supplies the beat of each cut,
// including haste, waiting for the approach, and drag on contact. Keep all three hits
// on those clocks. Only the distribution of movement within a beat belongs to the pose.
const seconds: Keys = pace.map(([time, beat]) => [beat, time]);
const beats = Array.from({ length: 7 }, (_, beat) => curve(seconds, beat));
// On the chop the cast ends while he still has to gather his boots and lift the head.
// Only the fall and the first half of that recovery need to fit in the cast.
const last = beats[6];
beats[6] = (beats[5] + last) / 2;
const preRoll = 0.2;
const pose = (time: number): GreatStep => ({ take, at: curve(pace, time), time: time + preRoll, travelling: false });

export function swingOf(weapon: string, cut: number, beat: number): GreatStep | undefined {
  if (weapon !== 'Greataxe') return;
  const start = 2 * cut, i = start + (beat < 1 ? 0 : 1);
  // Accelerate the passing step before the right boot lands. Otherwise the last frame
  // before contact has to carry both the change of support and the elbow extension.
  const phase = cut === 1 && beat < 1 ? beat + 0.36 * beat * beat * (1 - beat) : beat;
  const time = beats[i] + (phase - (i - start)) * (beats[i + 1] - beats[i]);
  return pose(time);
}

/** Only for the model's idle frames after the chop. No cast, new hit, target or input lock. */
export function liftFrom(step: GreatStep, dt: number): GreatStep | undefined {
  if (step.travelling || step.at < 5.4 || step.time >= last + preRoll) return;
  return pose(Math.min(last, step.time - preRoll + dt * 1.85));
}

export const lifting = (): ActionState => ({
  name: 'swing', form: 2, t: 1,
  cleave: { chained: true, move: { style: 'greataxe', cut: 'overhead', side: 1 }, beat: 2, enter: 1, drive: 1, next: 0 },
});
