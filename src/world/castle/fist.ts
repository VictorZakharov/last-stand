// Wren's fist, where Needle sits: her body moves it (acts.ts), the bird follows it (birds.ts), and the bird coming in
// says when it's held up for her.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistReach, hold, loosen, poseHand } from '../../entities/models/hands';
import { toGroup } from '../../entities/models/head';
import { clamp, damp, smooth, TAU } from '../../util';
import type { Body, Doing } from './folk';
import { fingertips, grip } from './fingertips';
import { palm } from './handwork';
import { add } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

/** where the glove's top is (m, the ward's), which way Wren faces, whether there's a Wren to hold it yet, how far
 *  it's held up for Needle coming in (0 to 1), and whether she's up over the ward */
export const FIST = { at: new Vec3(), facing: 0, held: false, call: 0, away: false, airborne: false, whistle: 0, feed: 0 };

/** where Wren's left wrist is with a falcon on it, before Wren (m) */
export const FIST_HELD = new Vec3(0.3, 1.17, 0.315);

/** how much of a gesture the bearing arm keeps, and where a gesture's hands start from (routine.ts) */
const KEPT = 0.22, REST = new Vec3(0.21, 1.04, 0.18);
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
  if (action === 'listen') {
    // Offer the landing glove outside the line of the returning wing.
    bearing.set(0.36, 1.21, 0.38);
  } else if (doing.left) {
    bearing.addScaledVector(doing.left, KEPT).addScaledVector(REST, -KEPT);
    bearing.lerp(doing.left, 1 - bears);
  }
  doing.left = bearing;
  if (action === 'lure' && doing.right) {
    // Start where he let go of the tether and finish beside the pouch for the whistle.
    const offer = ease(u / 0.36) * ease((1 - u) / 0.35);
    doing.right = giving.copy(doing.right).lerp(LURE, bears * offer).lerp(pouch, 1 - offer);
    bearing.lerp(FIST_HELD, ease((u - 0.72) / 0.28));
  }
}

const ease = (n: number) => smooth(clamp(n, 0, 1));
const offer = new Vec3(), fingers = new Vec3(), down = new Vec3(0, -1, 0);
const pouch = new Vec3(-0.266, 1.025, 0.156);
const scoop = new Vec3(), outside = new Vec3();
// The mouth of the game bag, relative to the belt. Reach in before turning the palm up.
const GAME_BAG = new Vec3(0, 0.912, 0.235);
const reachIn = new Vec3();
export const TO_HAND = -1.19;
export const REWARD = new Vec3(0, -0.102, -0.017);

/** The bird bows to the level of the open palm. Bring it up under the bill before the peck. */
export function offerReward(body: Body, u: number, doing: Doing): void {
  FIST.feed = u;
  const raise = ease((u - 0.203) / 0.202) * ease((0.946 - u) / 0.252);
  const yaw = body.root.rotation.y + TO_HAND;
  const scale = body.root.scale.x * body.hands.R.vis.scale.x;
  offer.set(Math.sin(yaw) * 0.217, 0.197, Math.cos(yaw) * 0.217).add(FIST.at);
  fingers.set(0.95, 0, 0.312).transformDirection(body.root.matrixWorld);
  giving.copy(offer).addScaledVector(fingers, REWARD.y * scale).y += REWARD.z * scale;
  const dip = ease((u - 0.071) / 0.066) * ease((0.226 - u) / 0.069);
  scoop.copy(GAME_BAG);
  scoop.x -= 0.062;
  scoop.z -= 0.023;
  scoop.y += 0.185 - body.j.P.hipY - 0.128 * dip;
  body.root.worldToLocal(body.j.hips.localToWorld(scoop));
  scoop.lerp(pouch, 1 - ease(u / 0.092) * ease((0.6 - u) / 0.18));
  scoop.y += 0.065 * Math.sin(Math.PI * ease(u / 0.092));
  doing.right = body.root.worldToLocal(giving).lerp(scoop, 1 - raise);
  doing.right.x -= 0.082 * Math.sin(raise * Math.PI);
  doing.left = bearing.set(0.283, 1.163, 0.354);
  doing.gripped = true;
  doing.lean = 0.065;
  doing.turn = 0.07;
  doing.look = offer;
}

export function showReward(body: Body, morsel: Node): void {
  const u = FIST.feed;
  morsel.visible = u > 0.136 && u < 0.62;
  if (!u) return;
  const reach = ease((u - 0.178) / 0.172) * ease((0.94 - u) / 0.22);
  const dip = ease(u / 0.078) * ease((0.427 - u) / 0.045);
  poseHand(body.hands.R, 0.32 + 0.18 * ease((u - 0.111) / 0.046) - 0.33 * reach, 0.06);
  outside.set(-0.91, -0.416, 0).transformDirection(body.root.matrixWorld);
  reachIn.set(0.416, -0.91, 0.227).transformDirection(body.root.matrixWorld);
  palm(body.hands.R, reachIn, outside, dip);
  palm(body.hands.R, fingers, down, reach);
  const bite = ease((u - 0.136) / 0.021) * ease((0.62 - u) / 0.08);
  morsel.scale.setScalar(bite);
  // Needle takes the top first. Keep the underside against Wren's palm.
  morsel.position.z = REWARD.z + 0.0115 * (1 - bite);
}

const up = new Vec3(0, 1, 0);
const LENGTH = 0.124, RADIUS = 0.009;

/** The tether stays on the gauntlet. Swing its short free end about the brass eye under the cuff. */
export class Jess {
  private readonly strap = new Node();
  private readonly axis = new Vec3();
  private readonly local = new Vec3();
  private readonly elbow = new Vec3();
  private readonly offset = new Vec3();
  private readonly anchor = new Vec3();
  private readonly wrist = new Vec3();
  private readonly to = new Vec3();
  private readonly open = new Quat();
  private reach = 0;
  private whistle = 0;
  private readonly lip = new Vec3();
  private readonly across = new Vec3();
  private readonly forward = new Vec3();
  private readonly normal = new Vec3();
  get occupied(): boolean { return this.reach > 0.1 || this.whistle > 0; }

  constructor(body: Body, mats: CastleMats) {
    const bag = new Node();
    bag.name = 'game bag';
    body.j.hips.add(bag);
    bag.position.copy(GAME_BAG);
    bag.position.y -= body.j.P.hipY;
    const leather = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      add(bag, shapes.roundedBox(w, h, d, 2, 0.005), mats.leather, x, y, z);
    leather(0, -0.142, 0, 0.148, 0.016, 0.144);
    // A stack of cut strips. The index dips to the top layer before the hand cups.
    add(bag, shapes.roundedBox(0.117, 0.04, 0.109, 2, 0.008), mats.crimson, 0, -0.114, 0);
    for (let i = -1; i <= 1; i++)
      add(bag, shapes.roundedBox(0.11, 0.019, 0.035, 2, 0.005), mats.crimson, 0, -0.0845, 0.036 * i);
    for (const side of [-1, 1]) {
      leather(0.068 * side, -0.071, 0, 0.012, 0.142, 0.144);
      // A scooped front keeps the thumb over the lip as the fingers close.
      const height = side > 0 ? 0.107 : 0.142;
      leather(0, height / 2 - 0.142, 0.066 * side, 0.13, height, 0.012);
      leather(0.018 * side, 0.057, -0.086, 0.019, 0.192, 0.035);
      add(bag, shapes.sphere(0.006, 8, 5), mats.gold, 0.033 * side, -0.055, 0.072);
    }
    if (body.head) toGroup(-6, 62, body.head.midZ(52) + 2, this.lip);
    const { strap } = this;
    strap.name = 'glove tether';
    body.root.add(strap);
    add(strap, shapes.torus(0.014, 0.0036, 6, 14), mats.gold, 0, LENGTH - 0.009, 0);
    add(strap, shapes.roundedBox(0.018, 0.196, 0.009, 2, 0.003), mats.leather, 0, 0.004, 0);
    add(strap, shapes.cylinder(0.011, 0.011, 0.012, 9), mats.gold, 0, -0.086, 0);
    if (import.meta.env.DEV) {
      body.root.userData.tetherHand = body.hands.R;
      body.root.userData.hawkingFace = body.head;
    }
  }

  private signal(body: Body, u: number, doing: Doing): void {
    const { forward, normal, across, wrist } = this;
    const face = body.head!.group;
    this.whistle = ease(u / 0.21) * ease((0.74 - u) / 0.24);
    face.localToWorld(wrist.copy(this.lip));
    normal.set(0, 0, 1).transformDirection(face.matrixWorld);
    forward.set(0.52, 0.85, 0).transformDirection(face.matrixWorld);
    across.crossVectors(normal, forward).normalize();
    const hand = body.hands.R;
    const scale = body.root.scale.y * hand.vis.scale.x;
    // Work back from the pinch between the thumb and index. Ease away between the notes.
    const pause = Math.max(0, 1 - Math.abs(u - 0.365) / 0.067);
    wrist.addScaledVector(normal, -grip.z * scale + 0.023 * ease(pause))
      .addScaledVector(forward, grip.y * scale).addScaledVector(across, -grip.x * hand.s * scale);
    doing.right = body.root.worldToLocal(wrist).lerp(pouch, 1 - this.whistle);
    wrist.x -= 0.105 * Math.sin(Math.PI * this.whistle);
    wrist.z += 0.17 * Math.sin(Math.PI * this.whistle);
    doing.left = bearing.set(0.3, 1.18 + 0.09 * this.whistle, 0.315 + 0.1 * this.whistle);
    doing.look = body.root.localToWorld(this.to.set(0.7, 2.1, 3));
    doing.turn = 0.07;
    doing.glance = doing.roll = doing.nod = 0;
    doing.gripped = true;
  }

  private cuff(body: Body): Vec3 {
    const at = body.j.elbowL.localToWorld(this.anchor.set(0, -0.201, 0));
    at.y -= body.root.scale.y * 0.051;
    return at;
  }

  prepare(body: Body, { action, u }: Routine, doing: Doing): void {
    const { axis, elbow, wrist, offset, to } = this;
    axis.set(0, 1, 0);
    this.local.copy(axis);
    this.reach = 0;
    this.whistle = 0;
    if (action === 'whistle' && body.head) return this.signal(body, u, doing);
    if (action !== 'glove' && action !== 'knot') return;
    const phase = Math.min(u, 1 - u);
    this.reach = ease(phase / 0.235);
    const wind = action === 'knot';
    const turn = ease((u - 0.28) / 0.44) * TAU;
    const pull = Math.sin(turn / 2) ** 2;
    axis.set(pull * (wind ? 0.85 : 1.39), 1, wind ? 0.35 * Math.sin(turn) : -0.36 * pull);
    this.local.copy(axis).normalize();
    axis.transformDirection(body.root.matrixWorld);
    elbow.set(-1, 0.22, -0.68).transformDirection(body.root.matrixWorld);
    fistReach(body.hands.R, axis, elbow, RADIUS, offset);
    to.copy(this.cuff(body)).addScaledVector(axis, -LENGTH * body.root.scale.y);
    doing.right = body.root.worldToLocal(wrist.copy(to).sub(offset)).lerp(pouch, 1 - this.reach);
    doing.right.z += 0.073 * Math.sin(Math.PI * this.reach);
    doing.left = bearing.set(wind ? 0.193 : 0.19, wind ? 1.245 : 1.224, wind ? 0.384 : 0.376);
    doing.look = to;
    doing.turn = 0.16;
    doing.lean = 0.076;
    doing.gripped = true;
  }

  fasten(body: Body): void {
    const { strap, axis } = this;
    body.root.worldToLocal(strap.position.copy(this.cuff(body)));
    strap.position.addScaledVector(this.local, -LENGTH);
    strap.quaternion.setFromUnitVectors(up, this.local);
    const hand = body.hands.R;
    if (this.whistle) {
      this.open.copy(hand.vis.quaternion);
      fingertips(hand, this.forward, this.whistle, this.normal);
      hand.vis.quaternion.slerp(this.open, 1 - this.whistle);
      return;
    }
    if (!this.reach) return;
    this.open.copy(hand.vis.quaternion);
    hold(hand, axis, RADIUS, this.elbow);
    hand.vis.quaternion.slerp(this.open, 1 - this.reach);
    loosen(hand, 0.78 * (1 - this.reach));
  }
}
