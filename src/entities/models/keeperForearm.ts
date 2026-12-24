// The keeper's bare forearm, one skin with his hand (#1750). A rigid cone on the elbow, closed at the wrist in a cap of a
// plainer colour, it met the hand at a step, and a bent or turned wrist opened it. Its section at the wrist is the hand's
// own there now, in the hand's own skin, and it takes the hand's roll along its length and its bend at the wrist
// (`wrist.ts`, as the mage's bare forearm does).
import { Mesh, Vec3, type Geometry, type Material, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, lerp, mulberry, smooth } from '../../util';
import { PLAIN, wristOf as wristSection } from './build';
import { armSkin, type Hand } from './hands';
import { lathe, Sculpt } from './shapes';
import { bareRings, forearmRolled, wristOf } from './wrist';

/** `follows` 0 leaves his forearms as they hang whatever his hands do (a canary's: their skins part at the wrist) */
export const BARE_FOREARM = tunable('keeperForearm', { follows: 1 });
/** how far up the arm from the wrist (m) its section goes from the hand's own to the forearm's */
const HAND_TO_ARM = { from: 0.012, to: 0.075 };
/** how far up from the wrist its shading goes from the hand's to its own (m) */
const SHADES_AS_HAND = { from: 0.002, to: 0.043 };
/** how far round a hand turns on the forearm, the middle of it (deg from his palm facing back, a left hand's: a right
 *  one's the other way) */
const ROLL_MIDDLE = -80;
/** how thick the arm is by its height (m up from the elbow's joint, and its radius), eased between: his wrist, the
 *  muscles below the elbow, the elbow itself and his upper arm inside the rolled sleeve. A forearm closed in a dome at
 *  the elbow was a smooth ball under his cuff wherever the arm bent, "no bone or crease" (a blind review) */
const ARM: [number, number][] = [
  [-0.242, 0.0285], [-0.21, 0.031], [-0.175, 0.0355], [-0.14, 0.0415], [-0.105, 0.0465], [-0.07, 0.049], [-0.035, 0.048],
  [-0.005, 0.0455], [0.025, 0.045], [0.055, 0.048], [0.085, 0.052], [0.12, 0.055],
];
/** the heel of the hand's rings below that (m up from the wrist, and the radius), inside the hand */
const HEEL: [number, number][] = [[-0.026, 0.024], [-0.014, 0.0275], [0, 0.028], [0.012, 0.028]];
/** the arm's rings stand this far apart (m) */
const RING = 0.0115;
/** The skin's turn from the forearm's to the upper arm's, by height (m up from the joint): over the crease before the
 *  elbow, and behind it, where the elbow's point is the forearm's own bone and the skin is drawn from above it. */
const BENDS = { crease: [-0.028, 0.026], point: [0.034, 0.084] };
/** what shows of the bones and muscles there (m): the elbow's point, the hollows beside it, the bone's ridge down from
 *  it to the wrist, the two knobs at the sides, and the hollow of the crease between its two muscles */
const SHOWS = { point: 0.0115, beside: 0.005, ridge: 0.0022, knob: 0.0035, hollow: 0.005 };

/** A bare arm as built, and how it follows the hand. */
export interface BareForearm {
  mesh: Mesh;
  /** bent with the hand as it's drawn, once a frame after all that turns it */
  bend(): void;
}

/** A bare arm from inside the sleeve to the wrist, `long` (m) below its `elbow`, skinned to `shoulder`, `elbow` and the
 *  hand `h` on its joint `hand`. */
export function bareForearm(shoulder: Node, elbow: Node, hand: Node, h: Hand, long: number, skin: Material): BareForearm {
  const wrist = wristOf(hand, h.s > 0, ROLL_MIDDLE * h.s);
  const material = armSkin(skin, 2 * Math.PI * 0.042, long + ARM[ARM.length - 1][0]);
  const chain = [shoulder, ...wrist.bare()];
  const geometry = bentAtElbow(forearmGeometry(long, h.s, h.vis.scale.x), chain.length);
  const [mesh] = new Sculpt().skinChain(geometry, material, elbow, chain).build();
  return { mesh, bend: () => wrist.bend(h.vis) };
}

/** The arm hanging along -y from inside the sleeve, over the elbow at 0, to its wrist at `-long`: fuller below the elbow
 *  where its muscles are, narrowing to the wrist and flatter there, its bones standing a little proud, a little uneven
 *  all round ("a featureless cone"). */
function forearmGeometry(long: number, side: number, handScale: number): Geometry {
  const wave = mulberry(13 + side)() * 6;
  const rings = HEEL.map(([above, r]): [number, number, number] => [above - long, r, r]);
  const [foot, top] = [HEEL[HEEL.length - 1][0] - long, ARM[ARM.length - 1][0]], many = Math.round((top - foot) / RING);
  for (let i = 1; i <= many; i++) {
    const y = lerp(foot, top, i / many), r = thickAt(y);
    rings.push([y, r, r]);
  }
  const spaced = bareRings(rings, long);
  const geometry = lathe(spaced.map(([y, r]): [number, number] => [r, y]), 28);
  const [half, deep] = wristSection(PLAIN, handScale);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), round = Math.atan2(x, z);
    const above = y + long, up = clamp(above / long, 0, 1);
    // (the muscles' belly a third down from the elbow, on its outer side)
    const swell = Math.exp(-(((up - 0.72) / 0.2) ** 2));
    const belly = 1 + 0.1 * swell * Math.max(0, side * Math.sin(round)) + 0.012 * Math.sin(3 * round + wave);
    const out = bonesAt(y, round, side) / Math.max(0.001, Math.hypot(x, z));
    const armX = x * (belly * lerp(1.12, 1.02, up) + out) - side * swell * 0.004;
    const armZ = z * (belly * lerp(0.74, 0.97, up) + out);
    // (the hand's own section at the wrist, drawn in within the heel of the hand below it)
    const drawnIn = clamp(Math.hypot(x, z) / 0.028, 0, 1);
    const own = smooth(clamp((above - HAND_TO_ARM.from) / (HAND_TO_ARM.to - HAND_TO_ARM.from), 0, 1));
    at.setXYZ(i, lerp(Math.sin(round) * half * drawnIn, armX, own), y, lerp(Math.cos(round) * deep * drawnIn, armZ, own));
  }
  geometry.computeVertexNormals();
  shadeAsHand(geometry, long, half, deep, spaced.length);
  return forearmRolled(geometry, long);
}

/** How thick his arm is `y` m up from its elbow (`ARM`), smooth through every height given. */
function thickAt(y: number): number {
  let i = 0;
  while (i < ARM.length - 2 && y > ARM[i + 1][0]) i++;
  const [[y0, r0], [y1, r1]] = [ARM[i], ARM[i + 1]], t = clamp((y - y0) / (y1 - y0), 0, 1);
  const slope = (k: number): number => {
    const [below, above] = [ARM[Math.max(0, k - 1)], ARM[Math.min(ARM.length - 1, k + 1)]];
    return (above[1] - below[1]) / (above[0] - below[0]);
  };
  const [m0, m1] = [slope(i) * (y1 - y0), slope(i + 1) * (y1 - y0)];
  return (2 * t ** 3 - 3 * t ** 2 + 1) * r0 + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * r1 + (t ** 3 - t ** 2) * m1;
}

/** How far the bones and muscles stand out of his arm there (m; `round` 0 ahead of him and half a turn behind him). */
function bonesAt(y: number, round: number, side: number): number {
  const bell = (off: number, wide: number): number => Math.exp(-((off / wide) ** 2));
  const behind = Math.abs(wrapped(round - Math.PI)), aside = Math.abs(Math.abs(wrapped(round)) - Math.PI / 2);
  const point = SHOWS.point * bell(y - 0.014, 0.019) * bell(behind, 0.42);
  const beside = SHOWS.beside * bell(y - 0.016, 0.022) * bell(behind - 0.85, 0.3);
  const down = smooth(clamp(-y / 0.03, 0, 1)) * (1 - smooth(clamp((-y - 0.1) / 0.1, 0, 1)));
  const ridge = SHOWS.ridge * down * bell(behind, 0.3);
  // (the inner knob the prouder of the two)
  const inner = side * Math.sin(round) < 0 ? 1 : 0.6;
  const knob = SHOWS.knob * inner * bell(y - 0.004, 0.014) * bell(aside, 0.4);
  const hollow = SHOWS.hollow * bell(y + 0.004, 0.026) * bell(wrapped(round), 0.5);
  return point - beside + ridge + knob - hollow;
}
const wrapped = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** An arm told how far along its chain each point is (`forearmRolled` below its elbow), its upper arm's joint before the
 *  `joints - 1` others. */
function bentAtElbow(arm: Geometry, joints: number): Geometry {
  const { position, skinK } = arm.attributes, forearms = joints - 2;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), behind = (1 - Math.cos(Math.atan2(position.getX(i), position.getZ(i)))) / 2;
    const least = lerp(BENDS.crease[0], BENDS.point[0], behind), most = lerp(BENDS.crease[1], BENDS.point[1], behind);
    const upper = smooth(clamp((y - least) / (most - least), 0, 1));
    skinK.setX(i, upper > 0 ? (1 - upper) / (joints - 1) : (1 + skinK.getX(i) * forearms) / (joints - 1));
  }
  return arm;
}

/** Its normals at the wrist the hand's own section's, eased to its own up the arm, and the two edges of its seam alike. */
function shadeAsHand(geometry: Geometry, long: number, half: number, deep: number, rings: number): void {
  const { position, normal } = geometry.attributes;
  const shaded = new Vec3(), other = new Vec3();
  for (let i = 0; i < position.count; i++) {
    const above = position.getY(i) + long;
    if (above > SHADES_AS_HAND.to) continue;
    shaded.set(position.getX(i) / half ** 2, 0, position.getZ(i) / deep ** 2).normalize();
    const own = smooth(clamp((above - SHADES_AS_HAND.from) / (SHADES_AS_HAND.to - SHADES_AS_HAND.from), 0, 1));
    shaded.lerp(other.fromBufferAttribute(normal, i), own).normalize();
    normal.setXYZ(i, shaded.x, shaded.y, shaded.z);
  }
  for (let first = 0, last = normal.count - rings; first < rings; first++, last++) {
    shaded.fromBufferAttribute(normal, first).add(other.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, shaded.x, shaded.y, shaded.z);
    normal.setXYZ(last, shaded.x, shaded.y, shaded.z);
  }
}
