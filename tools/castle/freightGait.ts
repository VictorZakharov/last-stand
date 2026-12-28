// Follow the soles actually drawn. Grounding the driver's root or the
// donkey's four IK targets says nothing about where a bent leg can reach.
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import type { Donkey } from '../../src/entities/models/donkey';
import { LEAD_LENGTH } from '../../src/world/castle/freightDriver';
import type { Body } from '../../src/world/castle/folk';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import { groundHeight } from '../../src/world/ground';

function peak() {
  let high = 0, time = 0;
  return {
    add(n: number, t: number) {
      if (n > high) {
        high = n;
        time = t;
      }
    },
    get value() { return high; },
    show(scale = 1000) { return (high * scale).toFixed(1) + ' at ' + time.toFixed(2); },
  };
}

function contacts() {
  const slip = peak(), sink = peak(), high = peak(), swing = peak();
  let lowest = Infinity, steps = 0, standing = 0;
  return {
    leg() {
      let down = false;
      const last = new Vec3();
      return (t: number, fresh: boolean, point: Vec3, height: number, fixed: boolean) => {
        lowest = Math.min(lowest, height);
        if (!fresh && fixed && down) {
          standing++;
          slip.add(Math.hypot(point.x - last.x, point.z - last.z), t);
        }
        if (!fresh && fixed && !down) steps++;
        if (!fresh) swing.add(point.distanceTo(last), t);
        down = fixed;
        last.copy(point);
      };
    },
    frame(t: number) {
      sink.add(-lowest, t);
      high.add(lowest, t);
      lowest = Infinity;
    },
    report(label: string, measured: string[], faults: string[]) {
      measured.push(label + ' ' + steps + ' steps, ' + standing + ' planted, slip ' + slip.show()
        + ', sink ' + sink.show() + ', high ' + high.show() + ', swing ' + swing.show() + ' mm');
      if (!(steps > 100 && standing > 500 && slip.value < 0.015 && sink.value < 0.01 && high.value < 0.01)) {
        faults.push(label + ' foot contact');
      }
    },
  };
}

/** From the boot welt, the foot of each horn cup and the fist on the lead. */
export function freightGait(driver: Body, donkey: Donkey, hz: number) {
  const boots = contacts(), hooves = contacts(), wrist = peak(), hand = peak(), speed = peak();
  const at = new Vec3(), last = new Vec3(), before = new Vec3();
  const spin = new Quat(), now = new Quat();
  const shoe = CASTLE_BOOT;
  const root = driver.root.parent!;
  const spans = root.children.filter(part => ['halter lead', 'lead end', 'drover grip'].includes(part.name));
  const stretch = peak(), curl = peak();
  const end = root.getObjectByName('lead end')!;
  let paid = Infinity, tail = 0, landings = 0;
  const feet = [driver.j.ankleL, driver.j.ankleR].map(ankle => ({ ankle, step: boots.leg() }));
  const legs = donkey.legs.map(({ bones, links }) => ({
    hoof: bones[3], step: hooves.leg(), y: links[4][0] - links[3][0], z: links[4][1] - links[3][1],
  }));
  const clearance = () => at.y - groundHeight(at.x, at.z);
  return {
    step(t: number, fresh: boolean) {
      driver.hands.L.vis.getWorldQuaternion(now);
      driver.hands.L.vis.getWorldPosition(at);
      if (!fresh) {
        wrist.add(spin.angleTo(now) * 180 / Math.PI, t);
        hand.add(at.distanceTo(last), t);
        speed.add(driver.root.position.distanceTo(before) * hz, t);
      }
      last.copy(at);
      spin.copy(now);
      before.copy(driver.root.position);
      for (const { ankle, step } of feet) {
        ankle.localToWorld(at.set(0, -shoe.sole, -shoe.heel));
        const heel = clearance();
        ankle.localToWorld(at.set(0, -shoe.sole, shoe.toe));
        const toe = clearance();
        ankle.localToWorld(at.set(0, -shoe.sole, 0.115));
        const ball = clearance();
        step(t, fresh, at, Math.min(heel, toe, ball), ball < 0.003);
      }
      boots.frame(t);
      for (const { hoof, y, z, step } of legs) {
        hoof.localToWorld(at.set(0, y + 0.006, z - 0.039));
        const heel = clearance();
        hoof.localToWorld(at.set(0, y, z + 0.067));
        const toe = clearance();
        hoof.localToWorld(at.set(0, y, z + 0.0095));
        const ball = clearance();
        step(t, fresh, at, Math.min(heel, toe, ball), ball < 0.003);
      }
      hooves.frame(t);
      // Each cylinder extends a millimetre at each end to cover the join.
      const reach = spans.reduce((n, part) => n + part.scale.y - 0.002, 0);
      stretch.add(Math.abs(reach - LEAD_LENGTH), t);
      paid = Math.min(paid, end.scale.y - 0.002);
      tail = Math.max(tail, end.scale.y - 0.002);
      for (const leg of donkey.legs) if (leg.step > 0.97) {
        landings++;
        curl.add(Math.abs(leg.pitch) * 180 / Math.PI, t);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Free end ' + paid.toFixed(3) + ' to ' + tail.toFixed(3) + ' m, stretch ' + stretch.show() + ' mm');
      measured.push(landings + ' landing samples, toe pitch ' + curl.show(1) + ' degrees');
      if (landings < 25 || curl.value > 20) faults.push('Hoof curled down on landing');
      if (!(spans.length === 10 && paid > 0.1 && tail > paid + 0.13 && stretch.value < 0.001)) {
        faults.push('Lead stretched');
      }
      boots.report('Drover', measured, faults);
      hooves.report('Donkey', measured, faults);
      measured.push('Fist ' + hand.show() + ' mm, ' + wrist.show(1) + ' degrees, pace ' + speed.show(1) + ' m/s');
      if (!(hand.value < 0.09 && wrist.value < 30 && speed.value < 2.2)) faults.push('Sudden pull on the lead');
    },
  };
}
