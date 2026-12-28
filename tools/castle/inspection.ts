// Follow the same sheet out of the merchant's belt, onto the receiving desk
// and back. Measure the end of each new stroke on the actual rendered mesh.
import { type Mesh, type Node, Quat, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { docket, handover, SESSIONS } from '../../src/world/castle/inspection';
import { writingGrip } from './quill';

/** Check two live transfers, two people and the clerk's complete return to the inkwell. */
export function inspection(group: Node, hz: number) {
  const tablet = group.getObjectByName('waybill')!;
  const writer = group.getObjectByName('supply clerk')!;
  const merchant = group.getObjectByName('provisions drover')!;
  const pen = group.getObjectByName('inspection quill')!;
  const grip = writingGrip(writer, pen);
  const people = [
    [merchant, 'R'],
    [writer, 'L'],
  ] as const;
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
        worst = Math.max(worst, Math.abs(pad.y - target), Math.abs(pad.x) - 0.108, Math.abs(pad.z) - 0.111);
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
  const turn = new Quat();
  function sample(t: number) {
    const continuous = Math.abs((t - previous) * hz - 1) < 0.001;
    previous = t;
    const pass = handover(t);
    if (pass.merchant === 1 && pass.clerk === 1) both++;
    if (!tablet.visible) missed++;
    for (const [i, holder] of holders.entries()) {
      const { hand, root } = holder;
      const amount = i ? pass.clerk : pass.merchant;
      hand.vis.getWorldQuaternion(turn);
      if (continuous && (amount || holder.holding)) {
        const step = turn.angleTo(holder.last) * 180 / Math.PI * hz / 30;
        if (step > snap) {
          snap = step;
          snapAt = root.name + '@' + t.toFixed(2);
        }
      }
      holder.last.copy(turn);
      holder.holding = amount > 0;
      if (amount < 1) continue;
      const off = holder.contact();
      if (off > gap) {
        gap = off;
        when = root.name + '@' + t.toFixed(2);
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
        bend = root.name + '@' + t.toFixed(2);
      }
    }
    const session = SESSIONS.find(s => t >= s.start && t <= s.end);
    if (session) {
      writer.userData.action = 'inspection';
      writer.userData.phase = t;
      grip.sample(t > session.start + 0.88 && t < session.end - 0.88);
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
    measured.push(`Bill ${complete.length} lines, ${written} strokes, nib ${worst.toFixed(5)} m ${where}`);
    if (!canary || both < 0.4 * hz || gap > 0.003 || wrist > 58 || snap > 30 || speed > 1.8 || missed) {
      faults.push('Unsupported waybill');
    }
    if (complete.length !== 7 || written < 20 * hz || worst > 0.009) faults.push('Incorrect waybill ink');
    grip.report(measured, faults);
  }
  return { sample, report };
}
