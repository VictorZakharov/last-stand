// What moved *before* the edge touched? Read the solved rig in the
// player's frame so neither chasing nor spinning the root earns credit.
import type { LegIK } from '../../../src/entities/models/ik';
import { groundHeight } from '../../../src/world/ground';
import { slipOf } from './feet';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi';
import { shapesOf, solePoints } from './soles';

interface Sample {
  hips: Vec3;
  shoulders: Vec3[];
  yaw: number;
  planted: boolean[];
}

// Look back through the last 133 ms. Require a continuous
// foothold, a belt turn in the attacking direction by one tick before
// contact, and follow-through from the shoulder. On the low pass it
// rises out of the crouch while looking over the shoulder.
function driveOf(path: Sample[], side: number, factor: number, low: boolean) {
  const end = path[path.length - 1], leading = path[path.length - 1 - factor];
  const arm = side > 0 ? 0 : 1;
  const held = [0, 0];
  let support = 0, turn = 0, travel = 0, transfer = 0;
  for (const p of path.slice(0, -factor)) {
    for (let i = 0; i < 2; i++) {
      held[i] = p.planted[i] ? held[i] + 1 : 0;
      support = Math.max(support, held[i]);
    }
    transfer = Math.max(transfer, leading.hips.distanceTo(p.hips));
    const angle = (leading.yaw - p.yaw) * side;
    turn = Math.max(turn, Math.atan2(Math.sin(angle), Math.cos(angle)));
    const delta = end.shoulders[arm].clone().sub(p.shoulders[arm]);
    travel = Math.max(travel, low ? delta.y : delta.z);
  }
  const foot = support / (60 * factor);
  const ok = foot >= 1 / 30 && turn >= 0.09 && transfer >= 0.04 && travel >= 0.10;
  const text = Math.round(foot * 1000) + 'ms/' + Math.round(turn * 180 / Math.PI)
    + '°/' + Math.round(transfer * 100) + 'cm/' + Math.round(travel * 100) + 'cm' + (low ? ' up' : '');
  return { ok, text };
}

/** Track both sides across casts. A reversal can change the striking hand. */
export function trackDrive(lab: Lab, factor: number) {
  const j = lab.joints;
  const legs = lab.model.root.userData.legs as LegIK;
  const ankles = [j.ankleL, j.ankleR];
  const shapes = shapesOf(lab, legs, ankles);
  const previous = ankles.map((a, i) => solePoints(a, shapes[i]));
  const samples: Sample[] = [];
  const rows: string[] = [];
  const phases: string[] = [];
  const faults: string[] = [];
  let low = false;

  function observe() {
    const model = lab.model, animate = model.animate;
    let phase = 'free';
    low = false;
    model.animate = state => {
      const cut = state.action?.cleave;
      if (cut) {
        const { move, beat, pivot, sweep } = cut;
        low = !!sweep && !sweep.tight;
        phase = move.cut + (move.side > 0 ? 'R' : 'L') + ' ' + beat.toFixed(2)
          + (pivot ? ' pivot ' + pivot.phase.toFixed(2) : '')
          + (sweep ? (sweep.tight ? ' fold ' : ' pass ') + sweep.t.toFixed(2) : '');
      }
      animate.call(model, state);
    };
    return () => {
      model.animate = animate;
      phases.push(phase);
    };
  }

  function around(i: number) {
    return phases.slice(i - 3, i + 4).map((phase, n) => (i - 3 + n) + 'f ' + phase).join(', ');
  }

  function sample() {
    const local = (node: typeof j.hips) => j.root.worldToLocal(node.getWorldPosition(new Vec3()));
    const across = local(j.thighL).sub(local(j.thighR));
    const planted = ankles.map((a, i) => {
      const now = solePoints(a, shapes[i]);
      const slip = slipOf(now, previous[i]);
      previous[i] = now;
      const height = Math.min(...now.map(p => p.y - groundHeight(p.x, p.z)));
      return slip * factor < 0.008 && Math.abs(height) < 0.02;
    });
    samples.push({
      hips: local(j.hips), shoulders: [local(j.shoulderR), local(j.shoulderL)],
      yaw: Math.atan2(-across.z, across.x), planted,
    });
  }

  function contact(side: number, canary: boolean) {
    const path = samples.slice(-8 * factor - 1);
    if (path.length <= factor) throw new Error('Cleave contact before the windup');
    const hit = driveOf(path, side, factor, low);
    const frame = samples.length - 1;
    rows.push(frame + 'f ' + hit.text);
    if (!hit.ok) faults.push('unsupported or arm-only strike ' + frame + 'f ' + hit.text);
    if (canary && hit.ok) {
      const end = path[path.length - 1];
      const locks = [{ planted: [false, false] }, { hips: end.hips }, { yaw: end.yaw }, { shoulders: end.shoulders }];
      for (const lock of locks) {
        const broken = path.map(p => ({ ...p, ...lock }));
        if (driveOf(broken, side, factor, low).ok) faults.push('missed frozen ' + Object.keys(lock)[0]);
      }
    }
  }

  return { observe, around, sample, contact, rows, faults };
}
