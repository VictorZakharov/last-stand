import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ForgeDialogue } from '../../../src/audio/forgeDialogue.ts';

const close = { room: null, offset: [1, 0, 0, 1, 0], volume: 1, muffle: 0 };

function fixture(t) {
  const requests = [], heard = [], spaces = [];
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
  function open(room, output) {
    const space = {
      room, input: { context }, output, positions: [],
      place(...position) { this.positions.push(position); },
      disconnect() { this.closed = true; },
    };
    spaces.push(space);
    return space;
  }
  const scene = new ForgeDialogue([
    { who: 'odo', line: 'Heavy?' }, { who: 'smith', line: 'Aye.' }, { who: 'odo', line: 'Bye.' },
  ], {
    './forge/odo1.webm': 'greet', './forge/smith1.webm': 'aye', './forge/odo2.webm': 'bye',
    './forge/odo1.mp3': 'greet-mp3', './forge/smith1.mp3': 'aye-mp3', './forge/odo2.mp3': 'bye-mp3',
  }, () => bus, open);
  return { scene, heard, requests, bus, spaces };
}

test('forge recordings load once, use the effects bus and follow the listener', async t => {
  const { scene, requests, heard, bus, spaces } = fixture(t);
  await scene.say('odo', 'Heavy?', 2, null);
  await scene.say('smith', 'Heavy?', 2, close);
  assert.deepEqual(requests, []);
  await scene.warm();
  await scene.say('odo', 'Heavy?', 2, close);
  assert.equal(heard[0].gain.gain.value, 1);
  await scene.say('smith', 'Aye.', 1.2, { ...close, volume: .5 });
  assert.deepEqual(requests, ['greet', 'aye', 'bye']);
  assert.deepEqual(heard.map(line => line.buffer.url), ['greet', 'aye']);
  assert.equal(spaces.length, 1);
  assert.equal(spaces[0].output, bus);
  assert.equal(heard[0].gain.output, spaces[0].input);
  assert.equal(heard[0].stopTime, 4.035);
  const trim = 10 ** (8.2 / 20);
  assert.equal(heard[1].gain.gain.value, .5 * trim);
  heard[0].onended();
  assert.equal(scene.active, true);
  const far = { ...close, offset: [23.2, 0, 0, -1, 0], volume: .2, muffle: 1 };
  scene.step(far);
  assert.deepEqual(spaces[0].positions.at(-1), [...far.offset, false, 1]);
  assert.equal(heard[1].gain.gain.value, .2 * trim);
  scene.step(null);
  assert.equal(scene.active, false);
  assert.equal(spaces[0].closed, true);
});

test('a pending reply starts at the latest position and cannot cross the shop door', async t => {
  const { scene, spaces, heard } = fixture(t);
  const shop = { ...close, room: 'merchant' };
  const pending = scene.say('odo', 'Heavy?', 2, shop);
  const moved = { ...shop, offset: [-3, 0, 2, 1, 0] };
  scene.step(moved);
  await pending;
  assert.equal(spaces[0].room, 'merchant');
  assert.deepEqual(spaces[0].positions, [[...moved.offset, true, 0]]);
  scene.step(close);
  assert.equal(scene.active, false);
  assert.equal(spaces[0].closed, true);
  const late = scene.say('odo', 'Bye.', 2, shop);
  scene.step(close);
  await late;
  assert.equal(heard.length, 1);
});

test('a late decode cannot talk over the next reply, on leaving, or outside the caption', async t => {
  const { scene, heard, bus } = fixture(t);
  const greet = scene.say('odo', 'Heavy?', 2, close);
  await scene.say('smith', 'Aye.', 1.2, close);
  await greet;
  const pending = scene.say('odo', 'Bye.', 2, close);
  scene.stop();
  await pending;
  const late = scene.say('odo', 'Heavy?', 2, close);
  bus.context.currentTime += 2;
  await late;
  assert.deepEqual(heard.map(line => line.buffer.url), ['aye']);
  assert.equal(scene.active, false);
});

test('the forge retries in MP3 once a WebM fails to decode', async t => {
  const { scene, requests, heard, bus, spaces } = fixture(t);
  bus.context.decodeAudioData = async url => {
    if (!url.endsWith('-mp3')) throw new Error('unsupported codec');
    return { duration: 1, url };
  };
  const hall = { ...close, offset: [0, 0, 19, 1, 0], muffle: 1 };
  await scene.say('odo', 'Heavy?', 2, close);
  await scene.say('smith', 'Aye.', 2, hall);
  assert.deepEqual(requests, ['greet', 'greet-mp3', 'aye-mp3']);
  assert.deepEqual(heard.map(line => line.buffer.url), ['greet-mp3', 'aye-mp3']);
  assert.deepEqual(spaces[0].positions.at(-1), [...hall.offset, true, 1]);
  assert.equal(heard[1].gain.gain.value, 10 ** (8.2 / 20));
});
