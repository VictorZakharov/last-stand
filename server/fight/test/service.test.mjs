// The fight service on a real relay (server/relay): a deploy starts the new service beside the old one (Dokci's
// start-first), and the relay lets the newer in and closes the older's socket. The older must then stay off: trying
// again, the two took the relay from each other every 2 s till the older stopped. Shown to fail with the older's
// check of the relay's close taken out (the relay let a service in a third time).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { startRelay } from '../../relay/relay.mjs';
import { startService } from '../service.mjs';

const TOKEN = 'the-fight-servers-token';
const quiet = () => {};
/** longer than the service's wait before it tries the relay again (AGAIN_MS) */
const PAST_A_RETRY_MS = 2600;

test('a service replaced by a newer one stays off the relay and says so', async () => {
  const heard = [];
  const relay = await startRelay({
    port: 0, origins: 'https://last-stand.cc', log: (...words) => heard.push(words.join(' ')), fightToken: TOKEN,
  });
  const url = `ws://127.0.0.1:${relay.address().port}`;
  const older = await startService({ relay: url, token: TOKEN, log: quiet });
  const newer = await startService({ relay: url, token: TOKEN, log: quiet });
  try {
    await sleep(PAST_A_RETRY_MS);
    const letIn = heard.filter((line) => line.includes('fight service in')).length;
    assert.equal(letIn, 2, 'the relay let the services in twice, the older once and the newer once');
    assert.equal(older.state().replaced, true, 'the older knows it was replaced');
    assert.equal(newer.state().replaced, false, 'the newer holds the relay');
  } finally {
    await older.close();
    await newer.close();
    await new Promise((resolve) => relay.close(resolve));
  }
});
