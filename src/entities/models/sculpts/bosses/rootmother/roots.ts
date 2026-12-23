// The Rootmother's eight roots (m, the tree's space): each grown out of her hollow over the rim, or along it as an arm
// lies on a table, down the wall swelling as it goes, and at its knee split into toes that fork again over the floor, a
// cord each with its grain running down it. Their skin is the trunk's down to the knee and the floor joint's past it,
// so a root driven down into the soil bends there.
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import { mulberry } from '../../../../../util';
import { smooth } from '../../../form/cloth';
import { cordsOf, type Cord, type CordLook, type Weigh } from '../../../form/cords';
import { noise3 } from '../../../shapes';
import { ROOTS, round, trunkAt, type RootmotherRig } from './rig';
import { MOSS, WOOD, WOOD_PALE, WOOD_WARM } from './tones';

const WORN = noise3(162);
const TAKEN = noise3(163);

/** those either side of her front, under the rim her hands lie on */
const UNDER = new Set([0, 7]);
/** and all that grow out of the trunk's wall below its rim: hung over it, they were a robe over a pair of knees */
const OUT_OF_WALL = new Set([0, 1, 5, 6, 7]);
/** those that lie along the rim before they go down: from how far aside they come (rad) */
const LYING: Record<number, number> = { 2: -1.0 };

/** The joints root `i`'s skin moves with, in the order `weighed` numbers them. */
export const rootJoints = ({ tree, crawlers }: RootmotherRig, i: number): Node[] => [tree, crawlers[i].j];
function weighed({ crawlers }: RootmotherRig, i: number): Weigh {
  const { knee, foot } = crawlers[i];
  const way = foot.clone().sub(knee).normalize();
  return (x, y, z) => {
    const past = smooth(-0.22, 0.2, (x - knee.x) * way.x + (y - knee.y) * way.y + (z - knee.z) * way.z);
    const says: [number, number][] = [[0, 1 - past], [1, past]];
    return says.filter(([, share]) => share > 0.001);
  };
}

/** Root `i`'s cords: its body down to its knee, then its toes and their forks. */
function cordsIn({ crawlers }: RootmotherRig, i: number): Cord[] {
  const { turn, out, thick, bend } = ROOTS[i];
  const random = mulberry(300 + i);
  const at = (aside: number, far: number, y: number): Vec3Tuple => round(turn + aside, far, y).toArray() as Vec3Tuple;
  const wall = (aside: number, off: number, y: number): Vec3Tuple => at(aside, trunkAt(y) + off, y);
  const { knee } = crawlers[i];
  const kneeAt = Math.hypot(knee.x, knee.z);
  const from = LYING[i];
  const over: Vec3Tuple[] = from
    ? [at(from * 1.12, 1.35, 3.0), at(from * 0.92, 1.64, 3.26), at(from * 0.6, 1.72, 3.3), at(from * 0.28, 1.78, 3.26)]
    : [at(0.12, 0.85, 2.84), at(0.09, 1.25, 3.08), at(0.05, 1.62, 3.3), at(0.02, 1.86, 3.24)];
  const twist = 0.16 * (i % 2 ? 1 : -1);
  const emerging: Vec3Tuple[] = [wall(-bend * 0.9, -0.02, 3.16), wall(-bend * 0.6, 0.03, 2.8), wall(0, 0.05, 2.42), wall(bend * 0.3, 0.08, 2.0)];
  const body: Cord = OUT_OF_WALL.has(i) ? {
    points: [...emerging, wall(bend * 0.5, 0.13, 1.6), wall(bend * 0.3, 0.16, 1.15), at(0, kneeAt - 0.02, knee.y - 0.05),
      at(bend * 0.3, kneeAt + 0.32, 0.32), at(bend * 0.5, kneeAt + 0.6, 0.1)],
    radii: [0.5, 0.62, 0.7, 0.8, 0.94, 1.1, 1.24, 0.96, 0.4].map((share) => share * thick), capped: true,
    // (those under her hands darker, or her fingers were lost against them)
    tone: UNDER.has(i) ? WOOD_WARM : i % 2 ? WOOD : WOOD_PALE, strands: 5, depth: 0.2, twist, rings: 3, sides: 3,
  } : {
    points: [...over, wall(bend * 0.2, 0.13, 2.85), wall(bend * 0.45, 0.14, 2.3), wall(bend * 0.5, 0.13, 1.7),
      wall(bend * 0.3, 0.16, 1.15), at(0, kneeAt - 0.02, knee.y - 0.05), at(bend * 0.3, kneeAt + 0.32, 0.32),
      at(bend * 0.5, kneeAt + 0.6, 0.1)],
    radii: [0.5, 0.68, 0.76, 0.8, 0.82, 0.86, 0.94, 1.1, 1.24, 0.96, 0.4].map((share) => share * thick),
    tone: i % 2 ? WOOD : WOOD_PALE, strands: 6, depth: 0.2, twist, rings: 3, sides: 3,
  };
  const toes: Cord[] = [];
  const first = random() < 0.5 ? 1 : -1;
  // (how far aside each toe goes, how far out it ends against the foot, how thick it is, and where up the root it parts)
  const spread: [aside: number, far: number, share: number, high: number][] = [
    [0.02, 0.62, 0.84, 1.05], [0.28 * first, 0.5, 0.72, 1.0], [-0.29 * first, 0.44, 0.66, 0.92], [0.5 * first, 0.16, 0.42, 0.62],
  ];
  spread.forEach(([aside, far, share, high], k) => {
    const long = out + far - kneeAt;
    const splay = aside + bend * 0.8 + 0.05 * (random() - 0.5);
    const r = thick * share;
    const on = (t: number, y: number): Vec3Tuple => (
      at(splay * Math.min(1, t * 1.15) ** 0.85 + 0.035 * Math.sin(t * 8 + k * 2 + i), kneeAt + long * t, y));
    toes.push({
      points: [wall(splay * 0.1, 0.12, high), at(splay * 0.2, kneeAt + 0.0, high * 0.62), on(0.2, 0.34 * (high + 0.1)), on(0.42, 0.15),
        on(0.66, 0.075), on(0.88, 0.035), on(1.04, 0.01), on(1.16, -0.05)],
      // (thin and long at their ends: blunt, they were a paw's claws)
      radii: [r * 0.7, r * 0.95, r * 0.93, r * 0.72, r * 0.5, r * 0.32, r * 0.19, r * 0.07],
      tone: [WOOD, WOOD_PALE, WOOD_WARM, WOOD][k], strands: 4, depth: 0.2, twist: twist * 2, rings: 2, sides: 2,
    });
    // its own fork, now one side, now the other
    const forks = k === 0 ? [0.4, 0.6] : k === 3 ? [] : [0.46];
    forks.forEach((part, n) => {
      const side = (k + n) % 2 ? 1 : -1;
      const thin = r * (0.62 - 0.1 * n);
      const off = (t: number, y: number): Vec3Tuple => {
        const [x, , z] = on(part + t * (0.42 - 0.05 * n), 0);
        const [cos, sin] = [Math.cos(turn + splay), Math.sin(turn + splay)];
        const away = side * long * 0.24 * Math.max(0, t) ** 0.85;
        return [x + cos * away, y, z - sin * away];
      };
      toes.push({
        points: [off(-0.12, 0.13), off(0.18, 0.09), off(0.5, 0.05), off(0.82, 0.02), off(1.0, -0.08)],
        radii: [thin * 0.7, thin * 0.85, thin * 0.58, thin * 0.32, thin * 0.09], tone: WOOD, strands: 3, depth: 0.2, rings: 2, sides: 2,
      });
    });
  });
  return [body, ...toes];
}

/** Root `i` whole. */
export function rootWood(rig: RootmotherRig, i: number): Geometry {
  const tint: NonNullable<CordLook['tint']> = (at, tone, crease, up) => {
    const worn = WORN(at.x * 3.2 + 3, at.y * 2.4, at.z * 3.2);
    // (paler down on the floor, where feet and weather have been at it; dark where it meets the earth)
    tone.multiplyScalar((0.62 + 0.62 * worn) * (0.86 + 0.24 * smooth(1.6, 0.5, at.y)) * (0.45 + 0.55 * smooth(-0.04, 0.09, at.y)));
    // moss where it faces the sky, more on the rim, and in its creases down the wall
    const lies = smooth(0.35, 0.85, up) * (0.55 + 0.45 * smooth(2.9, 3.2, at.y));
    const taken = smooth(0.46, 0.62, TAKEN(at.x * 1.7 + 9, at.y * 1.4, at.z * 1.7) + 0.1 * lies);
    const moss = taken * Math.max(lies * smooth(0.12, 0.4, at.y), 0.75 * smooth(0.25, 0.8, crease) * smooth(0.3, 0.9, at.y));
    const light = 0.6 + 0.9 * worn;
    tone.set(tone.x + (MOSS[0] * light - tone.x) * moss, tone.y + (MOSS[1] * light - tone.y) * moss,
      tone.z + (MOSS[2] * light - tone.z) * moss);
  };
  return cordsOf(cordsIn(rig, i), { weigh: weighed(rig, i), tile: 0.5, shade: 0.12, dark: 0.9, tint });
}
