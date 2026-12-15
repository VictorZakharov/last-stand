// Follow a held combo through two reversals and a late change of aim.
import type { WeaponStyle } from '../../../src/types';
import { SWORD_CARRY } from '../../../src/data/sword';
import type { LegIK } from '../../../src/entities/models/ik';
import { STRIKES_WITH } from '../../../src/entities/models/weapons';
import { basesHeld, type Lab, type Pictured, type Report } from './lab';
import { clearLane, laneClear, waysOf } from './lanes';
import { bindKnown } from './cast';
import { shapesOf, solePoints } from './soles';
import { slipOf } from './feet';
import { groundHeight } from '../../../src/world/ground';
import { Vec3 } from './sceneApi';
import { isWeapon, leadOf } from './strike';
import type { CleaveOptions } from './cleave';

/** Keep both hands in their physical order. Measure the visible mesh's
 *  axes, including the mirror on the left, and remove the hero's travel. */
export function strikingParts(lab: Lab, blades = lab.model.swung ?? []) {
  return blades.map(({ from, to }) => {
    const grip = to.parent!;
    const mesh = grip.children.find(c => c.visible && isWeapon(c));
    if (!mesh) throw new Error('lab: Cleave trail on an empty grip');
    mesh.updateWorldMatrix(true, false);
    const tip = to.getWorldPosition(new Vec3()).sub(lab.player.obj.position);
    return {
      name: mesh.name, tip, hand: grip.getWorldPosition(new Vec3()).sub(lab.player.obj.position),
      point: from.getWorldPosition(new Vec3()).sub(lab.player.obj.position).lerp(tip, 0.7),
      axis: new Vec3(0, 1, 0).transformDirection(mesh.matrixWorld),
      edge: new Vec3(1, 0, 0).transformDirection(mesh.matrixWorld),
    };
  });
}
type Parts = ReturnType<typeof strikingParts>;

/** At contact the active head must actually sweep the foe's lane. A
 *  sideways slide of the whole assembly has no arc about the hand. */
export function checkContact(frames: Parts[], hit: number, hand: number, forward: Vec3) {
  const dt = window.__labClock.frame / 1000;
  let angle = 0, weight = 0, arc = 0, inLane = false;
  const name = frames[hit]?.[hand]?.name;
  if (!name) return { fault: true, text: 'missing striking hand' };
  const side = STRIKES_WITH[name];
  for (let i = hit - 3; i <= hit + 3; i++) {
    const a = frames[i - 1]?.[hand], b = frames[i]?.[hand];
    if (a?.name !== name || b?.name !== name) continue;
    const p = b.point;
    if (p.dot(forward) < 0.85 || Math.abs(p.x * forward.z - p.z * forward.x) > 0.64 || p.y < 0.35 || p.y > 2.35) continue;
    inLane = true;
    const v = p.clone().sub(a.point).divideScalar(dt);
    const lead = leadOf(v, b.axis, b.edge, side);
    const speed = v.clone().cross(b.axis).length();
    angle += speed * (lead ?? 0);
    weight += speed;
    arc = Math.max(arc, v.sub(b.hand.clone().sub(a.hand).divideScalar(dt)).length());
  }
  const error = angle / weight;
  const fault = !inLane || !side || !(weight > 4 && arc > 3 && error <= 30);
  const text = (hand ? 'L' : 'R') + name + (inLane ? ' ' + (side === 'round' ? 'round' : Math.round(error) + '°')
    + '/' + arc.toFixed(1) + 'm/s' : ' outside lane');
  return { fault, text };
}

interface Sample {
  pos: Vec3;
  hips: Vec3;
  hands: Vec3[];
  yaw: number;
  support: number;
  slip: number[];
  groundedSlip: number;
  sole?: string;
  walking: boolean;
  parts: Parts;
}

function transfer(path: Sample[], goal: Vec3, shoulder: number, cap = Infinity) {
  const restart = Math.min(3, 0.8 * cap);
  const dt = window.__labClock.frame / 1000;
  const dir = goal.clone().sub(path[0].pos).normalize();
  let turn = 0, launch = 0, plant = 0, peak = 0, drift = 0, count = 0, start = 0;
  let launched = 0, regained = 0;
  let angular = 0, acceleration = 0;
  let width = 0, reach = 0;
  const lateral = new Vec3(Math.cos(path[0].yaw), 0, -Math.sin(path[0].yaw));
  let entry: Vec3[] | undefined;
  let worst = 0, slippedAt = 0, grounded = 0;
  let slow = 0, stall = 0, snap = 0, idle = 0, pause = 0;
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1], now = path[i];
    const yaw = now.yaw - prev.yaw, step = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    turn += step;
    // Between 30° and 120° the torso passes over the plant. Measure
    // hand travel with root translation and yaw completely removed.
    if (shoulder && turn * shoulder <= 2.1) {
      width = Math.max(width, now.hips.clone().sub(path[0].pos).dot(lateral) * shoulder);
      if (turn * shoulder > 0.52) {
        entry ??= now.hands;
        for (let h = 0; h < entry.length; h++) reach = Math.max(reach, now.hands[h].distanceTo(entry[h]));
      }
    }
    snap = Math.max(snap, Math.abs(step));
    // The old fixed-rate spin stayed under the single-frame snap limit
    // but went from rest to full speed and back in one frame.
    const rate = step / dt;
    if (i > 1) acceleration = Math.max(acceleration, Math.abs(rate - angular) / dt);
    angular = rate;
    const v = now.pos.clone().sub(prev.pos).divideScalar(dt);
    const along = v.dot(dir);
    peak = Math.max(peak, along);
    if (!launched && along > 0.6) {
      launched = i;
      launch = turn;
      plant = Math.max(...path.slice(Math.max(0, i - 4), i + 1).map(p => p.support));
    }
    if (!regained && along >= restart) regained = i;
    grounded = Math.max(grounded, now.groundedSlip);
    if (v.length() > 1) for (const slip of now.slip) {
      drift += slip;
      count++;
      if (slip > worst) { worst = slip; slippedAt = i; }
    }
    slow = v.length() < 0.4 && Math.abs(step) < dt && i * dt > 0.1 ? slow + 1 : 0;
    stall = Math.max(stall, slow);
    // Only the walk between cuts carries at gait speed. The swing and
    // both halves of the pivot still need their full relative motion.
    const gait = now.walking && prev.walking && v.length() > 1 && Math.abs(rate) < 1 ? SWORD_CARRY.walk : 1;
    const moving = now.parts.some((part, h) => prev.parts[h] && part.tip.distanceTo(prev.parts[h].tip) > 0.85 * gait * dt);
    idle = !moving && i * dt > 0.1 ? idle + 1 : 0;
    if (idle > pause) { pause = idle; start = i - idle + 1; }
  }
  const distance = path[path.length - 1].pos.clone().sub(path[0].pos).dot(dir);
  const faults = [];
  if (shoulder && (turn * shoulder < 2.95 || launch * shoulder < 2.05)) faults.push('reversal');
  if (shoulder && (!regained || regained * dt > 0.65 || (regained - launched) * dt > 0.25)) faults.push('slow restart');
  if (snap > 0.32) faults.push('snap');
  if (acceleration > 180) faults.push('abrupt turn');
  if (shoulder && plant < 3) faults.push('push-off');
  if (shoulder && width < 0.08) faults.push('turn in place');
  if (shoulder && reach < 0.12) faults.push('rigid guard');
  if (count < 4 || drift > count * 0.012) faults.push('skate');
  if (grounded > 0.05) faults.push('sole jump');
  if (peak < restart || distance < (shoulder ? 5 : 1)) faults.push('travel');
  if (peak > cap + 0.02) faults.push('ran with Sword drawn');
  if (stall * dt >= 0.12) faults.push('body stall');
  if (pause * dt >= 0.12) faults.push('weapon stall');
  const degrees = (a: number) => Math.round(a * 180 / Math.PI);
  const text = degrees(turn) + '° push ' + degrees(launch) + '°/' + plant + 'f, ' + restart.toFixed(1) + 'm/s at +' + regained + 'f, ' + distance.toFixed(1)
    + 'm peak ' + peak.toFixed(1) + 'm/s, slip ' + (drift * 100 / count).toFixed(2) + 'cm/f, pauses ' + stall + '/' + pause + 'f at +' + start;
  const support = shoulder && plant < 3 ? ', support around launch (-6..+6) '
    + path.slice(Math.max(0, launched - 6), launched + 7).map(p => p.support).join('/') : '';
  const change = shoulder ? ', step/hand ' + (100 * width).toFixed(1) + '/' + (100 * reach).toFixed(1) + 'cm' + support : '';
  return { text: text + change + ', peak plant travel ' + (100 * worst).toFixed(1) + ' cm at +' + slippedAt
    + 'f, grounded ' + (100 * grounded).toFixed(1) + ' cm, peak turn acceleration ' + Math.round(acceleration) + ' rad/s²', faults };
}

/** Break one thing at a time in a copy of a measured reversal. Keep the
 *  exact path and damage frame for the flat and backwards cases. */
function challenge(path: Sample[], goal: Vec3, parts: Parts[], hit: number, hand: number, dir: Vec3) {
  const missed: string[] = [];
  const stuck = path.slice();
  stuck.fill(path[9], 10, 23);
  const caught = transfer(stuck, goal, 1).faults;
  for (const fault of ['body stall', 'weapon stall']) if (!caught.includes(fault)) missed.push(fault);
  if (!transfer(path, goal, -1).faults.includes('reversal')) missed.push('wrong shoulder');
  const rigid = path.map((p, i) => ({ ...p, yaw: path[0].yaw + Math.min(Math.PI, Math.max(0, i - 3) * 0.15) }));
  if (!transfer(rigid, goal, 1).faults.includes('abrupt turn')) missed.push('instant spin');
  const pinned = path.map(p => ({ ...p, hips: path[0].pos }));
  if (!transfer(pinned, goal, 1).faults.includes('turn in place')) missed.push('pinned turn');
  const fixed = path.map(p => ({ ...p, hands: path[0].hands }));
  if (!transfer(fixed, goal, 1).faults.includes('rigid guard')) missed.push('rigid guard');
  const skating = path.map(p => ({ ...p, slip: [0.04], support: 0 }));
  const jump = path.slice();
  jump[9] = { ...path[9], groundedSlip: 0.07 };
  if (!transfer(jump, goal, 1).faults.includes('sole jump')) missed.push('single slipping frame');
  const feet = transfer(skating, goal, 1).faults;
  if (!feet.includes('skate') || !feet.includes('push-off')) missed.push('sliding foot');
  const held = parts[hit][hand];
  if (!held) return [...missed, 'no active hand'];
  for (const fault of ['slide', 'flat', 'backwards']) {
    if (fault === 'flat' && STRIKES_WITH[held.name] === 'round') continue;
    if (fault === 'backwards' && STRIKES_WITH[held.name] !== 'bit') continue;
    const changed = parts.slice();
    for (let i = hit - 4; i <= hit + 3; i++) {
      const p = parts[i]?.[hand];
      if (!p) continue;
      const broken = { ...p };
      if (fault === 'slide') broken.hand = p.point.clone().sub(held.point).add(held.hand);
      if (fault === 'flat') broken.edge = p.edge.clone().cross(p.axis).normalize();
      if (fault === 'backwards') broken.edge = p.edge.clone().negate();
      changed[i] = parts[i].slice();
      changed[i][hand] = broken;
    }
    if (!checkContact(changed, hit, hand, dir).fault) missed.push(fault);
  }
  return missed;
}

async function route(lab: Lab, style: WeaponStyle, base: string, off: string | undefined, problems: string[],
  pictures: Pictured[] | undefined, canary: boolean) {
  await lab.setup({ gear: style, weapon: base, yaw: 0 });
  const hero = lab.player;
  if (off && off !== base) {
    hero.gear = { ...hero.gear, offWeapon: off };
    hero.fitToGear();
    lab.model.setGear?.(hero.gear);
  }
  const name = style + ' ' + base + (off ? '+' + off : '');
  const space = { long: 14, wide: 4 }, lane = clearLane([12, 15], 0, space);
  if (!laneClear(lane.at, lane.facing, space)) throw new Error('lab: no room for reversals');
  const { forward, left } = waysOf(lane.facing);
  const at = (z: number, x: number) => new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, z).addScaledVector(left, x);
  hero.place(at(7.3, -3), lane.facing);
  bindKnown('cleave');
  const marks = [at(12, -3), at(1.3, -3), at(9.6, 3), at(6.6, -1.7)];
  const foes = marks.map(p => lab.spawnFoe('dummy', p.clone()));
  await lab.until(() => foes.every(f => !f.spawning), 180, 'turn dummies never rose');
  await lab.step(12, () => ({ aim: marks[0] }));
  hero.stats.crit = 0;
  const damage = new Set<number>();
  foes.forEach((foe, i) => {
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => { damage.add(i); return take(amount, info); };
  });
  const legs = lab.model.root.userData.legs as LegIK;
  // The trail list can be empty between casts. The wrists are always
  // present, including during the release into the next windup.
  const wrists = off ? [lab.joints.handR, lab.joints.handL] : [lab.joints.handR];
  const ankles = [lab.joints.ankleL, lab.joints.ankleR], shapes = shapesOf(lab, legs, ankles);
  const feet = ankles.map((ankle, i) => ({ ankle, prev: solePoints(ankle, shapes[i]), down: false, support: 0,
    touching: false }));
  const trace: Sample[] = [], hits: number[] = [], hands: number[] = [];
  const order = [0, 1, 0, 0, 2, 3], forms = [0, 1, 3, 0, 1, 3];
  const keys: string[] = [];
  // Opposite shoulders on opposite headings use the same world-space step.
  if (Math.abs(left.x) > 0.38) keys.push(left.x > 0 ? 'd' : 'a');
  if (Math.abs(left.z) > 0.38) keys.push(left.z < 0 ? 'w' : 's');
  let fired = hero.casting, redirect = hero.casting, age = 0;
  // The long reversal crosses over six metres with the Sword drawn.
  // Budget the extra walking time. Still check for stalls on each tick.
  const cap = style === 'oneHanded' && base === 'Sword' ? hero.stats.moveSpeed * SWORD_CARRY.walk : Infinity;
  const extra = Math.ceil(6.5 * (1 - SWORD_CARRY.walk) / cap * 1000 / window.__labClock.frame);
  for (let frame = 0; frame < 900 + 2 * extra; frame++) {
    const n = hits.length, since = frame - hits[n - 1] - 1;
    if ((!n && frame > 180) || since > 180 + extra || (n === order.length && since >= 3)) break;
    const steer = (n === 1 || n === 2) && since >= 3 && since < 9;
    const aim = marks[n === 5 && age < 3 ? 0 : order[n] ?? 3];
    damage.clear();
    await lab.step(1, () => ({ aim, m0: n < order.length, keys: steer ? keys : [] }));
    const c = hero.casting;
    if (n === 5 && c && !c.fired) {
      if (!age) redirect = c;
      age++;
    }
    const slip: number[] = [];
    let groundedSlip = 0, sole: string | undefined;
    feet.forEach((foot, i) => {
      const now = solePoints(foot.ankle, shapes[i]), down = legs.feet[i].state === 'plant';
      const move = slipOf(now, foot.prev);
      if (down && foot.down) slip.push(move);
      // Keep the full plant-state measure. Also distinguish toe-off
      // (the rendered sole can already be 7 cm up) from actual sliding.
      const touching = down && now.some(p => p.y - groundHeight(p.x, p.z) < 0.02);
      if (touching && foot.touching && move > groundedSlip) {
        groundedSlip = move;
        if (move > 0.04) {
          // Distinguish a moving plant from the ankle losing reach or
          // the heel rolling over a stationary toe on the way out.
          const leg = legs.feet[i], { dropped, wanted } = legs.pelvisDrop;
          const hip = (i ? lab.joints.thighR : lab.joints.thighL).getWorldPosition(new Vec3());
          const cm = (n: number) => Math.round(n * 100);
          const to = (v: Vec3) => [v.x, v.y, v.z].map(cm).join('/');
          const pitch = Math.round(leg.pitch * 180 / Math.PI);
          const p = leg.P.clone().sub(hip), ankle = foot.ankle.getWorldPosition(new Vec3()).sub(hip);
          sole = (i ? 'R' : 'L') + ' ' + frame + 'f plant/ankle from hip ' + to(p) + ' / ' + to(ankle)
            + 'cm, pitch ' + pitch + '°, drop ' + cm(dropped) + '/' + cm(wanted) + 'cm'
            + (leg.dragged ? ' dragged' : '') + (leg.over ? ' over' : '');
        }
      }
      foot.touching = touching;
      foot.support = down && foot.down && move < 0.008 ? foot.support + 1 : 0;
      foot.prev = now;
      foot.down = down;
    });
    const parts = strikingParts(lab);
    trace.push({ parts, pos: hero.pos.clone(), hips: lab.joints.hips.getWorldPosition(new Vec3()),
      hands: wrists.map(wrist => lab.joints.root.worldToLocal(wrist.getWorldPosition(new Vec3()))),
      walking: !!hero.sword?.walking && !!c && c.t < (c.run ?? 0),
      yaw: hero.facing, support: Math.max(...feet.map(f => f.support)), slip, groundedSlip, sole });
    if (pictures && (n === 1 || n === 2) && [9, 16, 23].includes(since)) {
      pictures.push(lab.picture(name + ' pivot ' + n + ' +' + since, ['third', 'rightHigh'], [], { distance: 4 }));
    }
    if (pictures && n === 4 && since >= 33 && since <= 38) {
      pictures.push(lab.picture(name + ' side switch +' + (since + 1), ['rightHigh'], [], { distance: 3.5 }));
    }
    if (!c?.fired || c === fired) continue;
    // The lead edge can reach a second body after crossing the middle
    // of the swing. Keep aiming through that interval and grade the
    // actual damage frame. An empty pass must still fail.
    // A single Sword can also finish its draw during followThrough.
    // Advancing the pointer at fireAt changes targets before it lands.
    const delayed = off || (style === 'oneHanded' && base === 'Sword');
    if (delayed && !damage.has(order[n]) && c.t < c.fireAt + (c.dur - c.fireAt) * 0.42) continue;
    fired = c;
    if (c.form !== forms[n] || !damage.has(order[n]) || !c.motion || parts[0]?.name !== base || parts[1]?.name !== off
      || (n === 5 && (redirect !== c || age < 4))) {
      const hand = off && c.motion?.side === -1 ? 1 : 0;
      const edge = parts[hand];
      // A miss is reported at the end of the release, well after the
      // closest pass. Keep the tip's horizontal clearance and height
      // through the approach to explain short and high passes.
      const foe = foes[order[n]];
      const pass = trace.slice(-10).map(s => {
        const p = s.parts[hand]?.tip;
        if (!p) return '–';
        const d = Math.hypot(p.x + s.pos.x - foe.pos.x, p.z + s.pos.z - foe.pos.z) - foe.radius;
        return Math.round(100 * d) + '/' + Math.round(100 * p.y);
      });
      const gap = hero.pos.distanceTo(marks[order[n]]) - foes[order[n]].radius;
      const tip = edge?.tip.clone().add(hero.obj.position).distanceTo(marks[order[n]]);
      problems.push(name + ' hit ' + (n + 1) + ' form ' + c.form + ' recipients ' + [...damage].join('/')
        + ' redirect ' + age + 'f, gap ' + gap.toFixed(2) + 'm, tip to base ' + tip?.toFixed(2) + 'm, ' + c.motion?.cut
          + ' tip gap/height (cm) ' + pass.join(' '));
    }
    hands.push(off && c.motion?.side === -1 ? 1 : 0);
    hits.push(frame);
    if (pictures) pictures.push(lab.picture(name + ' hit ' + (n + 1), ['third', 'rightHigh'], [], { distance: 4 }));
  }
  if (hits.length !== order.length) problems.push(name + ' ended at ' + hits.length);
  if (off && (!hands.includes(0) || !hands.includes(1))) problems.push(name + ' never changed hands');
  const lines = [name], parts = trace.map(p => p.parts);
  for (const [n, hit] of hits.entries()) {
    const goal = marks[order[n]], dir = goal.clone().sub(trace[hit].pos).normalize();
    const contact = checkContact(parts, hit, hands[n], dir);
    const label = name + ' hit ' + (n + 1);
    if (contact.fault) problems.push(label + ' ' + contact.text);
    // Count only motion preceding damage, relative to the hero. A pivot
    // or a late recovery through the lane can otherwise mask a tap.
    const local = (frame: number) => {
      const f = trace[frame], p = f.parts[hands[n]];
      if (!p) return;
      const axis = new Vec3(0, 1, 0);
      return { head: p.point.clone().applyAxisAngle(axis, -f.yaw),
        arm: p.point.clone().sub(p.hand).applyAxisAngle(axis, -f.yaw) };
    };
    const end = local(hit);
    let span = 0, arc = 0, recent = 0;
    for (let i = hit - 1; end && i >= 0 && (hit - i) * window.__labClock.frame <= 175; i--) {
      const prior = local(i);
      if (!prior) break;
      const distance = prior.head.distanceTo(end.head);
      span = Math.max(span, distance);
      arc = Math.max(arc, prior.arm.distanceTo(end.arm));
      if ((hit - i) * window.__labClock.frame <= 65) recent = Math.max(recent, distance);
    }
    let line = '  ' + (n + 1) + ' ' + contact.text + ' head/grip arc/finish '
      + [span, arc, recent].map(d => d.toFixed(2)).join('/') + ' m';
    if (n < 2) {
      const incoming = trace[hit].pos.clone().sub(trace[hit - 4].pos).dot(dir) * 250 / window.__labClock.frame;
      if (!(incoming > 0.5)) problems.push(label + ' stationary before reversal');
      line += ' in ' + incoming.toFixed(1) + 'm/s';
    }
    if (n && n !== 3) {
      const path = trace.slice(hits[n - 1], hit + 1), shoulder = n === 1 ? 1 : n === 2 ? -1 : 0;
      const turn = transfer(path, goal, shoulder, cap);
      line += ' ' + turn.text;
      if (turn.faults.length) {
        const detail = path.flatMap(f => f.sole ? [f.sole] : []);
        problems.push([label + ' ' + turn.faults.join('/') + ' ' + turn.text, ...detail].join(', '));
      }
      if (canary && n === 1) {
        for (const missed of challenge(path, goal, parts, hit, hands[n], dir)) problems.push(name + ' missed ' + missed);
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export async function measureTurns(lab: Lab, options: CleaveOptions): Promise<Report> {
  const problems: string[] = [], moments: Pictured[] = [], lines: string[] = [];
  for (const style of options.styles) {
    if (style !== 'shield' && style !== 'oneHanded' && style !== 'dual' && style !== 'twoHanded') continue;
    const bases = basesHeld(lab.player.cls, style);
    for (const base of bases) {
      if (options.weapon && options.weapon !== base) continue;
      for (const off of style === 'dual' ? bases : [undefined]) {
        lines.push(await route(lab, style, base, off, problems, options.pictures ? moments : undefined, options.canary));
      }
    }
  }
  if (!lines.length) throw new Error('lab: no matching Cleave loadout');
  return { text: lines.join('\n'), problems, moments };
}
