// Moonfall's clock, plain numbers alone: how high Lunaveil is at each moment of it, when nothing can reach her, and
// where her shadow goes. The fight, her model, the effects and the tests all read this one clock.
import { MOONFALL } from '../data/foes/lunaveil.ts';

const share = (time: number, from: number, long: number): number => Math.max(0, Math.min(1, (time - from) / long));
const ease = (k: number): number => k * k * (3 - 2 * k);

/** the moments of it (s from its start): she leaves the ground, is out of reach, is at the top, marks the spot, folds
 *  into her dive, strikes it, and pulls free */
export const FALL_AT = (() => {
  const { gather, climb, hunt, lock, dive, stuck } = MOONFALL;
  const top = gather + climb;
  const marked = top + hunt;
  const lands = marked + lock;
  return { leaves: gather, gone: gather + climb * 0.4, top, marked, dives: lands - dive, lands, free: lands + stuck };
})();
export const FALL_TIME = FALL_AT.free + MOONFALL.rise;

/** Whether nothing can reach her `time` into it: from a body's height up till she strikes the ground again. */
export const outOfReach = (time: number): boolean => time >= FALL_AT.gone && time < FALL_AT.lands;

export interface FallPose {
  /** her height over her hover (m) */
  high: number;
  /** each 0 to 1: gathered to spring, beating hard up, folded for the dive, stuck in her crater */
  crouch: number;
  climb: number;
  dive: number;
  stuck: number;
}

export function fallPose(time: number): FallPose {
  const { gather, climb, dive, height, rise } = MOONFALL;
  const up = share(time, gather, climb), down = share(time, FALL_AT.dives, dive);
  const landed = time >= FALL_AT.lands;
  const free = ease(share(time, FALL_AT.free, rise));
  return {
    // (off the ground slowly, each beat faster than the last; folded, she drops as a stone)
    high: landed ? 0 : height * up ** 1.8 * (1 - down ** 1.7),
    crouch: ease(share(time, 0, gather * 0.62)) * (1 - share(time, gather, 0.16)),
    climb: up > 0 ? 1 - share(time, FALL_AT.dives - 0.25, 0.25) : 0,
    dive: ease(share(time, FALL_AT.dives - 0.12, 0.2)) * (landed ? 0 : 1),
    stuck: landed ? 1 - free : 0,
  };
}

/** Her shadow's next place: after the hero at its own pace, never past `edge` from the arena's middle. */
export function stalk(
  from: { x: number; z: number }, to: { x: number; z: number }, dt: number, edge: number,
): { x: number; z: number } {
  const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz);
  const step = far > 0 ? Math.min(1, MOONFALL.pace * dt / far) : 0;
  const x = from.x + dx * step, z = from.z + dz * step, out = Math.hypot(x, z);
  const held = out > edge ? edge / out : 1;
  return { x: x * held, z: z * held };
}
