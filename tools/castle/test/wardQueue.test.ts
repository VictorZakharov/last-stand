import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRONT } from '../../../src/data/castlePlan.ts';
import { DoorWatch, Sentry } from '../../../src/world/castle/sentry.ts';
import { FOOT_Z, WardQueue } from '../../../src/world/castle/wardQueue.ts';

const landing = FRONT.wall + 1.15;

test('a visitor holding the stair queue at its outer edge leaves a stride for every follower', () => {
  const queue = new WardQueue();
  const crew = [6.93, 7.87, 8.81].map(x => ({ x, z: FOOT_Z }));
  for (const [i, who] of crew.entries()) assert.equal(queue.wait(who, true, false, 0.1), i > 0);
  // A separate approach across the yard is still free to join later.
  const separate = { x: -7.7, z: FOOT_Z };
  assert.ok(!queue.wait(separate, true, false, 0.1));
  assert.ok(!queue.has(separate));
  crew[0].x -= 0.3;
  assert.ok(!queue.wait(crew[1], true, false, 0.1));
  assert.ok(queue.wait(crew[2], true, false, 0.1));
  for (const who of crew) queue.clear(who);
  assert.equal(queue.busy, false);
});

test('matching approaches leave space through a held climb and clear in order', () => {
  for (const hz of [4, 15, 30, 60]) {
    const queue = new WardQueue(), dt = 1 / hz;
    const crew = [1, -1, 3, -3, 5, -5, 7].map(x => ({ x, z: FOOT_Z }));
    const passed: number[] = [];
    let near = Infinity, held = 0;
    for (let frame = 0; frame < 50 * hz; frame++) {
      const time = frame * dt;
      for (const [i, who] of crew.entries()) {
        if (passed.includes(i)) continue;
        if (queue.wait(who, !!who.x, time < 2, dt)) continue;
        if (who.x) who.x = Math.sign(who.x) * Math.max(0, Math.abs(who.x) - dt * 0.95);
        else if (who.z > landing) {
          if (time < 12 && who.z <= landing + 1.05) held++;
          else who.z = Math.max(landing, who.z - dt * 0.95);
        } else {
          queue.clear(who);
          passed.push(i);
        }
      }
      const line = crew.filter((_, i) => !passed.includes(i));
      for (let i = 0; i < line.length; i++) for (let j = 0; j < i; j++) {
        near = Math.min(near, Math.hypot(line[i].x - line[j].x, line[i].z - line[j].z));
      }
    }
    assert.ok(near >= 0.64 && held > 3 * hz, hz + ' Hz, gap ' + near + ', held ' + held);
    assert.deepEqual(passed, [0, 1, 2, 3, 4, 5, 6]);
    assert.ok(queue.freeToLeave && !queue.busy);
  }
});

test('an outbound walker held on the landing stops the next departure, climb and relief', () => {
  const post = (x: number) => new Sentry({ at: [x, landing], facing: 0, secs: 60, deed: 'guard' });
  const guard = post(-9), watch = new DoorWatch(post(-2), post(2), FRONT.wall, guard, [[0, FOOT_Z]]);
  const first = { x: 0, z: landing }, second = { x: 0, z: landing };
  const staff = { x: 1, z: FOOT_Z };
  watch.update(0, true, true, true);
  watch.stairs.descend(first);
  watch.update(150, true, true, true);
  assert.ok(!watch.changing && guard.arrived);
  assert.equal(watch.admit(guard.target, true), undefined);
  first.z += 1.3;
  assert.ok(watch.stairs.freeToLeave);
  watch.stairs.descend(second);
  assert.ok(!watch.stairs.wait(second, true, false, 0.1));
  second.z += 0.4;
  assert.ok(watch.stairs.wait(second, true, false, 0.1));
  assert.ok(watch.stairs.wait(staff, true, false, 0.1));
  watch.stairs.clear(first);
  watch.stairs.clear(second);
  assert.ok(!watch.stairs.wait(staff, true, false, 0.1));
  assert.equal(watch.admit(guard.target, true), undefined);
  watch.stairs.clear(staff);
  watch.update(0.01, true, true, true);
  assert.ok(watch.changing && !guard.arrived);
});
