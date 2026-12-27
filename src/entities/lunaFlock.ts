// The boss owns the beats. The flock samples its target on release, then all four pulses share that spot.
import { FLOCK, FLOCK_TIME } from '../data/foes/lunaveil.ts';
import type { XZ } from '../types';

export function flockBeats(aim: () => XZ, launch: (x: number, z: number) => void,
  poison: (x: number, z: number) => void): [number, () => void][] {
  const { gather, flight, pulses, every } = FLOCK;
  let x = 0, z = 0;
  const beats: [number, () => void][] = [[gather / FLOCK_TIME, () => {
    ({ x, z } = aim());
    launch(x, z);
  }]];
  for (let i = 0; i < pulses; i++) {
    beats.push([(gather + flight + i * every) / FLOCK_TIME, () => poison(x, z)]);
  }
  return beats;
}

export function inFlock(hero: { active: boolean; airborne: boolean; pos: XZ; radius: number }, x: number, z: number): boolean {
  return hero.active && !hero.airborne && Math.hypot(hero.pos.x - x, hero.pos.z - z) < FLOCK.radius + hero.radius * 0.5;
}
