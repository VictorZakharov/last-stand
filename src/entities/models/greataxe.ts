import axeKeys from './greataxe.json' with { type: 'json' };
import maulKeys from './maul.json' with { type: 'json' };
import { prepareStrike, type GreatStep, type StrikeBody } from './greatStep';
import type { ActionState } from '../../types';
import { curve, type Keys } from './motion';

// The studio starts 0.2 s before the first tap. The game still owns contact, haste and hit drag.
// Map each half-cut separately so the recorded hits land at beats 1, 3 and 5 on any cast clock.
const preRoll = 0.2;
function score(keys: StrikeBody) {
  const take = prepareStrike(keys), pace = keys.pace!;
  const seconds: Keys = pace.map(([time, beat]) => [beat, time]);
  const beats = Array.from({ length: 7 }, (_, beat) => curve(seconds, beat));
  // The cast ends halfway through gathering his boots and lifting the head.
  const last = beats[6];
  beats[6] = (beats[5] + last) / 2;
  const pose = (time: number): GreatStep => ({ take, at: curve(pace, time), time: time + preRoll, travelling: false });
  return { take, beats, last, pose };
}

const axe = score(axeKeys as StrikeBody);
const maul = score({ ...maulKeys as StrikeBody,
  stance: {
    hips: [[0, -0.43], [0.54, -0.4], [0.9, 0.025], [1.292, 0.2], [1.67, 0.462], [2.1, 0.565], [2.7, 0.698], [3.7, 0.78]],
    L: [[0.455, -0.43], [0.835, 0.025], [1.56, 0.025], [1.909, 0.47], [2.294, 0.47], [2.598, 0.72],
      [3.54, 0.72], [3.85, 0.776]],
    R: [[0.878, -0.23], [1.573, 0.51], [3.142, 0.51], [3.428, 0.776]],
  },
  wound: [[-0.30, 0.41, 0.86], [-0.20, -0.56, -0.80], [0.07, 0.78, 0.62]],
});

export function swingOf(weapon: string, cut: number, beat: number): GreatStep | undefined {
  const motion = weapon === 'Maul' ? maul : weapon === 'Greataxe' ? axe : undefined;
  if (!motion) return;
  const { beats, pose } = motion;
  const start = 2 * cut, i = start + (beat < 1 ? 0 : 1);
  // Accelerate the passing step before the right boot lands. Otherwise the last frame
  // before contact has to carry both the change of support and the elbow extension.
  const phase = cut === 1 && beat < 1 ? beat + 0.36 * beat * beat * (1 - beat) : beat;
  const time = beats[i] + (phase - (i - start)) * (beats[i + 1] - beats[i]);
  return pose(time);
}

/** Only for the model's idle frames after the chop. No cast, new hit, target or input lock. */
export function liftFrom(step: GreatStep, dt: number): GreatStep | undefined {
  const { last, pose } = step.take === maul.take ? maul : axe;
  if (step.travelling || step.at < 5.4 || step.time >= last + preRoll) return;
  return pose(Math.min(last, step.time - preRoll + dt * 1.85));
}

export const lifting = (step: GreatStep): ActionState => ({
  name: 'swing', form: 2, t: 1,
  cleave: { chained: true, move: { style: step.take === maul.take ? 'maul' : 'greataxe', cut: 'overhead', side: 1 },
    beat: 2, enter: 1, drive: 1, next: 0 },
});
