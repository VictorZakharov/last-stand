// Highwarden offers two encodings per line. Count requests, including when the player changes the question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../../../src/audio/voiceDecode.ts';
import { lineName } from '../../../src/audio/castle/line.ts';

test('the same words by another speaker and an edited reply have separate recordings', () => {
  const greeting = lineName('smith', 'Mind the sparks.');
  assert.notEqual(greeting, lineName('smith', 'Mind the step.'));
  assert.notEqual(greeting, lineName('gardener', 'Mind the sparks.'));
});

test('only a decoder failure switches dialogue to MP3', async t => {
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(url);
    return new Response('audio', { status: url === 'missing' ? 404 : 200 });
  });
  const clip = { url: 'fallback.mp3', opus: 'reply.webm' };
  const controller = new AbortController();
  const signal = controller.signal;
  const decoded = {} as AudioBuffer;
  const ok = { decodeAudioData: async () => decoded };
  await decode(ok, { url: 'village.mp3' }, signal);
  await decode(ok, clip, signal);
  await assert.rejects(decode(ok, { ...clip, opus: 'missing' }, signal));
  assert.deepEqual(requests.splice(0), ['village.mp3', 'reply.webm', 'missing']);

  const cancelled = new AbortController();
  await assert.rejects(decode({ decodeAudioData: async () => {
    cancelled.abort();
    throw new Error('interrupted');
  } }, clip, cancelled.signal), { name: 'AbortError' });
  assert.deepEqual(requests.splice(0), ['reply.webm']);

  const legacy = { decodeAudioData: async () => {
    if (requests.at(-1) === clip.opus) throw new Error('unsupported codec');
    return decoded;
  } };
  assert.equal(await decode(legacy, clip, signal), decoded);
  await decode(legacy, { url: 'next.mp3', opus: 'next.webm' }, signal);
  assert.deepEqual(requests, ['reply.webm', 'fallback.mp3', 'next.mp3']);
});
