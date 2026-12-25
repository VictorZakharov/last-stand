// A finished sword taken from where it hangs or lies and put where it goes next, by the smith into his crate
// (smithPacks.ts) and by Odo onto his rack (odoRacks.ts): one at a time and in both hands, his one hand round its grip and
// the other under its blade, carried level across before him, so no blade ever comes near either's body (from Kenneth:
// "blacksmith putting swords through him"; "need to imrpove. and the way they get placed").
import { Quat, Vec3 } from '../engine/api/index.ts';
import { smooth } from '../util';
import type { Errands, Mark, Work } from './errands';
import { laid, type Tool } from './smithTools';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** where on it his hands go: up its grip and down its blade from its guard (m), and how thick it is there */
const GRIP = { along: 0.066, r: 0.0155 }, BLADE = { along: -0.46, r: 0.012, slide: [-0.5, -0.2] as [number, number] };
/** how he carries it: its guard off to his grip's side, how high, how far before him (m) */
const CARRIED = { aside: 0.25, high: 1.04, ahead: 0.43 };

/** A place a sword hangs or lies in (his ground's frame): its guard there, the way its hilt points, the way its flat
 *  faces; and the way it's lifted off it, and how far (m). */
export interface SwordPlace { at: Vec3; up: Vec3; face: Vec3; off: Vec3; bends?: number; sinks?: number; /** down on his knee to it */ kneels?: boolean }

/** The sword `tool` taken from `from`, he stood at `at` before it, and put at `to` from `there`, walked `by` (come to `at` by way of `comes`). `taken` and
 *  `put` are told as it leaves its place and as it's in the next. */
export function* oneSword(life: Errands, tool: Tool, from: SwordPlace, at: Mark, to: SwordPlace, there: Mark, by: readonly (readonly [number, number])[], taken: () => void, put: () => void, comes: readonly (readonly [number, number])[] = []): Work {
  yield* life.walk(at, ...comes);
  const q = new Quat(), p = V(), up = V();
  // (his hand on the hilt is the one on its side)
  const m = life.mineWay(1, 0, 0).dot(to.up.clone().applyAxisAngle(V(0, 1, 0), at.yaw - there.yaw)) > 0 ? -1 : 1, main: 0 | 1 = m > 0 ? 1 : 0, other: 0 | 1 = m > 0 ? 0 : 1;
  const hold = (i: 0 | 1, on: boolean): void => {
    const grip = on ? { tool, ...(i === main ? GRIP : BLADE), elbow: i === main ? 0.4 : 0.3 } : null;
    if (i) life.right = grip; else life.left = grip;
  };
  const lies = (place: SwordPlace, off: number, still: boolean): void => { tool.still = still; tool.to(p.copy(place.at).addScaledVector(place.off, off), laid(place.up, place.face, q), life.dt); };
  // (level across him, its flat to him: brought there from upright or from flat, it only ever turns before him)
  const carries = (): void => {
    const { aside, high, ahead } = CARRIED;
    tool.still = false;
    tool.to(life.mine(-m * aside, high + 0.006 * Math.sin((life.at.x + life.at.z) * 8), ahead, p), laid(up.copy(life.mineWay(-m, 0.05, 0)), life.mineWay(0, 0.35, -1), q), life.dt);
  };
  const { bends = 0.12, sinks = 0.02, kneels = false } = from;
  life.look = from.at.clone();
  lies(from, 0, true);
  tool.node.position.copy(tool.at);
  // (low down, he's on one knee before his hands go to it: reached for from his feet, they never came to it, and it
  // floated up to them, from Kenneth: "have him kneel or something")
  if (kneels) {
    life.body.kneel = 1;
    yield* life.act(0.95, (s) => { lies(from, 0, true); life.settle(bends * 0.45 * smooth(s), 0, 0); });
  }
  hold(main, true);
  yield* life.act(0.42, (s) => { lies(from, 0, true); life.settle(bends * (kneels ? 0.45 + 0.55 * smooth(s) : smooth(s)), -m * 0.08, sinks * smooth(s)); });
  hold(other, true);
  yield* life.act(kneels ? 0.75 : 0.48, () => { lies(from, 0, true); life.settle(bends, 0, sinks); });
  tool.node.visible = tool.taken = true;
  taken();
  // off it, straight, and then up before him
  yield* life.act(kneels ? 0.75 : 0.55, (s) => { lies(from, smooth(s), false); life.settle(bends * (1 - (kneels ? 0.6 : 0.3) * s), 0, sinks * (1 - 0.3 * s)); });
  tool.ease(0.7);
  life.look = null;
  life.bring = carries;
  const rises = kneels ? 0.4 : 0.6;
  yield* life.act(kneels ? 0.95 : 0.62, (s) => { if (s > 0.25) life.body.kneel = 0; carries(); life.settle(0.05 + bends * rises * (1 - smooth(s)), 0, 0.01 + sinks * rises * (1 - s)); });
  yield* life.walk(there, ...by);
  life.bring = null;
  life.look = to.at.clone();
  // over its place, let down into it in both hands, the blade's let go first, then the hilt's
  const low = to.bends ?? 0.12, down = to.sinks ?? 0.02;
  tool.ease(0.75);
  yield* life.act(0.8, (s) => { lies(to, 1, false); life.settle(0.05 + (low * 0.55 - 0.05) * smooth(s), 0, 0.01 + down * 0.5 * smooth(s)); });
  yield* life.act(0.7, (s) => { lies(to, 1 - smooth(s), s > 0.6); life.settle(low * (0.55 + 0.45 * smooth(s)), 0, down * (0.5 + 0.5 * smooth(s))); });
  lies(to, 0, true);
  put();
  tool.node.visible = tool.taken = false;
  hold(other, false);
  yield* life.act(0.16, () => { lies(to, 0, true); life.settle(low, 0, down); });
  hold(main, false);
  life.look = null;
  yield* life.act(0.42, (s) => life.settle(low * (1 - smooth(s)) + 0.03, 0, down * (1 - s) + 0.01));
}
