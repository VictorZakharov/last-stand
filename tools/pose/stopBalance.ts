// Measure the final pose on the studio floor, independently of the in-game solver.
import { tunable } from '../../src/core/tuning';
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import { footShape } from '../../src/entities/models/ik';
import type { Joints } from '../../src/entities/models/rig';
const TRACE = tunable('stopTrace', { every: 0 });

/** Read the rendered sole under the heel and toe, independent of the solver's prediction. */
export function readStop(j: Joints, lines: string[]) {
  const boots = [j.ankleL, j.ankleR].map((ankle) => ({
    ankle, ...footShape(ankle, j.root), down: false, toeAt: null as Vec3 | null, heelAt: null as Vec3 | null,
  }));
  for (const { sole, heel, toe } of boots)
    lines.push('sole, heel, toe (mm) ' + [sole, heel, toe].map(d => (d * 1000).toFixed(3)).join(' '));
  let slide = 0;
  const slip = lines.push('no contact drift') - 1;
  const recoil = lines.push('') - 1;
  let start = 0, last = 0, fastest = 0, furthest = 0, peak = 0;
  const track = [
    'hips', 'chest', 'head', 'handL', 'handR', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
  ] as const;
  const motion = track.map(name => ({
    name, at: new Vec3(), travel: new Vec3(), turn: new Quat(), delta: new Quat(),
    change: 0, when: 0, angle: 0, then: 0,
  }));
  // A change in velocity catches a reversal in one frame even when both displacements are small.
  const jumps = lines.push('') - 1;
  return (frame: number, speed: number, lean: number) => {
    for (const m of motion) {
      const node = j[m.name];
      const at = node.getWorldPosition(new Vec3()), turn = node.quaternion.clone();
      const travel = at.clone().sub(m.at);
      const delta = turn.clone().multiply(m.turn.clone().invert());
      const change = travel.distanceTo(m.travel) * 100, angle = delta.angleTo(m.delta) * 180 / Math.PI;
      if (frame > 1 && change > m.change) {
        m.change = change;
        m.when = frame;
      }
      if (frame > 1 && angle > m.angle) {
        m.angle = angle;
        m.then = frame;
      }
      m.at.copy(at);
      m.travel.copy(travel);
      m.turn.copy(turn);
      m.delta.copy(delta);
    }
    lines[jumps] = 'biggest change per tick (cm, degrees @frame): ' + motion.map(m =>
      `${m.name} ${m.change.toFixed(1)}@${m.when} ${m.angle.toFixed(1)}@${m.then}`).join(', ');
    const hip = j.hips.getWorldPosition(new Vec3());
    // The tracking view travels with the root. A chest can pitch forward and still jerk back on screen.
    const ahead = j.neck.getWorldPosition(new Vec3()).z - j.root.position.z;
    if (frame === 0) start = last = ahead;
    if (last - ahead > fastest) {
      fastest = last - ahead;
      peak = frame;
    }
    furthest = Math.max(furthest, start - ahead);
    last = ahead;
    lines[recoil] = `neck relative to root: retreats ${(100 * furthest).toFixed(1)} cm, `
      + `peak ${(100 * fastest).toFixed(1)} cm/tick at +${peak}`;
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
          const drift = Math.hypot(end.x - start.x, end.z - start.z);
          if (drift > slide) {
            slide = drift;
            lines[slip] = `most contact drift +${frame} ${side ? 'R' : 'L'} ${key} ${(drift * 1000).toFixed(1)} mm`;
          }
        }
      }
      const down = height < 0.012;
      if (down && !boot.down) contact.push(side ? 'R' : 'L');
      boot.down = down;
      return [at.z, at.y, height].map((m) => Math.round(m * 100)).join('/');
    });
    if (contact.length || (TRACE.every && frame % TRACE.every === 0)) {
      lines.push(`+${frame} ${speed.toFixed(1)} m/s, lean ${lean.toFixed(1)}°, `
        + `neck ahead ${Math.round(ahead * 100)} cm, `
        + `hips z/y ${Math.round(hip.z * 100)}/${Math.round(hip.y * 100)} cm, `
        + `boots z/y/gap L ${feet[0]} R ${feet[1]} ${contact.join('+')}`);
    }
    return slide;
  };
}
