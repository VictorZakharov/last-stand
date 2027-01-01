// Interrupt a release while the feet are still braking, with the same key and the opposite key.
// Observe the drawn boots independently of the gait's support flags. A boot can be up while the
// underlying gait is already idle, or remain on the ground while an old plan fades out.
import { cameraYaw, settleCamera, turnBy } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import type { LegIK } from '../../../src/entities/models/ik';
import { bootOf, leastMoved, placed } from './bootSlip';
import { CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import type { RunTake } from './runShowcase';
import { Vec3 } from './sceneApi';
import { runGear, runKit } from './runGear';
import { jerksIn, snapsIn, type Turn, type Worst } from './strideJudge';

interface Pattern {
  name: string;
  first: string;
  other?: string;
  run: number;
  on: number;
  gap: number;
  count: number;
  hold?: number;
}
const patterns: Pattern[] = [
  { name: 'run then tap', first: 'w', run: 78, on: 10, gap: 10, count: 5 },
  { name: 'tap from rest', first: 'd', run: 0, on: 7, gap: 8, count: 7 },
  { name: 'short taps', first: 'w', run: 0, on: 5, gap: 7, count: 10 },
  { name: 'long taps', first: 'd', run: 0, on: 18, gap: 12, count: 4 },
  { name: 'alternating', first: 'd', other: 'a', run: 0, on: 12, gap: 6, count: 6 },
  { name: 'reversing', first: 'w', other: 's', run: 0, on: 15, gap: 0, count: 7 },
  { name: 'run then reverse', first: 'd', other: 'a', run: 76, on: 15, gap: 15, count: 4 },
  { name: 'resume running', first: 'w', run: 0, on: 9, gap: 8, count: 4, hold: 63 },
];
const equipment = [
  ['twoHanded', 'Greataxe'], ['shield', 'Mace'], ['bare', undefined], ['oneHanded', 'Sword'],
] as const;
const legs = ['thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'] as const;
const upper = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'shoulderR', 'elbowR'] as const;
const fmt = (n: number) => n.toFixed(1);
const where = (part?: Worst) => part ? `${part.joint} ${fmt(part.by)}°@${part.frame}` : '-';
const height = (p: Vec3) => p.y - groundHeight(p.x, p.z);

class Peak {
  amount = 0;
  at = 0;
  read(n: number, i: number) {
    if (n > this.amount) {
      this.amount = n;
      this.at = i;
    }
  }
  text() { return `${fmt(this.amount)}@${this.at}`; }
}

/** Drive real input through a complete burst, including the last held run and return to idle. */
export async function runTaps(lab: Lab, take: RunTake): Promise<Report> {
  await lab.showOn({ width: 960, height: 540, ratio: 1 });
  const kit = runKit(lab);
  await lab.setup({ view: 'third', tune: take.tune, ...kit, wear: [] });
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const hero = lab.player;
  const lane = clearLane([-14, 14], 0, { long: 19, wide: 6 });
  const { forward } = waysOf(lane.facing);
  for (const [gear, weapon] of hero.cls.id === 'warrior' ? equipment : runGear(lab)) {
    if (take.trace && !take.sample && weapon !== kit.weapon) break;
    lab.wield({ gear, weapon, wear: [] });
    if (hero.gear.weapon !== (weapon ?? null) || hero.gear.shield !== (gear === 'shield')) throw Error('wrong gear');
    const j = hero.model.joints!;
    const ik = j.root.userData.legs as LegIK;
    const boots = [j.ankleL, j.ankleR].map(ankle => bootOf(ankle, j.root));
    for (const pattern of patterns) {
      if (take.sample && !pattern.hold) continue;
      const { first, other, run, on, gap, count } = pattern;
      const title = `${weapon ?? 'Bare'} ${pattern.name}`;
      hero.place(new Vec3(lane.at[0], 0, lane.at[1]), lane.facing);
      turnBy(lane.facing - Math.PI - cameraYaw() + (first === 'd' ? Math.PI / 2 : 0));
      settleCamera(hero.pos);
      const controls = new CleaveInputs(weapon === 'Sword' ? 'Sheathed sword' : weapon ?? 'Bare hands', false, true);
      const turns: Record<string, Turn[]> = {};
      const course: string[] = [];
      let last = new Vec3(), delta = new Vec3(), air = 0, speed = 0, travel = 0, changes = 0;
      const up = new Peak(), slide = new Peak(), recoil = new Peak(), bounce = new Peak(), back = new Peak();
      const behind = new Peak();
      let standing = 0, low = 0, samples = 0, bend = 0;
      const feet = boots.map(() => ({ was: [] as Vec3[], down: false, slip: 0 }));
      const period = on + gap;
      const end = period * count + (pattern.hold ?? 0);
      let previous = '', caughtSlide = false;
      for (let i = -run - 25; i < end + 85; i++) {
        const alternate = (Math.floor(i / period) + (run ? 1 : 0)) % 2;
        const pulse = i % period < gap ? '' : other && alternate ? other : first;
        const key = i < -run || i >= end ? '' : i < 0 || i >= period * count ? first : pulse;
        const input = { keys: key ? [key] : [], m0: false, aim: hero.pos.clone().addScaledVector(forward, 8) };
        const before = hero.pos.clone();
        await lab.step(1, () => input);
        if (i === -run - 1) standing = j.hips.getWorldPosition(new Vec3()).y - hero.pos.y;
        if (i < -2) continue;
        speed = hero.pos.distanceTo(before) * 60;
        if (i >= 0 && i < end) {
          travel += speed / 60;
          if (key && previous !== key) changes++;
        }
        previous = key;
        j.root.updateWorldMatrix(true, true);
        const neck = j.neck.getWorldPosition(new Vec3());
        const hips = j.hips.getWorldPosition(new Vec3());
        const trunk = neck.clone().sub(hips);
        const relative = neck.sub(hero.pos);
        const motion = relative.clone().sub(last);
        const facing = waysOf(hero.facing).forward;
        if (i >= 0) {
          back.read(-Math.atan2(trunk.dot(facing), trunk.y) * 180 / Math.PI, i);
          // A spine bent forward can mask a whole body tipping back from the ankles.
          if (!other) behind.read(-relative.dot(facing) * 100, i);
          if (!other && i >= 24 && i < period * count && speed < 2) {
            low += (standing - hips.y + hero.pos.y) * 100;
            bend += Math.min(j.kneeL.rotation.x, j.kneeR.rotation.x) * 180 / Math.PI;
            samples++;
          }
          recoil.read(motion.clone().sub(delta).length() * 100, i);
          bounce.read(Math.abs(motion.y) * 100, i);
        }
        delta = motion;
        last = relative;
        for (const part of [...legs, ...upper]) {
          const q = j[part].quaternion;
          (turns[part] ??= []).push([q.x, q.y, q.z, q.w]);
        }
        let planted = false;
        const trace: string[] = [];
        for (const [side, ankle] of [j.ankleL, j.ankleR].entries()) {
          const foot = feet[side], at = placed(boots[side], ankle);
          const sole = Math.min(...at.map(height));
          const down = sole <= 0.008;
          if (down && foot.down && !caughtSlide) {
            const shifted = at.map(p => p.clone().add(new Vec3(0.06, 0, 0)));
            caughtSlide = leastMoved(shifted, at, height) > 0.03;
          }
          const footfall = ik.contacts[side];
          const knee = side ? j.kneeR : j.kneeL;
          trace.push(`${footfall.state[0]}${Math.round(footfall.t * 10)} `
            + `${Math.round(knee.rotation.x * 180 / Math.PI)}° ${fmt(sole * 100)}`);
          if (take.trace && weapon === kit.weapon && i >= 0 && !side) {
            const support = ik.contacts[side];
            const point = ankle.getWorldPosition(new Vec3());
            const distance = foot.was.length ? leastMoved(at, foot.was, height) : 0;
            const cm = (n: number) => fmt(n * 100);
            lines.push(`${i} ${key || '-'} ${fmt(speed)} ${support.state} ${fmt(support.t)} `
              + `heel ${cm(point.y)} sole ${cm(sole)} err ${cm(point.distanceTo(support.pos))} `
              + `slip ${cm(distance)} hip ${cm(hips.y)}`);
          }
          planted ||= down;
          foot.slip = down && foot.down ? foot.slip + leastMoved(at, foot.was, height) : 0;
          slide.read(foot.slip * 100, i);
          foot.down = down;
          foot.was = at;
        }
        air = planted ? 0 : air + 1;
        const data = j.root.userData;
        const stride = data.brakingForObstacle ? 'braking' : data.onStairs ? 'stairs' : 'clear';
        course.push(`${i} ${key || '-'} ${fmt(speed)} ${stride} to ${fmt(data.headed?.length() ?? 0)} `
          + `hip ${fmt(hips.y * 100)} ${trace.join(' / ')}`);
        up.read(air, i);
        if (!take.measure && weapon === kit.weapon && i % 2 === 0) {
          controls.read(i + 2, input, lab, false);
          moments.push(capture(lab, moments.length, controls, true, 0.87));
        }
      }
      const lower = Object.fromEntries(legs.map(key => [key, turns[key]]));
      const top = Object.fromEntries(upper.map(key => [key, turns[key]]));
      const pop = snapsIn(lower, 18)[0], joint = jerksIn(top)[0];
      if (pop) lines.push(...course.slice(Math.max(0, pop.frame - 2), pop.frame + 3));
      if (slide.amount > 3) lines.push(...course.slice(Math.max(0, slide.at - 4), slide.at + 6));
      if (up.amount > 12) lines.push(...course.slice(Math.max(0, up.at - up.amount), up.at + 4));
      if (recoil.amount > 4) lines.push(...course.slice(Math.max(0, recoil.at - 4), recoil.at + 6));
      lines.push(`${title} ${fmt(travel)}m: neck jerk ${recoil.text()} cm, rise ${bounce.text()} cm, `
        + `back ${back.text()}°, behind ${behind.text()} cm, `
        + (samples ? `lower ${fmt(low / samples)} cm, knee ${fmt(bend / samples)}°, ` : '')
        + `air ${up.text()}, slip ${slide.text()} cm, leg ${where(pop)}, upper ${where(joint)}`);
      const check = (fault: boolean, why: string) => { if (fault) problems.push(`${title}: ${why}`); };
      check(changes !== count || travel < 0.15 || speed > 0.1, 'missed input, motion or idle');
      check(!caughtSlide, 'missed a planted 6 cm slide');
      check(back.amount > 0, 'backward trunk pitch');
      check(behind.amount > 0, 'neck behind the root');
      check(!other && !run && on < 10 && samples < 20, 'missed walking taps');
      check(samples >= 20 && (low / samples > 3 || bend / samples > 36), 'held a crouch between steps');
      check(recoil.amount > 4, 'body jerk');
      check(up.amount > 12, 'both feet up');
      check(slide.amount > 3, 'boot slide');
      check(Boolean(pop), 'leg pop');
      check(joint.by > 4, 'upper body pop');
    }
  }
  return { text: lines.join('\n'), moments, problems };
}
