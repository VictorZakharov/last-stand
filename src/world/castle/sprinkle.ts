// Grains released by the fingers. Keep the release point for each one as the hand sweeps past.
import { InstancedMesh, Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Hand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import { grip } from './fingertips';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

export class Sprinkle {
  private readonly dust: InstancedMesh;
  private readonly from: Vec3[];
  private readonly point = new Vec3();
  private readonly size = new Vec3();
  private readonly turn = new Quat();
  private readonly matrix = new Mat4();
  private emitted = 0;

  constructor(parent: Node, mats: CastleMats, name: string, count: number) {
    this.from = Array.from({ length: count }, () => new Vec3());
    const dust = this.dust = new InstancedMesh(shapes.sphere(1, 5, 3), mats.page, count);
    dust.name = name;
    dust.visible = false;
    dust.frustumCulled = false;
    keepApart(dust);
    parent.add(dust);
  }

  clear(): void {
    this.dust.visible = false;
    this.emitted = 0;
  }

  release(hand: Hand, { u, elapsed }: Routine, start: number, stop: number, end: number, surface: (p: Vec3) => number): void {
    const { dust, point, size, matrix, turn, from } = this;
    dust.visible = u > start && u < end;
    if (!dust.visible) return;
    const count = from.length, duration = elapsed / u;
    const released = Math.min(count, Math.ceil((u - start) / (stop - start) * count));
    if (this.emitted < released) {
      dust.worldToLocal(hand.vis.localToWorld(point.copy(grip)));
      while (this.emitted < released) from[this.emitted++].copy(point);
    }
    for (let i = 0; i < released; i++) {
      const t = elapsed - (start + (stop - start) * i / count) * duration;
      point.copy(from[i]);
      const flight = Math.min(t, Math.sqrt(Math.max(0, point.y - surface(point)) / 4.905));
      point.x += 0.18 * Math.cos(i * 2.4) * flight;
      point.z += 0.24 * Math.sin(i * 2.4) * flight;
      const y = surface(point);
      point.y = Math.max(y, point.y - 4.905 * t * t);
      const r = (0.002 + (i % 4) * 0.0008) * smooth(clamp((end - u) / 0.06, 0, 1));
      size.set(r, point.y === y ? r * 0.4 : r * 1.5, r);
      dust.setMatrixAt(i, matrix.compose(point, turn, size));
    }
    dust.count = released;
    dust.instanceMatrix.needsUpdate = true;
  }
}
