// Between shifts the hot iron stays at the anvil. The garden shears hang
// point down from the apron clip. Neither changes hands while travelling.
import type { Stop } from '../../data/castle';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { fistAxisLocal, fistTurn, hold, poseHand, type Hand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { block, pole } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { APRON_PITCH, HANDLE, SHEARS_CRANK } from './shears';
import { tongBearing } from './smithTools';
import { FORK, PAD, RACK } from './toolStations';
import { bent } from './wares';

const ease = (v: number) => smooth(clamp(v, 0, 1));
const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const up = V(0, 1, 0);
const hammer = V(-0.25, -0.732, 1).normalize();
export { APRON_PITCH, HANDLE, SHEARS_CRANK };
/** The left forearm's bearing as Maud seats the tongs. */
export const TONG_ELBOW = V(-0.11, 0.1, -1).normalize();
const across = V(1, 0, 0);
const hook = new Vec3(), offset = new Vec3(), turn = new Quat();
const idle = new Quat(), inverse = new Quat();

interface Hold {
  hand: Hand;
  tool: Node;
  mount: Node;
  resting: Node;
  point: Vec3;
  direction: Vec3;
  elbow: Vec3;
  slant: number;
  radius: number;
  wrist: Vec3;
}

/** An iron rest rising from the anvil block, with a lip each side of the handle. */
function fork(holder: Node, mats: Pick<CastleMats, 'iron'>, wide: number, along: number): void {
  const from = V(0, along, 0).applyQuaternion(holder.quaternion).add(holder.position);
  const down = V(0, -1, 0).projectOnPlane(up.clone().applyQuaternion(holder.quaternion)).normalize();
  const out = new Vec3().crossVectors(down, up.clone().applyQuaternion(holder.quaternion)).normalize();
  const seat = from.clone().addScaledVector(down, 0.021);
  const points = [-wide, 0, wide].map(x => seat.clone().addScaledVector(out, x));
  points.unshift(points[0].clone().addScaledVector(down, -0.036));
  points.push(points[3].clone().addScaledVector(down, -0.036));
  bent(holder.parent!, points, 0.008, mats.iron);
  pole(holder.parent!, V(Math.sign(from.x) * 0.2, 0.46, 0.6), seat, 0.011, mats.iron, 8);
}

/** A reversible reach, including the moment the hand releases the supported tool. */
export class ToolRest {
  private readonly holds: Hold[] = [];
  private readonly shears?: Node;
  private readonly gaze = new Vec3();
  private progress = 0;
  closing = false;

  constructor(private readonly body: Body, group: Node,
    mats: Pick<CastleMats, 'timber' | 'iron' | 'leather' | 'planks'>, first: Pick<Stop, 'facing'>,
    private readonly job: 'smith' | 'gardener' | 'carrier' | 'quartermaster') {
    const { root, hands, j } = body;
    const slot = (parent: Node, at: Vec3, angle: Quat) => {
      const anchor = new Node();
      anchor.position.copy(at);
      anchor.quaternion.copy(angle);
      parent.add(anchor);
      return anchor;
    };
    const hand = (hand: Hand, tool: Node, resting: Node, point: Vec3, direction: Vec3,
      elbow: Vec3, slant: number, radius: number) => {
      this.holds.push({ hand, tool, mount: tool.parent!, resting, point, direction, elbow, slant, radius,
        wrist: new Vec3() });
    };
    if (job === 'carrier') {
      const stand = slot(group, V(RACK.at[0], root.position.y, RACK.at[1]), new Quat().setFromAxisAngle(up, RACK.facing));
      stand.name = 'shoulder yoke rest';
      keepApart(stand);
      const { side, post, back, y } = FORK;
      const seat = slot(stand, V(0, y, back), new Quat());
      const beam = root.getObjectByName('yoke beam')!;
      block(stand, 2 * side + 0.08, 0.075, 0.07, 0, 0.2, post, mats.timber);
      for (const palm of [hands.L, hands.R]) {
        const x = palm.s * side;
        block(stand, 0.085, y + 0.02, 0.085, x, 0, post, mats.timber);
        block(stand, 0.152, 0.086, 0.41, x, 0, post, mats.planks);
        block(stand, 0.094, 0.07, 0.094, x, y - 0.088, post, mats.iron);
        bent(stand, [V(x, y - 0.046, post), V(x, y - 0.046, back - 0.067), V(x, y + 0.013, back - 0.048),
          V(x, y - 0.036, back - 0.027), V(x, y - 0.036, back + 0.027), V(x, y + 0.003, back + 0.048)],
        0.012, mats.iron);
        pole(stand, V(x, y - 0.26, post), V(x, y - 0.046, back - 0.072), 0.014, mats.iron);
        hand(palm, beam, seat, V(palm.s * 0.42, 0, 0), V(palm.s, 0, 0), V(0, -0.85, 0.5), 0, 0.028);
      }
    } else if (job === 'quartermaster') {
      const stand = slot(group, root.position.clone(), new Quat().setFromAxisAngle(up, first.facing));
      stand.name = 'blade rest';
      stand.scale.copy(root.scale);
      keepApart(stand);
      const seat = slot(stand, V(PAD.x, PAD.y, PAD.z), new Quat().setFromAxisAngle(up, Math.PI / 2)
        .multiply(new Quat().setFromAxisAngle(across, -Math.PI / 2)));
      const floor = 0.92 / root.scale.x;
      // One saddle close behind the crossguard supports the heavier hilt.
      for (const x of [-0.39, 0.081]) {
        block(stand, 0.063, PAD.y - floor - 0.02, 0.105, x, floor, PAD.z, mats.timber);
        block(stand, 0.069, 0.014, 0.11, x, PAD.y - 0.02, PAD.z, mats.leather);
      }
      hand(hands.L, root.getObjectByName('polished sword')!, seat, new Vec3(), up, V(0.31, -0.35, -1), 0, 0.014);
    } else if (job === 'smith') {
      const stand = slot(group, root.position.clone(), new Quat().setFromAxisAngle(up, first.facing));
      stand.scale.copy(root.scale);
      keepApart(stand);
      stand.name = 'anvil tool rests';
      // The lower jaw stays just outside the near edge. Leave the flat of
      // the shoe on the face, with the hammer head clear of the horn.
      const left = slot(stand, V(0.402, 1.155, 0.331), new Quat().setFromUnitVectors(up, tongBearing));
      const right = slot(stand, V(-0.275, 1.12, 0.386), new Quat().setFromUnitVectors(up, hammer)
        .multiply(new Quat().setFromAxisAngle(up, Math.atan(0.35))));
      fork(left, mats, 0.033, 0.19);
      fork(right, mats, 0.03, 0.243); // catch the shoulder of the hammer head
      hand(hands.L, root.getObjectByName('smith tongs')!, left, new Vec3(), up, TONG_ELBOW, 0, 0.014);
      hand(hands.R, root.getObjectByName('hammer head')!.parent!, right, new Vec3(), up, V(-0.28, 0.25, -0.8),
        0.27, 0.015);
    } else {
      const shears = this.shears = root.getObjectByName('shears blade')!.parent!;
      const clip = slot(j.hips, V(0, 0.946 - j.P.hipY, 0.248), new Quat().setFromAxisAngle(across, APRON_PITCH));
      clip.name = 'apron clip';
      bent(clip, [V(0, -0.1, -0.05), V(0, -0.014, -0.032), V(0, -0.013, 0.008),
        V(0, 0.015, 0.021), V(0, 0.018, 0.003)], 0.007, mats.leather);
      for (const palm of [hands.L, hands.R]) {
        const angle = -palm.s * SHEARS_CRANK;
        const direction = V(Math.sin(angle), 0, Math.cos(angle));
        hand(palm, shears, clip, direction.clone().multiplyScalar(-HANDLE), direction,
          V(-0.68 * palm.s, -0.92, -0.7), -palm.s * 0.56, 0.014);
      }
    }
  }

  get packed(): boolean { return this.progress === 1; }
  get carrying(): boolean { return this.progress === 0 && !this.closing; }
  get held(): boolean { return this.progress < 0.61; }
  get fraction(): number { return this.progress; }
  // Both halves pivot symmetrically. Let the gardener complete one bite
  // before leaving a bed, without waiting for the whole pruning routine.
  get shearsClosed(): boolean {
    const blade = this.shears?.getObjectByName('shears blade');
    return !!blade && Math.abs(blade.rotation.y) <= SHEARS_CRANK;
  }

  /** A late arrival can first see the tool on either side of the handoff. */
  seek(progress: number): void {
    this.progress = clamp(progress, 0, 1);
    this.mount();
  }

  advance(dt: number): void {
    const seconds = this.job === 'quartermaster' || this.job === 'carrier' ? 3.6 : 2.1;
    this.seek(this.progress + (this.closing ? dt : -dt) / seconds);
  }

  /** A first visit at supper or after dark finds the tools already put away. */
  leave(): void {
    this.closing = false;
    this.seek(1);
  }

  private mount(): void {
    for (const { mount, tool, resting } of this.holds) {
      const parent = this.held ? mount : resting;
      if (tool.parent === parent) continue;
      parent.add(tool);
      tool.position.set(0, 0, 0);
      tool.quaternion.identity();
      if (this.shears) for (const blade of tool.children) {
        if (blade.name === 'shears blade') blade.rotation.y = -blade.getObjectByName('shears cutting edge')!.rotation.y;
      }
    }
  }

  /** Reach for both handles before removing them. Reverse the path on leaving. */
  reach(doing: Doing, routine: Pick<Routine, 'putAway'>, dt: number): void {
    const { root } = this.body;
    const blade = this.job === 'quartermaster', beam = this.job === 'carrier';
    if (dt) this.advance(dt);
    const t = this.progress;
    const lay = ease((t - 0.19) / 0.37);
    routine.putAway = lay;
    const clear = ease((t - 0.68) / (beam ? 0.102 : 0.15));
    doing.gripped = true;
    doing.lean = (beam ? 0 : blade ? 0.404 : this.shears ? 0.06 : 0.23) * lay * (1 - clear);
    if (t < 0.86) {
      doing.look = root.localToWorld(this.gaze.set(this.shears ? 0 : 0.12, 0.96, this.shears ? 0.3 : 0.54));
      doing.nod = (this.shears ? 0.24 : 0.08) * lay * (1 - clear);
      if (beam) {
        doing.look = root.localToWorld(this.gaze.set(0.69, 1.39, 0.2));
        doing.nod = 0;
      }
    }
    // Bram's own solver brings the blade in. Track the carrier's wrists even
    // while the final grip correction at the beam is still active.
    if (this.held && blade) return;
    root.getWorldQuaternion(inverse).invert();
    for (const { hand, wrist, resting, direction, point, elbow, radius, slant } of this.holds) {
      resting.updateWorldMatrix(true, false);
      root.worldToLocal(resting.localToWorld(hook.copy(point)));
      offset.copy(direction).transformDirection(resting.matrixWorld).applyQuaternion(inverse);
      fistTurn(hand, offset, elbow, turn, slant);
      fistAxisLocal(hand, radius, offset).multiplyScalar(hand.vis.scale.x).applyQuaternion(turn);
      const carrying = hand.s > 0 ? doing.left : doing.right;
      wrist.copy(hook).sub(offset);
      if (carrying) wrist.lerp(carrying, 1 - lay);
      wrist.y += 0.097 * Math.sin(Math.PI * lay) + clear * 0.083;
      wrist.x += clear * 0.089 * hand.s;
      wrist.z += clear * (beam ? 0.32 : this.shears ? 0.113 : -0.077);
      // Lead with the elbow, then drop the open hand from shoulder height
      // before blending to a free arm swing.
      if (beam) wrist.lerp(hook.set(0.347 * hand.s, 1.033, 0.17), ease((t - 0.755) / 0.14));
      const target = t > (beam ? 0.966 : 0.855) ? null : wrist;
      if (hand.s > 0) doing.left = target;
      else doing.right = target;
    }
  }

  hands(): void {
    if (this.held) return;
    const close = 1 - ease((this.progress - 0.61) / 0.07);
    const roll = 1 - ease((this.progress - 0.73) / 0.125);
    for (const { hand, resting, direction, elbow, radius, slant } of this.holds) {
      poseHand(hand, 0.28, 0.11);
      if (!roll) continue;
      idle.copy(hand.vis.quaternion);
      offset.copy(direction).transformDirection(resting.matrixWorld);
      hook.copy(elbow).transformDirection(this.body.root.matrixWorld);
      hold(hand, offset, radius, hook, slant);
      turn.copy(hand.vis.quaternion);
      if (close < 1) poseHand(hand, 0.2 + close * 0.8, 0.12);
      hand.vis.quaternion.copy(idle).slerp(turn, roll);
    }
  }
}
