// A release on the studio floor. Sample the last running pose before braking changes the arms.
// Use the same effective masses, lever arms and units as the game's arm solver.
import { tunable } from '../../src/core/tuning';
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import { jointLoad, payloadOf } from '../../src/entities/models/armLoad';
import { footShape } from '../../src/entities/models/ik';
import type { Joints } from '../../src/entities/models/rig';
import { clamp } from '../../src/util';

const STUDY = tunable('stopStudy', { on: 0, back: 0.06, sink: 0.085, fold: 0.23, sit: 0.155, reach: 0.32 });
export const tryingStop = (): boolean => !!STUDY.on;
const TRACE = tunable('stopTrace', { every: 0 });

/** Read the rendered sole under the heel and toe, independent of the solver's prediction. */
export function readStop(j: Joints, lines: string[]) {
  const boots = [j.ankleL, j.ankleR].map((ankle) => ({
    ankle, ...footShape(ankle, j.root), down: false, toeAt: null as Vec3 | null, heelAt: null as Vec3 | null,
  }));
  let slide = 0;
  return (frame: number, speed: number, lean: number) => {
    const hip = j.hips.getWorldPosition(new Vec3());
    const contact: string[] = [];
    const feet = boots.map((boot, side) => {
      const { ankle, sole, heel, toe } = boot;
      const at = ankle.getWorldPosition(new Vec3());
      const back = ankle.localToWorld(new Vec3(0, -sole, -heel));
      const front = ankle.localToWorld(new Vec3(0, -sole, toe));
      const height = Math.min(back.y, front.y);
      // Track each end independently. During push-off the toe stays planted while the heel rises.
      for (const key of ['toeAt', 'heelAt'] as const) {
        const end = key === 'toeAt' ? front : back;
        if (end.y > 0.005) boot[key] = null;
        else {
          const start = boot[key] ??= end;
          slide = Math.max(slide, Math.hypot(end.x - start.x, end.z - start.z));
        }
      }
      const down = height < 0.012;
      if (down && !boot.down) contact.push(side ? 'R' : 'L');
      boot.down = down;
      return [at.z, at.y, height].map((m) => Math.round(m * 100)).join('/');
    });
    if (contact.length || (TRACE.every && frame % TRACE.every === 0)) {
      lines.push(`+${frame} ${speed.toFixed(1)} m/s, lean ${lean.toFixed(1)}°, hips z/y ${Math.round(hip.z * 100)}/${Math.round(hip.y * 100)} cm, boots z/y/gap L ${feet[0]} R ${feet[1]} ${contact.join('+')}`);
    }
    return slide;
  };
}

/** The arms hang from the shoulders. Count the prop once, even if both hands help support it. */
export function stopBalance(j: Joints, weapon: string | null, grip: Node) {
  const local = (bone: Node, along = 0) => j.root.worldToLocal(bone.localToWorld(new Vec3(0, along, 0)));
  const hips = local(j.hips);
  const right = local(j.shoulderR), left = local(j.shoulderL);
  const shoulders = right.clone().lerp(left, 0.5);
  const spec = weapon ? payloadOf(weapon) : null;
  const load = spec ? local(grip, spec.balance) : right;
  const mass = spec?.mass ?? 0;
  const moment = new Vec3();
  const add = (p: Vec3, kg: number) => moment.addScaledVector(p.clone().sub(shoulders), kg);
  function arm(shoulder: Vec3, elbow: Vec3, wrist: Vec3) {
    add(shoulder.clone().lerp(elbow, 0.5), 2.1);
    add(elbow.clone().lerp(wrist, 0.5), 1.25);
    add(wrist, 0.45);
    return jointLoad(shoulder, wrist, 0, wrist, elbow).inertia;
  }
  const handR = local(j.handR), handL = local(j.handL);
  const inertiaR = arm(right, local(j.elbowR), handR);
  const inertiaL = arm(left, local(j.elbowL), handL);
  add(load, mass);
  // A weight high above the hips resists the change in pitch. A head behind the shoulder also
  // pulls the chest back. Absorb more through the legs and keep the chest a little forward.
  const height = Math.max(0, load.y - hips.y);
  const carried = clamp(mass * (height ** 2 + (load.z - hips.z) ** 2) / 3.2, 0, 1);
  const back = clamp(STUDY.back + 0.13 * moment.z - 0.21 * carried, -0.24, 0.3);
  const toLeft = clamp(-moment.x / 1.3, -1, 1);
  const freeSwing = weapon ? 0 : clamp((handR.z - handL.z) / 0.4, -1, 1) * STUDY.reach;
  const swing = clamp(inertiaR + inertiaL, 0, 1.5);
  const settings: Record<string, number> = {
    'brace.back': back,
    'carriage.sits': STUDY.sit + 0.044 * carried,
    'carriage.sinks': STUDY.sink + 0.048 * carried,
    'carriage.dips': 0.135 + 0.055 * carried,
    'carriage.folds': STUDY.fold + 0.06 * swing - 0.07 * carried,
    // Let the free arm open away from the load. Bare hands can both swing through, elbows relaxed.
    'armsOut.case': 0.14 + 0.27 * toLeft,
    'armsOut.out': 0.14 - 0.12 * toLeft,
    'armsOut.bent': 0.44 + 0.11 * swing,
    'armsOut.back': 0.14 - 0.44 * carried + freeSwing,
    'armsOut.on': -0.22 + freeSwing,
  };
  return { settings, moment, carried, load: load.clone().sub(hips) };
}
