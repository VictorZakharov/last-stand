// A foe's face (from the owner: "we need to support facial expressions for the boss"): its brows and its upper lids on
// joints of their own under its head, moved with its jaw by what it does and what is done to it. They bend the head's
// own mesh, so a face adds no draw and no material: a few joints a body. Said twice, as every foe's pose is: by hand
// (`faceMoves`) and as pose script (`faceScript`), number for number (`npm run foes -- <foe> --act startled,stunned`).
import { type Node, type Vec3Tuple } from '../../engine/api/index.ts';
import type { AnimState } from '../../types';
import { joint, ramp } from './rig';

/** Its joints, the left's then the right's; lids only where its eyes have some to move. */
export interface FoeFace { brows: [Node, Node]; lids: [Node, Node] | null; jaw: Node }

const mirrored = ([x, y, z]: Vec3Tuple): Vec3Tuple => [-x, y, z];

/** A face hung on `head`: its left brow's middle at `brow` and its left eye's at `lid` (m, the head's space). */
export function foeFace(head: Node, jaw: Node, brow: Vec3Tuple, lid?: Vec3Tuple): FoeFace {
  const two = (at: Vec3Tuple): [Node, Node] => [joint(head, ...at), joint(head, ...mirrored(at))];
  return { brows: two(brow), lids: lid ? two(lid) : null, jaw };
}

/** How far each look takes a brow (up, m; its inner end down, rad), a lid (down, rad) and the jaw (open, rad). */
const LOOKS = {
  // an attack wound up and driven home, and what follows being startled
  rage: { brow: -0.013, frown: 0.2, lid: 0.12, jaw: 0.12 },
  // broken off in the middle of it
  startled: { brow: 0.027, frown: -0.3, lid: -0.32, jaw: 0.42 },
  // stunned: the lids half down, the brows slid off outwards, the jaw hanging
  stunned: { brow: -0.006, frown: -0.3, lid: 0.36, jaw: 0.5 },
  // struck: the eyes screwed up
  struck: { brow: -0.012, frown: 0.1, lid: 0.3, jaw: 0.06 },
} as const;
type Look = keyof typeof LOOKS;
type Part = keyof (typeof LOOKS)[Look];
const NAMES = Object.keys(LOOKS) as Look[];
/** a lid shut (rad) */
const SHUT = 0.6;
/** a blink every 3.7 s: how often its clock turns (rad/s), and how near its top the lids come down */
const BLINK = { pace: 1.7, near: 0.994 };
/** how far the trunk and the arms start with it as it's startled (rad) */
const STARTS = { neck: -0.34, spine: -0.24, arms: 0.4 };
/** how far its head hangs forward and over to its side while it's stunned (rad) */
const HANGS = { forward: 0.2, over: 0.26 };
const ATTACKS = ['slam', 'attack', 'throw'] as const;

/** How much of each look there is now (0 to 1). */
function looksOf(st: AnimState): Record<Look, number> {
  const { action, dead } = st;
  const shock = st.shock ?? 0;
  const held = 1 - ramp(shock, 0.4, 0.62);
  const attacks = action && (ATTACKS as readonly string[]).includes(action.name);
  const raging = attacks ? (st.attackWeight ?? 1) * ramp(action.t, 0, 0.14) * (1 - ramp(action.t, (action.hit ?? 0.55) + 0.12, 1)) : 0;
  const roaring = action?.name === 'roar' ? Math.sin(action.t * Math.PI) : 0;
  return {
    rage: Math.max(raging, roaring, ramp(shock, 0, 0.2) * held),
    startled: ramp(shock, 0.4, 0.62) * (1 - ramp(shock, 0.93, 1)),
    stunned: Math.max(st.stunned ?? 0, ramp(dead, 0, 0.3)),
    struck: Math.max(st.hit, Math.min(1, st.recoil ?? 0) * (1 - ramp(shock, 0.4, 0.62))),
  };
}

/** Its face as `st` has it, and the start its body gives (after `resetPose` and what sets its jaw). */
export function faceMoves(face: FoeFace, j: Record<'neck' | 'spine' | 'shoulderL' | 'shoulderR', Node>, st: AnimState): void {
  const looks = looksOf(st);
  const sum = (part: Part): number => NAMES.reduce((all, name) => all + LOOKS[name][part] * looks[name], 0);
  const blink = ramp(Math.sin(st.t * BLINK.pace), BLINK.near, 1);
  const [up, frown] = [sum('brow'), sum('frown')];
  const lid = Math.max(sum('lid'), SHUT * Math.max(blink, ramp(st.dead, 0.2, 0.6)));
  face.brows.forEach((brow, i) => {
    brow.position.y = (brow.userData.restY as number | undefined ?? (brow.userData.restY = brow.position.y)) + up;
    brow.rotation.z = i ? -frown : frown;
  });
  face.lids?.forEach((node) => { node.rotation.x = lid; });
  face.jaw.rotation.x += sum('jaw');
  j.neck.rotation.x += STARTS.neck * looks.startled;
  j.neck.rotation.x += HANGS.forward * (st.stunned ?? 0);
  j.neck.rotation.z += HANGS.over * (st.stunned ?? 0);
  j.spine.rotation.x += STARTS.spine * looks.startled;
  j.shoulderL.rotation.z += STARTS.arms * looks.startled;
  j.shoulderR.rotation.z -= STARTS.arms * looks.startled;
}

/** The names its joints go by in its pose script. */
export const faceNamed = ({ brows, lids }: FoeFace): Record<string, Node> => ({
  browL: brows[0], browR: brows[1], ...(lids && { lidL: lids[0], lidR: lids[1] }),
});

/** `faceMoves` as pose script; `actions` are those its body has. */
export function faceScript({ brows, lids }: FoeFace, actions: readonly string[]): string {
  const attack = ATTACKS.filter((name) => actions.includes(name)).map((name) => `action == ${name}`).join(' || ');
  const sum = (part: Part): string => NAMES.map((name) => `(${LOOKS[name][part]}) * face_${name}`).join(' + ');
  const restY = brows[0].position.y;
  return `
    let face_rage = 0
    if (${attack}) {
      let face_rage = attackWeight * ramp(actionT, 0, 0.14) * (1 - ramp(actionT, either(actionHit, 0.55) + 0.12, 1))
    }
    ${actions.includes('roar') ? 'if (action == roar) { let face_rage = sin(actionT * PI) }' : ''}
    let face_wide = ramp(shock, 0.4, 0.62)
    let face_rage = max(face_rage, ramp(shock, 0, 0.2) * (1 - face_wide))
    let face_startled = face_wide * (1 - ramp(shock, 0.93, 1))
    let face_stunned = max(stunned, ramp(dead, 0, 0.3))
    let face_struck = max(hit, min(1, recoil) * (1 - face_wide))
    let face_up = ${restY} + ${sum('brow')}
    let face_frown = ${sum('frown')}
    browL.py = face_up
    browR.py = face_up
    browL.rz = face_frown
    browR.rz = -face_frown
    ${lids ? `let face_blink = ramp(sin(t * ${BLINK.pace}), ${BLINK.near}, 1)
    let face_lid = max(${sum('lid')}, ${SHUT} * max(face_blink, ramp(dead, 0.2, 0.6)))
    lidL.rx = face_lid
    lidR.rx = face_lid` : ''}
    jaw.rx += ${sum('jaw')}
    neck.rx += (${STARTS.neck}) * face_startled
    neck.rx += ${HANGS.forward} * stunned
    neck.rz += ${HANGS.over} * stunned
    spine.rx += (${STARTS.spine}) * face_startled
    shoulderL.rz += ${STARTS.arms} * face_startled
    shoulderR.rz -= ${STARTS.arms} * face_startled`;
}
