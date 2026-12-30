import assert from 'node:assert/strict';
import test from 'node:test';
import { turns, workerTurns } from '../workerTurns.ts';

/** Lets every promise already settled run on. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('no more than the most hold a turn at once, and each gets one', async () => {
  const line = turns(2);
  let held = 0;
  let mostHeld = 0;
  let done = 0;
  const job = async () => {
    await line.take();
    held++;
    mostHeld = Math.max(mostHeld, held);
    await settle();
    held--;
    done++;
    line.give();
  };
  await Promise.all(Array.from({ length: 7 }, job));
  assert.equal(mostHeld, 2);
  assert.equal(done, 7);
});

test("a worker's own worker waits for no turn, as its owner's build waits for it", async () => {
  const plugin = workerTurns(1);
  const owner = plugin();
  await owner.configResolved({ bundleChain: ['owner.worker.ts'] });
  const inner = plugin();
  await inner.configResolved({ bundleChain: ['owner.worker.ts', 'inner.worker.ts'] });
  inner.closeBundle();
  let next = false;
  const other = plugin();
  const waits = other.configResolved({ bundleChain: ['other.worker.ts'] }).then(() => { next = true; });
  await settle();
  assert.equal(next, false, "the inner one gave back a turn it hadn't taken");
  owner.closeBundle();
  await waits;
  assert.equal(next, true);
});
