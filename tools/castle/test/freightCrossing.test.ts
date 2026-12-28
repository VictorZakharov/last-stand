import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alongLine, type Spot } from '../../../src/data/castlePlan.ts';
import { BayQueue } from '../../../src/world/castle/bayQueue.ts';
import { reserved, WaterCrossing } from '../../../src/world/castle/freightCrossing.ts';
import { droverAt, freightAt } from '../../../src/world/castle/freightRoute.ts';

const crossing: Spot[] = [[-24.1, -9.4], [-23.35, -9.4], [-22.3, -14.6], [-26.7, -21.8]];
const shoulder = 0.87; // yoke hook, pail and room for it to swing

function gap(t: number) {
  const p = freightAt(t), driver = droverAt(t, p);
  const free = (x: number, z: number, r: number) => alongLine(crossing, x, z).off - r - shoulder;
  let closest = Math.min(free(driver.x, driver.z, 0.29), free(p.x, p.z, 0.4));
  for (const [along, radius] of [[-0.67, 0.5], [0, 0.71], [0.67, 0.5], [2.3, 0.34]]) {
    closest = Math.min(closest, free(p.ax + along * Math.sin(p.yaw), p.az + along * Math.cos(p.yaw), radius));
  }
  return closest;
}

test('a carrier stopped on the shared ramp holds the next train inside the main gate', () => {
  const lane = new WaterCrossing(), queue = new BayQueue();
  lane.observe(-14, 2.4, true, true);
  const yard = (time: number) => queue.sample(time, false, false, lane.brake);
  let at = 0;
  for (let i = 0; i < 270; i++) at = yard(i / 30);
  assert.equal(at, 1);
  assert.ok(freightAt(at).z > 12);
  lane.observe(-24.1, -9.4, false);
  assert.ok(yard(9) > 1);
});

test('the stop lines and all unreserved road leave the entire water trip clear', () => {
  let near = Infinity, when = 0, conflict = Infinity;
  for (let i = 0; i <= 402 * 20; i++) {
    const t = i / 20, clear = gap(t);
    if (t > 26 && t < 46 || t > 344 && t < 374) {
      conflict = Math.min(conflict, clear);
      continue;
    }
    if (clear < near) {
      near = clear;
      when = t;
    }
  }
  assert.ok(conflict < -0.2, 'the old crossing must reach the bed');
  assert.ok(near > 0.04, 'water trip clearance ' + near + ' m at ' + when);
});

test('a carrier blocked by the visitor gets across first, then the train resumes gently', () => {
  for (const hz of [15, 24, 30, 60]) for (const stop of [26, 344]) {
    const queue = new BayQueue(), lane = new WaterCrossing();
    const mark = stop === 26 ? crossing[2] : [-24.18, -17.68];
    const start = stop - 4;
    let last = queue.sample(start, false, false, lane.brake), pace = 1, held = 0;
    for (let i = 1; i < 18 * hz; i++) {
      const t = i / hz, occupied = t < 12;
      lane.observe(mark[0], mark[1], occupied);
      const next = queue.sample(start + t, false, false, lane.brake);
      const speed = (next - last) * hz;
      assert.ok(speed >= -1e-6 && speed <= 1 + 1e-6, 'no rewind or catch-up sprint');
      assert.ok(Math.abs(speed - pace) <= 2.2 / hz, 'abrupt change of pace ' + speed + ' after ' + pace);
      if (occupied && t > 6) {
        assert.ok(Math.abs(next - stop) < 1e-5 && speed < 1e-6);
        assert.ok(reserved(next, true) && reserved(next, false));
        held++;
      }
      last = next;
      pace = speed;
    }
    assert.ok(held > 5 * hz && last > stop + 5);
    assert.ok(!reserved(stop + 31, true) && !reserved(stop + 31, false));
  }
});

test('a long frame cannot take the train straight through a stalled carrier', () => {
  for (const stop of [26, 344]) {
    const queue = new BayQueue(), lane = new WaterCrossing();
    lane.observe(-22.3, -14.6, true);
    const step = (t: number) => queue.sample(t, false, false, lane.brake);
    const first = step(stop - 3);
    assert.equal(step(stop + 15), first);
    lane.observe(-24.1, -9.4, false);
    assert.ok(step(stop + 15.1) > first);
  }
});

test('rejoining the ward never places the team on a parked yoke or undoes an indoor visit', () => {
  for (const [stop, clear] of [[26, 46], [344, 374]]) {
    let conflict = false;
    for (let t = stop; t <= clear; t += 0.25) {
      const queue = new BayQueue(), lane = new WaterCrossing();
      const yard = (time: number) => queue.sample(time, false, false, lane.brake);
      yard(stop - 3);
      lane.observe(-22.3, -14.6, true);
      const indoor = queue.sample(t - 0.05, 'indoors');
      const returned = yard(t);
      if (gap(t) < 0) conflict = true;
      assert.ok(gap(returned) > 0.04, 'returned to an occupied crossing at ' + t);
      assert.equal(returned, t < clear ? stop : t);
      assert.ok(queue.projected(t) >= indoor);
      if (t === clear) continue;
      assert.equal(yard(t + 0.2), stop);
      lane.observe(-24.1, -9.4, false);
      const departing = yard(t + 0.3);
      assert.ok(departing > stop && departing < stop + 0.02);
      assert.ok(queue.sample(t + 0.4, 'indoors') >= indoor, 'reversed the indoor shift');
    }
    assert.ok(conflict, 'must exercise a real overlap on each trip');
  }
});
