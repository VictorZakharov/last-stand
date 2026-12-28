// A hero's wrist: a flattened tube from the forearm onto the heel of the hand, bent through joints turned part of the way
// from the forearm to the hand as it's drawn. Round, with the hand's bend blended into it over a few centimetres, it stood
// out of the palm by its rim wherever the wrist bent, and the hand looked apart from the arm.
import { Attribute, Geometry, Maths, Node, Quat } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { joint } from './rig';
import { lathe } from './shapes';

/**
 * `share` of the turn `q` from rest into `out`, taken the way round that is nearer `middle` (the middle of the turns
 * it takes). Taken the shorter way (a slerp from rest), a turn near half round went one way and then the other as it
 * crossed it, and the joints blended through it jumped between two places: the bow hand is turned 90 to 180 degrees
 * on its forearm (through the eyes 140 to 180, and past it), and its cuff flickered between two shapes with the hand still (#161).
 * Measured from the middle, the way round flips only half a turn from it, where the hand never goes.
 */
function blendTurn(out: Quat, q: Quat, share: number, middle: Quat): Quat {
  // (q and -q are one turn, each the other way round: the one nearer the middle)
  const sign = q.dot(middle) < 0 ? -1 : 1;
  const w = clamp(q.w * sign, -1, 1), half = Math.acos(w), s = Math.sin(half);
  if (s < 1e-6) return out.identity();
  const k = Math.sin(half * share) / s * sign;
  return out.set(q.x * k, q.y * k, q.z * k, Math.cos(half * share));
}

/** a tube round the forearm joint's bone (along -y, its space), flattened: rings of [y, half across, half through] from
 *  the bottom up (the wrist wider across the back of the hand than through it, as the forearm is towards it) */
export function ovalTube(rings: [number, number, number][], segs: number): Geometry {
  const g = lathe(rings.map(([y, rx]) => [rx, y] as [number, number]), segs), p = g.attributes.position;
  if (!p) return g;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); let k = 0;
    while (k < rings.length - 2 && y > rings[k + 1][0]) k++;
    const [y0, x0, z0] = rings[k], [y1, x1, z1] = rings[k + 1], t = clamp((y - y0) / (y1 - y0), 0, 1);
    p.setZ(i, p.getZ(i) * (z0 + (z1 - z0) * t) / (x0 + (x1 - x0) * t));
  }
  g.computeVertexNormals();
  return g;
}

/** how far along a forearm of length `foreL` a wrist's piece starts to bend (m, up it from the wrist), and over how far */
const BEND_FROM = 0.03, BEND_OVER = 0.058;

/** `tube` (in the forearm's space) told how far along a wrist's joints each of its points is, for `Sculpt.skinChain` */
export function wristBent(tube: Geometry, foreL: number, from = BEND_FROM, over = BEND_OVER): Geometry {
  const p = tube.attributes.position;
  if (!p) return tube;
  const shares = Float32Array.from({ length: p.count }, (_, i) => smooth(clamp((-p.getY(i) - (foreL - from)) / over, 0, 1)));
  tube.setAttribute('skinK', new Attribute(shares, 1));
  return tube;
}

/**
 * Bare skin's share of the hand's turn, a point `above` the wrist joint (m): its roll about the forearm's length taken
 * up from `ROLL.from` down to the hand's own skin's rim (`WRIST_TOP` in `handShape.ts`, where the hand's surface is cut
 * off flat), as a forearm's two bones turn round each other along it, and its bend at the wrist, over `BEND` above the
 * joint. A leather cuff takes the whole turn within 6 cm (`wristBent`), and holding the village's map the hands are
 * turned 160 to 190 degrees on the forearms (supinated, the palms towards the face): bare skin taking that over 6 cm was
 * wrung half a turn at the wrist, and the hand's cut rim, wholly turned, stood out of a forearm a third turned (from
 * play: "mage's hands are twisted and disconnected from forearm").
 */
const ROLL = { from: 0.16, to: 0.011 };
/** (both whole by the hand's rim as the heaviest hand stands, `WRIST_TOP` times its 1.28: bent over the last 3 cm to
 *  the wrist joint itself, the skin at the rim was turned a sixth short of the hand, 9 mm off it) */
const BEND = { from: 0.041, to: 0.011 };
/** the bare chain's joints after the forearm's: each about 19 degrees of a half turn's roll from the next */
const BARE_JOINTS = 10;

function shareOver(above: number, span: { from: number; to: number }): number {
  return smooth(clamp((span.from - above) / (span.from - span.to), 0, 1));
}

/** how far along the bare chain a point `above` the wrist is: its roll's and its bend's shares together */
function bareShare(above: number, bend = BEND): number {
  return (shareOver(above, ROLL) + shareOver(above, bend)) / 2;
}

/** `tube` (in the forearm's space, of length `foreL`) told how far along a wrist's bare chain (`Wrist.bare`) each of its
 *  points is, for `Sculpt.skinChain` */
export function forearmRolled(tube: Geometry, foreL: number, bend = BEND): Geometry {
  const p = tube.attributes.position;
  if (!p) return tube;
  const shares = Float32Array.from({ length: p.count }, (_, i) => bareShare(foreL + p.getY(i), bend));
  tube.setAttribute('skinK', new Attribute(shares, 1));
  return tube;
}

/** heights above the wrist (m) where a bare forearm has a ring of its own (`bareRings`): the hand's rim, and closer
 *  where its turn is quickest */
const BARE_RINGS = [0.011, 0.022, 0.034, 0.047, 0.062, 0.08, 0.1, 0.125];

/**
 * `rings` (an `ovalTube`'s, of a forearm of length `foreL`) with rings of their own along the bare chain's turn, each
 * between its neighbours as they lie. A tube's faces are flat between its rings, and the mage's had one at the wrist and
 * the next 7 cm up: its points there turned a third of the hand's way and the wrist's wholly, and the skin at the
 * hand's rim lay on the face between them 8 mm off the hand, the forearm wrung thin along it (`lab ui --states
 * villageMapHeld`'s wrists).
 */
export function bareRings(rings: [number, number, number][], foreL: number): [number, number, number][] {
  const all = [...rings];
  for (const above of BARE_RINGS) {
    const y = above - foreL;
    const next = all.findIndex(([at]) => at > y);
    if (next <= 0 || all.some(([at]) => Math.abs(at - y) < 0.003)) continue;
    const [y0, x0, z0] = all[next - 1], [y1, x1, z1] = all[next], t = (y - y0) / (y1 - y0);
    all.splice(next, 0, [y, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
  }
  return all;
}

/** where along the forearm (m above the wrist) the bare chain is `share` of the way, and its roll's and bend's shares
 *  there: the joints' turns, so a point between two is blended as it lies */
function bareJointAt(share: number, bend = BEND) {
  let high = ROLL.from, low = Math.min(ROLL.to, bend.to) - 0.001;
  for (let step = 0; step < 30; step++) {
    const middle = (high + low) / 2;
    if (bareShare(middle, bend) < share) high = middle;
    else low = middle;
  }
  const above = (high + low) / 2;
  const amount = shareOver(above, bend);
  return { roll: shareOver(above, ROLL), bend: amount, pivot: bend === BEND ? 0 : above * (1 - amount) };
}

/** A wrist's joints on the forearm: a quarter, half, three quarters and all of the turn of the hand as it's drawn. */
export interface Wrist {
  /** the forearm's joint and those after it, a piece's chain for `Sculpt.skinChain` */
  chain: Node[];
  /** the forearm's joint and a bare forearm's after it (`forearmRolled`), made as first asked for */
  bare(): Node[];
  /** turned as the hand and its drawn hand are this frame: after the pose and whatever closes the hand */
  bend(vis: Node): void;
}

/** the part-turned joints of a hand's wrist (`left`, its side; `middle` of its turns about its length, deg: `blendTurn`) */
export function wristOf(hand: Node, left: boolean, middleDeg = left ? -135 : 135, bend = BEND): Wrist {
  const forearm = hand.parent!;
  const axis = hand.position.clone().normalize();
  const middle = new Quat().setFromAxisAngle(axis, Maths.degToRad(middleDeg));
  const SHARES = [0.25, 0.5, 0.75, 1];
  const joints = SHARES.map((_, i) => {
    const part = joint(forearm, hand.position.x, hand.position.y, hand.position.z);
    part.name = `wrist${left ? 'L' : 'R'}${i + 1}`;
    return part;
  });
  const whole = new Quat();
  const middleRad = Maths.degToRad(middleDeg);
  let bare: { part: Node; roll: number; bend: number; pivot: number }[] | null = null;
  const tangent = axis.clone();
  const roll = new Quat(), swing = new Quat(), rest = new Quat(), rolled = new Quat();
  /** the bare joints turned: the hand's roll about the forearm's length (the way round nearer `middle`, as
   *  `blendTurn`) and the swing left of it, each by its share */
  const turnBare = (): void => {
    const along = axis.x * whole.x + axis.y * whole.y + axis.z * whole.z;
    let angle = 2 * Math.atan2(along, whole.w);
    while (angle - middleRad > Math.PI) angle -= 2 * Math.PI;
    while (middleRad - angle > Math.PI) angle += 2 * Math.PI;
    roll.setFromAxisAngle(axis, angle);
    swing.copy(roll).invert().premultiply(whole);
    for (const joint of bare!) {
      joint.part.quaternion.slerpQuaternions(rest, swing, joint.bend).multiply(rolled.setFromAxisAngle(axis, angle * joint.roll));
      joint.part.position.copy(hand.position);
      // Move the pivot up the bone for the long casting bend. With all
      // sections pivoting at the heel, the forearm bows out above it.
      if (joint.pivot && joint.bend) {
        tangent.copy(axis).applyQuaternion(joint.part.quaternion).sub(axis);
        joint.part.position.addScaledVector(tangent, joint.pivot);
      }
    }
  };
  return {
    chain: [forearm, ...joints],
    bare() {
      bare ??= Array.from({ length: BARE_JOINTS }, (_, i) => {
        const made = joint(forearm, hand.position.x, hand.position.y, hand.position.z);
        made.name = `bare${left ? 'L' : 'R'}${i + 1}`;
        return { part: made, ...bareJointAt((i + 1) / BARE_JOINTS, bend) };
      });
      return [forearm, ...bare.map((made) => made.part)];
    },
    bend(vis) {
      // (the hand as it's drawn: `hold` turns it on the joint, and a tube bent as the joint alone left the palm turned
      // out from its end)
      whole.copy(hand.quaternion).multiply(vis.quaternion);
      joints.forEach((part, i) => {
        blendTurn(part.quaternion, whole, SHARES[i], middle);
        part.position.copy(hand.position);
      });
      if (bare) turnBare();
    },
  };
}
