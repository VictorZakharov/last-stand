// Highwarden offers two encodings per line. Count requests, including when the player changes the question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../../../src/audio/recording.ts';
import { lineName } from '../../../src/audio/castle/line.ts';
import { readFileSync } from 'node:fs';
import { SET_OUT, wagonLine, WAGON_LINES } from '../../../src/data/wagonSpeech.ts';

test('the dispatch and farewell have matching takes and leave the gate without a stuck caption', () => {
  const clip = (file: string) => readFileSync(new URL('../../../src/audio/' + file, import.meta.url));
  let end = 0;
  for (const line of WAGON_LINES) {
    assert.ok(line.at >= end && line.at < line.end);
    assert.equal(wagonLine(line.at), line);
    assert.equal(wagonLine(line.end), undefined);
    if (line.voice === 'Odo') assert.ok(clip('odo/' + line.take + '.mp3').length > 1000);
    end = line.end;
  }
  assert.equal(wagonLine(SET_OUT)?.take, 'easy');
  assert.ok(end < SET_OUT + 3.2);
  const rowan = WAGON_LINES.filter(l => l.voice === 'Rowan').map(l => l.take);
  for (const id of [...rowan, 'home']) {
    const stem = 'castle/rowan-' + id;
    assert.ok(clip(stem + '.mp3').length > 1000);
    assert.ok(clip(stem + '.webm').includes(Buffer.from('OpusHead')));
  }
});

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
  const clip = { url: 'reply.webm', fallback: 'fallback.mp3' };
  const controller = new AbortController();
  const signal = controller.signal;
  const decoded = {} as AudioBuffer;
  const ok = { decodeAudioData: async () => decoded };
  const clap = { url: 'clap.webm', fallback: 'clap.mp3' };
  await decode(ok, clap, signal);
  await decode(ok, clip, signal);
  await assert.rejects(decode(ok, { ...clip, url: 'missing' }, signal));
  assert.deepEqual(requests.splice(0), ['clap.webm', 'reply.webm', 'missing']);

  const cancelled = new AbortController();
  await assert.rejects(decode({ decodeAudioData: async () => {
    cancelled.abort();
    throw new Error('interrupted');
  } }, clip, cancelled.signal), { name: 'AbortError' });
  assert.deepEqual(requests.splice(0), ['reply.webm']);

  const legacy = { decodeAudioData: async () => {
    if (requests.at(-1) === clip.url) throw new Error('unsupported codec');
    return decoded;
  } };
  assert.equal(await decode(legacy, clip, signal), decoded);
  await decode(legacy, clap, signal);
  assert.deepEqual(requests, ['reply.webm', 'fallback.mp3', 'clap.mp3']);
});
