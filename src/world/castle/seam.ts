// Pinch the seam in pairs from the middle out, then press the raised fold back into the loaf.
import { Vec3, type Mesh } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import type { Routine } from './routine';

const ease = (u: number) => smooth(clamp(u, 0, 1));
const forward = new Vec3(0, 0, 1);
const line = -0.026;

export class Seam {
  private readonly L = new Vec3();
  private readonly R = new Vec3();
  private readonly focus = new Vec3();
  private readonly ridge: { index: number; base: number; rise: number; pair: number }[] = [];
  private last = 0;
  private pinch = 0;

  constructor(private readonly dough: Mesh) {
    const { position } = dough.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i)), base = position.getY(i), z = Math.abs(position.getZ(i) - line);
      if (base <= 0 || x > 0.14 || z > 0.052) continue;
      const pair = clamp(Math.round((x - 0.034) / 0.043), 0, 2);
      // A raised lip with a shallow groove on either side. Cache the shape and scale just its height.
      const profile = 0.034 * ease(1 - z / 0.027) - 0.013 * ease(1 - Math.abs(z - 0.026) / 0.023);
      const rise = profile * (1 - 0.31 * ease(Math.abs(x - 0.034 - pair * 0.043) / 0.021)) * ease((0.14 - x) / 0.028);
      this.ridge.push({ index: i, base, rise, pair });
    }
  }

  shape({ action, u }: Routine): void {
    const progress = action === 'pin' ? clamp((u - 0.18) / 0.78, 0, 1) * 3 : 0;
    const amount = action === 'press' ? -ease(1 - u / 0.36) : progress;
    if (amount === this.last) return;
    this.last = amount;
    const { geometry } = this.dough;
    for (const { index, base, rise, pair } of this.ridge) {
      const up = amount < 0 ? -amount : ease((amount - pair - 0.32) / 0.39);
      geometry.attributes.position.setY(index, base + up * rise);
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.attributes.normal.needsUpdate = true;
  }

  reach(body: Body, doing: Doing): void {
    const pair = Math.min(2, Math.floor(this.last));
    const p = this.last - pair;
    const across = pair + (pair < 2 ? ease((p - 0.7) / 0.3) : 0);
    const x = 0.034 + across * 0.043;
    const contact = ease(p / 0.31) * ease((1 - p) / 0.29);
    this.pinch = ease((p - 0.19) / 0.21) * ease((0.87 - p) / 0.24);
    const { dough, focus } = this;
    const y = Math.sqrt(0.17 ** 2 - x * x - line * line);
    dough.localToWorld(focus.set(0, y, line));
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    for (const wrist of [this.L, this.R]) {
      const sign = wrist === this.L ? 1 : -1;
      wrist.set(sign * (x * dough.scale.x - grip.x * scale),
        0.009 + (1 - contact) * 0.054 - grip.z * scale, grip.y * scale).add(focus);
      body.root.worldToLocal(wrist);
    }
    doing.left = this.L;
    doing.right = this.R;
    doing.lean = 0.32 + 0.036 * contact;
    doing.look = focus;
  }

  hands(body: Body): void {
    fingertips(body.hands.L, forward, this.pinch);
    fingertips(body.hands.R, forward, this.pinch);
  }
}
