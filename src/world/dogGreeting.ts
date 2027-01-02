// A pause on the lane between the inn and Kiln End. An invitation is
// only live while the resident is actually visible outdoors. The sheepdog
// still chooses whether to come, and has to sit facing the waiting hand.
import type { Resident } from '../data/neighbourTalk';
import type { Roaming } from '../game/villageAnimals';
import { progress } from './cottageBed';

export const LANE = { x: 5.2, z: 3.5, facing: 0.8 };
const s = Math.sin(LANE.facing), c = Math.cos(LANE.facing);
export const DOG_FORWARD = 0.705, DOG_SIDE = -0.254;
export const MEET = {
  x: LANE.x + DOG_FORWARD * s + DOG_SIDE * c,
  z: LANE.z + DOG_FORWARD * c - DOG_SIDE * s,
  yaw: LANE.facing - Math.PI,
};
export const invitation: { who?: Resident; time: number; contact: number; dog?: Roaming; stroke?: ReturnType<typeof stroke> }
  = { time: 0, contact: 0 };

export function stroke(t: number) {
  const ease = (a: number, b: number) => progress(t, a, b);
  const touch = ease(1.36, 1.88) * (1 - ease(5.84, 6.35));
  const along = 0.89 * ease(1.85, 2.75) - 0.78 * ease(2.82, 3.37)
    + 0.81 * ease(3.41, 4.35) - 0.41 * ease(4.38, 4.94) + 0.26 * ease(4.96, 5.58);
  return { touch, along, flatPalm: true };
}

export function settled(a: Roaming) {
  return a.bout === 'neighbour' && !a.way.length && a.beast.root.visible && a.pose.sit > 0.87
    && Math.cos(a.facing - MEET.yaw) > 0.978 && Math.hypot(a.x - MEET.x, a.z - MEET.z) < 0.095;
}

export function dogHead() {
  const dog = invitation.dog;
  if (!dog || !settled(dog)) return;
  return dog.beast.root.getObjectByName('head');
}
