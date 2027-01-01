import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ForgeDialogue } from '../../../src/audio/forgeDialogue.ts';

function fixture(t) {
  const requests = [], heard = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url);
    return { ok: true, arrayBuffer: async () => url };
  });
  const context = {
    currentTime: 4,
    decodeAudioData: async url => ({ duration: 1, url }),
    createGain: () => ({
      gain: { setTargetAtTime(value) { this.value = value; } },
      connect(node) { this.output = node; },
      disconnect() {},
    }),
    createBufferSource: () => ({
      connect(node) {
        this.gain = node;
        return node;
      },
      disconnect() {},
      start(time) {
        this.startTime = time;
        heard.push(this);
      },
      stop(time) { this.stopTime = time; },
    }),
  };
  const bus = { context };
  const scene = new ForgeDialogue([
    { who: 'odo', line: 'Heavy?' }, { who: 'smith', line: 'Aye.' }, { who: 'odo', line: 'Bye.' },
  ], {
    './forge/odo1.webm': 'greet', './forge/smith1.webm': 'aye', './forge/odo2.webm': 'bye',
    './forge/odo1.mp3': 'greet-mp3', './forge/smith1.mp3': 'aye-mp3', './forge/odo2.mp3': 'bye-mp3',
  }, () => bus);
  return { scene, heard, requests, bus };
}

test('forge recordings load once, use the effects bus and follow the listener', async t => {
  const { scene, requests, heard, bus } = fixture(t);
  await scene.say('odo', 'Heavy?', 2, 0);
  await scene.say('smith', 'Heavy?', 2, 1);
  assert.deepEqual(requests, []);
  await scene.warm();
  await scene.say('odo', 'Heavy?', 2, 1);
  assert.equal(heard[0].gain.gain.value, 1);
  await scene.say('smith', 'Aye.', 1.2, .5);
  assert.deepEqual(requests, ['greet', 'aye', 'bye']);
  assert.deepEqual(heard.map(line => line.buffer.url), ['greet', 'aye']);
  assert.equal(heard[0].gain.output, bus);
  assert.equal(heard[0].stopTime, 4.035);
  const trim = 10 ** (8.2 / 20);
  assert.equal(heard[1].gain.gain.value, .5 * trim);
  heard[0].onended();
  assert.equal(scene.active, true);
  scene.step(.2);
  assert.equal(heard[1].gain.gain.value, .2 * trim);
  scene.step(0);
  assert.equal(scene.active, false);
});

test('a late decode cannot talk over the next reply, on leaving, or outside the caption', async t => {
  const { scene, heard, bus } = fixture(t);
  const greet = scene.say('odo', 'Heavy?', 2, 1);
  await scene.say('smith', 'Aye.', 1.2, .6);
  await greet;
  const pending = scene.say('odo', 'Bye.', 2, 1);
  scene.stop();
  await pending;
  const late = scene.say('odo', 'Heavy?', 2, 1);
  bus.context.currentTime += 2;
  await late;
  assert.deepEqual(heard.map(line => line.buffer.url), ['aye']);
  assert.equal(scene.active, false);
});

test('the forge retries in MP3 once a WebM fails to decode', async t => {
  const { scene, requests, heard, bus } = fixture(t);
  bus.context.decodeAudioData = async url => {
    if (!url.endsWith('-mp3')) throw new Error('unsupported codec');
    return { duration: 1, url };
  };
  await scene.say('odo', 'Heavy?', 2, 1);
  await scene.say('smith', 'Aye.', 2, 1);
  assert.deepEqual(requests, ['greet', 'greet-mp3', 'aye-mp3']);
  assert.deepEqual(heard.map(line => line.buffer.url), ['greet-mp3', 'aye-mp3']);
});
