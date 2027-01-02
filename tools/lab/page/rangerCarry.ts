// Returning from the eyes changes the shoulder the arm solves from. Returning from a run can
// interrupt an arrow stow. Exercise both after lab carry, reusing the Ranger already on the page.
import { breaches, drawnHand, measureBody } from '../../../src/entities/models/anatomy';
import { LookAt } from '../../../src/entities/models/ik';
import type { Model } from '../../../src/types';

/** From the early lift, through the high hold and lowering, to after the hand has returned. */
const STOPS = [0.38, 0.56, 0.75, 0.98, 1.14, 1.58];
/** Switching from third person to the top view in perf --village spends three ticks in the eyes. */
const THROUGH_EYES = [3, 1, 2, 4, 6, 15, 60];

/** Check both arms as the next four poses settle, including the very first one. Only a placed
 *  hero starts with the bow already down. During an uninterrupted stow he lowers it in his own time. */
export function checkRangerCarry(model: Model): { checks: string[]; problems: string[] } {
  const j = model.joints;
  if (!j || !model.reset || !model.firstPerson) throw new Error('carry needs both Ranger views and a pose reset');
  const checks: string[] = [];
  const problems: string[] = [];
  const look = new LookAt(j, 'ranger');
  let cameraPeak = 0;
  for (const frames of THROUGH_EYES) {
    model.reset();
    const dt = 1 / 60;
    for (let i = -frames - 8; i < 4; i++) {
      if (i === -frames || i === 0) model.firstPerson(i < 0);
      const eyes = i < 0 && i >= -frames;
      model.animate({ t: 71 + dt * i, dt, phase: 0, move: 0, action: null, dead: -1, hit: 0, nocked: 0,
        look: w => eyes ? look.reset() : look.update(dt, model.root.position, 0, null, w, true) });
      if (i < 0) continue;
      model.root.updateMatrixWorld(true);
      const angles = measureBody(j);
      cameraPeak = Math.max(cameraPeak, angles['shoulderL.excess'], angles['shoulderR.excess']);
    }
  }
  checks.push(`left first person ${THROUGH_EYES.length} times, ${cameraPeak.toFixed(2)}° shoulder excess`);
  if (!(cameraPeak <= 5)) problems.push(`${cameraPeak.toFixed(2)}° shoulder excess after leaving first person`);
  let clock = 0;
  for (const fps of [60, 30, 120, 20]) {
    const dt = 1 / fps;
    const turn = (w = 1) => look.update(dt, model.root.position, 0, null, w, true);
    const pose = (nocked: number, phase = 0, move = 0) => {
      clock += dt;
      model.animate({ t: clock, dt, phase, move, action: null,
        dead: -1, hit: 0, charge: 0, nocked, look: turn });
      model.root.updateMatrixWorld(true);
    };
    model.reset();
    let peak = 0;
    let raised = 0;
    let rest = 0;
    let before = 0;
    let beforeAt = 0;
    for (const stop of STOPS) {
      for (let i = 0; i < 0.13 * fps; i++) pose(1);
      for (let i = 0; i < Math.round(stop * fps); i++) {
        pose(0);
        const left = measureBody(j)['shoulderL.excess'];
        if (left > before) {
          before = left;
          beforeAt = i;
        }
      }
      raised = Math.max(raised, measureBody(j)['shoulderL.elevation']);
      model.reset();
      for (let i = 0; i < 4; i++) {
        pose(0);
        const angles = measureBody(j);
        peak = Math.max(peak, angles['shoulderL.excess'], angles['shoulderR.excess']);
        rest = Math.max(rest, angles['shoulderL.elevation']);
      }
    }
    checks.push(`stow interrupted at ${STOPS.length} points at ${fps} Hz, ${peak.toFixed(2)}° shoulder excess`);
    checks.push(`during stow at ${fps} Hz, ${before.toFixed(2)}° bow shoulder at frame ${beforeAt}`);
    if (!(before <= 5)) problems.push(`${fps} Hz: bow shoulder overextended during stow`);
    // The referee can end the fight in mid-stride. Stop on either
    // planted foot during the lowering half of the last stow.
    let high = 0, worst = '', speed = 0;
    const elbow = j.elbowL.position.clone();
    const prev = elbow.clone();
    for (const start of [0, 0.25, 0.5, 0.75]) {
      model.reset();
      for (let i = -6; i < fps * 1.42; i++) {
        const t = i * dt;
        const move = Math.min(1, Math.max(0, (0.96 - t) / 0.13));
        pose(+(i < 0), (start + Math.min(t, 0.96) * 1.24 + 1) * Math.PI * 2, move);
        if (i < 0) continue;
        const excess = measureBody(j)['shoulderL.excess'];
        if (excess > high) {
          high = excess;
          worst = ' phase ' + start + ' frame ' + i;
        }
        j.elbowL.getWorldPosition(elbow);
        if (i) speed = Math.max(speed, elbow.distanceTo(prev) * fps);
        prev.copy(elbow);
      }
    }
    checks.push(`duel stop at ${fps} Hz, ${high.toFixed(2)}° bow shoulder${worst}, ${speed.toFixed(2)} m/s elbow`);
    if (!(high <= 5)) problems.push(`${fps} Hz: bow shoulder overextended on stopping${worst}`);
    if (!(raised > 70)) problems.push(`${fps} Hz: the bow never came up before the chest`);
    if (!(peak <= 5)) problems.push(`${fps} Hz: ${peak.toFixed(2)}° shoulder excess after placing the Ranger`);
    if (!(rest <= 20)) problems.push(`${fps} Hz: the bow arm stayed ${rest.toFixed(1)}° up after the reset`);
  }
  // A last hit can be ringing out as the referee calls time. Include a long
  // frame in the recovery and a return to the usual cadence on the next tick.
  let peak = 0, peakAt = '', travel = 0;
  for (const delay of [0, 0.5, 0.82, 0.95, 1.03, 1.1, 1.19, 1.24]) {
    for (const direction of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      model.reset();
      const gaze = new LookAt(j, 'ranger');
      const prev = j.elbowL.position.clone();
      const cur = prev.clone();
      let t = -0.11;
      while (t < 1.55) {
        const dt = t >= delay && t < delay + 0.016 ? 1 / 20 : 1 / 60;
        const age = t - delay;
        const flinch = age >= 0 && age < 0.4 ? { angle: direction, age, heavy: true } : undefined;
        model.animate({ t: 95 + t, dt, move: 0, phase: 0, action: null, dead: -1, nocked: +(t < 0),
          hit: flinch ? Math.max(0, 1 - 4 * age) : 0, flinch,
          look: w => gaze.update(dt, model.root.position, model.root.rotation.y, null, w, true) });
        model.root.updateMatrixWorld(true);
        const excess = measureBody(j)['shoulderL.excess'];
        // The first poses are the undamaged lead-in, tested above on placement.
        if (age >= 0 && excess > peak) {
          peak = excess;
          peakAt = ' hit at ' + delay + ' from ' + direction.toFixed(2) + ' after ' + t.toFixed(3);
        }
        j.elbowL.getWorldPosition(cur);
        if (t >= 0 && dt < 0.02) travel = Math.max(travel, cur.distanceTo(prev));
        prev.copy(cur);
        t += dt;
      }
    }
  }
  checks.push('stow under fire ' + peak.toFixed(2) + '°' + peakAt + ', elbow ' + (100 * travel).toFixed(2) + ' cm');
  if (!(peak <= 5)) problems.push('bow shoulder overextended during a hit' + peakAt);
  return { checks, problems };
}

/** In a duel Player.hold cancels casting and velocity on the same tick. The nocked arrow stays
 *  on the string and the arm must lower without a loose, a placement reset or a gap in the poses. */
export function checkRangerInterruptions(model: Model): { checks: string[]; problems: string[] } {
  const j = model.joints;
  if (!j || !model.reset) throw new Error('interrupted draw needs a Ranger with a pose reset');
  const hands = { L: drawnHand(j.handL), R: drawnHand(j.handR) };
  const dt = 1 / 60, facing = model.root.rotation.y;
  const problems: string[] = [];
  const checks: string[] = [];
  for (const stop of [12, 30, 47]) {
    model.reset();
    const look = new LookAt(j, 'ranger');
    const rear = stop !== 12;
    let raised = 0, rest = 0, peak = 0;
    let worst = '';
    // The next arrow is already on the string. Interrupt the 0.8 s Nockshot before release.
    // From tick zero through the 0.5 s aim recovery, check every pose, including undrawn ones.
    for (let i = -stop - 8; i <= 36; i++) {
      const age = i * dt, draw = (stop + i + 1) / 48;
      const action = i < 0 && i >= -stop ? {
        name: 'bow' as const, t: 0.55 * draw, draw, arrows: 1, yaw: facing, pitch: 0.04,
      } : null;
      const flinch = rear && age >= 0 && age < 0.4 ? { angle: Math.PI, age, heavy: true } : undefined;
      model.animate({ t: 74 + age, dt, phase: 0, move: 0, action, dead: -1, nocked: 1,
        hit: flinch ? Math.max(0, 1 - 4 * age) : 0, flinch,
        look: w => look.update(dt, model.root.position, facing, null, w, age >= 0.45) });
      if (i < -1) continue;
      model.root.updateMatrixWorld(true);
      const angles = measureBody(j, hands);
      if (i === -1) raised = angles['shoulderL.elevation'];
      rest = angles['shoulderL.elevation'];
      for (const b of breaches(angles)) {
        if (!/^(shoulder|elbow|forearm|wrist)/.test(b.name) || b.by <= peak) continue;
        peak = b.by;
        worst = b.name + ' at tick ' + i;
      }
    }
    const label = 'interrupted draw at ' + (stop * dt).toFixed(2) + ' s' + (rear ? ', hit from behind' : '');
    checks.push(label + ', arm excess ' + peak.toFixed(2) + '°' + (worst ? ' ' + worst : ''));
    if (!(peak <= 5)) problems.push(label + ' ' + worst + ' over by ' + peak.toFixed(2) + '°');
    if (stop === 47 && !(raised > 70)) problems.push(label + ' never raised the bow');
    if (!(rest <= 20)) problems.push(label + ' bow arm stayed ' + rest.toFixed(1) + '° up');
  }
  return { checks, problems };
}
