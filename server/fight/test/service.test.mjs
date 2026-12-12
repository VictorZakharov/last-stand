// The fight service on a real relay (server/relay): a deploy starts the new service beside the old one (Dokci's
// start-first), so two prove themselves on the relay at once, and the one started last must hold it. Letting the last
// to connect in, the old service of a deploy (one from before services said when they started) took the relay back
// two seconds after the new one came, and the new one, told it was replaced, stayed off: once the old one stopped no
// service was left, and every room's host ran its own fight (2026-12-12, #1387's deploy). Each check was shown to fail
// with the relay's check of when a service started taken out.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { startRelay } from '../../relay/relay.mjs';
import { startService } from '../service.mjs';

const TOKEN = 'the-fight-servers-token';
const quiet = () => {};
/** how soon a service the relay turned away tries again, here (the deploy's is 10 s) */
const AGAIN_MS = 300;
/** longer than a few of those tries, and than the old service's own 2 s */
const PAST_TRIES_MS = 2600;

let relay, url;
const heard = [];
const servicesIn = () => heard.filter((line) => line.includes('fight service in')).length;

before(async () => {
  relay = await startRelay({
    port: 0, origins: 'https://last-stand.cc', log: (...words) => heard.push(words.join(' ')), fightToken: TOKEN,
  });
  url = `ws://127.0.0.1:${relay.address().port}`;
});
after(() => new Promise((resolve) => relay.close(resolve)));

/** A service started at `started` (ms), quick to try again once turned away. */
const service = (started) => startService({ relay: url, token: TOKEN, started, againReplacedMs: AGAIN_MS, log: quiet });

/** A service as they were before they said when they started: proved by the token alone, back 2 s after a close. */
function oldService() {
  let socket = null;
  let stopped = false;
  const closes = [];
  const connect = () => {
    socket = new WebSocket(`${url}/fight/service`);
    // (Node's own WebSocket, as the service's: `ws` is the relay's package, not this folder's)
    socket.addEventListener('open', () => socket.send(JSON.stringify({ t: 'auth', token: TOKEN })));
    socket.addEventListener('close', ({ code }) => {
      closes.push(code);
      if (!stopped) setTimeout(connect, 2000);
    });
  };
  connect();
  return { closes, stop: () => { stopped = true; socket.close(); } };
}

test('the service started last holds the relay; an older one trying again is turned away, and back in once it goes', async () => {
  heard.length = 0;
  const older = await service(1000);
  const newer = await service(2000);
  try {
    await sleep(PAST_TRIES_MS);
    assert.equal(servicesIn(), 2, 'let in twice: the older, then the newer, never the older again');
    assert.ok(heard.some((line) => line.includes('refused: one started later')), 'the older was turned away');
    assert.equal(older.state().replaced, true, 'the older knows a later one holds the relay');
    assert.equal(newer.state().replaced, false, 'the newer holds the relay');
    await newer.close();
    await sleep(AGAIN_MS + 1500);
    assert.equal(servicesIn(), 3, 'the older is back in once the newer is gone');
    assert.equal(older.state().replaced, false);
  } finally {
    await older.close();
    await newer.close();
  }
});

test('a service from before services said when they started never takes the relay back', async () => {
  const newer = await service(Date.now());
  const old = oldService();
  try {
    await sleep(PAST_TRIES_MS);
    assert.ok(old.closes.length >= 1 && old.closes.every((code) => code === 4009), `the old one turned away: ${old.closes}`);
    assert.equal(newer.state().replaced, false, 'the new service still holds the relay');
  } finally {
    old.stop();
    await newer.close();
  }
});
