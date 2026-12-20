// The fight service's `/health`, as Docker's health check prints it and Dokci reads it (Dokci's ADR 0185): the line
// `dokci-finishing: N rooms` with its rooms in play, 0 too, read by Dokci's own pattern, the last match of the latest
// probe's output. A stopped service keeps answering while it finishes its rooms, so the count goes down to the last.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { healthAnswer, serveHealth } from '../service.mjs';

/** Dokci's pattern for the line (ADR 0185) */
const DOKCI = /dokci-finishing: ?([0-9]{1,6}) ([a-z]{1,24})(?![a-z])/g;
/** what Dokci keeps of a probe's output: the tail, so the answer stays well under it */
const SHORT_BYTES = 1024;

/** What Dokci reads from a probe's output: the last match's count and word, or null with none. */
function dokciReads(output) {
  const matches = [...output.matchAll(DOKCI)];
  const last = matches.at(-1);
  return last ? { count: Number(last[1]), word: last[2] } : null;
}

/** A service as `startService` returns it, holding `rooms.n` rooms. */
function serviceHolding(rooms, finishing = false) {
  const state = () => ({ rooms: rooms.n, replaced: false, finishing, cores: 1, share: 0.1, admits: { ok: true } });
  return { state };
}

let server;
let answer = () => ({});
let url;

before(async () => {
  server = serveHealth(0, () => answer());
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/health`;
});
after(() => new Promise((resolve) => server.close(resolve)));

/** The health check's output, as `wget --output-document=-` prints it. */
async function probe() {
  const response = await fetch(url);
  assert.equal(response.status, 200);
  return response.text();
}

test('a stopped service says its rooms in play as each run ends, down to 0', async () => {
  const rooms = { n: 3 };
  answer = () => healthAnswer(serviceHolding(rooms, true), 'token');
  for (const n of [3, 1, 0]) {
    rooms.n = n;
    const output = await probe();
    assert.deepEqual(dokciReads(output), { count: n, word: 'rooms' }, output);
    assert.ok(Buffer.byteLength(output) < SHORT_BYTES, `short: ${Buffer.byteLength(output)} bytes`);
    const body = JSON.parse(output);
    assert.equal(body.rooms, n, 'the JSON keeps its fields');
    assert.equal(body.finishing, true);
  }
});

test('a service not on the relay yet, or with no token, says 0 rooms', async () => {
  for (const token of ['token', '']) {
    answer = () => healthAnswer(null, token);
    const output = await probe();
    assert.deepEqual(dokciReads(output), { count: 0, word: 'rooms' }, output);
    assert.equal(JSON.parse(output).on, Boolean(token));
  }
});

test('canary: an answer without the line gives Dokci nothing', async () => {
  answer = () => serviceHolding({ n: 3 }).state();
  assert.equal(dokciReads(await probe()), null);
});

test('only /health answers', async () => {
  const response = await fetch(url.replace('/health', '/other'));
  assert.equal(response.status, 404);
});
