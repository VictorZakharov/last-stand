// The dough sinks and spreads under load. Set the wrists from the resulting surface.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach } from '../../entities/models/hands';
import { damp, TAU } from '../../util';
import { doughPress, ROLLER } from './acts';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';
import type { Routine } from './routine';

const contact = () => ({ at: new Vec3(), normal: new Vec3(), forward: new Vec3(), wrist: new Vec3() });

export class Bread {
  private readonly L = contact();
  private readonly R = contact();
  private readonly centre = new Vec3();

  constructor(private readonly dough: Node) {}

  reach(body: Body, { action, elapsed, u }: Routine, doing: Doing, dt: number): boolean {
    const push = action === 'knead' ? doughPress(elapsed)
      : action === 'press' ? Math.min(1, Math.sin(Math.PI * u) * 2)
      : action === 'roll' ? 0.6 * Math.cos(u * TAU * 2) ** 2 : 0;
    const { dough, centre, L, R } = this;
    const height = damp(dough.scale.y, 0.5 - 0.13 * push, 16, dt);
    const spread = Math.sqrt(0.5 / height);
    dough.scale.set(1.15 * spread, height, 0.95 * spread);
    dough.position.y = 0.92 + height * 0.06;
    if (action !== 'knead' && action !== 'press' && action !== 'roll') return false;
    dough.getWorldPosition(centre);
    doing.look = centre;
    if (action === 'roll') {
      const z = ROLLER.stroke(u);
      const y = height * Math.sqrt(0.17 ** 2 - (z / dough.scale.z) ** 2) + ROLLER.barrel * body.root.scale.x - 0.004;
      for (const side of ['L', 'R'] as const) {
        const pad = this[side];
        fistReach(body.hands[side], ROLLER[side], ROLLER.wrist, ROLLER.grip, pad.forward);
        pad.wrist.set((side === 'L' ? 1 : -1) * 0.205 * body.root.scale.x, y, z).add(centre).sub(pad.forward);
        body.root.worldToLocal(pad.wrist);
      }
      doing.lean = 0.36 + z;
      doing.left = L.wrist;
      doing.right = R.wrist;
      return false; // The axle closes both fists after the arm solve.
    }
    const press = action === 'press';
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    const x = press ? 0.067 + 0.052 * Math.sin(Math.PI * u) : 0.075;
    const z = press ? -0.016 - 0.028 * Math.cos(TAU * u) : -0.059 + 0.079 * push;
    const { x: a, y: b, z: c } = dough.scale;
    const y = b * Math.sqrt(0.17 ** 2 - (x / a) ** 2 - (z / c) ** 2);
    for (const pad of [L, R]) {
      const side = pad === L ? 1 : -1;
      pad.at.set(side * x, y, z).add(centre);
      pad.normal.set(side * x / (a * a), y / (b * b), z / (c * c)).normalize();
      pad.forward.set(0, -pad.normal.z, pad.normal.y).normalize();
      pad.wrist.copy(pad.at).addScaledVector(pad.forward, -0.175 * scale).addScaledVector(pad.normal, 0.042 * scale);
      body.root.worldToLocal(pad.wrist);
    }
    doing.lean = 0.26 + 0.11 * push;
    doing.left = L.wrist;
    doing.right = R.wrist;
    return true;
  }

  hands(body: Body): void {
    restOn(body.hands.L, this.L.forward, this.L);
    restOn(body.hands.R, this.R.forward, this.R);
  }
}
