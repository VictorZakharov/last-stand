// Odo out of doors, on his errand to the forge (world/odoErrand.ts): himself as his shop has him (merchant.ts
// `odoFigure`), moved as the village's folk are at their work (folkWork.ts), his mouth going as he says a word.
import { Mesh, Vec2, type Geometry, type Node } from '../../engine/api/index.ts';
import type { SpeechPose } from '../../audio/hollis/poses';
import { workBody, type WorkBody, type WorkPose } from './folkWork';
import { PuttingOn } from './person/puttingOn';
import { clamp, mulberry } from '../../util';
import * as shapes from '../../engine/api/shapes/index.ts';
import { odoFigure } from './merchant';
import type { Joints } from './rig';

function sleeve(profile: [number, number][], folds: number, seed: number): Geometry {
  const ph = mulberry(seed)() * 6;
  const g = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const f = 1 + folds * Math.sin(a * 5 + ph + y * 11) * clamp(-y / 0.2, 0.3, 1);
    p.setXYZ(i, x * f, y, z * f);
  }
  g.computeVertexNormals();
  return g;
}

/** how far each foot stands from his middle (m) */
const STANCE = 0.12;

export interface OdoOut extends WorkBody {
  root: Node; readonly joints: Joints;
  /** he says a line `secs` long */
  speak(secs: number): void;
  /** his mouth and brow by a recording of his being heard, or null: by his own talk's */
  voiced: SpeechPose | null;
  /** the thick leather glove on his left hand (0) or his right, on or off */
  glove(i: 0 | 1, on: boolean): void;
}

/** Him built a piece at a time (models/steps.ts); his head and hands are a hero's, made before him. */
export function* odoOutSteps(): Generator<void | Promise<void>, OdoOut, undefined> {
  const { j, spot, handL, handR, worn, pair, hide, feet } = yield* odoFigure(true);
  if (!pair || !hide) throw new Error('Missing forge gloves');
  const head = new PuttingOn('odo');
  for (const pending of head.beforeShown(worn)) yield Promise.resolve(pending);
  yield;
  // (his gloves' cuffs, flared up his bare forearms)
  const wrist = -j.P.foreL, cuffs = [j.elbowL, j.elbowR].map((elbow, i) => {
    const cuff = new Mesh(sleeve([[0.049, wrist - 0.004], [0.05, wrist + 0.03], [0.057, wrist + 0.07], [0.066, wrist + 0.105], [0.064, wrist + 0.106], [0.052, wrist + 0.06]], 0.03, 61 + i), hide);
    cuff.name = 'odo glove cuff';
    cuff.castShadow = cuff.receiveShadow = true;
    cuff.visible = false;
    elbow.add(cuff);
    return cuff;
  });
  const work = workBody({
    j, feet, hands: [handL, handR], eyes: spot.eyes, stance: STANCE,
    rests: { out: 0.17, ahead: 0.05, turned: 0.16, bent: [0.3, 0.32] },
    // (a round belly under his apron)
    trunk: { wide: 0.235, front: 0.235, back: 0.17 },
  });
  let left = 0, clock = 0;
  const mouth: SpeechPose = { open: 0, round: 0, smile: 0.25, brow: 0 };
  return {
    voiced: null, root: j.root, joints: j, placed: work.placed, fists: work.fists,
    speak(secs) { left = secs; clock = 0; },
    glove(i, on) { pair[i].vis.visible = on; cuffs[i].visible = on; },
    pose(dt: number, p: WorkPose) {
      work.pose(dt, p);
      left = Math.max(0, left - dt);
      clock += dt;
      // (syllables, four or five a second, no two as wide)
      const talks = left > 0.25 ? 1 : left * 4, beat = Math.max(0, Math.sin(clock * 15)) * (0.45 + 0.3 * Math.sin(clock * 5.3) + 0.2 * Math.sin(clock * 3.1 + 1));
      mouth.open += (Math.max(0, beat) * talks - mouth.open) * (1 - Math.exp(-22 * dt));
      mouth.round = 0.3 * talks * Math.max(0, Math.sin(clock * 4.2));
      mouth.smile = 0.3;
      mouth.brow = 0.35 * talks * Math.max(0, Math.sin(clock * 2.3));
      worn.say(this.voiced ?? mouth);
      worn.frame(dt);
    },
  };
}
