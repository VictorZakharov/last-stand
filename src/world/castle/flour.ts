// A pinch from the sieve, rubbed out over the loaf. Each fleck leaves the moving fingertips once.
import { InstancedMesh, Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth, TAU } from '../../util';
import { keepApart } from '../rooms';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

const count = 72;
const ease = (t: number) => smooth(clamp(t, 0, 1));
const forward = new Vec3(0, 0, 1);

export class Flour {
  private readonly sieve: Node;
  private readonly dust: InstancedMesh;
  private readonly from = Array.from({ length: count }, () => new Vec3());
  private readonly point = new Vec3();
  private readonly size = new Vec3();
  private readonly turn = new Quat();
  private readonly matrix = new Mat4();
  private readonly aim = new Vec3();
  private readonly wrist = new Vec3();
  private emitted = 0;

  constructor(private readonly dough: Node, mats: CastleMats) {
    const table = dough.parent!;
    this.sieve = table.getObjectByName('sieved flour')!;
    const dust = this.dust = new InstancedMesh(shapes.sphere(1, 5, 3), mats.page, count);
    dust.name = 'flour dust';
    dust.visible = false;
    dust.frustumCulled = false;
    keepApart(dust);
    table.add(dust);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): void {
    if (action !== 'flour') {
      this.dust.visible = false;
      this.emitted = 0;
      return;
    }
    if (u >= 0.8) this.dust.visible = false;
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

  scatter(body: Body, { u, elapsed }: Routine): void {
    const { dust, point, size, matrix, turn, from, dough } = this;
    const hand = body.hands.L;
    const rub = u > 0.45 ? 0.21 * Math.sin(TAU * (u - 0.45) * 7) ** 2 : 0;
    fingertips(hand, forward, ease((u - 0.14) / 0.08) * ease((0.78 - u) / 0.08) * (1 - rub));
    dust.visible = u > 0.46 && u < 0.8;
    if (!dust.visible) return;
    const duration = elapsed / u;
    const released = Math.min(count, Math.ceil((u - 0.46) / 0.25 * count));
    if (this.emitted < released) {
      dust.worldToLocal(hand.vis.localToWorld(point.copy(grip)));
      while (this.emitted < released) from[this.emitted++].copy(point);
    }
    for (let i = 0; i < released; i++) {
      const t = elapsed - (0.46 + 0.25 * i / count) * duration;
      point.copy(from[i]);
      point.x += 0.18 * Math.cos(i * 2.4) * t;
      point.z += 0.24 * Math.sin(i * 2.4) * t;
      const y = dough.position.y + dough.scale.y * Math.sqrt(Math.max(0,
        0.17 ** 2 - ((point.x - dough.position.x) / dough.scale.x) ** 2 - ((point.z - dough.position.z) / dough.scale.z) ** 2));
      point.y = Math.max(y, point.y - 4.905 * t * t);
      const r = (0.002 + (i % 4) * 0.0008) * ease((0.8 - u) / 0.06);
      size.set(r, point.y === y ? r * 0.4 : r * 1.5, r);
      dust.setMatrixAt(i, matrix.compose(point, turn, size));
    }
    dust.count = released;
    dust.instanceMatrix.needsUpdate = true;
  }
}
