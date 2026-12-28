// A foe knocked off its feet, down on its back or its face, and up again (entities/felled.ts keeps when): one motion for
// every foe built on the shared skeleton, as keys of where its hips, trunk, feet and arms are. The legs are solved from
// the hips to the feet, so its feet are on the ground whatever its proportions. Said twice from the same keys: as pose
// script for the engine's crowd (`fallScript`) and in script for a body posed here (`fallPose`).
import type { Joints } from './rig';

/** What each key says, in order. Lengths are shares of how high its hips stand, angles radians. `lean`: the trunk's
 *  pitch (up 0, on its back -1.57); `hips`: their height, as a share of the way from lying (0) to standing (1); `on`: how
 *  far on they are; `footL`, `footLy`...: each ankle ahead of the hips and over where it stands; `toes`: the soles'
 *  pitch; `reach`, `wide`, `bend`: each upper arm forward, both out to the sides, both elbows. */
const CHANNELS = [
  'lean', 'hips', 'footL', 'footLy', 'footR', 'footRy', 'toes', 'curl', 'nod', 'reachL', 'reachR', 'wide', 'bend',
] as const;
type Channel = typeof CHANNELS[number];
/** a moment of it (s), how long before and after it its neighbours' moves run into it (s), and the pose */
interface Key { at: number; pose: readonly number[] }

/** when he's flat on the ground, when he starts up, and when he stands (s) */
export const FALL = { lands: 0.4, stirs: 1.15, stands: 2.3 } as const;
/** how long the pose he had fades into the fall, and the one he goes back to out of it (s) */
const FADES = { in: 0.12, out: 0.4 };
/** neighbouring moves run into each other by this much (s): stopped at every key, it went by numbers */
const BLEND = 0.05;

const STANDING = [0, 1, 0.08, 0, -0.08, 0, 0, 0, 0, 0, 0, 0.1, -0.2];
/** hit from before: thrown onto his back, his legs flung up after it; he sits up on his hands, his feet drawn in under
 *  him, and comes up off them bent over */
const BACK: Key[] = [
  { at: 0, pose: STANDING },
  { at: 0.17, pose: [-0.62, 0.72, 0.42, 0.14, 0.26, 0.04, -0.3, 0.3, 0.35, -1.0, -0.7, 0.5, -0.5] },
  { at: FALL.lands, pose: [-1.42, 0.04, 0.72, 0.5, 0.62, 0.3, -1.0, 0.12, 0.25, -0.5, -0.3, 1.15, -0.5] },
  { at: 0.62, pose: [-1.53, 0, 0.86, 0, 0.58, 0, -0.35, 0, -0.05, 0, 0.1, 1.2, -0.45] },
  { at: FALL.stirs, pose: [-1.5, 0, 0.84, 0, 0.52, 0, -0.2, 0.05, 0.15, 0.05, 0.05, 1.05, -0.5] },
  { at: 1.5, pose: [-0.62, 0, 0.5, 0, 0.42, 0, 0, 0.4, 0.3, 0.75, 0.95, 0.35, -0.15] },
  { at: 1.8, pose: [0.62, 0.22, 0.2, 0, 0.02, 0, 0, 0.35, -0.2, -0.75, -0.3, 0.25, -0.5] },
  { at: 2.03, pose: [0.6, 0.62, 0.14, 0, -0.1, 0, 0, 0.25, -0.35, -0.6, -0.4, 0.15, -0.5] },
  { at: FALL.stands, pose: STANDING },
];
/** hit from behind: pitched onto his face, his arms out before him; he pushes himself up off his hands, draws a knee in
 *  under him and stands off it */
const FACE: Key[] = [
  { at: 0, pose: STANDING },
  { at: 0.17, pose: [0.6, 0.74, -0.1, 0, -0.4, 0.14, 0.4, -0.2, -0.4, -1.5, -1.3, 0.3, -0.5] },
  { at: FALL.lands, pose: [1.42, 0.05, -0.8, 0.12, -0.78, 0.3, 1.2, -0.1, -0.35, -2.2, -2.0, 0.6, -0.7] },
  { at: 0.62, pose: [1.53, 0, -0.93, 0.02, -0.92, 0.02, 1.3, 0, -0.1, -2.1, -1.8, 0.75, -1.0] },
  { at: FALL.stirs, pose: [1.5, 0.01, -0.93, 0.02, -0.9, 0.02, 1.3, -0.05, -0.25, -1.7, -1.6, 0.6, -1.4] },
  { at: 1.5, pose: [1.15, 0.24, -0.4, 0.03, -0.62, 0.03, 1.0, -0.1, -0.35, -1.25, -1.25, 0.25, -0.25] },
  { at: 1.8, pose: [0.8, 0.42, 0.22, 0, -0.45, 0.05, 0.3, 0.05, -0.35, -0.9, -0.7, 0.2, -0.4] },
  { at: 2.03, pose: [0.5, 0.7, 0.16, 0, -0.2, 0.02, 0.1, 0.15, -0.3, -0.5, -0.4, 0.15, -0.5] },
  { at: FALL.stands, pose: STANDING },
];

/** Driven on by a charge, a foe is doubled over the shoulder in its middle, its hips and legs as in a fall onto its back:
 *  how far its trunk and head come down over it and its arms are flung on past it (rad), by how far `felledWay` is past
 *  1. (As it falls, thrown back with nothing under it, one carried so sat in the air.) */
const DOUBLED = { curl: 1.05, nod: 0.25, reach: -0.75, wide: -0.2 };

/** What of a body the pose is fitted to: read off its skeleton, all in its own size. */
function sizesOf(j: Joints): { hip: number; lies: number; thigh: number; shin: number; ankle: number } {
  const { hipY, thighL, shinL, chestD } = j.P;
  // (its back or chest is deeper than its hips: lying, the hips are as high as the trunk is thick)
  return { hip: hipY, lies: chestD * 1.05 + 0.03, thigh: thighL, shin: shinL, ankle: Math.max(0.02, hipY - 0.02 - thighL - shinL) };
}

/** how far each key's move into the next has come: its start and its end, run into its neighbours' */
const spans = (keys: readonly Key[]): [number, number][] => keys.slice(1).map((key, k) =>
  [Math.max(0, keys[k].at - (k ? BLEND : 0)), Math.min(FALL.stands, key.at + BLEND)]);

const sway = (at: number, from: number, to: number): number => {
  const k = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** How much of the pose is the fall's, `at` seconds into it. */
export const fallWeight = (at: number): number =>
  sway(at, 0, FADES.in) * (1 - sway(at, FALL.stands - FADES.out, FALL.stands));

/** how far round each foe ends from the way it was thrown, and how far over it rolls in the air at the most (rad) */
const SPRAWL = { turn: 1.25, roll: 0.55 };

/** A number from -1 to 1 of a foe's own, by its `id`: the same in every game of a party. */
export const ownShare = (id: number, salt = 0): number => (((id + salt * 7) * 0.6180339887) % 1) * 2 - 1;

/** How a foe of `id` lies turned `felled` s into its fall, `flown` of its flight gone (0..1; 0 as well where it was only
 *  knocked down): no two of a group alike. (All square to the blow, three went down as one, and two in a line lay in each
 *  other.) */
export function sprawlOf(id: number, felled: number, flown: number): { turn: number; roll: number } {
  const down = sway(felled, 0, FALL.lands) * (1 - sway(felled, FALL.stirs, FALL.stands));
  return { turn: ownShare(id) * SPRAWL.turn * down, roll: ownShare(id, 1) * SPRAWL.roll * Math.sin(Math.PI * Math.min(1, flown)) };
}

/** `j` posed `felled` s into its fall, onto its back or (`felledWay` under 0) its face: over the pose it has. */
export function fallPose(j: Joints, felled: number, felledWay: number): void {
  const keys = felledWay < 0 ? FACE : BACK, { hip, lies, thigh, shin, ankle } = sizesOf(j);
  const moves = spans(keys).map(([from, to]) => sway(felled, from, to));
  const read = (name: Channel): number => {
    const i = CHANNELS.indexOf(name);
    return moves.reduce((sum, move, k) => sum + (keys[k + 1].pose[i] - keys[k].pose[i]) * move, keys[0].pose[i]);
  };
  const w = fallWeight(felled), rest = 1 - w, over = Math.max(0, felledWay - 1);
  const lean = read('lean'), up = lies + (hip - lies) * read('hips');
  j.body.rotation.set(j.body.rotation.x * rest + lean * w, j.body.rotation.y * rest, j.body.rotation.z * rest);
  j.body.position.x *= rest;
  j.body.position.y = j.body.position.y * rest + (up - hip * Math.cos(lean)) * w;
  j.body.position.z = j.body.position.z * rest - hip * Math.sin(lean) * w;
  j.hips.rotation.set(j.hips.rotation.x * rest, j.hips.rotation.y * rest, j.hips.rotation.z * rest);
  j.spine.rotation.set(j.spine.rotation.x * rest + (read('curl') + DOUBLED.curl * over) * w, j.spine.rotation.y * rest, j.spine.rotation.z * rest);
  j.chest.rotation.set(j.chest.rotation.x * rest, j.chest.rotation.y * rest, j.chest.rotation.z * rest);
  j.neck.rotation.set(j.neck.rotation.x * rest + (read('nod') + DOUBLED.nod * over) * w, j.neck.rotation.y * rest, j.neck.rotation.z * rest);
  for (const side of ['L', 'R'] as const) {
    const ahead = read(`foot${side}`) * hip, high = read(`foot${side}y`) * hip + ankle - (up - 0.02 * Math.cos(lean));
    const far = Math.min((thigh + shin) * 0.998, Math.max(0.05, Math.hypot(ahead, high)));
    const at = Math.atan2(-ahead, -high);
    const cosine = (thigh * thigh + far * far - shin * shin) / (2 * thigh * far);
    const fold = Math.atan2(Math.sqrt(Math.max(0, 1 - cosine * cosine)), cosine);
    const inner = (thigh * thigh + shin * shin - far * far) / (2 * thigh * shin);
    const knee = Math.PI - Math.atan2(Math.sqrt(Math.max(0, 1 - inner * inner)), inner);
    const turn = at - fold;
    const [t, k, a] = [j[`thigh${side}`], j[`knee${side}`], j[`ankle${side}`]];
    t.rotation.set(t.rotation.x * rest + (turn - lean) * w, t.rotation.y * rest, t.rotation.z * rest);
    k.rotation.x = k.rotation.x * rest + knee * w;
    a.rotation.x = a.rotation.x * rest + (read('toes') - turn - knee) * w;
    const out = side === 'L' ? 1 : -1, [s, e] = [j[`shoulder${side}`], j[`elbow${side}`]];
    s.rotation.set(s.rotation.x * rest + (read(`reach${side}`) + DOUBLED.reach * over) * w, s.rotation.y * rest, s.rotation.z * rest + out * (read('wide') + DOUBLED.wide * over) * w);
    e.rotation.x = e.rotation.x * rest + read('bend') * w;
  }
}

/** `fallPose` as pose script, on the inputs `felled` and `felledWay`: what it does while `felled` is 0 or more. */
export function fallScript(j: Joints): string {
  const { hip, lies, thigh, shin, ankle } = sizesOf(j);
  const n = (value: number): string => String(Number(value.toFixed(5)));
  const smooth = (name: string, from: number, to: number): string => `
      let ${name}_ = ramp(felled, ${n(from)}, ${n(to)})
      let ${name} = ${name}_ * ${name}_ * (3 - 2 * ${name}_)`;
  const times = spans(BACK);
  // (both ways down share their moments, so one run of moves reads either's keys)
  const read = (name: Channel): string => {
    const i = CHANNELS.indexOf(name);
    const one = (keys: readonly Key[]): string => [n(keys[0].pose[i]), ...times.map((_, k) =>
      `m${k} * (${n(keys[k + 1].pose[i] - keys[k].pose[i])})`)].join(' + ');
    return `(felledWay < 0 ? ${one(FACE)} : ${one(BACK)})`;
  };
  const eased = (joint: string, x = ''): string => `
      ${joint}.rx = ${joint}.rx * fallRest${x ? ` + (${x}) * fallW` : ''}
      ${joint}.ry *= fallRest
      ${joint}.rz *= fallRest`;
  const limbs = (['L', 'R'] as const).map((side) => `
      let ahead${side} = ${read(`foot${side}`)} * ${n(hip)}
      let high${side} = ${read(`foot${side}y`)} * ${n(hip)} + ${n(ankle)} - (fallUp - 0.02 * cos(fallLean))
      let far${side} = min(${n((thigh + shin) * 0.998)}, max(0.05, hypot(ahead${side}, high${side})))
      let cosine${side} = (${n(thigh * thigh - shin * shin)} + far${side} * far${side}) / (${n(2 * thigh)} * far${side})
      let fold${side} = atan2(pow(max(0, 1 - cosine${side} * cosine${side}), 0.5), cosine${side})
      let inner${side} = (${n(thigh * thigh + shin * shin)} - far${side} * far${side}) / ${n(2 * thigh * shin)}
      let bent${side} = PI - atan2(pow(max(0, 1 - inner${side} * inner${side}), 0.5), inner${side})
      let turn${side} = atan2(-ahead${side}, -high${side}) - fold${side}
      ${eased(`thigh${side}`, `turn${side} - fallLean`)}
      knee${side}.rx = knee${side}.rx * fallRest + bent${side} * fallW
      ankle${side}.rx = ankle${side}.rx * fallRest + (${read('toes')} - turn${side} - bent${side}) * fallW
      ${eased(`shoulder${side}`, `${read(`reach${side}`)} + ${n(DOUBLED.reach)} * fallOver`)}
      shoulder${side}.rz += ${side === 'L' ? '' : '-'}1 * (${read('wide')} + ${n(DOUBLED.wide)} * fallOver) * fallW
      elbow${side}.rx = elbow${side}.rx * fallRest + ${read('bend')} * fallW`);
  return `
      ${times.map(([from, to], k) => smooth(`m${k}`, from, to)).join('')}
      ${smooth('fallIn', 0, FADES.in)}
      ${smooth('fallOut', FALL.stands - FADES.out, FALL.stands)}
      let fallW = fallIn * (1 - fallOut)
      let fallRest = 1 - fallW
      let fallOver = max(0, felledWay - 1)
      let fallLean = ${read('lean')}
      let fallUp = ${n(lies)} + ${n(hip - lies)} * ${read('hips')}
      ${eased('body', 'fallLean')}
      body.px *= fallRest
      body.py = body.py * fallRest + (fallUp - ${n(hip)} * cos(fallLean)) * fallW
      body.pz = body.pz * fallRest - ${n(hip)} * sin(fallLean) * fallW
      ${eased('hips')}
      ${eased('spine', `${read('curl')} + ${n(DOUBLED.curl)} * fallOver`)}
      ${eased('chest')}
      ${eased('neck', `${read('nod')} + ${n(DOUBLED.nod)} * fallOver`)}
      ${limbs.join('')}`;
}
