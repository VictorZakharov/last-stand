// A pinch from the sieve, rubbed out over the loaf. Each fleck leaves the moving fingertips once.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth, TAU } from '../../util';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

import { Sprinkle } from './sprinkle';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const forward = new Vec3(0, 0, 1);

export class Flour {
  private readonly sieve: Node;
  private readonly grains: Sprinkle;
  private readonly point = new Vec3();
  private readonly aim = new Vec3();
  private readonly wrist = new Vec3();

  constructor(private readonly dough: Node, mats: CastleMats) {
    const table = dough.parent!;
    this.sieve = table.getObjectByName('sieved flour')!;
    this.grains = new Sprinkle(table, mats, 'flour dust', 72);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): void {
    if (action !== 'flour') {
      this.grains.clear();
      return;
    }
    if (u >= 0.8) this.grains.clear();
    const { point, aim, wrist } = this;
    const take = ease(u / 0.2), across = ease((u - 0.275) / 0.18), sweep = ease((u - 0.455) / 0.28);
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    this.sieve.localToWorld(aim.set(0, 0.082, 0));
    this.dough.getWorldPosition(point);
    point.x += 0.112 - 0.211 * sweep;
    point.y += 0.32 + 0.012 * Math.sin(TAU * sweep * 4);
    point.z -= 0.028 * Math.sin(TAU * sweep);
    aim.lerp(point, across).y += 0.095 * Math.sin(Math.PI * across);
    wrist.set(-grip.x, -grip.z, grip.y).multiplyScalar(scale).add(aim);
    body.root.worldToLocal(wrist);
    wrist.lerp(doing.left!, 1 - take).y += 0.076 * Math.sin(Math.PI * take);
    doing.left = wrist;
    doing.turn = take * (0.24 - 0.44 * across);
    doing.lean = 0.26 + 0.24 * take * (1 - across);
    doing.look = aim;
  }

  scatter(body: Body, routine: Routine): void {
    const { u } = routine;
    const hand = body.hands.L;
    const rub = u > 0.45 ? 0.21 * Math.sin(TAU * (u - 0.45) * 7) ** 2 : 0;
    fingertips(hand, forward, ease((u - 0.14) / 0.08) * ease((0.78 - u) / 0.08) * (1 - rub));
    this.grains.release(hand, routine, 0.46, 0.71, 0.8, this.surface);
  }

  private readonly surface = (point: Vec3) => {
    const { dough } = this;
    return dough.position.y + dough.scale.y * Math.sqrt(Math.max(0,
      0.17 ** 2 - ((point.x - dough.position.x) / dough.scale.x) ** 2 - ((point.z - dough.position.z) / dough.scale.z) ** 2));
  };
}
