import { noise } from '../audio';

/** The timbers take the load first. The jet reaches the glazed cup later. */
export function cider(level: number, grain: number, splash: boolean) {
  if (splash) {
    noise({ dur: 1.23, freq: grain * 1210, sweep: 2460, gain: 0.023 * level, attack: 0.32, q: 1.9 });
    noise({ dur: 0.54, freq: grain * 734, sweep: 997, gain: 0.012 * level, attack: 0.096, q: 6 });
  } else {
    noise({ dur: 0.96, freq: grain * 195, sweep: 112, gain: 0.041 * level, attack: 0.17, q: 5.4 });
    noise({ dur: 0.086, freq: grain * 474, sweep: 187, gain: 0.023 * level, attack: 0.007, q: 4 });
  }
}
