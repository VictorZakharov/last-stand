// Two copies of the traces service on one data folder, as a deploy runs them for a few seconds (Dokci's start-first:
// the new one starts beside the old, then the old stops): one in this process, one a process of its own as the
// container runs it (serve.mjs). Each reads the traces and reports the other took and counts the other's beats, and
// the files kept before the database (a line beside each trace) are taken in as the service starts.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encodeTrace } from '../../../src/perf/traceFormat.ts';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `traces-copies-test-${process.pid}`);
const ORIGIN = 'https://last-stand.cc';
const TOKEN = 'test-token';
const SETTINGS = { DATA, TRACES_TOKEN: TOKEN, ORIGINS: ORIGIN };
/** a trace kept as the service kept them before its database: its gzip and its line beside it */
const OLD_CODE = 'AAAA-BBBB';
let inProcess, other;
/** each copy's address */
const at = {};

/** A small trace from `commit`, gzipped, as the game packs one. */
function trace(commit) {
  const bytes = encodeTrace({
    at: new Date().toISOString(), build: { bundle: 'index-x.js', commit, pr: null }, page: '/',
    reason: { scene: 'lobby', why: 'low' }, device: { gpu: 'test GPU', ua: 'test' }, settings: { quality: 'low' },
    game: {}, columns: [{ name: 'interval', kind: 'ms' }], longFrames: [], marks: [],
  }, 10, { interval: Array.from({ length: 10 }, () => 16) });
  return gzipSync(bytes);
}

/** The service as its container runs it, a process of its own on any port: resolves once it listens. */
async function startProcess() {
  const env = { ...process.env, ...SETTINGS, PORT: '0' };
  const child = spawn(process.execPath, [join(ROOT, 'server/traces/serve.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  for await (const chunk of child.stdout) {
    said += chunk;
    const port = /traces on :(\d+)/.exec(said)?.[1];
    if (port) return { child, url: `http://127.0.0.1:${port}` };
  }
  throw new Error(`the service's process never listened:\n${said}`);
}

before(async () => {
  mkdirSync(DATA, { recursive: true });
  const old = trace('0ld0000');
  writeFileSync(join(DATA, `${OLD_CODE}.lspt.gz`), old);
  const line = { code: OLD_CODE, at: new Date().toISOString(), bytes: old.length, commit: '0ld0000', pr: null,
    bundle: 'index-x.js', scene: 'lobby', why: 'low', frames: 10, gpu: 'test GPU', ua: 'test', quality: 'low' };
  writeFileSync(join(DATA, `${OLD_CODE}.json`), JSON.stringify(line));
  const { start } = await import('../traces.mjs');
  inProcess = await start(0, SETTINGS);
  at.old = `http://127.0.0.1:${inProcess.address().port}`;
  other = await startProcess();
  at.new = other.url;
});

after(async () => {
  other?.child.kill();
  if (other) await once(other.child, 'exit');
  // (closed before the folder goes: an open database can't be deleted on Windows)
  await new Promise((resolve) => inProcess ? inProcess.close(resolve) : resolve());
  rmSync(DATA, { recursive: true, force: true });
});

const read = (copy, path) => fetch(`${at[copy]}${path}`, { headers: { authorization: `Bearer ${TOKEN}` } });
const post = (copy, path, body) => fetch(`${at[copy]}${path}`, { method: 'POST', body, headers: { origin: ORIGIN } });

test('a trace kept as a file before the database is taken in as the service starts', async () => {
  const got = await read('new', `/traces/${OLD_CODE}`);
  assert.equal(got.status, 200);
  assert.ok(!readdirSync(DATA).includes(`${OLD_CODE}.json`), 'its line file is gone once taken in');
});

test('each copy reads the traces the other took, and lists them', async () => {
  const toOld = await (await post('old', '/traces', trace('aaa0001'))).json();
  const toNew = await (await post('new', '/traces', trace('bbb0002'))).json();
  assert.equal((await read('new', `/traces/${toOld.code}`)).status, 200, 'the new copy reads the old one\'s trace');
  assert.equal((await read('old', `/traces/${toNew.code}`)).status, 200, 'the old copy reads the new one\'s trace');
  for (const copy of ['old', 'new']) {
    const { traces } = await (await read(copy, '/traces')).json();
    const codes = traces.map((line) => line.code);
    assert.ok(codes.includes(toOld.code) && codes.includes(toNew.code), `the ${copy} copy lists both`);
    assert.equal((await (await read(copy, '/traces/summary')).json()).count, 3, `the ${copy} copy sums all three`);
  }
});

test('each copy reads the reports the other took', async () => {
  const report = JSON.stringify({ kind: 'other', text: 'sent to the old copy' });
  const { code } = await (await post('old', '/traces/reports', report)).json();
  const whole = await read('new', `/traces/reports/${code}`);
  assert.equal(whole.status, 200);
  assert.equal((await whole.json()).text, 'sent to the old copy');
});

test('the beats either copy took add up at both', async () => {
  const beat = (n) => JSON.stringify({ id: Buffer.from(String(n).padStart(16, '0')).toString('base64url'), where: 'lobby' });
  assert.equal((await post('old', '/traces/beat', beat(1))).status, 204);
  assert.equal((await post('new', '/traces/beat', beat(2))).status, 204);
  for (const copy of ['old', 'new']) {
    const { days, online } = await (await read(copy, '/traces/stats?days=1')).json();
    assert.deepEqual([days[0].live.players, online.live], [2, 2], `the ${copy} copy counts both players`);
  }
});
