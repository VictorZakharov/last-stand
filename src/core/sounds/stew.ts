import { noise } from '../audio';

/** A wooden spoon pushing through thick soup. A wet pull followed by the
 * quieter eddy behind it, with no bell tone from a struck drinking cup. */
export function stirSoup(level: number, grain: number) {
  noise({ dur: 0.46, freq: 327 * grain, sweep: 186, gain: 0.028 * level, attack: 0.087, q: 1.7 });
  noise({ dur: 0.39, freq: 803 * grain, sweep: 1297, gain: 0.013 * level, attack: 0.16, q: 3.7 });
  noise({ dur: 0.13, freq: 1489 * grain, sweep: 690, gain: 0.007 * level, attack: 0.037, q: 5 });
}
