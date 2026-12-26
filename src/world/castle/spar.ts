// The two recruits sparring on the ward's sand (data/castle.ts `SPAR`), with swords of ash and round shields (acts.ts).
import { Vec3 } from '../../engine/api/index.ts';
import { SPAR } from '../../data/castle';
import { clamp } from '../../util';
import type { Carry } from './acts';
import type { Body, Doing } from './folk';

/** an exchange of the recruits' (s): one strikes, the other wards, then the other way about */
const EXCHANGE = 2.6;

/** The two recruits on the sand: each strikes in turn as the other takes it on his shield, and they circle slowly. */
export class Sparring {
  private readonly doing: Doing[] = [0, 1].map(() => (
    { speed: 0, goal: { x: 0, z: 0 }, lean: 0, turn: 0, left: null, right: null, look: null }));
  private readonly left = [new Vec3(), new Vec3()];
  private readonly right = [new Vec3(), new Vec3()];
  private readonly look = [new Vec3(), new Vec3()];

  constructor(private readonly bodies: readonly Body[], private readonly weapons: readonly Carry[]) {}

  update(dt: number, t: number): void {
    const circle = t * 0.09;
    const beat = (t / EXCHANGE) % 2;
    this.bodies.forEach((body, k) => {
      const strikes = Math.floor(beat) === k;
      const through = beat % 1;
      // (raised, brought down as he steps in, and back to his guard)
      const raise = clamp(through / 0.38, 0, 1) * (1 - clamp((through - 0.42) / 0.12, 0, 1));
      const land = clamp((through - 0.42) / 0.12, 0, 1) * (1 - clamp((through - 0.6) / 0.3, 0, 1));
      const ease = (x: number): number => x * x * (3 - 2 * x);
      const forward = strikes ? 0.34 * ease(land) : -0.1 * ease(land);
      const way = circle + k * Math.PI;
      const out = SPAR.apart / 2 - forward;
      const x = SPAR.at[0] + Math.sin(way) * out, z = SPAR.at[1] + Math.cos(way) * out;
      const doing = this.doing[k];
      const goal = doing.goal!;
      if (dt > 0) {
        goal.x = (x - body.root.position.x) / dt;
        goal.z = (z - body.root.position.z) / dt;
      }
      const moved = Math.hypot(goal.x, goal.z);
      doing.speed = moved > 3 ? 0 : moved;
      if (moved > 3) goal.x = goal.z = 0;
      body.root.position.set(x, 0, z);
      body.root.rotation.y = way + Math.PI;
      const up = ease(raise), down = ease(land);
      const defend = ease(clamp(through / 0.4, 0, 1)) * (1 - ease(clamp((through - 0.64) / 0.31, 0, 1)));
      doing.lean = 0.1 + (strikes ? 0.2 * down - 0.08 * up : 0.06 * down);
      doing.turn = strikes ? 0.35 * down - 0.3 * up : 0.22 * down;
      doing.right = strikes ? this.right[k].set(-0.22 + 0.16 * down, 1.16 + 0.4 * up + 0.06 * down, 0.27 - 0.16 * up + 0.22 * down)
        : this.right[k].set(-0.22 - 0.05 * defend, 1.16 - 0.08 * defend, 0.27 - 0.05 * defend);
      doing.left = this.left[k].set(0.12 - (strikes ? 0 : 0.1 * down), 1.2 + (strikes ? 0 : 0.2 * down), 0.32 + (strikes ? -0.06 : 0.06) * down);
      doing.look = this.look[k].set(SPAR.at[0] - Math.sin(way) * out, 1.45, SPAR.at[1] - Math.cos(way) * out);
      body.pose(dt, t + k * 1.3, doing);
      this.weapons[k](t, doing.speed, 'stand', dt);
    });
  }
}
