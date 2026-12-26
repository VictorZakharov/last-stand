// The Sword raised and held ready before a strike, so what is coming can be read from the pose: over the right shoulder,
// drawn back on his left, high overhead, or by his ribs with the point on the foe. A strike let go plays its cut from there on.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import type { Held } from '../../combat/swordHew';
import { STRIKES, type Strike } from '../../combat/heldStrikes';
import { chainBody, chainFeet, chainHeld, POKE, READIED } from './swordChain';
import type { Joints } from './rig';
import { CUT, greatCut } from '../../combat/chainLinks';

/** each strike's cut, and the beat of it he waits at */
export const READY: Record<Strike, { link: number; beat: number }> = STRIKES;
/** the low carry the raise starts from: the first cut's own */
const CARRY = { link: 0, beat: -0.75 };
/** the poses of the cuts each raise goes up through, each at its share of the way: straight from the carry to the held
 *  pose, the sword asked up to 113 degrees more of his wrist than it has */
const THROUGH: Record<Strike, readonly { link: number; beat: number; at: number }[]> = {
  right: [{ link: 0, beat: -0.45, at: 0.25 }, { link: 0, beat: -0.12, at: 0.52 }, { link: 0, beat: 0.18, at: 0.78 }],
  left: [],
  overhead: [{ link: 0, beat: -0.45, at: 0.2 }, { link: 0, beat: -0.12, at: 0.42 }, { link: 0, beat: 0.18, at: 0.62 }],
  poke: [{ link: POKE, beat: 2, at: 0.45 }, { link: POKE, beat: 0, at: 0.7 }],
  under: [{ link: CUT.under, beat: 0, at: 0.4 }],
};

/** his feet under the raised overhead: the front one stepped in, the back one only turned on its ball */
const TALL = [0.26, 0.3, 0.2, -0.26, -0.14, -0.4] as const;

/** high overhead, the blade standing up behind his hand: laid back level, as the chain swings through, it could hardly be
 *  seen from in front. The chop takes over from it by `to` */
const HIGH = {
  held: {
    at: new Vec3(-0.15, 0.7, 0.1), blade: new Vec3(0.12, 0.75, -0.65).normalize(),
    elbow: new Vec3(-0.75, 0, 0.6).normalize(), palm: new Vec3(0.93, 0, 0.35).normalize(),
  },
  to: 0.86,
};
/** the beat a two-hander's cut takes over from the raised hold: sooner, its head was at its fastest before it met the foe */
const HIGH_GREAT_TO = 0.97;
/** a two-hander's: both fists over his brow, the haft up and back over his right shoulder, its edge to the foe. (Held in the
 *  chop's own pose there, laid back level, the head was turned flat to whoever stood behind him.) */
const HIGH_GREAT: Held = {
  at: new Vec3(-0.1, 0.53, 0.08), blade: new Vec3(-0.12, 0.78, -0.61).normalize(),
  elbow: new Vec3(-0.85, -0.1, 0.5).normalize(), palm: new Vec3(0.99, 0.13, 0).normalize(),
};
/** ...and by his right shoulder, the haft stood up: laid back as the cut goes through there, a maul's face looked at the sky.
 *  The cut takes over from it by `to` */
const RIGHT_GREAT = {
  held: {
    at: new Vec3(-0.33, 0.2, 0), blade: new Vec3(-0.42, 0.86, -0.3).normalize(),
    elbow: new Vec3(-0.59, -0.72, -0.36).normalize(), palm: new Vec3(0.75, 0.5, 0.4).normalize(),
  },
  to: 0.74,
};

/** the way to his left shoulder, up in front of him, which no cut goes: share of the way | the hand (cm) | the blade | the
 *  elbow | the palm, as in swordChain.ts */
const ACROSS = [
  [0.2,  -19,  -33,   15,  -47,  -10,   88,   20,  -82,  -53,   77,  -33,   55],
  [0.4,   -6,  -19,   32,  -15,   55,   82,   31,  -40,  -86,   85,  -42,   31],
  [0.6,   12,    0,   36,   25,   90,   35,   31,  -76,  -57,   87,  -49,    4],
  [0.8,   26,   11,   28,   58,   81,  -10,   27,  -92,  -30,   72,  -65,  -25],
];
const across = ACROSS.map(row => {
  const at = (i: number) => new Vec3(row[i], row[i + 1], row[i + 2]);
  return { at: row[0], held: { at: at(1).multiplyScalar(0.01), blade: at(4).normalize(), elbow: at(7).normalize(), palm: at(10).normalize() } };
});

const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
const between = (a: Vec3, b: Vec3, k: number) => {
  // (turned along the arc between the two at an even pace)
  const angle = a.angleTo(b), s = Math.sin(angle);
  if (s < 1e-3) return a.clone().lerp(b, k).normalize();
  return a.clone().multiplyScalar(Math.sin((1 - k) * angle) / s).addScaledVector(b, Math.sin(k * angle) / s).normalize();
};


const _carried = new Quat(), _side = new Vec3();
/** A flat's way `palm` as it is square to `blade`. */
const squared = (palm: Vec3, blade: Vec3) => palm.addScaledVector(blade, -palm.dot(blade)).normalize();

/** `k` of the way from `a` to `b`: the weapon turned along the arc between its two ways, and rolled about itself at an even
 *  pace on the way. (Its flat turned along an arc of its own, a maul's head went over by up to 164 degrees in a frame as
 *  the two arcs passed.) */
export function heldBetween(a: Held, b: Held, k: number): Held {
  const blade = between(a.blade, b.blade, k);
  const brought = squared(a.palm.clone(), a.blade).applyQuaternion(_carried.setFromUnitVectors(a.blade, b.blade));
  const there = squared(b.palm.clone(), b.blade);
  const roll = Math.atan2(_side.crossVectors(brought, there).dot(b.blade), brought.dot(there));
  const palm = squared(a.palm.clone(), a.blade).applyQuaternion(_carried.setFromUnitVectors(a.blade, blade))
    .applyQuaternion(_carried.setFromAxisAngle(blade, roll * k));
  return { at: a.at.clone().lerp(b.at, k), blade, palm, elbow: between(a.elbow, b.elbow, k) };
}

const via = (at: number[], blade: number[], elbow: number[], palm: number[]): Held => ({
  at: new Vec3(at[0], at[1], at[2]), blade: new Vec3(blade[0], blade[1], blade[2]).normalize(),
  elbow: new Vec3(elbow[0], elbow[1], elbow[2]).normalize(), palm: new Vec3(palm[0], palm[1], palm[2]).normalize(),
});
/** what the sword is carried past on its way from one held pose to another, always in front of him: before his brow, below his
 *  chin to and from the poke, and up past his temple to the overhead. The shortest way went through his neck, or down his back */
const PAST = {
  brow: via([-0.05, 0.36, 0.5], [0, 0.9, 0.45], [-0.6, -0.8, 0], [0.9, -0.2, 0.35]),
  chin: via([-0.24, -0.04, 0.42], [-0.15, 0.7, 0.7], [-0.6, -0.75, -0.3], [0.9, -0.1, 0.3]),
  // (a two-hander from one side of him to the other: the short way went back through his own body)
  front: via([-0.05, 0.16, 0.48], [0, 0.85, 0.5], [-0.7, -0.7, 0], [0.9, -0.1, 0.35]),
  temple: via([-0.3, 0.4, 0.3], [-0.3, 0.95, 0.15], [-0.85, -0.4, 0.3], [0.94, 0, 0.33]),
};

/** A two-hander on its way from over his shoulder to low behind him: out level at his side, his forearm turned over already
 *  as `to` has it. (Turned over on the way down, his wrist couldn't, and the axe bobbed up again half way.) */
function besideHim(to: Held): Held {
  const blade = new Vec3(-0.93, 0.22, -0.3).normalize();
  const turn = new Quat().setFromUnitVectors(to.blade, blade);
  return { at: new Vec3(-0.32, 0, 0.16), blade, palm: to.palm.clone().applyQuaternion(turn).normalize(), elbow: to.elbow };
}

/** `k` of the way from the pose `from` to `strike` held ready, last `was` (none: raised from its own cut's wind-up). */
export function heldOver(from: Held, to: Held, strike: Strike, was: Strike | undefined, k: number, great = false, inView = false): Held {
  const crosses = !inView && from.blade.x * to.blade.x < 0 && from.blade.angleTo(to.blade) > 0.9;
  const past = great ? crosses ? PAST.front : !inView && strike === 'under' && was === 'right' ? besideHim(to) : undefined : strike === 'overhead' ? PAST.temple : !was ? undefined : strike === 'poke' || was === 'poke' ? PAST.chin : PAST.brow;
  const share = ease(k);
  if (!past) return heldBetween(from, to, share);
  return heldBetween(heldBetween(from, past, share), heldBetween(past, to, share), share);
}

/** How far into the overhead's coil (`GREAT_COILED`) a two-hander is at `beat` of `strike`, held or let go. */
export function coiledIn(strike: Strike | undefined, beat: number, great: boolean): number {
  if (strike !== 'overhead' || !great) return 0;
  return 1 - ease(Math.max(0, Math.min(1, (beat - READY.overhead.beat) / (1 - READY.overhead.beat))));
}

/** How the sword is held at `beat` of `strike` let go from its ready pose. */
export function struckHeld(strike: Strike, beat: number, great = false): Held {
  const { link: kind, beat: ready } = READY[strike], link = great ? greatCut(kind) : kind;
  const raised = strike === 'overhead' ? { held: great ? HIGH_GREAT : HIGH.held, to: great ? HIGH_GREAT_TO : HIGH.to }
    : strike === 'right' && great ? RIGHT_GREAT : undefined;
  if (!raised || beat >= raised.to) return chainHeld(link, beat);
  // (gathering speed into the chop: followed through the chain's own way there, the tip dropped back first)
  const k = Math.max(0, (beat - ready) / (raised.to - ready));
  return heldBetween(raised.held, chainHeld(link, raised.to), k * k);
}

/** How the sword is held `raised` (0 the low carry, 1 ready) of the way up to `strike`. */
export function raisedHeld(strike: Strike, raised: number): Held {
  const posed = [{ ...CARRY, at: 0 }, ...THROUGH[strike]].map(({ link, beat, at }) => ({ at, held: chainHeld(link, beat) }));
  posed.push({ at: 1, held: struckHeld(strike, READY[strike].beat) });
  const path = strike === 'left' ? [posed[0], ...across, posed[1]] : posed, k = ease(raised);
  const next = Math.max(1, path.findIndex(pose => pose.at >= k)), a = path[next - 1], b = path[next];
  return heldBetween(a.held, b.held, (k - a.at) / (b.at - a.at));
}

/** His body on the way up: ahead of the hand, the weight going back first. */
export function raisedBody(j: Joints, strike: Strike, raised: number, planted: number): void {
  const parts = [j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL];
  chainBody(j, CARRY.link, CARRY.beat, planted);
  const turns = parts.map(part => part.quaternion.clone()), place = j.body.position.clone();
  const ready = READY[strike], k = ease(Math.min(1, raised * 1.25));
  chainBody(j, ready.link, ready.beat, planted);
  parts.forEach((part, i) => part.quaternion.copy(turns[i].slerp(part.quaternion, k)));
  j.body.position.copy(place.lerp(j.body.position, k));
}

/** Where his feet stand on the way up and held ready: he steps into the strike's stance as the sword passes his hip. */
export const readyFeet = (strike: Strike, raised: number) =>
  raised < 0.3 ? chainFeet(CARRY.link, CARRY.beat) : strike === 'overhead' ? TALL : READIED;
/** Where they stand at `beat` of the strike let go. */
export const struckFeet = (strike: Strike, beat: number) => {
  const { link } = READY[strike];
  if (strike === 'right' && beat < 0.55) return READIED;
  const feet = chainFeet(link, beat);
  return strike === 'overhead' && feet === chainFeet(link, -1) ? TALL : feet;
};
