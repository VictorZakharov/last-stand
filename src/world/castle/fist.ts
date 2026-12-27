// Wren's fist, where Needle sits: her body moves it (acts.ts), the bird follows it (birds.ts), and the bird coming in
// says when it's held up for her.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { poseHand } from '../../entities/models/hands';
import { clamp, damp, smooth } from '../../util';
import type { Body, Doing } from './folk';
import { palm } from './handwork';
import type { Routine } from './routine';

/** where the glove's top is (m, the ward's), which way Wren faces, whether there's a Wren to hold it yet, how far
 *  it's held up for Needle coming in (0 to 1), and whether she's up over the ward */
export const FIST = { at: new Vec3(), facing: 0, held: false, call: 0, away: false, whistle: 0, feed: 0 };

/** where Wren's left wrist is with a falcon on it, before Wren (m) */
export const FIST_HELD = new Vec3(0.3, 1.17, 0.27);

/** how much of a gesture the bearing arm keeps, and where a gesture's hands start from (routine.ts) */
const KEPT = 0.22, REST = new Vec3(0.21, 1.04, 0.18);
/** where the right hand works at the glove and its leash while she's on it, before Wren (m) */
const CUFF = new Vec3(0.09, 1.1, 0.33);
const LURE = new Vec3(0.12, 1.46, 0.32);
const bearing = new Vec3(), giving = new Vec3();

/** How far Wren's left arm is given to Needle (0 to 1): eased, as she's put up and comes in. */
let bears = 1;
export const bearsFalcon = (): boolean => bears > 0.5;

/** Wren's arms while Needle's about: the left bears her, whatever the work of the moment, and what it would have given
 *  her the right does; both are Wren's own again while she's up. */
export function falconHeld(doing: Doing, { action, u }: Routine, dt: number): void {
  FIST.whistle = action === 'whistle' ? u : 0;
  bears = damp(bears, FIST.away && action && action !== 'falcon' ? 0 : 1, 4, dt);
  if (action === 'falcon') return;
  bearing.copy(FIST_HELD);
  if (doing.left) {
    bearing.addScaledVector(doing.left, KEPT).addScaledVector(REST, -KEPT);
    bearing.lerp(doing.left, 1 - bears);
  }
  doing.left = bearing;
  if ((action === 'glove' || action === 'knot') && doing.right) doing.right = giving.copy(doing.right).lerp(CUFF, bears * Math.min(1, 4 * Math.sin(Math.PI * u)));
  if (action === 'lure' && doing.right) {
    doing.right = giving.copy(doing.right).lerp(LURE, bears * Math.sin(Math.PI * u) ** 0.6);
  }
}

const ease = (n: number) => smooth(clamp(n, 0, 1));
const offer = new Vec3(), fingers = new Vec3(), down = new Vec3(0, -1, 0);
const pouch = new Vec3(-0.205, 1.01, 0.183);
export const TO_HAND = -1.19;
export const REWARD = new Vec3(0, -0.102, -0.017);

/** The bird bows to the level of the open palm. Bring it up under the bill before the peck. */
export function offerReward(body: Body, u: number, doing: Doing): void {
  FIST.feed = u;
  const raise = ease((u - 0.11) / 0.295) * ease((0.946 - u) / 0.252);
  const yaw = body.root.rotation.y + TO_HAND;
  const scale = body.root.scale.x * body.hands.R.vis.scale.x;
  offer.set(Math.sin(yaw) * 0.217, 0.197, Math.cos(yaw) * 0.217).add(FIST.at);
  fingers.set(0.95, 0, 0.312).transformDirection(body.root.matrixWorld);
  giving.copy(offer).addScaledVector(fingers, REWARD.y * scale).y += REWARD.z * scale;
  doing.right = body.root.worldToLocal(giving).lerp(pouch, 1 - raise);
  doing.right.x -= 0.082 * Math.sin(raise * Math.PI);
  doing.left = FIST_HELD;
  doing.gripped = true;
  doing.lean = 0.065;
  doing.turn = 0.07;
  doing.look = offer;
}

export function showReward(body: Body, morsel: Node): void {
  const u = FIST.feed;
  morsel.visible = u > 0.065 && u < 0.62;
  if (!u) return;
  const reach = ease((u - 0.06) / 0.25) * ease((0.94 - u) / 0.22);
  poseHand(body.hands.R, 0.56 - 0.39 * reach, 0.06);
  palm(body.hands.R, fingers, down, reach);
  morsel.scale.setScalar(ease((u - 0.065) / 0.045) * ease((0.62 - u) / 0.08));
}
