// Follow physical hands, even on the tick between casts with no trail.
import { time } from '../../../src/dev/index';
import { stand, type CleaveOptions } from './cleave';
import { CleaveInputs } from './cleaveInputs';
import { watchSwords } from './cleavePhysics';
import { capture } from './cleaveShowcase';
import { strikingParts } from './cleaveTurns';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi';

interface Sample { yaw: number; tips: Vec3[]; grips: Vec3[]; head: Vec3; body: Vec3 }

// Sample the approach to damage, independently of how fast the weapon
// moves later in recovery. A fast hand after a tap used to pass the test.
function impact(path: Sample[], at: number, dt: number) {
  const n = Math.round(0.05 / dt);
  const a = path[at - n], b = path[at], c = path[at + n];
  const speed = a.head.distanceTo(b.head) / (n * dt);
  // The stop can occupy the first 50 ms. Test for deceleration there
  // and an actual release in the following 50 ms.
  const out = b.head.distanceTo(c.head) / (n * dt);
  const released = c.head.distanceTo(path[at + 2 * n].head) / (n * dt);
  const turn = Math.abs(b.yaw - a.yaw) * 180 / Math.PI;
  const weight = b.body.distanceTo(path[at - 2 * n].body);
  const text = speed.toFixed(1) + ' m/s in, ' + out.toFixed(1) + ' m/s out, '
    + released.toFixed(1) + ' m/s release, ' + turn.toFixed(1) + '° turn, ' + Math.round(weight * 100) + ' cm transfer';
  return { text, fault: !(speed > 9 && weight > 0.08 && released > 1.5 && out < speed) };
}

function handoff(path: Sample[], at: number, dt: number) {
  const radius = Math.round(0.05 / dt);
  let turn = 0, peak = 0, slow = 0, longest = 0, fastest = 0, hand = 0;
  for (let i = at - radius; i <= at + radius; i++) {
    const prev = path[i - 1], now = path[i];
    const speeds = now.tips.map((p, h) => p.distanceTo(prev.tips[h]) / dt);
    const speed = Math.max(...speeds);
    if (speed > peak) { peak = speed; fastest = i; hand = speeds.indexOf(speed); }
    slow = speed < 1 ? slow + dt : 0;
    longest = Math.max(slow, longest);
    turn += Math.abs(now.yaw - prev.yaw) * 180 / Math.PI;
  }
  const text = turn.toFixed(1) + '° turn, ' + peak.toFixed(1) + ' m/s peak, ' + Math.round(longest * 1000) + ' ms still';
  // A spike in the blade can come from the wrist solve or an entire
  // arm moving. Report both on the same tick and include its neighbours.
  const detail = fastest ? path.slice(fastest - 1, fastest + 2).map((p, n) => {
    const prev = path[fastest - 2 + n];
    const speed = (a: Vec3, b: Vec3) => (a.distanceTo(b) / dt).toFixed(1);
    return speed(p.grips[hand], prev.grips[hand]) + '/' + speed(p.tips[hand], prev.tips[hand]);
  }).join(' ') : 'still';
  return { text: text + (hand ? ', left' : ', right') + ' peak at ' + fastest + 'f, grip/tip ' + detail,
    fault: !(turn > 6 && peak < 24 && longest < 0.034) };
}

export async function links(lab: Lab, options: CleaveOptions): Promise<Report> {
  const weapon = options.weapon ?? 'Sword', controls = new CleaveInputs(weapon);
  if (options.film) await lab.showOn({ width: 960, height: 540, ratio: 1 });
  const gear = weapon === 'Mace' ? options.styles.length === 1 ? options.styles[0] : 'oneHanded' : 'dual';
  if (gear !== 'oneHanded' && gear !== 'shield' && gear !== 'dual') throw new Error('choose oneHanded, shield or dual');
  const pair = gear === 'dual';
  const s = await stand(lab, gear, false, weapon, 0);
  const focus = s.start.clone().addScaledVector(s.forward, 0.52);
  focus.y = s.hero.obj.position.y + 0.86;
  const eye = focus.clone().addScaledVector(s.forward, 1.63)
    .addScaledVector(new Vec3(s.forward.z, 0, -s.forward.x), -3.9);
  eye.y += 2.45;
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const path: Sample[] = [], starts: number[] = [];
  const scale = time.scale, factor = options.quarter ? 4 : 1;
  const dt = window.__labClock.frame / (1000 * factor);
  const swords = pair && weapon === 'Sword' ? watchSwords(lab, factor) : undefined;
  try {
    time.scale = 1 / factor;
    let blades = lab.model.swung?.slice(), cast = s.hero.casting;
    for (let i = 0; i < (pair ? 108 : 96) * factor; i++) {
      const before = s.blows.length, m0 = before < (pair ? 5 : 3);
      swords?.sample();
      await s.step(s.ahead, m0);
      if (s.hero.casting && s.hero.casting !== cast) {
        cast = s.hero.casting;
        starts.push(i);
      }
      if (lab.model.swung?.length) blades = lab.model.swung.slice();
      const parts = strikingParts(lab, blades), tips = parts.map(p => p.tip);
      if (cast && (tips.length !== (pair ? 2 : 1) || parts[0].name !== weapon)) throw new Error('wrong loadout');
      const head = parts[0]?.hand.clone().lerp(parts[0].tip, 0.65 / 0.74) ?? new Vec3();
      const body = lab.joints.body.getWorldPosition(new Vec3()).sub(s.hero.obj.position);
      const front = new Vec3(0, 0, 1).transformDirection(lab.joints.chest.matrixWorld);
      path.push({ tips, grips: parts.map(p => p.hand), head, body, yaw: Math.atan2(front.x * s.forward.z - front.z * s.forward.x, front.dot(s.forward)) });
      if (options.film) {
        controls.read(i, { aim: s.ahead, m0 }, lab, before < s.blows.length);
        if (!(i % 2)) moments.push(capture(lab, eye, focus, i / 2, controls));
      }
    }
  } finally {
    time.scale = scale;
  }
  lines.push(gear + ' ' + weapon + ' ' + 1 / factor + 'x starts ' + starts.join('/') + ', contacts ' + s.blows.map(b => b.frame - 1).join('/'));
  swords?.report(lines, problems, options.canary);
  const count = pair ? 5 : 3;
  if (starts.length !== count || s.blows.length !== count) problems.push('expected ' + count + ' consecutive attacks');
  if (s.hips.length) problems.push(s.hips[0]);
  for (const at of pair ? starts.slice(1) : s.blows.map(b => b.frame - 1)) {
    if (!pair) {
      const hit = impact(path, at, dt);
      lines.push(at + 'f ' + hit.text);
      if (hit.fault) problems.push('weak blow at ' + at);
      if (options.canary) {
        const tap = path.slice();
        tap.fill(path[at], at - 3 * factor, at);
        if (!impact(tap, at, dt).fault) problems.push('missed tap');
        const stuck = path.slice();
        stuck.fill(path[at], at, at + 6 * factor + 1);
        if (!impact(stuck, at, dt).fault) problems.push('missed stuck rebound');
      }
      continue;
    }
    const link = handoff(path, at, dt);
    const line = at + 'f ' + link.text;
    lines.push(line);
    if (link.fault) problems.push(line);
    if (options.canary) {
      const stopped = path.slice();
      stopped.fill(path[at], at - 2 * factor, at + 2 * factor + 1);
      if (!handoff(stopped, at, dt).fault) problems.push('missed stopped handoff');
    }
  }
  return { text: lines.join('\n'), problems, moments };
}
