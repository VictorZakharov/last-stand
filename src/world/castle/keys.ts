// Pick up an object from the belt by its upper edge. Wait for the pinch
// before lifting and settle it back against the hook before opening the hand.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { fingertips, grip } from './fingertips';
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
    doing.look = body.root.localToWorld(at);
  }

  fasten(body: Body): void {
    this.ring.position.copy(this.hook);
    if (this.token) this.token.position.copy(this.clasp!);
    if (!this.reach) return;
    const hand = this.token ? body.hands.R : body.hands.L;
    this.before.copy(hand.vis.quaternion);
    fingertips(hand, this.direction, this.pinch, this.normal);
    hand.vis.quaternion.slerp(this.before, 1 - this.reach);
    if (!this.pinch) return;
    const object = this.coin ? this.token! : this.ring;
    hand.vis.localToWorld(this.at.set(grip.x * hand.s, grip.y, grip.z));
    body.j.hips.worldToLocal(this.at);
    this.at.y -= this.coin ? 0.016 : 0.035;
    object.position.lerp(this.at, this.pinch);
  }
}
