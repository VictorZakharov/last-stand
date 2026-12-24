// Two roosters' scuffle, as it goes from its first look to its last crow: round each other with their necks low and their
// hackles raised, three leaps at each other with their wings beating and their feet thrown forward, then one gives way
// and the other crows. Nothing of the village is known here: game/roosterScuffle.ts says when and where, and the lab
// films it. From Kenneth: "have them fight once in a while with eachother".
import { ramp } from './pelt';

/** How one of them is: how far from the middle between them (m), how far round it the two have gone (rad), how high he is
 *  (m), and how he's held (`Pose`; `beat` how many strokes of his wings in). */
export interface Stance { off: number; round: number; high: number; air: number; kick: number; flap: number; ruff: number; low: number; crow: number; beat: number }

/** how far apart they stand as it begins, from the middle (m) */
export const STANDS = 0.52;
/** each leap: when (s), and how high (m) */
const LEAPS = [[2.9, 0.2], [3.95, 0.27], [5.05, 0.18]] as const;
const LEAP = 0.5, LAG = 0.09;
/** how many times a rooster's wings beat a second */
export const BEATS = 4.4;
/** when the one who gives way turns and runs, and when it's all over (s) */
export const GIVES_WAY = 6.5, LASTS = 10.4;
/** when the other crows, and how long a crow is (s) */
export const CROWS = 8.3, CROW = 1.75;

/** How far into a crow he is, `t` (s) from its start: his neck up and his beak open (0 to 1). */
export const crowing = (t: number): number => ramp(0, 0.28, t) * ramp(CROW, CROW - 0.3, t);

/** how long he beats his wings before he crows about the yard (s) */
export const CLAPS = 1.05;
/** Him `t` seconds into calling out over the yard: up tall with his wings beating, then his crow. */
export const calling = (t: number): Pick<Stance, 'flap' | 'beat' | 'crow'> => ({ flap: ramp(0, 0.24, t) * ramp(CLAPS + 0.05, CLAPS - 0.25, t), beat: Math.max(0, t - 0.1) * BEATS, crow: crowing(t - CLAPS) });

/** The two of them `t` seconds in; `side` 0 or 1, and which of them `wins`. */
export function stanceAt(t: number, side: 0 | 1, wins: 0 | 1): Stance {
  const won = side === wins, over = won ? ramp(GIVES_WAY + 0.9, GIVES_WAY + 1.8, t) : ramp(GIVES_WAY - 0.25, GIVES_WAY + 0.1, t);
  const now: Stance = { off: STANDS - 0.14 * ramp(0.4, 2.6, t), round: 0, high: 0, air: 0, kick: 0, flap: 0, ruff: ramp(0, 0.75, t) * (1 - over), low: 0, crow: 0, beat: t * BEATS };
  // (round each other as they stare)
  const goes = Math.min(1.8, Math.max(0, t - 0.7));
  now.round = 0.42 * goes * goes / (goes + 0.35);
  let leaping = 0;
  LEAPS.forEach(([at, high], k) => {
    const u = (t - at - (k % 2 === side ? 0 : LAG)) / LEAP, on = Math.min(1, Math.max(0, u));
    now.high += high * 4 * on * (1 - on);
    now.air += ramp(0, 0.16, on) * ramp(1, 0.84, on);
    now.kick += ramp(0.12, 0.42, on) * ramp(0.95, 0.68, on);
    now.flap = Math.max(now.flap, ramp(-0.6, -0.05, u) * ramp(1.75, 1.1, u));
    // (thrown down as he leaves the ground)
    if (u > -0.7 && u < 1.8) now.beat = u * LEAP * BEATS + 1;
    leaping = Math.max(leaping, ramp(-0.4, 0, u) * ramp(1.35, 1, u));
    // (in at each other, and thrown apart as they come down; round a little by each)
    now.off += -0.15 * Math.sin(Math.PI * on) ** 2 + 0.05 * ramp(0.7, 1, u) * ramp(2.1, 1.3, u);
    now.round += 0.34 * ramp(0, 1, on);
  });
  // (their heads up and down before each other, together)
  const stares = ramp(0.35, 1.1, t) * (1 - ramp(GIVES_WAY - 0.5, GIVES_WAY, t));
  now.low = stares * (1 - leaping) * (0.72 + 0.28 * Math.sin(t * 5.4 + side * 0.5));
  if (won) {
    now.flap = Math.max(now.flap, 0.85 * ramp(GIVES_WAY + 0.8, GIVES_WAY + 1, t) * ramp(GIVES_WAY + 1.6, GIVES_WAY + 1.4, t));
    now.crow = crowing(t - CROWS);
  }
  return now;
}
