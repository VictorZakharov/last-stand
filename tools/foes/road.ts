// The Last Wagon. Measure each fist on the held object at the actual attack clock.
import { Vec3 } from '../../src/engine/api/index.ts';
import { FOES } from '../../src/data/foes/highwaymen';
import { ARROW, GRIP, GRIP_R } from '../../src/entities/models/bow';
import { fistAxisLocal, type Hand } from '../../src/entities/models/hands';
import { wristAngles } from '../../src/entities/models/anatomy';
import type { Model } from '../../src/types';

/** Track contacts, hand travel and joint angles across a highwayman's attack. */
export function checkGrip(model: Model, kind: 'brigand' | 'outlaw'): string {
  const { L, R } = model.hands!;
  const def = FOES[kind]!.def;
  const held = model.root.getObjectByName(kind === 'brigand' ? 'butcher’s cleaver' : 'bow')!;
  const dur = def.windup + def.recover, frames = Math.ceil(dur * 60), hit = def.windup / dur;
  let gap = 0, at = 0, right = 0, when = 0, draws = 0, anchor = 0, releases = 0, reloads = 0;
  const blade = new Vec3(), last = new Vec3();
  const lowerString = held.children.filter((n) => n.name === 'string')[1];
  const quiver = model.root.getObjectByName('open quiver');
  let hipRoom = Infinity, closest = 0;
  let clear = Infinity, kneeAt = 0;
  const clearance = (k: number) => {
    const j = model.joints!;
    if (!quiver) throw Error('No spare arrows on the outlaw');
    // In the sheaf frame, sample both trouser legs against the leather
    // envelope. Include the boots and the toe cap at the bottom of the case.
    for (const [thigh, knee, ankle] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]]) {
      const hip = quiver.worldToLocal(thigh.getWorldPosition(new Vec3()));
      const joint = quiver.worldToLocal(knee.getWorldPosition(new Vec3()));
      const foot = quiver.worldToLocal(ankle.getWorldPosition(new Vec3()));
      for (let i = 0; i <= 40; i++) {
        const point = i < 20 ? hip.clone().lerp(joint, i / 20) : joint.clone().lerp(foot, (i - 20) / 20);
        const radius = i < 20 ? 0.104 - 0.028 * (i / 20) : 0.089;
        const gap = Math.hypot(Math.max(-0.031 - point.x, point.x - 0.093, 0),
          Math.max(0, Math.abs(point.y) - 0.04), Math.max(0, 0.18 - point.z, point.z - ARROW - 0.08)) - radius;
        if (gap < hipRoom) {
          hipRoom = gap;
          closest = k;
        }
      }
    }
    for (const [a, b] of [[j.thighL, j.kneeL], [j.thighR, j.kneeR]]) {
      const hip = a.getWorldPosition(new Vec3()), leg = b.getWorldPosition(new Vec3()).sub(hip);
      for (let i = 0; i <= 20; i++) {
        const to = lowerString.localToWorld(new Vec3(0, i / 20, 0)).sub(hip);
        const t = Math.max(0, Math.min(1, to.dot(leg) / leg.lengthSq()));
        const room = to.addScaledVector(leg, -t).length() - 0.103;
        if (room < clear) {
          clear = room;
          kneeAt = k;
        }
      }
    }
  };
  let fastest = 0, speedAt = 0, canary = false;
  const bends = [{ lo: 0, hi: 0, low: 0, high: 0 }, { lo: 0, hi: 0, low: 0, high: 0 }];
  const trace: string[] = [];
  const grip = (hand: Hand, r: number, point: Vec3) => {
    const fist = hand.vis.localToWorld(fistAxisLocal(hand, r, new Vec3()));
    return fist.distanceTo(point) * 1000;
  };
  for (let i = 0; i <= frames; i++) {
    const k = i / frames;
    model.animate({ t: dur * k, dt: dur / frames, action: { name: 'attack', t: k, hit },
      move: 0, phase: 0, hit: 0, dead: -1 });
    model.root.updateMatrixWorld(true);
    const off = kind === 'brigand' ? grip(R, 0.02, held.getWorldPosition(new Vec3()))
      : grip(L, GRIP_R, held.localToWorld(GRIP.clone()));
    if (off > gap) {
      gap = off;
      at = k;
    }
    const here = R.vis.getWorldPosition(new Vec3());
    const speed = here.distanceTo(last) * frames / dur;
    if (i && speed > (kind === 'brigand' ? 8 : 5)) {
      const xyz = (p: Vec3) => [p.x, p.y, p.z].map((v) => v.toFixed(2)).join(',');
      trace.push(`${k.toFixed(2)}: ${xyz(last)} → ${xyz(here)}`);
    }
    if (i && speed > fastest) {
      fastest = speed;
      speedAt = k;
    }
    last.copy(here);
    if (i === Math.round(hit * frames)) {
      // Detect a wrist separated from its prop by a finger's width even if the blade still points forward.
      if (kind === 'brigand') {
        held.localToWorld(blade.set(0, 0.515, 0.149));
        canary = grip(R, 0.02, held.localToWorld(new Vec3(0.02, 0, 0))) > 19;
      } else {
        const dislodged = GRIP.clone();
        dislodged.x += 0.02;
        canary = grip(L, GRIP_R, held.localToWorld(dislodged)) > 19;
      }
    }
    for (const h of kind === 'brigand' ? [R] : [L, R]) {
      const { radial } = wristAngles(h.vis.quaternion.clone().premultiply(h.vis.parent!.quaternion), h === L);
      const b = bends[h === L ? 0 : 1];
      if (radial < b.lo) {
        b.lo = radial;
        b.low = k;
      }
      if (radial > b.hi) {
        b.hi = radial;
        b.high = k;
      }
    }
    if (kind === 'brigand') continue;
    clearance(k);
    const arrow = model.tip!;
    if (arrow.visible) {
      const nock = arrow.localToWorld(new Vec3(0, 0, 0.008 - ARROW / 2));
      const error = grip(R, 0.004, nock);
      if (error > right) {
        right = error;
        when = k;
      }
      if (k < hit) {
        draws++;
        anchor = Math.max(anchor, -held.worldToLocal(nock).z);
      } else reloads++;
    } else releases++;
  }
  if (kind === 'outlaw') {
    for (let i = 1; i <= 90; i++) {
      model.root.position.z = i * def.speed / 60;
      model.animate({ t: i / 60, dt: 1 / 60, phase: i * 0.18, move: 1, action: null, hit: 0, dead: -1 });
      model.root.updateMatrixWorld(true);
      clearance(1 + i / 90);
    }
  }
  const missing = kind === 'outlaw' && (!draws || !reloads || !releases || anchor < 0.5);
  const short = kind === 'brigand' && (blade.z < 1.07 || Math.abs(blade.x) > 0.39 || blade.y < 0.62 || blade.y > 1.32);
  const bent = bends.some((b) => b.hi > 20 || b.lo < -30);
  const crowded = clear < 0.01 || hipRoom < 0.01;
  const fail = gap > 3 || right > 3 || crowded || missing || short || !canary || trace.length || bent;
  const angles = bends.map((b) => `${b.lo.toFixed(1)}°@${b.low.toFixed(2)} to `
    + `${b.hi.toFixed(1)}°@${b.high.toFixed(2)}`);
  return (fail ? 'FAULT ' : '') + `grip ${gap.toFixed(2)} mm @${at.toFixed(2)}, radial L/R ${angles.join(' / ')}`
    + `, hand ${fastest.toFixed(1)} m/s @${speedAt.toFixed(2)}`
    + (kind === 'outlaw' ? `, nock ${right.toFixed(2)} mm @${when.toFixed(2)}`
      + `, draw / loose / reload ${draws}/${releases}/${reloads}`
      + `, leg clearance ${(1000 * clear).toFixed(1)} mm @${kneeAt.toFixed(2)}`
      + `, quiver ${(1000 * hipRoom).toFixed(1)} mm @${closest.toFixed(2)}`
      : `, cutting edge ${[blade.x, blade.y, blade.z].map((v) => v.toFixed(2)).join(',')} m`)
    + (trace.length ? `; R ${trace.join(' ')}` : '');
}
