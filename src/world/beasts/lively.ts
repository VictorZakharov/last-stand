// What an animal does of itself over its walk and its holds, each part in its own time (`Kind.lives`): an ear that flicks
// at a fly, a tail thrown at one, the jaw going round on the cud, the tug as the grass tears. All of it is read off the
// animal's own clock, so two games that pose it at one time pose it the same. From Kenneth: "I expect great animations";
// and of the goats, before they had any: "too robotic".

import type { Hold } from './quadruped';

/** What a hold has to be for half of it and half of `from` to come to `half` (a `kneel`, met half way down to lie). */
export function halfway(half: Hold, from: Hold): Hold {
  const out: Hold = { ...half };
  for (const key of ['y', 'z', 'pelvis', 'loin', 'ribs', 'neck', 'head', 'front', 'wrist', 'hind', 'hock', 'spread', 'lids'] as const) out[key] = half[key] * 2 - from[key];
  return out;
}

/** What's added to an animal's pose, rad: its neck, its head and its jaw nose down, `yaw` and `roll` its head turned and
 *  tipped, `grind` its jaw thrown to the side; each ear's lift, turn forward and twist; its tail swung to the side a
 *  joint, and lifted. */
export interface Lively {
  neck: number; head: number; yaw: number; roll: number; jaw: number; grind: number; shiver: number;
  earL: [lift: number, ahead: number, twist: number]; earR: [lift: number, ahead: number, twist: number];
  swing: (joint: number) => number; lifts: number;
}

/** 0 to 1 by a whole number, the same everywhere. */
export const chance = (n: number, salt: number): number => {
  let h = Math.imul(n | 0, 374761393) + Math.imul(salt | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const soft = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
/** Up from `a`, down by `b`, nothing outside them. */
export const bump = (x: number, a: number, b: number): number => (x <= a || x >= b ? 0 : Math.sin((x - a) / (b - a) * Math.PI) ** 2);

/** Somewhere from -1 to 1 it goes to and stays at, another every `every` s or so, over there in `takes`. */
export function drifts(t: number, every: number, takes: number, salt: number): number {
  const n = Math.floor(t / every), starts = (n + chance(n, salt + 1) * 0.55) * every, to = chance(n, salt) * 2 - 1, from = chance(n - 1, salt) * 2 - 1;
  return from + (to - from) * soft((t - starts) / takes);
}

/** How long ago the last of some sudden things was (s), and which it was: one in `often` of every `every` s, at no set time. */
export function since(t: number, every: number, often: number, salt: number): { ago: number; which: number } | null {
  for (let n = Math.floor(t / every), k = 0; k < 2; k++, n--) {
    if (chance(n, salt) > often) continue;
    const ago = t - (n + chance(n, salt + 5) * 0.8) * every;
    if (ago >= 0) return { ago, which: n };
  }
  return null;
}
