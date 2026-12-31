// Only the visible copy runs ahead. Combat, action replay and the fight clock read the original track.
import { predictMotion, QUICK, WEIGHTY, type Flat } from '../entities/movement.ts';
import type { Track } from './timeline';

/** Steering velocity in cm/s, with the heavy Warrior's footing when needed. */
export type Intent = [number, number, 1?];
interface Report extends Flat {
  t: number; vx: number; vz: number; mv?: Intent;
}

const LEAD = 60; // ms ahead of the combat copy
const HORIZON = 70; // ms after the latest known steering
const HOLD = LEAD + 150; // the combat clock stops 150 ms beyond its newest report
const LIMIT = 0.45; // m, even at a sprint
const EASE = 0.08; // seconds to absorb a revised prediction
const MAX_SPEED = 20;

/** Sample at render cadence, even if the next ordinary position report isn't due yet. */
export class Steering {
  private last?: Intent;

  changed(goal: Flat | null): boolean {
    const last = this.last;
    if (!goal || !last) return !!goal !== !!last;
    return (goal.x === 0 && goal.z === 0) !== (!last[0] && !last[1])
      || Math.abs(100 * goal.x - last[0]) > 25 || Math.abs(100 * goal.z - last[1]) > 25;
  }

  sent(goal: Flat | null, heavy: boolean): Intent | undefined {
    if (!goal) {
      this.last = undefined;
      return undefined;
    }
    const x = Math.round(100 * goal.x), z = Math.round(100 * goal.z);
    this.last = heavy ? [x, z, 1] : [x, z];
    return this.last;
  }
}

/** A per-peer presentation filter. Integrate the predicted velocity between frames, easing only
 *  the residual position error. Easing the entire position adds the filter's delay to every start. */
export class HeroMotion {
  private readonly goal = { x: 0, z: 0 };
  private readonly projected = { at: { x: 0, z: 0 }, v: { x: 0, z: 0 } };
  private readonly shown = { x: 0, z: 0 };
  private time = NaN;

  reset(): undefined {
    this.time = NaN;
    return undefined;
  }

  sample(track: Track<Report>, at: number, combat: Flat): Flat | undefined {
    const time = at + LEAD;
    const r = track.dataAt(time);
    if (!r || !Array.isArray(r.mv) || time < r.t || time - r.t >= HOLD) return this.reset();
    const age = time - r.t;
    const [gx, gz, heavy] = r.mv;
    if (!Number.isInteger(gx) || !Number.isInteger(gz) || Math.abs(gx) > MAX_SPEED * 100 ||
        Math.abs(gz) > MAX_SPEED * 100 || !Number.isFinite(r.vx) || !Number.isFinite(r.vz) ||
        Math.abs(r.vx) > MAX_SPEED || Math.abs(r.vz) > MAX_SPEED) return this.reset();

    const { v, at: delta } = this.projected;
    v.x = r.vx;
    v.z = r.vz;
    this.goal.x = gx / 100;
    this.goal.z = gz / 100;
    predictMotion(v, this.goal, Math.min(age, HORIZON) / 1000, this.projected, heavy === 1 ? WEIGHTY : QUICK);
    // Stop accelerating after the prediction horizon. A late packet must not snap the model
    // back a whole lead in one frame. Coast and give the offset back before the track holds.
    const coast = Math.max(0, age - HORIZON);
    let x = r.x + delta.x + v.x * coast / 1000, z = r.z + delta.z + v.z * coast / 1000;
    const dt = (time - this.time) / 1000;
    if (dt >= 0 && dt < 0.1) {
      const dx = this.shown.x + v.x * dt - x, dz = this.shown.z + v.z * dt - z;
      if (dx * dx + dz * dz < LIMIT * LIMIT) {
        const keep = Math.exp(-dt / EASE);
        x += dx * keep;
        z += dz * keep;
      }
    }
    // A teleport or a stalled connection must never drag the model away from its hit box.
    const dx = x - combat.x, dz = z - combat.z;
    const distance2 = dx * dx + dz * dz;
    if (!(distance2 < 1)) return this.reset();
    const fade = coast / (HOLD - HORIZON);
    const scale = (1 - fade * fade) * (distance2 > LIMIT * LIMIT ? LIMIT / Math.sqrt(distance2) : 1);
    this.shown.x = combat.x + dx * scale;
    this.shown.z = combat.z + dz * scale;
    this.time = time;
    return this.shown;
  }
}
