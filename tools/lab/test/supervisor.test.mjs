import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tell } from '../node/supervisor.mjs';

test('a second code change may catch the exiting server between connected and send', () => {
  const restart = { restart: 'edited' };
  for (const code of ['EPIPE', 'ERR_IPC_CHANNEL_CLOSED']) {
    let calls = 0;
    const child = { connected: true, send(message, done) {
      assert.equal(message, restart);
      calls++;
      this.connected = false;
      done(Object.assign(new Error('gone'), { code }));
    } };
    tell(child, restart);
    tell(child, restart);
    assert.equal(calls, 1);
  }
});

test('unexpected supervisor errors stay visible', () => {
  const error = new Error('unexpected');
  assert.throws(() => tell({ connected: true, send: (_, done) => done(error) }, { stop: true }), error);
});
