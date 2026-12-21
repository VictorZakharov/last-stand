import assert from 'node:assert/strict';
import { test } from 'node:test';

test('no SDK means solo, even with a server or room in the address', async t => {
  globalThis.window = { location: { search: '?room=ROOM42&net=local&server=wss://relay.invalid' } };
  t.after(() => { delete globalThis.window; });
  const player = await import('./player.ts?absent');
  assert.equal(await player.launchRoom, null);
  assert.equal(await player.serverUp(), false);
  assert.equal(player.serverHttp(), '');
  assert.deepEqual(await player.listRooms(), []);
  await assert.rejects(player.openLink('ROOM42'), player.ServerDown);
});

test('a stalled launch does not block solo play, and only private rooms can open', async t => {
  const rooms = { async join() { throw Object.assign(Error(), { code: 'room_full' }); } };
  globalThis.window = { patch: { getLaunch: () => new Promise(() => {}), rooms } };
  t.after(() => { delete globalThis.window; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const player = await import('./player.ts?stalled');
  t.mock.timers.tick(5000);
  assert.equal(await player.launchRoom, null);
  await assert.rejects(player.openLink('ROOM42'), { why: 'full' });
  await assert.rejects(player.openLink('', { host: { max: 4, pub: true } }), /private/);
  await assert.rejects(player.openLink('ROOM42', { password: 'secret' }), /private/);
  await assert.rejects(player.openLink('', { host: { max: 65 } }), /room size/);
});
