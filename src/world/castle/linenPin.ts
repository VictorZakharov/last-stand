// The straight pin at the centre of the cushion. Move it by its head, keeping the point down.
import { Vec3, type Node } from '../../engine/api/index.ts';
import type { Hand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { fingertips, grip } from './fingertips';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const way = new Vec3();

export class LinenPin {
  private readonly pin: Node;
  private readonly cushion = new Vec3();
  private readonly head = new Vec3();
  private readonly cloth = new Vec3(-0.075, 0.924, -0.356);
  private readonly offset = new Vec3();
  private amount = 0;
  private held = 0;

  get engaged(): boolean { return this.amount > 0; }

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

  hold(hand: Hand, forward: Vec3, recovering: boolean): void {
    fingertips(hand, forward, this.amount);
    // During a conversation the pin must stay either entirely in her fingers
    // or where she left it. Blend only at the table when the wrist is back.
    const held = recovering ? Math.round(this.held) : this.held;
    if (held) {
      this.pin.parent!.worldToLocal(hand.vis.localToWorld(way.copy(grip))).y -= 0.05;
      this.pin.position.lerp(way, held);
    }
  }
}
