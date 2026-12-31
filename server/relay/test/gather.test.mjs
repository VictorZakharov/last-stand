// What a full room is sent, gathered (gather.mjs): nothing lost, nothing out of order, and few writes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import WebSocket from 'ws';
import { framed, Gather } from '../gather.mjs';
import { startRelay } from '../relay.mjs';

const ORIGIN = 'http://page.test';
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** A peer's TCP socket that keeps each write. */
class Wire {
  writable = true;
  writes = [];
  write(bytes) { this.writes.push(Buffer.from(bytes)); }
  get all() { return Buffer.concat(this.writes); }
}

test('the first message goes at once, and those after it in one write', async () => {
  const gather = new Gather(20);
  const [busy, quiet] = [new Wire(), new Wire()];
  const frames = ['one', 'two', 'three', 'four'].map(framed);
  gather.send(busy, frames[0]);
  assert.equal(busy.writes.length, 1);
  for (const frame of frames.slice(1)) gather.send(busy, frame);
  gather.send(quiet, frames[0]);
  assert.equal(busy.writes.length, 1, 'the rest wait');
  assert.equal(quiet.writes.length, 1, 'a peer sent nothing lately waits for nobody');
  await wait(60);
  assert.equal(busy.writes.length, 2);
  assert.deepEqual(busy.all, Buffer.concat(frames));
  gather.send(busy, frames[0]);
  assert.equal(busy.writes.length, 3, 'quiet again, it goes at once');
});

test('a small room waits for nothing, but never passes what waits already', () => {
  const gather = new Gather(20);
  const wire = new Wire();
  const frames = ['one', 'two', 'three', 'four'].map(framed);
  gather.send(wire, frames[0], false);
  gather.send(wire, frames[1], false);
  assert.equal(wire.writes.length, 2);
  // (a crowd whose last player leaves as frames wait)
  gather.send(wire, frames[2], true);
  gather.send(wire, frames[2], true);
  gather.send(wire, frames[3], false);
  gather.flush();
  assert.deepEqual(wire.all, Buffer.concat([frames[0], frames[1], frames[2], frames[2], frames[3]]));
});

test('sixty-four identical queues need one buffer, private and reordered messages get their own', () => {
  const gather = new Gather(1000);
  const wires = Array.from({ length: 66 }, () => ({ writable: true, write(bytes) { this.last = bytes; } }));
  const [start, a, b, c, privateWord] = ['start', 'a', 'b', 'c', 'private'].map(framed);
  for (const [i, wire] of wires.entries()) {
    gather.send(wire, start);
    for (const word of i === 64 ? [a, privateWord, c] : i === 65 ? [b, a, c] : [a, b, c]) gather.send(wire, word);
  }
  gather.flush();
  assert.equal(new Set(wires.slice(0, 64).map(w => w.last)).size, 1);
  assert.deepEqual(wires[0].last, Buffer.concat([a, b, c]));
  assert.deepEqual(wires[64].last, Buffer.concat([a, privateWord, c]));
  assert.deepEqual(wires[65].last, Buffer.concat([b, a, c]));
});

test('a peer gone while its messages wait is let go', async () => {
  const gather = new Gather(5);
  const wire = new Wire();
  gather.send(wire, framed('one'));
  gather.send(wire, framed('two'));
  wire.writable = false;
  await wait(30);
  assert.equal(wire.writes.length, 1);
  assert.equal(gather.waiting.size, 0);
});

/** `count` players in one room of a relay that holds messages for `hold` ms, and what each heard. */
async function roomOf(count, hold) {
  const relay = await startRelay({ origins: ORIGIN, log() {}, hold });
  const { port } = relay.address();
  const players = [];
  for (let i = 0; i < count; i++) {
    const id = `player${i}`;
    const opens = i ? '' : `&host=1&max=${count}`;
    const socket = new WebSocket(`ws://127.0.0.1:${port}/room/game/ROOM?id=${id}${opens}`, { origin: ORIGIN });
    const player = { id, socket, heard: [] };
    socket.on('message', (raw) => {
      const message = JSON.parse(raw);
      if (message.ch) player.heard.push(message);
    });
    await new Promise((done, failed) => { socket.once('open', done).once('error', failed); });
    players.push(player);
  }
  return { players, close: () => new Promise((done) => { relay.close(done); }) };
}

for (const count of [4, 16]) test(`${count} players hear every message of every other, in order, whatever its size`, async () => {
  const { players, close } = await roomOf(count, 4);
  const turns = 30;
  // (a frame's length is written three ways: under 126 bytes, under 65,536, and over)
  const sizes = [10, 300, 9000];
  for (let turn = 0; turn < turns; turn++) {
    for (const { id, socket } of players) {
      const others = players.map((player) => player.id).filter((other) => other !== id);
      const to = turn % 2 ? others : undefined;
      socket.send(JSON.stringify({ ch: 'pl', d: { turn, text: 'é'.repeat(sizes[turn % sizes.length]) }, to }));
    }
    await wait(5);
  }
  for (let tries = 0; tries < 100 && players.some(({ heard }) => heard.length < (count - 1) * turns); tries++) await wait(20);
  const order = Array.from({ length: turns }, (_, turn) => turn);
  for (const { id, heard } of players) {
    for (const other of players.filter((player) => player.id !== id)) {
      const told = heard.filter(({ from }) => from === other.id);
      assert.deepEqual(told.map(({ d }) => d.turn), order, `${id} heard ${other.id}`);
      assert(told.every(({ d }) => d.text.length === sizes[d.turn % sizes.length]));
    }
  }
  await close();
});
