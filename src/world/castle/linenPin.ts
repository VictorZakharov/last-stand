// The straight pin at the centre of the cushion. Move it by its head, keeping the point down.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { poseHand, type Digit, type Hand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { palm } from './handwork';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const grip = new Vec3(-0.036, -0.104, -0.067);
const up = new Vec3(0, 1, 0);
const arc = new Quat(), way = new Vec3(), aim = new Vec3();

// Bend the last two joints equally to span the distance from the root to the head.
// Swing the bent digit as a whole, retaining the thumb's opposition.
function gather(digit: Digit, side: number, amount: number): void {
  const [root, middle, end] = digit.j;
  const [a, b, c] = digit.len;
  aim.copy(grip).sub(root.position);
  aim.y += side * (digit.r + 0.004);
  const m = b * (a + c), n = (a - c) ** 2 + b * b - aim.lengthSq();
  const bend = Math.acos(clamp((Math.sqrt(Math.max(0, m * m - 4 * a * c * n)) - m) / (4 * a * c), -1, 1));
  middle.rotation.x += (bend - middle.rotation.x) * amount;
  end.rotation.x += (bend - end.rotation.x) * amount;
  way.set(0, -c, 0).applyQuaternion(end.quaternion).y -= b;
  way.applyQuaternion(middle.quaternion).y -= a;
  arc.setFromUnitVectors(way.applyQuaternion(root.quaternion).normalize(), aim.normalize());
  root.quaternion.slerp(arc.multiply(root.quaternion), amount);
}

export class LinenPin {
  private readonly pin: Node;
  private readonly cushion = new Vec3();
  private readonly head = new Vec3();
  private readonly cloth = new Vec3(-0.075, 0.924, -0.356);
  private readonly offset = new Vec3();
  private amount = 0;
  private held = 0;

  get inHand(): boolean { return this.held > 0.5; }

  constructor(private readonly table: Node) {
    const pin = this.pin = table.getObjectByName('linen pin')!;
    table.worldToLocal(pin.localToWorld(this.cushion.set(0, 0.05, 0)));
  }

  /** Played in reverse on the next visit, before the folded sheet can open. */
  reach(u: number, wrist: Vec3, scale: number): number {
    const across = ease((u - 0.32) / 0.36);
    const lift = ease((u - 0.24) / 0.12) * ease((0.76 - u) / 0.12);
    this.head.copy(this.cushion).lerp(this.cloth, across).y += 0.123 * lift;
    this.amount = ease((u - 0.15) / 0.08) * ease((0.85 - u) / 0.08);
    this.held = ease((u - 0.23) / 0.03) * ease((0.77 - u) / 0.03);
    const reaching = ease(u / 0.22) * ease((1 - u) / 0.22);
    this.offset.set(-grip.x, -grip.z, grip.y).multiplyScalar(scale).add(this.head);
    wrist.lerp(this.offset, reaching).y += 0.105 * Math.sin(Math.PI * reaching);
    this.pin.parent!.worldToLocal(this.table.localToWorld(this.pin.position.copy(this.head))).y -= 0.05;
    return reaching * (1 - across);
  }

  hold(hand: Hand, forward: Vec3): void {
    poseHand(hand, 0.31 + this.amount * 0.79, 0.13);
    gather(hand.f[0], -1, this.amount);
    gather(hand.thumb, 1, this.amount);
    palm(hand, forward, up, 1);
    // While clear of the cushion and sheet, follow the actual eased wrist.
    if (this.held) {
      this.pin.parent!.worldToLocal(hand.vis.localToWorld(way.copy(grip))).y -= 0.05;
      this.pin.position.lerp(way, this.held);
    }
  }
}
