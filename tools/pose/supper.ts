// Condense the walks out of the supper. Bring the peg, counter and bench to the studio mark.
import { LitMaterial, Vec3 } from '../../src/engine/api/index.ts';
import { fistOn } from '../../src/entities/models/hands';
import { mugSlant } from '../../src/entities/models/farmCup';
import { MUG } from '../../src/entities/models/mugDetail';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import type { FarmBody } from '../../src/entities/models/farmWorker';
import { part } from '../../src/entities/models/rig';
import { conversations, SUPPER_SECONDS, TO_BENCH } from '../../src/data/farmConversation';
import { supperAt } from '../../src/data/farmSupper';

/** Pose the selected farm worker through the evening meal. */
export function supperStudy(body: FarmBody) {
  const root = body.root;
  const her = root.name === 'marketGardener';
  const id = her ? 'marketGardener' : 'stockman';
  const first = conversations[0];
  const line = TO_BENCH + first.turns.find(turn => turn.worker === id)!.start;
  const drink = TO_BENCH + first[id][0];
  const wood = new LitMaterial({ color: 0x825936 });
  const peg = part(shapes.cylinder(0.018, 0.018, 0.19).rotateX(1.57), wood, root, -0.21, 1.44, 0.49);
  const bench = part(shapes.box(1.1, 0.064, 0.32), wood, root, 0, 0.42 / root.scale.x, 0);
  let worst = 0, lips = 0, frames = 0;
  const { mug, mouth, right, grip } = body.cup;
  return {
    cup: mug,
    read() {
      return [`${frames} held frames, grip ${(worst * 1000).toFixed(1)} mm, `
        + `rim to mouth ${(lips * 1000).toFixed(1)} mm`];
    },
    steps: [{ at: 0, step: 'hat' }, { at: 1.55, step: 'peg' }, { at: 2.1, step: 'order' },
      { at: 3, step: 'seat' }, { at: 4.2, step: 'story' }, { at: 5.6, step: 'sip' }],
    pose(t: number) {
      peg.visible = t < 2.1;
      bench.visible = t >= 3;
      const offset = her ? 0 : 5.5;
      const at = t < 2.1 ? 2.6 + t + offset : t < 2.8 ? 9.6 + (t - 2.1) * 3 + offset
        : t < 3 ? 16.29 + offset : t < 4.2 ? 25.62 + (t - 3) + offset
        : t < 5.6 ? line + t - 4.2 : drink + (t - 5.6) * 1.56 + 0.59;
      const v = supperAt(id, at, SUPPER_SECONDS)!;
      root.position.set(v.at[0], 0, v.at[1]);
      body.pose(1 / 60, t, 0, 'look', 0, t === 0, v);
      root.position.set(0, 0, 0);
      body.hat.visible = peg.visible;
      if (mug.visible && grip.parent === body.hand) {
        frames++;
        const { along, off, across, curl } = fistOn(right, grip, MUG.gripR);
        worst = Math.max(worst, Math.hypot(along, off));
        const slant = v.cup === 'table' ? mugSlant(v.lift) : 0;
        if (worst > 0.002 || Math.abs(across - slant) > 0.02 || curl < 0.34) throw new Error(`Cup loose at ${t}s`);
        if (v.cup === 'table' && v.lift > 0.999) {
          mug.updateWorldMatrix(true, false);
          const rim = mug.localToWorld(new Vec3(0, MUG.up, -MUG.rimR));
          lips = Math.max(lips, rim.distanceTo(mouth.getWorldPosition(new Vec3())));
        }
      }
    },
  };
}
