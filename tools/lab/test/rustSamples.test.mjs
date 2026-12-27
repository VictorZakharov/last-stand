import assert from 'node:assert/strict';
import test from 'node:test';
import { RustSamples, timingRange } from '../page/rustSamples.ts';

const scene = { still: 0, lampFaces: 6, moverFaces: 2 };

test('late and duplicate timestamps do not turn into extra samples', () => {
  const samples = new RustSamples();
  samples.drew(7, 8, scene);
  samples.drew(8, 8, scene);
  samples.drew(8, 9, { ...scene, still: 1 });
  samples.drew(9, 10, { ...scene, lampFaces: 0 });
  // Plant an old warm-up result and an overlay draw. Results arrive in different order from draws.
  samples.collect({ clockTimes: () => [[7, 91], [10, 6], [9, 98], [8, 4], [8, 4]] });
  assert.deepEqual(samples.times, [6, 4]);
  const [gpu, shadows] = samples.lines();
  assert.match(gpu, /2 timestamps for 3 scene frames/);
  assert.match(shadows, /12 static, 6 moving/);
});

test('a browser without GPU timestamps reports unavailable and incurs no wait', async () => {
  const samples = new RustSamples();
  samples.drew(0, 0, scene);
  await samples.finish({}, () => assert.fail('waited for an unstamped frame'));
  assert.match(samples.lines()[0], /unavailable/);
});

test('a late frame gets its time once and a lost timestamp has a bounded wait', async () => {
  const samples = new RustSamples();
  samples.drew(4, 5, scene);
  samples.drew(5, 6, scene);
  let waits = 0;
  const clock = {
    gpuClock() {},
    clockTimes: () => waits === 3 ? [[5, 7.5]] : [],
  };
  await samples.finish(clock, async () => { waits++; });
  assert.equal(waits, 30);
  assert.deepEqual(samples.times, [7.5]);
});

test('percentiles follow the lab convention even when the series arrives out of order', () => {
  const times = Array.from({ length: 100 }, (_, index) => 99 - index);
  assert.equal(timingRange(times), 'p50 50.00 ms, p95 95.00 ms');
  assert.equal(times[0], 99);
});
