import { noise } from '../audio';

/** Short damp friction at the bowl and a softer pass on the dry board. */
export function rubbing(level: number, grain: number, scrub: boolean) {
  noise({ dur: scrub ? 0.17 : 0.25, freq: grain * (scrub ? 1530 : 2450), sweep: scrub ? 530 : 870,
    gain: (scrub ? 0.031 : 0.023) * level, attack: scrub ? 0.034 : 0.072, q: 0.82 });
  noise({ dur: 0.14, freq: grain * 420, sweep: 255, gain: 0.009 * level, attack: 0.04, q: 2.2 });
}
