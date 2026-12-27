import { noise } from '../audio';

/** A short brittle snap followed by a softer crumble. */
export function crunch(level: number, grain: number) {
  noise({ dur: 0.043, freq: 3480 * grain, sweep: 1610, gain: 0.058 * level, attack: 0.002, q: 1.8 });
  noise({ dur: 0.126, freq: 1940 * grain, sweep: 640, gain: 0.048 * level, attack: 0.025, q: 2.6 });
  noise({ dur: 0.19, freq: 3670 * grain, sweep: 2370, gain: 0.017 * level, attack: 0.085, q: 0.8 });
}
