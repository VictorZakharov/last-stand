import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { audioClock, voiceFixture } from './dialogueAudio.ts';

test('dialogue follows the recorded audio through distance, interruption, lost takes and stalled playback', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [voiceFixture()],
  });
  t.after(() => vite.close());
  const { DialogueReader } = await vite.ssrLoadModule('/src/audio/dialogueReader.ts');
  const { clock, requests, starts, stops, timers, expire } = audioClock(t);
  const reader = new DialogueReader();
  const full = { master: 1, effects: 1 };
  const first = reader.read('street', 'guard:1', false, 'Did you hear that?', full, 6);
  assert.equal(requests[0].url, 'guard:1/false/Did you hear that?');
  assert.equal(reader.progress('street', 0.5), 0);
  requests[0].finish();
  await first;
  assert.equal(starts.length, 1);
  assert.equal(starts[0].at, 12);
  clock.currentTime += 1.25;
  assert.equal(reader.progress('street', 0.5), 0.25);
  assert.equal(timers.size, 1);

  const second = reader.read('talk', 'smith', true, 'Pass me the tongs.', full);
  assert.equal(requests[1].url, 'smith/true/Pass me the tongs.');
  assert.equal(stops.length, 1);
  starts[0].ended();
  reader.stop('street');
  assert.equal(reader.active('talk'), true);
  requests[1].finish();
  await second;
  assert.ok(starts[1].volume > starts[0].volume);
  starts[1].ended();
  assert.equal(reader.active('talk'), false);
  assert.equal(reader.progress('talk', 0.7), 1);
  assert.equal(timers.size, 0);

  await reader.read('talk', 'smith', true, 'Hello', { master: 0, effects: 1 });
  await reader.read('talk', 'smith', true, 'Hello', { master: 1, effects: 0 });
  await reader.read('talk', 'smith', true, 'missing', full);
  assert.equal(requests.length, 2);

  const late = reader.read('street', 'guard', false, 'Wait', full);
  const failed = reader.read('talk', 'smith', true, 'Hello', full);
  assert.equal(requests[2].signal.aborted, true);
  requests[2].finish();
  await late;
  assert.equal(starts.length, 2, 'a stale response cannot play');
  assert.equal(reader.active('talk'), true);
  requests[3].finish(false);
  await failed;
  assert.equal(reader.active('talk'), false);
  assert.equal(reader.progress('talk', 0.3), 0.3);

  const slow = reader.read('street', 'guard', false, 'Slow response', full);
  expire();
  requests[4].finish();
  await slow;
  assert.equal(requests[4].signal.aborted, true);
  assert.equal(starts.length, 2);
  const held = reader.read('street', 'guard', false, 'Now playing', full);
  requests[5].finish();
  await held;
  expire();
  assert.equal(reader.active('street'), false);
  assert.equal(stops.length, 2);
  assert.equal(timers.size, 0);
});
