// Sample the solved soles on the solid treads. The interpolated walking
// surface smooths the corners and can hide a floating boot.
import { Vec3 } from '../../../src/engine/api/index.ts';
import { HALL_RUN, HALL_STEPS, STEP_RISE, TERRACE } from '../../../src/data/hallTerrace';
import type { Joints } from '../../../src/entities/models/rig';
import type { LegIK } from '../../../src/entities/models/ik';

/** Read each frame of a climb, including the instant the load changes legs. */
export class HallContact {
  frames = 0;
  unsupported = 0;
  gap = 0;
  sink = 0;
  deepest = '';
  private readonly p = new Vec3();
  readonly contacts = new Set<number>();

  read(j: Joints, z: number, canary = false) {
    if (z >= TERRACE.stairFoot || z <= TERRACE.front) return;
    const legs = j.root.userData.legs as LegIK;
    const shapes = legs.measureFeet();
    const { p } = this;
    let best = Infinity;
    for (const [i, ankle] of [j.ankleL, j.ankleR].entries()) {
      const shape = shapes[i];
      for (const offset of [-shape.heel, 0, 0.65 * shape.toe, shape.toe]) {
        ankle.localToWorld(p.set(0, -shape.sole, offset));
        const level = Math.max(0, Math.min(HALL_STEPS, Math.ceil((TERRACE.stairFoot - p.z) / HALL_RUN - 1e-6)));
        const distance = p.y - STEP_RISE * level + (canary && this.frames === 5 ? 0.4 : 0);
        best = Math.min(best, Math.abs(distance));
        if (distance < this.sink) {
          this.sink = distance;
          this.deepest = ' on ' + (i ? 'R' : 'L') + ' at frame ' + this.frames + ' tread ' + level;
        }
        if (Math.abs(distance) < 0.018 && level) this.contacts.add(level);
      }
    }
    this.frames++;
    this.gap = Math.max(this.gap, best);
    if (best > 0.025) this.unsupported++;
  }

  summary() {
    return this.frames + ' climbing frames, ' + this.unsupported + ' without support, ' + this.contacts.size
      + ' treads touched, worst support gap ' + (100 * this.gap).toFixed(1) + ' cm, deepest intersection '
      + (-100 * this.sink).toFixed(1) + ' cm' + this.deepest;
  }

  check(canary: boolean): string[] {
    const problems: string[] = [];
    if (!this.frames || this.contacts.size !== HALL_STEPS) problems.push('Missed treads on the Hall climb');
    if (canary ? this.gap < 0.2 : this.unsupported > 0)
      problems.push(canary ? 'Missed floating boots' : 'Lost support');
    if (this.sink < -0.015) problems.push('Boot through Hall stair' + this.deepest);
    return problems;
  }
}
