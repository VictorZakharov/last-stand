// The boss owns the beats of her poison dust. It's aimed as it leaves her wings, then every tick shares that spot.
import { DUST } from '../data/foes/lunaveil.ts';
import type { XZ } from '../types';

/** how long she shakes and fans it, from first to last (s), and how wide it lies (m) */
export const DUST_TIME = DUST.gather + DUST.flight + (DUST.pulses - 1) * DUST.every + DUST.recover;
export const dustRadius = (phase: number): number => DUST.radius + (phase ? DUST.wider : 0);

export function dustBeats(aim: () => XZ, shed: (x: number, z: number) => void,
  poison: (x: number, z: number) => void): [number, () => void][] {
  const { gather, flight, pulses, every } = DUST;
  let x = 0, z = 0;
  const beats: [number, () => void][] = [[gather / DUST_TIME, () => {
    ({ x, z } = aim());
    shed(x, z);
  }]];
  for (let i = 0; i < pulses; i++) {
    beats.push([(gather + flight + i * every) / DUST_TIME, () => poison(x, z)]);
  }
  return beats;
}

export function inDust(hero: { active: boolean; airborne: boolean; pos: XZ; radius: number },
  x: number, z: number, radius: number): boolean {
  return hero.active && !hero.airborne && Math.hypot(hero.pos.x - x, hero.pos.z - z) < radius + hero.radius * 0.5;
}
