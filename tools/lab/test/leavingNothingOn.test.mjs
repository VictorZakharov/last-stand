// What a measure put on the lab is taken off as it throws (page/leavingNothingOn.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leavingNothingOn } from '../page/leavingNothingOn.ts';

function labWith(watch) {
  return {
    beforeFrame: [watch],
    keysHeld: new Set(['tab']),
    motionReduced: true,
    async reduceMotion(reduced) {
      this.motionReduced = reduced;
    },
  };
}

async function putsOn(lab) {
  await lab.reduceMotion(false);
  lab.beforeFrame.push(() => {});
  lab.keysHeld.delete('tab');
  lab.keysHeld.add('altleft');
}

test('a measure that throws leaves the watches, the keys and the page\'s motion as they were', async () => {
  const watch = () => {};
  const lab = labWith(watch);
  const throws = async () => {
    await putsOn(lab);
    throw new Error('missed');
  };
  let closed = 0;
  const putAway = async () => {
    closed += 1;
    throw new Error('nothing to close');
  };
  await assert.rejects(leavingNothingOn(lab, throws, putAway), /missed/);
  assert.equal(closed, 1);
  assert.deepEqual(lab.beforeFrame, [watch]);
  assert.deepEqual([...lab.keysHeld], ['tab']);
  assert.equal(lab.motionReduced, true);
});

test('one that ends keeps what it left on and gives what it returned', async () => {
  const lab = labWith(() => {});
  const ends = async () => {
    await putsOn(lab);
    return 7;
  };
  assert.equal(await leavingNothingOn(lab, ends), 7);
  assert.equal(lab.beforeFrame.length, 2);
  assert.deepEqual([...lab.keysHeld], ['altleft']);
  assert.equal(lab.motionReduced, false);
});
