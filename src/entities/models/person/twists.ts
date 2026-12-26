// A forearm's turn shared out along it. A hand turns up to a half turn about the forearm; by
// one bone each, the skin between them wrung to nothing at the wrist (Odo's, his hand on his hip). So a forearm has
// `TWISTS` bones more, each turned by its share, and each point goes by the two it lies between.

/** how many bones an arm has beside its forearm's own, the last turned as its hand is */
export const TWISTS = 3;
const SIDES = ['L', 'R'];

/** What part of a body is bound to, for `sharedTwist`. */
interface Bound { positions: Float32Array; joints: Uint16Array; weights: Float32Array }

/** `part`'s points bound to a forearm shared among it and its `TWISTS` bones, numbered from `first`, the left arm's
 *  first; `names` and `rest` the body's joints and where each is in him at rest. */
export function sharedTwist({ positions, joints, weights }: Bound, names: string[], rest: Float32Array, first: number): void {
  for (const [arm, side] of SIDES.entries()) {
    const forearm = names.indexOf(`forearm.${side}`), hand = names.indexOf(`hand.${side}`);
    const from = [0, 1, 2].map((axis) => rest[3 * forearm + axis]);
    const way = from.map((value, axis) => rest[3 * hand + axis] - value);
    const long = way.reduce((sum, value) => sum + value * value, 0);
    const boneAt = (n: number): number => (n === 0 ? forearm : first + arm * TWISTS + n - 1);
    for (let point = 0; point < positions.length / 3; point++) {
      const slots = [0, 1, 2, 3].map((slot) => 4 * point + slot);
      const own = slots.find((slot) => joints[slot] === forearm && weights[slot] > 0);
      if (own === undefined) continue;
      const along = way.reduce((sum, value, axis) => sum + value * (positions[3 * point + axis] - from[axis]), 0) / long;
      const at = Math.min(1, Math.max(0, along)) * TWISTS, before = Math.min(TWISTS - 1, Math.floor(at)), past = at - before;
      const spare = slots.find((slot) => weights[slot] === 0);
      if (spare === undefined) {
        joints[own] = boneAt(past > 0.5 ? before + 1 : before);
        continue;
      }
      [joints[own], joints[spare]] = [boneAt(before), boneAt(before + 1)];
      [weights[own], weights[spare]] = [weights[own] * (1 - past), weights[own] * past];
    }
  }
}
