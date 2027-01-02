// The dough sinks and spreads under load. Set the wrists from the resulting surface.
import { Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, loosen } from '../../entities/models/hands';
import { clamp, damp, smooth, TAU } from '../../util';
import { doughPress, ROLLER } from './acts';
import { Flour } from './flour';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';
import { kitchenHand } from './kitchenHand';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { Seam } from './seam';

const contact = () => ({ at: new Vec3(), normal: new Vec3(), forward: new Vec3(), wrist: new Vec3(), towards: new Vec3() });
const ease = (u: number) => smooth(clamp(u, 0, 1));
const stroke = (u: number) => clamp((u - 0.15) / 0.7, 0, 1);
const sides = ['L', 'R'] as const;

export class Bread {
  private readonly L = contact();
  private readonly R = contact();
  private readonly centre = new Vec3();
  private readonly roller: Node;
  private readonly barrel: Node;
  private readonly rest: Vec3;
  private amount = 0;
  readonly flour: Flour;
  private readonly seam: Seam;
  private readonly unpinch;

  get occupied(): boolean { return this.amount > 0 || this.flour.occupied; }

  constructor(private readonly dough: Node, mats: CastleMats, body: Body) {
    this.flour = new Flour(dough, mats, body);
    this.seam = new Seam(dough as Mesh);
    this.unpinch = { L: kitchenHand(body.hands.L), R: kitchenHand(body.hands.R) };
    this.roller = dough.parent!.getObjectByName('rolling pin')!;
    this.barrel = this.roller.getObjectByName('maple barrel')!;
    this.rest = this.roller.position.clone();
  }

  reach(body: Body, routine: Routine, doing: Doing, dt: number): boolean {
    const { action, elapsed, u } = routine;
    this.flour.reach(body, routine, doing);
    this.seam.shape(routine);
    const push = action === 'knead' ? doughPress(elapsed)
      : action === 'press' ? Math.min(1, Math.sin(Math.PI * u) * 2)
      : action === 'roll' ? 0.6 * Math.sin(stroke(u) * TAU * 2) ** 2 : 0;
    const { dough, centre, L, R } = this;
    const height = damp(dough.scale.y, 0.5 - 0.13 * push, 16, dt);
    const spread = Math.sqrt(0.5 / height);
    dough.scale.set(1.15 * spread, height, 0.95 * spread);
    dough.position.y = 0.92 + height * 0.06;
    this.amount = action === 'roll' ? 1 : action === 'flour' ? ease((u - 0.8) / 0.18)
      : action === 'pin' ? ease((0.18 - u) / 0.16) : 0;
    doing.gripped = this.amount === 1;
    if (action === 'pin' && !this.amount) {
      this.seam.reach(body, doing);
      return true;
    }
    if (action !== 'knead' && action !== 'press' && action !== 'flour' && !this.amount) return false;
    dough.getWorldPosition(centre);
    if (action !== 'flour' || this.amount) doing.look = centre;
    if (this.amount) {
      const { roller, rest, amount } = this;
      const rolling = action === 'roll';
      const step = rolling ? Math.min(u, 1 - u) : 0;
      const z = -0.073 * Math.cos(stroke(u) * TAU * 2);
      const y = height * Math.sqrt(0.17 ** 2 - (z / dough.scale.z) ** 2) + ROLLER.barrel - 0.004;
      // Raise the barrel out of its hooks before bringing it over the edge of the bench.
      const lift = ease(step / 0.109), over = ease((step - 0.062) / 0.088);
      // Keep the fingers aimed down the forearm as the hands travel from
      // the worktop to the hooks. Roll over the handles only at the hooks.
      // The elbow drops below the wrist as the pin clears the hooks.
      // Let the handle roll in both fists before bearing down on the loaf.
      const roll = 1.4 * amount ** 1.5 - lift * (1.26 + 0.49 * (1 - over));
      roller.position.copy(rest);
      roller.position.z += (dough.position.z + z - rest.z) * over;
      roller.position.y += (dough.position.y + y - rest.y + 0.052 * ease((0.15 - step) / 0.064)) * lift;
      this.barrel.rotation.y = rolling ? (z + 0.073) / ROLLER.barrel : 0;
      roller.getWorldPosition(centre);
      for (const side of sides) {
        const pad = this[side];
        // The dusting hand starts a forearm higher than the one on the dough.
        const high = action === 'flour' && side === 'L';
        const clear = Math.sin(Math.PI * amount);
        pad.towards.set(0, high ? 1.4 * amount ** 4 - 0.32 * clear : roll, -1);
        fistReach(body.hands[side], ROLLER[side], pad.towards, ROLLER.grip / body.root.scale.x, pad.forward);
        pad.wrist.set(side === 'L' ? 0.205 : -0.205, 0, 0).add(centre).sub(pad.forward);
        body.root.worldToLocal(pad.wrist);
        const from = side === 'L' ? doing.left : doing.right;
        if (from && amount < 1) {
          // Withdraw the fingertips past the bench's front edge before dropping to the hooks.
          pad.wrist.lerp(from, 1 - amount).y += (high ? 0 : 0.152) * clear;
          pad.wrist.z -= 0.13 * clear;
        }
      }
      doing.turn *= 1 - amount;
      doing.lean = rolling ? 0.61 - 0.12 * lift + 0.102 * over * (z + 0.073) / 0.146
        : doing.lean + (0.61 - doing.lean) * amount;
      doing.left = L.wrist;
      doing.right = R.wrist;
      return true;
    }
    const press = action === 'press', dust = action === 'flour';
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    const x = dust ? 0.138 : press ? 0.067 + 0.052 * Math.sin(Math.PI * u) : 0.075;
    const z = dust ? -0.039 : press ? -0.016 - 0.028 * Math.cos(TAU * u) : -0.059 + 0.079 * push;
    const { x: a, y: b, z: c } = dough.scale;
    const y = b * Math.sqrt(0.17 ** 2 - (x / a) ** 2 - (z / c) ** 2);
    for (const pad of [L, R]) {
      if (dust && pad === L) continue;
      const side = pad === L ? 1 : -1;
      pad.at.set(side * x, y, z).add(centre);
      pad.normal.set(side * x / (a * a), y / (b * b), z / (c * c)).normalize();
      pad.forward.set(0, -pad.normal.z, pad.normal.y).normalize();
      pad.wrist.copy(pad.at).addScaledVector(pad.forward, -0.175 * scale).addScaledVector(pad.normal, 0.026 * scale);
      body.root.worldToLocal(pad.wrist);
    }
    if (!dust) {
      doing.lean = 0.26 + 0.11 * push;
      doing.left = L.wrist;
    }
    doing.right = R.wrist;
    return true;
  }

  hands(body: Body, routine: Routine): void {
    if (this.amount) {
      for (const side of sides) {
        const hand = body.hands[side];
        hold(hand, ROLLER[side], ROLLER.grip / body.root.scale.x, this[side].towards);
        loosen(hand, 1 - this.amount);
      }
      return;
    }
    if (routine.action === 'pin') return this.seam.hands(body);
    if (routine.action === 'press' && routine.u < 0.09) {
      // The dough contact solver would curl the fingers down to the loaf
      // while both hands are still raised from pinching the last fold.
      this.seam.hands(body);
      const weight = ease(routine.u / 0.09);
      for (const side of sides) this.unpinch[side](this[side].forward, this[side], weight);
      return;
    }
    if (routine.action === 'flour') this.flour.scatter(body, routine);
    else restOn(body.hands.L, this.L.forward, this.L);
    restOn(body.hands.R, this.R.forward, this.R);
  }
}
