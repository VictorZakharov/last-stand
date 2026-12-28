// Steel Tempest as others see it: he throws himself round behind a weapon at arm's length. His hips lead, his chest and then
// the weapon are dragged round after them, he hangs back from its pull as a hammer thrower does, his feet step him round one
// under the other, and his head stays on what he faces as long as it can, then whips round ahead of him.
import { Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import type { Held } from '../../combat/swordHew';
import type { Joints } from './rig';

const UP = new Vec3(0, 1, 0);

/** What he spins with: a weapon and a free hand (or a shield), one in each hand, or a long one in both. */
export type Spun = 'one' | 'pair' | 'great';

/** His own move, tuned live by name (docs/agents/warrior-kit.md). */
const SPIN = tunable('spin', {
  /** how far the chest is behind the hips, and the weapon behind the chest (rad) */
  chestTrails: 0.42, weaponTrails: 0.3,
  /** how far he hangs back from the weapon: a lone one, a pair and a long one (rad) */
  hangsOne: 0.24, hangsPair: 0.08, hangsGreat: 0.34,
  /** how far the weapon's plane dips to one side as it goes round (m) */
  dips: 0.2,
  /** how far he sits into it, how much he rises and sinks at each step (m), and how far he folds forward (rad) */
  sits: 0.2, bobs: 0.04, folds: 0.24,
  /** how far his head turns to stay on the foe (rad) */
  spots: 1.05,
  /** how far out his arm is, and how high (m from his chest) */
  reach: 0.64, high: -0.06,
  /** how wide he stands, and how much each step bends its leg (rad) */
  wide: 0.38, steps: 0.6,
});

const wrap = (turn: number): number => turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
/** His head's turn against his body's, `turn` round from the foe: kept on it, let go behind him and thrown round ahead. */
function headTurn(turn: number): number {
  const off = wrap(turn);
  return off >= 0 ? -Math.min(off, SPIN.spots) * (1 - Math.max(0, off - 2.1) / (Math.PI - 2.1)) : Math.min(-off, SPIN.spots);
}

/** His body `turn` round, spun up `share` of the way; his legs only where they are his own (`planted`: not in a charge). */
export function spinBody(j: Joints, turn: number, share: number, spun: Spun, planted: number): void {
  const { body, hips, spine, chest, neck, head } = j;
  const hangs = spun === 'one' ? SPIN.hangsOne : spun === 'pair' ? SPIN.hangsPair : SPIN.hangsGreat;
  body.rotation.y += turn;
  // (the weapon is out to his right, dragged behind: away from it is to his left and a little ahead)
  body.rotation.z += -hangs * 0.35 * share * planted;
  body.rotation.x += (spun === 'great' ? -0.12 : 0.1) * share * planted;
  hips.rotation.y += 0.22 * share;
  spine.rotation.set(SPIN.folds * share, -SPIN.chestTrails * 0.4 * share, -hangs * 0.4 * share);
  chest.rotation.set(0.1 * share, -SPIN.chestTrails * 0.6 * share, -hangs * 0.25 * share);
  const looks = headTurn(turn) + SPIN.chestTrails - 0.22;
  neck.rotation.set(-0.16 * share, looks * 0.45 * share, 0);
  head.rotation.set(-0.06 * share, looks * 0.55 * share, 0);
  if (!planted) return;
  // each foot in turn bears him and is stepped round, a step a half turn
  const step = Math.sin(turn), left = Math.max(0, step), right = Math.max(0, -step);
  j.thighL.rotation.set(-0.6 - 0.35 * left, 0.25, SPIN.wide - 0.18 * left);
  j.thighR.rotation.set(-0.5 - 0.4 * right, -0.25, -SPIN.wide + 0.18 * right);
  j.kneeL.rotation.x = 0.95 + SPIN.steps * left;
  j.kneeR.rotation.x = 1.0 + SPIN.steps * right;
  j.ankleL.rotation.set(-0.36 - 0.1 * left, 0, -0.28);
  j.ankleR.rotation.set(-0.48 - 0.1 * right, 0, 0.3);
  body.position.y += (-SPIN.sits + SPIN.bobs * Math.cos(2 * turn)) * share;
}

const held = (at: number[], blade: number[], elbow: number[], palm: number[]): Held => ({
  at: new Vec3(...at as [number, number, number]), blade: new Vec3(...blade as [number, number, number]).normalize(),
  elbow: new Vec3(...elbow as [number, number, number]).normalize(), palm: new Vec3(...palm as [number, number, number]).normalize(),
});

/** How a hand holds its weapon `turn` round, in his root's own axes from his chest: out at the end of his arm, edge first. */
export function spinHeld(left: boolean, turn: number, spun: Spun): Held {
  // (a pair is one ahead of the other by half a turn, one high and one low)
  const dip = Math.sin(turn + (left ? Math.PI : 0)) * SPIN.dips;
  const made = left ? held([SPIN.reach, SPIN.high + 0.18 + dip, 0.1], [0.93, 0.12 + dip, 0.3], [0.5, -0.85, -0.2], [0, 1, 0])
    : held([-SPIN.reach, SPIN.high + dip, 0.12], [-0.95, 0.02 + dip, -0.12], [-0.4, -0.9, -0.2], [0, 1, 0]);
  const trails = turn - (spun === 'pair' && left ? -0.1 : SPIN.weaponTrails);
  for (const way of [made.at, made.blade, made.elbow, made.palm]) way.applyAxisAngle(UP, trails);
  return made;
}

