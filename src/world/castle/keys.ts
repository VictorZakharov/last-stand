// Pick up an object from the belt by its upper edge. Wait for the pinch
// before lifting and settle it back against the hook before opening the hand.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { fingertips, grip, touchShaft } from './fingertips';
import type { Body, Doing } from './folk';
import type { Routine } from './routine';

const ease = (t: number) => smooth(clamp(t, 0, 1));

export class BeltCheck {
  private readonly ring: Node;
  private readonly token?: Node;
  private readonly hook: Vec3;
  private readonly clasp?: Vec3;
  private readonly at = new Vec3();
  private readonly normal = new Vec3();
  private readonly direction = new Vec3();
  private readonly offset = new Vec3();
  private readonly wrist = new Vec3();
  private readonly before = new Quat();
  private pinch = 0;
  private reach = 0;
  private coin = false;
  private tilt = 0;

  constructor(body: Body) {
    this.ring = body.j.hips.getObjectByName('warded keys')!;
    this.hook = this.ring.position.clone();
    this.token = body.j.hips.getObjectByName('gate token');
    this.clasp = this.token?.position.clone();
  }

  get occupied(): boolean { return this.reach > 0; }

  take(body: Body, { action, reach, u }: Routine, doing: Doing): void {
    if (action !== 'inspect') {
      this.reach = 0;
      return;
    }
    this.coin = !!this.token && reach < -0.2;
    const hand = this.token ? body.hands.R : body.hands.L;
    const { at, wrist, offset, direction, normal } = this;
    const step = Math.min(u, 1 - u);
    this.reach = ease(step / 0.13);
    this.pinch = ease((step - 0.115) / 0.065);
    const lift = ease((step - 0.19) / 0.22);
    const edge = this.coin ? 0.016 : 0.035;
    body.root.worldToLocal(body.j.hips.localToWorld(at.copy(this.coin ? this.clasp! : this.hook)));
    at.y += edge + 0.265 * lift;
    at.x *= 1 - 0.24 * lift;
    at.z += 0.235 * lift + 0.048 * Math.sin(lift * Math.PI);
    if (this.token) {
      // Clear the buckle before lifting. The ring hangs clear of the breastplate,
      // the smaller token comes closer, with a short sweep across the sight line.
      const arc = Math.sin(Math.PI * this.reach);
      const study = ease((u - 0.38) / 0.24);
      // Tip the face of the token towards him. The keys trail the lifting hand
      // and swing back below the pinch as the hand comes to rest.
      this.tilt = this.coin ? (0.26 + 0.28 * study) * lift
        : 0.11 * Math.sin(2 * Math.PI * lift) * (u < 0.5 ? 1 : -1);
      at.x += lift * (0.065 * study - 0.035);
      at.y += lift * (this.coin ? 0.045 : 0.015) + 0.012 * arc;
      at.z += 0.06 * lift + 0.10 * arc;
    }
    const tilt = 0.68 - 0.87 * lift;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    direction.set(0, -s, c).transformDirection(body.root.matrixWorld);
    normal.set(0, c, s).transformDirection(body.root.matrixWorld);
    offset.set(grip.x * hand.s, grip.y * s + grip.z * c, -grip.y * c + grip.z * s);
    wrist.copy(at).addScaledVector(offset, -hand.vis.scale.x);
    const start = this.token ? doing.right : doing.left;
    if (start) wrist.lerp(start, 1 - this.reach);
    if (this.token) doing.right = wrist;
    else doing.left = wrist;
    doing.gripped = this.pinch > 0.5;
    if (this.token && doing.look) doing.look.lerp(body.root.localToWorld(at), ease(step / 0.09));
    else doing.look = body.root.localToWorld(at);
  }

  fasten(body: Body): void {
    this.ring.position.copy(this.hook);
    if (this.token) {
      this.token.position.copy(this.clasp!);
      this.token.rotation.x = this.ring.rotation.x = 0;
    }
    if (!this.reach) return;
    const hand = this.token ? body.hands.R : body.hands.L;
    this.before.copy(hand.vis.quaternion);
    fingertips(hand, this.direction, this.pinch, this.normal);
    hand.vis.quaternion.slerp(this.before, 1 - this.reach);
    if (!this.pinch) return;
    const object = this.coin ? this.token! : this.ring;
    if (this.token) object.rotation.x = this.tilt;
    if (this.coin) {
      // The ring has a round section, but the brass has two flat faces. Roll
      // the pads with the coin so its rim cannot cut into a fingertip.
      const axis = this.direction.set(0, 0, 1).applyQuaternion(object.getWorldQuaternion(this.before));
      axis.applyQuaternion(hand.vis.getWorldQuaternion(this.before).invert());
      const half = 0.003 / hand.vis.scale.x;
      const center = this.at.set(grip.x * hand.s, grip.y, grip.z);
      touchShaft(hand.thumb, this.offset.copy(center).addScaledVector(axis, -hand.thumb.r - half), this.pinch);
      touchShaft(hand.f[0], this.offset.copy(center).addScaledVector(axis, hand.f[0].r + half), this.pinch);
    }
    if (this.pinch < 1) return;
    hand.vis.localToWorld(this.at.set(grip.x * hand.s, grip.y, grip.z));
    body.j.hips.worldToLocal(this.at);
    this.offset.set(0, this.coin ? 0.016 : 0.035, 0).applyQuaternion(object.quaternion);
    object.position.copy(this.at).sub(this.offset);
  }
}
