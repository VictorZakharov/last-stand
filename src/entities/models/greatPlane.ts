// The one plane each two-hander's head flies in. A heavy head goes the way it was set off: it can be driven on or stopped,
// never sent another way in mid air (from the owner: "two handed (axe) from side should not change trajectory in mid
// flight, cause its heavy right?"). The cuts' keys say where his hands go and roughly where the haft points; his body's
// turn, fold and bank then carried the head off its line by up to 60 cm. Here the haft is turned the little it takes to
// keep the head in its cut's plane, from the top of the wind-up till the cut is spent. `npm run pose` reads it (`arc.ts`).
import { Vec3, type Node } from '../../engine/api/index.ts';
import { CUT, kindOf } from '../../combat/chainLinks';
import type { Held } from '../../combat/swordHew';
import { smooth } from '../../util.ts';

/** a plane by the way it faces (his own space: left, up, ahead) and a point of it, where the head lands (m) */
interface Plane { faces: Vec3; lands: Vec3 }
type Side = 'open' | 'back';
const plane = (faces: [number, number, number], lands: [number, number, number]): Plane =>
  ({ faces: new Vec3(...faces).normalize(), lands: new Vec3(...lands) });
const PLANES: Record<string, Record<Side, Plane>> = {
  // (hewn down from his right, torn back up the same line)
  Greataxe: { open: plane([0.42, 0.87, 0.26], [0.1, 1.05, 2.04]), back: plane([0.5, 0.85, 0.12], [0.22, 1.36, 1.75]) },
  // (up from low, and back a little down)
  Maul: { open: plane([-0.2, 0.92, 0.33], [0.2, 1.1, 2.01]), back: plane([-0.1, 0.98, 0.16], [0, 1.29, 1.8]) },
  Greatsword: { open: plane([0.05, 0.95, 0.3], [-0.2, 1.08, 2.52]), back: plane([0.24, 0.95, 0.18], [0.5, 1.38, 2.1]) },
};
/** how far up the haft from his upper hand each head's middle is (m) */
const REACH: Record<string, number> = { Greataxe: 1.12, Maul: 1.1, Greatsword: 1.62 };
/** the beats it's brought into its plane over, as the weapon hangs at the top, and let out of it again */
const IN = [0.36, 0.6] as const, OUT = [1.72, 2] as const;
/** the most the haft is turned for it (sine) */
const MOST = 0.75;

const ramp = (beat: number, [from, to]: readonly [number, number]): number => smooth(Math.min(1, Math.max(0, (beat - from) / (to - from))));
const _hand = new Vec3();

/** `held` (in his own axes, about his chest) with its head in the plane of `weapon`'s cut `link` at `beat`. */
export function inItsPlane(held: Held, weapon: string, link: number, beat: number, chest: Node, root: Node): Held {
  const kind = kindOf(link), side: Side | undefined = kind === CUT.open ? 'open' : kind === CUT.back || kind === CUT.sweep ? 'back' : undefined;
  const flown = side && PLANES[weapon]?.[side], share = ramp(beat, IN) * (1 - ramp(beat, OUT));
  if (!flown || share <= 0) return held;
  root.updateMatrixWorld(true);
  const off = root.worldToLocal(chest.getWorldPosition(_hand)).add(held.at).sub(flown.lands).dot(flown.faces);
  const lean = Math.min(MOST, Math.max(-MOST, -off / REACH[weapon]));
  const blade = held.blade.clone().addScaledVector(flown.faces, -held.blade.dot(flown.faces)).normalize()
    .multiplyScalar(Math.sqrt(1 - lean * lean)).addScaledVector(flown.faces, lean);
  blade.lerp(held.blade, 1 - share).normalize();
  // (its flat kept square to it: the edge still leads)
  const palm = held.palm.clone().addScaledVector(blade, -held.palm.dot(blade)).normalize();
  return { ...held, blade, palm };
}
