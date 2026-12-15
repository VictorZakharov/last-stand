// Compare the two actual paths after IK with the reduced model driving
// them. All velocities below are relative to the Warrior's moving frame.
import type { PairedCut } from '../../../src/entities/models/cleavePose';
import type { LegIK } from '../../../src/entities/models/ik';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi';
import type { Lab } from './lab';
import { exchangeOf, handMotion, settledPair, spreadOf } from './cleaveHand';

/** The cast tip changes sides mid-combo. Read the actual grip axes
 *  instead, even in guard, between attacks and during recovery. */
export function watchSwords(lab: Lab, factor: number) {
  const grips = lab.model.carried;
  if (!grips || !lab.model.offTip || grips.length < 2) throw new Error('missing paired grips');
  const axes = grips.slice(0, 2);
  const degrees: number[] = [];
  const shoulders = [lab.joints.shoulderR, lab.joints.shoulderL];
  const rest: { drop: number; pitch: number }[][] = [];
  function sample() {
    const [a, b] = axes.map(g => {
      g.updateWorldMatrix(true, false);
      return new Vec3(0, 1, 0).transformDirection(g.matrixWorld);
    });
    degrees.push(Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180 / Math.PI);
    if (lab.model.swung?.length) rest.length = 0;
    else rest.push(axes.map((g, n) => ({
      drop: shoulders[n].getWorldPosition(new Vec3()).y - g.getWorldPosition(new Vec3()).y,
      pitch: (n ? b : a).y,
    })));
  }
  function report(lines: string[], problems: string[], canary: boolean, legacy = false) {
    const { ok, share, seconds, start } = spreadOf(degrees, factor);
    const text = 'Sword directions at entry ' + Math.round(degrees[0]) + '°, under 30° for '
      + (share * 100).toFixed(1) + '%, longest ' + Math.round(seconds * 1000) + ' ms at ' + start + 'f';
    lines.push(text);
    if (!ok && !legacy) {
      const runs: string[] = [];
      let begin = 0;
      for (let i = 0; i <= degrees.length; i++) {
        if (degrees[i] < 30) continue;
        if (i - begin >= 2 * factor) runs.push(begin + '–' + (i - 1));
        begin = i + 1;
      }
      problems.push(text + ', narrow at frames ' + runs.join(', '));
    }
    if (canary) {
      const locked = degrees.map(() => 90);
      locked.fill(0, factor, 8 * factor);
      if (spreadOf(locked, factor).ok) problems.push('missed parallel swords');
    }
  }
  return { sample, report, rest };
}

/** One run on one rig. The lab can replay the keyed version with the
 *  same setup, inputs, clocks and independent blade checks. */
export function inspectPair(lab: Lab, factor: number, legacy: boolean) {
  const j = lab.joints, rig = lab.model.root.userData;
  const pair = rig.paired as PairedCut, legs = rig.legs as LegIK;
  if (!pair || !legs) throw new Error('Cleave inspection needs the Warrior rig');
  pair.legacy = legacy;
  const swords = watchSwords(lab, factor);
  const paths: Vec3[][] = [[], []], recent: Vec3[][] = [[], []];
  const centre = new Vec3(), speed = [0, 0];
  const chest: Vec3[][] = [[], []];
  const contacts: { hand: number; preparation: number }[] = [];
  const readings: string[] = [], impulses: string[] = [];
  let maxEnergy = 0, maxYaw = 0, travel = 0, supported = 0, count = 0, lost = 0;
  let previous = 0, step = 0, begin = 0, worst = 0, hit = '', lastHit = -Infinity;
  const faults = new Set<string>();
  let worstFrame = 0;
  const colour = ['#ffd473', '#74ebff'];

  function sample(i: number, paid: number, first: boolean) {
    swords.sample();
    const blades = lab.model.swung;
    if (blades?.length !== 2) {
      // A heavy interruption terminates the path. Never measure velocity
      // across the gap to the first pose of the restart.
      if (paths[0].length) finish();
      return;
    }
    if (!paths[0].length) begin = i;
    const plant = legs.feet.filter(foot => foot.state === 'plant').length;
    if (plant) supported++;
    count++;
    // Coarse mass-weighted centre for drawing. Bone origins alone
    // would put a stationary pelvis under a moving upper body.
    const world = (b: typeof j.hips) => b.getWorldPosition(new Vec3());
    centre.copy(world(j.hips)).multiplyScalar(0.35).addScaledVector(world(j.chest), 0.32)
      .addScaledVector(world(j.head), 0.09);
    for (const b of [j.handL, j.handR, j.kneeL, j.kneeR]) centre.addScaledVector(world(b), 0.06);
    const body = j.root.worldToLocal(centre.clone());
    travel = Math.max(travel, Math.hypot(body.x, body.z));
    blades.forEach((blade, n) => {
      const p = blade.to.getWorldPosition(new Vec3());
      chest[n].push(j.chest.worldToLocal(p.clone()));
      if (chest[n].length > 6 * factor + 1) chest[n].shift();
      recent[n].push(p);
      if (recent[n].length > 5 * factor) recent[n].shift();
      const path = paths[n], q = j.root.worldToLocal(p.clone());
      const last = path[path.length - factor];
      speed[n] = last ? q.distanceTo(last) * 60 : 0;
      path.push(q);
    });
    const d = pair.dynamics;
    if (legacy || !d) return;
    if (first) {
      const other = chest[1 - d.lastSide];
      const end = other[other.length - 1];
      contacts.push({ hand: d.lastSide, preparation: Math.max(...other.map(p => p.distanceTo(end))) });
    }
    const energy = d.energy, yaw = d.momentum;
    if (!Number.isFinite(energy + yaw)) faults.add('non-finite dynamics');
    if (!d.plants && d.groundImpulse) faults.add('ground impulse in flight');
    if (d.loss > 0) {
      lost += d.loss;
      hit = (d.lastSide ? 'L' : 'R') + '  DMG ×' + d.lastScale.toFixed(3);
      lastHit = count;
      impulses.push(i + 'f ' + d.loss.toFixed(1) + 'J ' + hit);
      if (!(d.lastScale >= 0.7799 && d.lastScale <= 1.1201)) faults.add('invalid momentum multiplier');
    }
    if (step && d.steps === step + 1) {
      const residual = yaw - previous - d.groundImpulse - d.externalImpulse;
      if (Math.abs(residual) > worst) {
        worst = Math.abs(residual);
        worstFrame = i;
      }
    }
    if (d.absorbed > paid) faults.add('impulse without a paid contact');
    step = d.steps;
    previous = yaw;
    maxEnergy = Math.max(maxEnergy, energy);
    maxYaw = Math.max(maxYaw, Math.abs(yaw));
  }

  function finish() {
    if (paths[0].length >= 8 * factor) paths.forEach((path, n) => {
      const { peak, accel, still, spike, ok } = handMotion(path, factor);
      const row = (n ? 'L ' : 'R ') + peak.toFixed(1) + ' m/s, ' + Math.round(accel)
        + ' m/s² at ' + (begin + spike) + 'f, ' + Math.round(still * 1000) + ' ms still';
      readings.push(row);
      if (!ok) faults.add(row);
    });
    for (const p of [...paths, ...recent, ...chest]) p.length = 0;
    step = 0;
  }

  function draw(canvas: HTMLCanvasElement) {
    if (!paths[0].length) return;
    const ctx = canvas.getContext('2d')!, w = canvas.width, h = canvas.height;
    ctx.save();
    ctx.scale(w / 1600, h / 900);
    const project = (p: Vec3) => {
      const q = p.clone().project(G.camera);
      return { x: 800 * (1 + q.x), y: 450 * (1 - q.y) };
    };
    const p = project(centre);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff5d5';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#090e17e8';
    ctx.fillRect(24, 382, 212, legacy ? 132 : 164);
    ctx.font = 'bold 19px monospace';
    recent.forEach((path, n) => {
      ctx.strokeStyle = ctx.fillStyle = colour[n];
      ctx.beginPath();
      for (const v of path) {
        const a = project(v);
        ctx.lineTo(a.x, a.y);
      }
      ctx.stroke();
      ctx.fillText((n ? 'L   ' : 'R   ') + speed[n].toFixed(1) + ' m/s', 42, 414 + n * 31);
    });
    ctx.fillStyle = '#fff5d5';
    ctx.fillText(legs.feet.map((f, n) => (n ? 'R ' : 'L ') + (f.state === 'plant' ? 'down' : 'up')).join('  '), 42, 484);
    if (!legacy) {
      ctx.fillStyle = '#f2c584';
      ctx.fillText(count - lastHit < 16 * factor ? hit : 'DMG   —', 42, 522);
    }
    ctx.restore();
  }

  function report(lines: string[], problems: string[], paid: number, canary: boolean, exchange: boolean) {
    finish();
    swords.report(lines, problems, canary, legacy);
    if (exchange && !legacy) {
      const { ok, sequence } = exchangeOf(contacts);
      const passes = contacts.slice(0, -1).map(h => Math.round(100 * h.preparation));
      const held = swords.rest.at(-1)?.map(h => Math.round(h.drop * 100) + 'cm/' + Math.round(Math.asin(h.pitch) * 180 / Math.PI) + '°');
      lines.push('Exchange ' + sequence + ', next tip in chest frame (cm) ' + passes.join('/')
        + ', final drop/pitch ' + held?.join(' '));
      if (!ok) faults.add('repeated or unprepared hand ' + sequence);
      if (!settledPair(swords.rest, factor)) faults.add('unsettled or raised finish');
      if (canary) {
        if (exchangeOf(contacts.map(h => ({ ...h, hand: 0 }))).ok ||
          exchangeOf(contacts.map(h => ({ ...h, preparation: 0 }))).ok) faults.add('missed inactive spare arm');
        const raised = swords.rest.map(([r, l]) => [r, { ...l, pitch: 0.3 }]);
        if (settledPair(raised, factor)) faults.add('missed raised finish');
      }
    }
    if (!count || !readings.length || !supported || travel < 0.04) faults.add('unmeasured pair or stationary body');
    lines.push('Hands ' + (legacy ? 'keyed ' : 'driven ') + readings.join(' / '));
    lines.push('Physics centre offset ' + Math.round(travel * 100) + ' cm, support ' + supported + '/' + count);
    if (!legacy) {
      const d = pair.dynamics;
      if (!d || !d.steps || d.absorbed !== paid || !(lost > 0)) faults.add('missing contact response');
      if (worst > 0.001) faults.add('unaccounted yaw impulse ' + worst.toFixed(3) + ' at ' + worstFrame + 'f');
      lines.push('Dynamics peak ' + maxEnergy.toFixed(1) + ' J, yaw momentum ' + maxYaw.toFixed(1)
        + ' kg m²/s, max unaccounted change ' + worst.toFixed(3) + ', absorbed / damage ' + impulses.join(', '));
    }
    if (canary) {
      const still = Array.from({ length: 12 * factor }, () => new Vec3());
      if (handMotion(still, factor).ok) faults.add('missed one stalled hand');
      still.forEach((p, n) => { p.x = n / (10 * factor); });
      still[6 * factor].x += 1.2;
      if (handMotion(still, factor).ok) faults.add('missed one displaced hand');
    }
    problems.push(...faults);
  }
  return { sample, draw, report };
}
