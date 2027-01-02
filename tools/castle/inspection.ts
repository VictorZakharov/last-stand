// Follow the same sheet out of the merchant's belt, onto the receiving desk
// and back. Measure the end of each new stroke on the actual rendered mesh.
import { type Mesh, type Node, Quat, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { docket, handover, SESSIONS, SHOW_BILL } from '../../src/world/castle/inspection';
import { steadyBoard } from '../../src/world/castle/inspectionBoard';
import { writingGrip } from './quill';

/** Compare all finger joints and pads, including the two sets of fingers
 * hidden by the sheet. Include the heel of each approaching palm. */
export function boardClearance(bodies: readonly (readonly [Body, 'L' | 'R'])[]) {
  const hands = bodies.map(([body, side]) => {
    const hand = body.hands[side];
    const scale = hand.vis.scale.x * body.j.root.scale.x;
    const sites = [hand.thumb, ...hand.f].flatMap(d =>
      [...d.j, d.j[2]].map((joint, i) => ({ joint, r: d.r * scale, y: i === 3 ? -d.len[2] : 0, at: new Vec3() })));
    sites.push({ joint: hand.vis, r: 0.034 * scale, y: -0.047, at: new Vec3() });
    return sites;
  });
  return (amounts: number[]) => {
    let gap = Infinity, pair = '';
    for (let i = 0; i < hands.length; i++) {
      if (!amounts[i]) continue;
      for (const a of hands[i]) {
        a.joint.localToWorld(a.at.set(0, a.y, 0));
        for (let j = 0; j < i; j++) {
          if (!amounts[j]) continue;
          for (const b of hands[j]) {
            const d = a.at.distanceTo(b.at) - a.r - b.r;
            if (d < gap) {
              gap = d;
              pair = j + '/' + i;
            }
          }
        }
      }
    }
    return { gap, pair };
  };
}

/** Check two live transfers, two people and the clerk's complete return to the inkwell. */
export function inspection(group: Node, hz: number) {
  const tablet = group.getObjectByName('waybill')!;
  const writer = group.getObjectByName('supply clerk')!;
  const merchant = group.getObjectByName('provisions drover')!;
  const pen = group.getObjectByName('inspection quill')!;
  const grip = writingGrip(writer, pen);
  const people = [
    [merchant, 'R'],
    [merchant, 'L'],
    [writer, 'L'],
    [writer, 'R'],
  ] as const;
  const clearance = boardClearance(people.map(([root, side]) => [root.userData.motionRig, side]));
  const holders = people.map(([root, side]) => {
    const body: Body = root.userData.motionRig;
    const hand = body.hands[side];
    const elbow = side === 'L' ? body.j.elbowL : body.j.elbowR;
    const wrist = hand.vis.parent!;
    const digits = [hand.thumb, ...hand.f];
    const pad = new Vec3();
    function contact() {
      let worst = 0;
      for (const digit of digits) {
        digit.j[2].localToWorld(pad.set(0, -digit.len[2], 0));
        tablet.worldToLocal(pad);
        const r = digit.r * hand.vis.scale.x * root.scale.x;
        const target = digit === hand.thumb ? 0.019 + r : -r;
        worst = Math.max(worst, Math.abs(pad.y - target), Math.abs(pad.x) - 0.108, Math.abs(pad.z) - 0.15);
      }
      return worst;
    }
    return { root, hand, elbow, wrist, contact, last: new Quat(), holding: false };
  });
  const entries = docket(8).map(text => {
    const ink = tablet.getObjectByName('receipt ' + text) as Mesh;
    return { ink, count: 0 };
  });
  const point = new Vec3(), at = new Vec3(), tip = new Vec3(), prior = new Vec3();
  const stroke = new Vec3();
  const last = new Vec3();
  let gap = 0, when = '', both = 0, wrist = 0, bend = '';
  let written = 0, worst = 0, where = '', speed = 0, fast = '', missed = 0;
  let previous = -1;
  let canary = false;
  let snap = 0, snapAt = '';
  let clear = Infinity, close = '';
  let touch = 0, reason = 0;
  let pushing = 0, stud = 0, shown = 0, read = 0, alignment = 1;
  const turn = new Quat();
  function sample(t: number) {
    const continuous = Math.abs((t - previous) * hz - 1) < 0.001;
    previous = t;
    const pass = handover(t);
    const amounts = [pass.merchant, pass.merchant * steadyBoard(t), pass.clerk, pass.clerk];
    if (amounts.every(value => value === 1)) both++;
    if (pass.merchant || pass.clerk) {
      const { gap, pair } = clearance(amounts);
      if (gap < clear) {
        clear = gap;
        close = pair + '@' + t.toFixed(2);
      }
    }
    if (!tablet.visible) missed++;
    for (const [i, holder] of holders.entries()) {
      const { hand, root } = holder;
      const amount = amounts[i];
      hand.vis.getWorldQuaternion(turn);
      const pointing = i === 3 && t > SHOW_BILL.start && t < SHOW_BILL.end;
      if (continuous && (amount || pointing || holder.holding)) {
        const step = turn.angleTo(holder.last) * 180 / Math.PI * hz / 30;
        if (step > snap) {
          snap = step;
          snapAt = root.name + people[i][1] + '@' + t.toFixed(2);
        }
      }
      holder.last.copy(turn);
      holder.holding = amount > 0 || pointing;
      if (amount < 1) continue;
      const off = holder.contact();
      if (off > gap) {
        gap = off;
        when = root.name + people[i][1] + '@' + t.toFixed(2);
      }
      if (!canary) {
        const away = at.set(0, 0.04, 0).applyQuaternion(tablet.quaternion);
        tablet.position.add(away);
        canary = holder.contact() > 0.035;
        tablet.position.sub(away);
      }
      holder.wrist.getWorldPosition(point).sub(holder.elbow.getWorldPosition(at));
      const angle = point.angleTo(at.set(0, -1, 0).transformDirection(hand.vis.matrixWorld)) * 180 / Math.PI;
      if (angle > wrist) {
        wrist = angle;
        bend = root.name + people[i][1] + '@' + t.toFixed(2);
      }
    }
    const session = SESSIONS.find(s => t >= s.start && t <= s.end);
    if (session) {
      writer.userData.action = 'inspection';
      writer.userData.phase = t;
      grip.sample(t > session.start + 0.88 && t < session.end - 0.88);
    }
    if (t >= SHOW_BILL.point && t <= SHOW_BILL.lift) {
      // Run 8 carries the refused basket. Check the pad against the
      // rendered red lettering, independently of the pointing target.
      const { ink } = entries[6];
      const { hand } = holders[3];
      const index = hand.f[0];
      index.j[2].localToWorld(point.set(0, -index.len[2], 0));
      point.y -= index.r * hand.vis.scale.x * writer.scale.x;
      ink.worldToLocal(point);
      let nearest = Infinity;
      const positions = ink.geometry.attributes.position;
      const count = Math.min(ink.geometry.drawRange.count, positions.count);
      for (let i = 0; i < count; i++) {
        at.fromBufferAttribute(positions, i);
        nearest = Math.min(nearest, at.distanceTo(point));
      }
      if (ink.visible) touch++;
      reason = Math.max(reason, nearest);
    }
    if (t >= SHOW_BILL.turn && t <= SHOW_BILL.stop) {
      const { hand } = holders[3];
      const index = hand.f[0];
      index.j[2].localToWorld(point.set(0, -index.len[2], 0));
      point.y -= index.r * hand.vis.scale.x * writer.scale.x;
      entries[6].ink.parent!.worldToLocal(point);
      stud = Math.max(stud, point.distanceTo(at.set(0.129, 0.022, 0)));
      pushing++;
    }
    if (t >= 305 && t <= 313.2) {
      // Read the writing itself, not the grip frame. A tilted board can
      // face the reader with every letter on it upside down.
      const { ink } = entries[6];
      ink.updateWorldMatrix(true, false);
      merchant.getWorldPosition(point).sub(tablet.getWorldPosition(at));
      point.y = 0;
      const down = at.set(0, 0, 1).transformDirection(ink.matrixWorld);
      alignment = Math.min(alignment, down.dot(point.normalize()));
      if (ink.visible && t < 307) shown++;
      if (ink.visible && t >= 311.9 && amounts[1] === 1) read++;
    }
    tablet.getWorldPosition(point);
    if (continuous && point.distanceTo(last) * hz > speed) {
      speed = point.distanceTo(last) * hz;
      fast = t.toFixed(2);
    }
    last.copy(point);
    pen.localToWorld(tip.set(0, 0.16, 0));
    for (const entry of entries) {
      const { ink } = entry;
      const { count } = ink.geometry.drawRange;
      if (count > entry.count && continuous) {
        written++;
        if (!ink.visible || !session) missed++;
        const attr = ink.geometry.attributes.position;
        at.fromBufferAttribute(attr, count - 5).lerp(point.fromBufferAttribute(attr, count - 4), 0.5);
        ink.localToWorld(at).sub(prior);
        stroke.subVectors(tip, prior);
        const along = at.dot(stroke) / (stroke.lengthSq() || 1);
        const error = at.addScaledVector(stroke, -Math.max(0, Math.min(1, along))).length();
        if (error > worst) {
          worst = error;
          where = ink.name + '@' + t.toFixed(2);
        }
      }
      entry.count = count;
    }
    prior.copy(tip);
  }
  function report(measured: string[], faults: string[]) {
    const complete = entries.filter(({ ink }) => ink.visible &&
      ink.geometry.attributes.position.count === ink.geometry.drawRange.count);
    measured.push(`Bill ${both} shared, gap ${gap.toFixed(5)} m ${when}, wrist ${wrist.toFixed(1)}° ${bend}`);
    measured.push(`Bill speed ${speed.toFixed(3)} m/s at ${fast}, missing ${missed}, canary ${canary}`);
    measured.push(`Bill hand turn ${snap.toFixed(1)}° per 30Hz frame ${snapAt}`);
    measured.push(`Bill four hands, clearance ${clear.toFixed(4)} m ${close}`);
    measured.push(`Bill refusal ${touch} frames, index to red ink ${reason.toFixed(4)} m`);
    if (touch < 0.25 * hz || reason > 0.004) faults.push('Missed refusal note');
    measured.push(`Bill swivel ${pushing} frames, stud gap ${stud.toFixed(4)} m, alignment ${alignment.toFixed(3)}`);
    if (pushing < 1.2 * hz || stud > 0.003 || alignment < 0.8 || shown < 1.9 * hz || read < 1.2 * hz) {
      faults.push('Unturned receipt');
    }
    measured.push(`Bill ${complete.length} lines, ${written} strokes, nib ${worst.toFixed(5)} m ${where}`);
    if (!canary || both < 0.4 * hz || gap > 0.003 || clear < 0.003 ||
        wrist > 45 || snap > 30 || speed > 1.8 || missed) {
      faults.push('Unsupported waybill');
    }
    if (complete.length !== 7 || written < 20 * hz || worst > 0.009) faults.push('Incorrect waybill ink');
    grip.report(measured, faults);
  }
  return { sample, report };
}
