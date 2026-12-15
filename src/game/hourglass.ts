// The living-room side of the War Table. Walk to the same post from any approach,
// then solve the hero's hands onto that post in all three views.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { G } from '../state';
import { sameScene } from '../data/houses';
import { cameraYaw, stageCamera, turnBy, viewMode } from '../core/renderer';
import { angleDamp, clamp, lerp } from '../util';
import { clampWrist, wristAngles, wristTurn } from '../entities/models/anatomy';
import { recall, remembered, solveArm, type ArmMemory } from '../entities/models/armIK';
import { fistReach, fistTurn, hold, loosen, SLANT } from '../entities/models/hands';
import { eyesOf } from '../entities/models/readPose';
import { villageUse } from './villageUses';
import type { Player } from '../entities/player';
import { tableAngle } from '../world/furniture';
import type { runningGlass } from '../world/decor/hourglass';

declare module '../data/village' {
  interface VillageUses { hourglass: true }
}

type Glass = ReturnType<typeof runningGlass>;
interface Turn {
  hero: Player;
  glass: Glass;
  stand: Vec3;
  waiting: number;
  t: number;
  turned: boolean;
  view?: ReturnType<typeof viewMode>;
  hidden: Set<Node>;
  arms: { L: ArmMemory; R: ArmMemory };
  facing: number;
  dt: number;
  eyes?: Vec3;
  gaze?: Vec3;
}
let action: Turn | null = null;
const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * u * (10 + u * (6 * u - 15));
};

villageUse('hourglass', {
  use(o) {
    const hero = G.player, glass = G.arena.rooms.records.hourglass;
    if (action || !glass || !hero.model.hands || !hero.model.joints || hero.idle || hero.sitting.placed) return;
    const stand = new Vec3(o.stand[0], 0, o.stand[1]);
    action = { hero, glass, stand, waiting: 0, t: -1, turned: false, hidden: new Set(),
      arms: { R: {}, L: {} }, facing: 0, dt: 0 };
    hero.walkTo = stand;
  },
  shows: () => !!action,
});

/** While the hero's hands are occupied, leave E, movement and other world objects alone. */
export const flippingGlass = (): boolean => !!action && action.t >= 0;

// Ease the first-person arms out of camera space before the fingers close and
// back into it after release. Otherwise the entire arm pops when the view lets go.
export function glassArmWeight(): number | undefined {
  if (!action || action.t < 0 || viewMode() !== 'first') return;
  return ease(action.t / 0.54) * ease((3.18 - action.t) / 0.55);
}

function finish(s: Turn): void {
  if (s.hero.walkTo === s.stand) s.hero.walkTo = null;
  if (s.t >= 0) {
    if (s.view && s.view !== 'first') stageCamera(null);
    s.glass.turn(0, 0);
    for (const item of s.hidden) item.visible = true;
  }
  action = null;
}

/** Called before the hero is posed. A cancelled walk never picks the glass up remotely. */
export function updateHourglass(dt: number): void {
  const s = action;
  if (!s) return;
  const { hero, glass, stand } = s;
  if (G.mode !== 'menu' || !sameScene(G.arena.room, 'records') || hero !== G.player || !hero.obj.visible) return finish(s);
  if (s.t < 0) {
    s.waiting += dt;
    if (hero.walkTo !== stand || s.waiting > 4) return finish(s);
    // On the walk around from the opposite edge, keep the glass in sight.
    if (viewMode() === 'first') {
      const yaw = cameraYaw(), target = glass.pivot.getWorldPosition(at);
      const toward = Math.atan2(hero.pos.x - target.x, hero.pos.z - target.z);
      turnBy(clamp(angleDamp(yaw, toward, 6, dt) - yaw, -3.6 * dt, 3.6 * dt));
    }
    if (Math.hypot(hero.pos.x - stand.x, hero.pos.z - stand.z) > 0.012) return;
    hero.walkTo = null;
    hero.vel.set(0, 0, 0);
    s.t = 0;
    const delta = hero.facing - tableAngle();
    s.facing = Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  const view = viewMode();
  if (s.view !== view) {
    s.view = view;
    if (view !== 'first') {
      // Keep the post clear even past the warrior's fur collar, without stealing the player's yaw.
      const overhead = view === 'top';
      const look = glass.pivot.getWorldPosition(new Vec3()).add(new Vec3(0, overhead ? 0.15 : 0.24, -0.15));
      // Stay on the viewer's side of the map. A fixed shot whips 140 degrees
      // round the hero when the interaction starts from across the table.
      const from = G.camera.position.clone().sub(look);
      const side = from.x > 0.25 ? 1 : -1;
      const offset = overhead ? new Vec3(1.28 * side, 2.75, Math.sign(from.z) * 1.05)
        : new Vec3(1.42 * side, 1.14, from.z > 0 ? 0.94 : -0.94);
      stageCamera({ pos: look.clone().add(offset), look, fov: overhead ? 37 : 46,
        ease: overhead ? 1.16 : 0.94, leave: overhead ? 1.06 : 0.88,
        arc: { out: 0.08, outMost: 0.34, up: 0.08, upMost: 0.25 } });
    } else stageCamera(null);
  }
  s.dt = dt;
  s.t += dt;
  const t = s.t;
  if (t >= 3.18) return finish(s);
  hero.facing = tableAngle() + s.facing * (1 - ease(t / 0.49));
  // One continuous roll, passing the weight to the left hand near the apex.
  // The arc comes a little towards the body before returning to its foot.
  const arc = Math.PI * clamp((t - 0.78) / 1.64, 0, 1);
  const lift = Math.sin(arc) ** 2;
  const roll = ease((t - 0.92) / 1.36);
  glass.turn(s.turned ? 0 : roll, lift, -0.075 * lift * Math.cos(arc));
  if (roll === 1) s.turned = true;
}

const at = new Vec3(), axis = new Vec3(), wrist = new Vec3(), up = new Vec3(0, 0, -1);
const vertical = new Vec3(0, 1, 0);
const pole = new Vec3(-0.65, -1, 0), turn = new Quat(), eye = new Vec3();
const POST = 0.0044;
// Reuse the finger rotations when easing from a carried item onto the post.
const fingers = Array.from({ length: 15 }, () => new Quat());

/** The right hand raises the upper end and the left catches the other end at the
 *  horizontal. Each wrist only has to turn a quarter of the way. */
function pose(): void {
  const s = action!;
  const { model } = s.hero, j = model.joints!, hands = model.hands!;
  for (const joint of [j.handR, j.handL]) {
    for (const item of joint.children) {
      if (item === hands.R.vis || item === hands.L.vis || !item.visible) continue;
      s.hidden.add(item);
      item.visible = false;
    }
  }
  const reach = ease((s.t - 0.04) / 0.68) * ease((3.16 - s.t) / 0.68);
  if (!reach) return;
  // Bend over the rim to reach the low post, straightening as the glass comes up.
  const low = 1 - Math.sin(Math.PI * clamp((s.t - 0.73) / 1.64, 0, 1)) ** 2;
  j.spine.rotation.x += reach * (0.10 + 0.46 * low);
  j.neck.rotation.y *= 1 - reach;
  j.head.rotation.y *= 1 - reach;
  j.neck.rotation.x += reach * 0.26;
  grasp(false, ease((s.t - 0.21) / 0.54) * ease((2.19 - s.t) / 0.57), ease((s.t - 0.54) / 0.23) * ease((1.81 - s.t) / 0.22));
  grasp(true, reach * ease((s.t - 0.99) / 0.57), ease((s.t - 1.37) / 0.23) * ease((2.66 - s.t) / 0.23));
}

function grasp(left: boolean, reach: number, curl: number): void {
  if (!reach) return;
  const s = action!, model = s.hero.model, j = model.joints!;
  const hand = left ? model.hands!.L : model.hands!.R;
  const grip = s.glass.grip;
  grip.getWorldPosition(at);
  const direction = s.glass.inverted !== s.turned ? -1 : 1;
  axis.set(0, left ? -direction : direction, 0).transformDirection(grip.matrixWorld);
  // The approaching (or released) hand meets the horizontal bar, never following
  // the other hand round the far side of the turn.
  if (axis.y < -0.14) axis.set(left ? 0.99 : -0.99, -0.14, 0).normalize().applyAxisAngle(vertical, tableAngle());
  up.set(0, 0, -1).applyAxisAngle(vertical, tableAngle());
  at.addScaledVector(axis, 0.052);
  const r = POST / model.root.scale.x;
  fistTurn(hand, axis, up, turn);
  fistReach(hand, axis, up, r, wrist).negate().add(at);
  const bones = left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
  const rest = bones.map(b => b.quaternion.clone());
  const shoulder = bones[0], home = shoulder.position.clone();
  const neutral = wristAngles(rest[2].clone().multiply(hand.vis.quaternion), left);
  const own = remembered(shoulder), side = left ? 'L' : 'R';
  recall(shoulder, s.arms[side]);
  pole.set(left ? 0.65 : -0.65, -1, 0).applyAxisAngle(vertical, tableAngle());
  const fit = solveArm(j, left, { wrist, hand: turn, pole, girdle: true,
    roll: { axis, range: 0.8, at }, slant: SLANT, slantOnHandle: true, glide: 1 - Math.exp(-20 * s.dt),
    maxMove: 1.1 * s.dt, keep: 2 });
  s.arms[side] = remembered(shoulder);
  recall(shoulder, own);
  const digits = [...hand.f, hand.thumb];
  if (reach < 1) {
    let i = 0;
    for (const digit of digits) for (const node of digit.j) fingers[i++].copy(node.quaternion);
  }
  hold(hand, axis, r, up.applyAxisAngle(axis, fit.roll), fit.slant);
  up.set(0, 0, -1);
  loosen(hand, 0.8 * (1 - curl));
  const joint = bones[2].quaternion;
  turn.copy(joint).multiply(hand.vis.quaternion);
  clampWrist(turn, left, turn);
  if (reach < 1) {
    shoulder.position.lerp(home, 1 - reach);
    shoulder.quaternion.slerp(rest[0], 1 - reach);
    bones[1].quaternion.slerp(rest[1], 1 - reach);
    joint.slerp(rest[2], 1 - reach);
    let i = 0;
    for (const digit of digits) for (const node of digit.j) node.quaternion.slerp(fingers[i++], 1 - reach);
    // Blend the actual anatomical angles: two independent shortest-path
    // quaternion blends could reverse direction in the middle of letting go.
    const held = wristAngles(turn, left);
    wristTurn(lerp(neutral.pronation, held.pronation, reach), lerp(neutral.flexion, held.flexion, reach),
      lerp(neutral.radial, held.radial, reach), left, turn);
  }
  hand.vis.quaternion.copy(joint).invert().multiply(turn);
}

export function glassPose(): (() => void) | undefined {
  if (!action || action.t < 0) return;
  // The warrior's base pose reads shield visibility. Restore it before each
  // animation pass and stow it only for drawing, so his elbow doesn't snap.
  for (const item of action.hidden) item.visible = true;
  return pose;
}

/** Hold first-person arms in world space, as when handling a book. */
export function glassEyes(pos: Vec3, look: Vec3): boolean {
  if (!action || action.t < 0 || action.t > 2.76) return false;
  const head = action.hero.model.joints!.head, eyes = eyesOf(head);
  pos.set(0, 0, 0);
  if (eyes.length) {
    for (const e of eyes) pos.add(e.getWorldPosition(eye));
    pos.divideScalar(eyes.length);
  } else head.getWorldPosition(pos);
  // A little follow-through keeps the view off the small corrections made by the IK.
  // Follow part of the lean. The full bend would put the lens almost directly
  // above the cap and hide the fingers as they close on the post.
  const hero = action.hero;
  pos.lerp(eye.set(hero.pos.x, hero.obj.position.y + hero.model.height * 0.9, hero.pos.z), 0.35);
  action.eyes ??= pos.clone();
  pos.copy(action.eyes.lerp(pos, 1 - Math.exp(-12 * action.dt)));
  action.glass.pivot.getWorldPosition(look);
  action.gaze ??= look.clone();
  look.copy(action.gaze.lerp(look, 1 - Math.exp(-10 * action.dt))).sub(pos).normalize();
  return true;
}
