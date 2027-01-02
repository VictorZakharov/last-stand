// A flock's day (src/game/flockDay.ts), without booting a renderer: the same in every game, back where it began, none
// walking through another or off its ground, and never somewhere else at once.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the sheep and the cows keep to their day, their ground and out of each other', async (t) => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  t.after(() => server.close());
  const { comesRound, flockDay, grazing, touching } = await server.ssrLoadModule('/src/game/flockDay.ts');
  // (a paddock with a hut in the middle of it)
  const open = (x, z) => Math.hypot(x, z) < 11 && Math.hypot(x - 2, z) > 2;
  for (const [kind, apart, fastest] of [['sheep', 0.7, 0.8], ['cow', 1.3, 0.95]]) {
    const flock = Array.from({ length: 5 }, (_, k) => ({
      x: Math.sin(k * 1.3) * 6, z: Math.cos(k * 1.3) * 6, facing: k,
    }));
    const day = flockDay(kind, flock, open, 42);
    assert.deepEqual(flockDay(kind, flock, open, 42), day, `${kind}: two games make two days of one seed`);
    assert.ok(comesRound(day), `${kind}: not all are back by the end of the day`);
    const touch = touching(day);
    let told = touch.next();
    while (!told.done) told = touch.next();
    assert.equal(told.value, 0, `${kind}: seconds two of them are in each other`);
    const seen = new Set(), step = 0.1;
    let before = null;
    // (on past its end, into the next: it's the same day again)
    for (let at = 0; at < day.lasts + 20; at += step) {
      const now = flock.map((_, k) => grazing(day, k, at));
      now.forEach((one, k) => {
        seen.add(one.does);
        assert.ok(open(one.x, one.z), `${kind} ${k} is off its ground at ${at.toFixed(1)} s`);
        for (const other of now.slice(0, k)) {
          assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > apart,
            `two ${kind} in one place at ${at.toFixed(1)} s`);
        }
        if (before) {
          assert.ok(Math.hypot(one.x - before[k].x, one.z - before[k].z) < fastest * step,
            `${kind} ${k} leaps at ${at.toFixed(1)} s`);
        }
        for (const key of ['feed', 'lie', 'chew', 'hark', 'shake']) {
          assert.ok(one[key] >= 0 && one[key] <= 1,
            `${kind} ${k}: ${key} is ${one[key]}`);
        }
      });
      before = now;
    }
    for (const does of ['graze', 'creep', 'walk', 'look', 'lie', 'chew']) {
      assert.ok(seen.has(does),
        `no ${kind} ever does ${does}`);
    }
  }
});
