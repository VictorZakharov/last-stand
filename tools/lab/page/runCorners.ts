// A W-D or W-A corner. Passing through the diagonal makes two shallower turns.
import { cameraYaw, settleCamera, turnBy } from '../../../src/core/renderer';
import type { LegIK } from '../../../src/entities/models/ik';
import { groundHeight } from '../../../src/world/ground';
import { bootOf, leastMoved, placed } from './bootSlip';
import { CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import type { Lab, Pictured, Report } from './lab';
import { laneClear, waysOf } from './lanes';
import type { RunTake } from './runShowcase';
import { Vec3 } from './sceneApi';
import { snapsIn, type Turn } from './strideJudge';

const cm = (m: number) => (100 * m).toFixed(1);
const height = (p: Vec3) => p.y - groundHeight(p.x, p.z);

// Leave enough room beyond the turn for the full braking distance too.
function course(sign: number, run: number) {
  const reach = { long: 11, wide: 2.4 };
  for (let x = -16; x <= 16; x += 2) for (let z = -16; z <= 16; z += 2) {
    for (let i = 0; i < 12; i++) {
      const facing = i * Math.PI / 6;
      if (!laneClear([x, z], facing, reach)) continue;
      const { forward } = waysOf(facing);
      const corner = new Vec3(x, 0, z).addScaledVector(forward, run * 6.2 / 60);
      if (laneClear([corner.x, corner.z], facing + sign * Math.PI / 2, reach)) return { x, z, facing, forward };
    }
  }
  throw Error('no clear corner');
}

/** Read left minus right on the moving body's lateral axis, in both directions, on either support. */
export async function runCorners(lab: Lab, take: RunTake): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.showOn({ width: 960, height: 540, ratio: 1 });
  await lab.setup({ view: 'third', tune: take.tune, gear: 'twoHanded', weapon: 'Greataxe', wear: [] });
  const hero = lab.player, j = hero.model.joints!, ik = j.root.userData.legs as LegIK;
  for (const [gear, weapon] of [['twoHanded', 'Greataxe'], ['oneHanded', 'Sword']] as const) {
    lab.wield({ gear, weapon, wear: [] });
    const controls = new CleaveInputs(gear === 'twoHanded' ? weapon : 'Sheathed sword', false, true);
    const feet = [j.ankleL, j.ankleR].map(ankle => bootOf(ankle, j.root));
    const strides = take.sample ? [76] : [68, 76, 84, 92];
    for (const key of ['a', 'd']) for (const run of strides) {
      const sign = key === 'a' ? 1 : -1;
      const lane = course(sign, run), { forward } = lane;
      hero.place(new Vec3(lane.x, 0, lane.z), lane.facing);
      turnBy(lane.facing - Math.PI - cameraYaw());
      settleCamera(hero.pos);
      await lab.step(30);
      let ankle = Infinity, knee = Infinity, hip = Infinity, crossed = 0, slide = 0, air = 0, most = 0;
      let start = 0, end = 0, turn = 0, at = '', sliding = '', bank = 0, pitch = 0;
      const previous = feet.map(() => ({ points: [] as Vec3[], slip: 0, down: false }));
      const label = weapon + ' ' + key + run;
      const turns: Record<string, Turn[]> = {};
      const steps: string[] = [];
      for (let t = -run; t < 114; t++) {
        const before = hero.pos.clone();
        const keys = t < 0 ? ['w'] : t < 60 ? [key] : [];
        const input = { keys, aim: before.clone().addScaledVector(forward, 8), m0: false };
        await lab.step(1, () => input);
        if (!take.measure && run === 76 && t % 2 === 0) {
          controls.read(t + run, input, lab, false);
          moments.push(capture(lab, moments.length, controls, true, 0.88));
        }
        if (t < -1 || t >= 60) continue;
        const speed = hero.pos.distanceTo(before) * 60;
        if (t === -1) start = speed;
        if (t === 59) {
          end = speed;
          turn = hero.pos.clone().sub(before).normalize().dot(waysOf(lane.facing).left) * sign;
        }
        j.root.updateWorldMatrix(true, true);
        const { left } = waysOf(hero.facing);
        for (const name of ['thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const) {
          const q = j[name].quaternion;
          (turns[name] ??= []).push([q.x, q.y, q.z, q.w]);
        }
        const pelvis = j.hips.getWorldPosition(new Vec3());
        const trunk = j.neck.getWorldPosition(new Vec3()).sub(pelvis);
        bank = Math.max(bank, Math.atan2(Math.abs(trunk.dot(left)), trunk.y) * 180 / Math.PI);
        pitch = Math.max(pitch, Math.atan2(trunk.dot(waysOf(hero.facing).forward), trunk.y) * 180 / Math.PI);
        const spots = [j.ankleL, j.ankleR].map(a => a.getWorldPosition(new Vec3()).sub(pelvis).dot(left));
        const knees = j.kneeL.getWorldPosition(new Vec3()).sub(j.kneeR.getWorldPosition(new Vec3())).dot(left);
        const gap = spots[0] - spots[1];
        const phases = ik.contacts.map(f => f.state[0] + Math.round(10 * f.t)).join('/');
        const sample = `${t} ${phases} L ${cm(spots[0])} R ${cm(spots[1])} knees ${cm(knees)}`;
        const bends = [j.kneeL, j.kneeR].map(k => Math.round(k.rotation.x * 180 / Math.PI));
        steps.push(`${t} ${phases} ${bends.join('/')}`);
        if (take.trace && run === 76 && gear === 'twoHanded' && key === 'd' && t < 36) lines.push(sample);
        if (gap < ankle) at = sample;
        ankle = Math.min(ankle, gap);
        hip = Math.min(hip, spots[0], -spots[1]);
        knee = Math.min(knee, knees);
        if (gap < 0) crossed++;
        let down = false;
        for (const [i, foot] of [j.ankleL, j.ankleR].entries()) {
          const points = placed(feet[i], foot), was = previous[i];
          const sole = Math.min(...points.map(height));
          const contact = sole < 0.008;
          const moved = contact && was.down ? leastMoved(points, was.points, height) : 0;
          was.slip = contact && was.down ? was.slip + moved : 0;
          const support = ik.contacts[i];
          const note = `${i ? 'R' : 'L'}${t} ${support.state} ${support.t.toFixed(2)} sole ${cm(sole)} +${cm(moved)}`;
          if (take.trace && gear === 'twoHanded' && moved > 0.007) lines.push(label + ' ' + note);
          if (was.slip > slide) sliding = note;
          was.points = points;
          was.down = contact;
          slide = Math.max(slide, was.slip);
          down ||= contact;
        }
        air = down ? 0 : air + 1;
        most = Math.max(most, air);
      }
      lines.push(`${label} gap ${cm(ankle)} knees ${cm(knee)} inward ${cm(-hip)} crossed ${crossed} `
        + `slip ${cm(slide)} ${sliding} air ${most} lean ${bank.toFixed(1)} sideways `
        + `${pitch.toFixed(1)} forward, worst ${at}`);
      if (turn < 0.95 || start < 5.4 || end < 5.4) problems.push(`${label} missed turn ${turn} ${start} ${end}`);
      if (ankle < 0.02 || knee < 0) problems.push(label + ' crossed');
      if (bank > 12) problems.push(label + ' excessive bank');
      const snap = snapsIn(turns, 18)[0];
      if (snap) {
        problems.push(`${label} ${snap.joint} ${snap.by.toFixed(1)} deg at ${snap.frame}`);
        lines.push(`${label} knee bends ${steps.slice(Math.max(0, snap.frame - 4), snap.frame + 5).join(', ')}`);
      }
      if (slide > 0.03 || most > 12) problems.push(label + ' lost support');
    }
  }
  return { text: lines.join('\n'), moments, problems };
}
