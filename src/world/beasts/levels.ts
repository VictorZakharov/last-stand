// How near a sheep or a cow is drawn in each of its four bodies, and how each gives way to the next: over a few metres,
// pixel by pixel (engine/looks/levels.ts), never at once. From up a watchtower each finer one reaches further out, since
// that's where they're looked at from. From Kenneth: "maybe show full detail when able to see them like on towers...
// But transition should be seamless between detail".

export const LEVELS = 4;
/** where each body gives way to the next (m: from, to) */
const WAYS = [[10.5, 14.5], [19, 24], [33, 41]] as const;
/** how far past a body's ground one of them may still have a pixel of it: half a cow's length, and its horns (m) */
export const FULLEST = 1.7;
/** how many times as far out each gives way from up a tower (whole, a flock thirty metres off was 600 thousand
 *  triangles, its locks of wool a third of a pixel each), and how long that takes to come on or go (s) */
const ALOFT = [1.5, 2.6, 2.2] as const, TAKES = 1.2;

let up = 0;
const reach = (k: number): number => 1 + (ALOFT[k] - 1) * up;
/** Where body `k` comes and where it goes, as it is now (m). */
export function bandOf(k: number): readonly [number, number, number, number] {
  const from = WAYS[k - 1], to = WAYS[k], a = k ? reach(k - 1) : 1, b = to ? reach(k) : 1;
  return [from ? from[0] * a : -2, from ? from[1] * a : -1, to ? to[0] * b : 1e5, to ? to[1] * b : 2e5];
}
/** The hero up a tower, or not, a frame on. */
export function looksOut(aloft: boolean, dt: number): void {
  up = Math.max(0, Math.min(1, up + (aloft ? dt : -dt) / TAKES));
}
