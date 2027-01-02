import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('a new room leader honours fresh talk messages before the first visible pose', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const { Talks } = await server.ssrLoadModule('/src/world/heroesHere.ts');
  const { placeLife } = await server.ssrLoadModule('/src/net/placeLife.ts');
  const { G } = await server.ssrLoadModule('/src/state.ts');
  G.player = {};
  placeLife.setLink({
    self: () => ({ id: 'host', slot: 0 }),
    here: () => [{ id: 'friend', slot: 1, player: {} }],
    send() {},
  });
  placeLife.lead = 'host';
  await t.test('Odo turns to a partner who has just begun trading', () => {
    const talk = new Talks('odo');
    talk.said('friend', { talk: true });
    assert.equal(talk.now(''), 'friend');
  });
  await t.test('a farewell overrides the former leader’s previous listener', () => {
    const talk = new Talks('odo');
    talk.said('friend', { talk: false });
    assert.equal(talk.now('friend'), '');
  });
  await t.test('Hollis keeps the active line and gift presentation across a handover', () => {
    const talk = new Talks('hollis');
    placeLife.lead = 'friend';
    talk.keep(true, '7 offer');
    placeLife.lead = 'host';
    talk.keep(true, '7 offer');
    assert.equal(talk.now('host'), 'host');
    assert.equal(talk.wordOf('host'), '7 offer');
  });
  await t.test('regaining the room drops stale listeners and still times out a silent partner', () => {
    const talk = new Talks('odo');
    talk.said('friend', { talk: true });
    assert.equal(talk.now(''), 'friend');
    placeLife.lead = 'friend';
    talk.keep(false);
    placeLife.lead = 'host';
    assert.equal(talk.now(''), '');
    talk.said('friend', { talk: true });
    assert.equal(talk.now(''), 'friend');
    placeLife.time += 2.6;
    assert.equal(talk.now('friend'), '');
  });
  await t.test('a former leader cannot reopen the local player’s dismissed card', () => {
    const talk = new Talks('hollis');
    placeLife.lead = 'friend';
    talk.keep(true, '4 offer');
    talk.keep(false);
    placeLife.lead = 'host';
    assert.equal(talk.now('host'), '');
  });
  await t.test('a visitor holds a neighbour through a reply and releases them in a storm', async () => {
    const { VillageGreeting, changedAudience } = await server.ssrLoadModule('/src/world/villageGreeting.ts');
    const { socialActor, neighbours } = await server.ssrLoadModule('/src/game/social.ts');
    const host = { x: 1, y: 0, z: 0 }, visitor = { x: -1, y: 0, z: 0 };
    const square = { x: 0, y: 0, z: 0 };
    const heroes = [{ id: 'host', player: { obj: { position: host } } },
      { id: 'friend', player: { obj: { position: visitor } } }];
    const meeting = new VillageGreeting('westNeighbour');
    const actor = socialActor({ id: 'village:west', role: 'villager', room: 'village' });
    actor.step(0, true, false);
    const west = neighbours.get('village:west');
    meeting.said('friend', { talk: true, word: '-' });
    const at = meeting.decide(heroes, square, null, null, false);
    assert.equal(at.owner, 'friend');
    assert.equal(at.x, visitor.x);
    west.cue = { speaking: true, look: host };
    assert.equal(actor.step(0.01, true, false, meeting.occupied(at)), null);
    assert.equal(west.locked, true);
    placeLife.time += 0.3;
    meeting.said('friend', { talk: true, word: '+' });
    const answer = meeting.decide(heroes, square, at, null, false);
    assert.ok(changedAudience(at, answer));
    assert.equal(answer.since, at.since);
    assert.ok(meeting.observe(answer).open > 0);
    assert.equal(meeting.decide(heroes, square, answer, null, true), null);
    visitor.x = 6;
    assert.equal(meeting.decide(heroes, square, answer, null, false), null);
    meeting.said('friend', { talk: false });
    assert.equal(meeting.decide(heroes, square, answer, null, false), null);
    actor.step(0.01, true, false, false);
    assert.equal(west.locked, false);
  });
  await t.test('the lead sees a visiting player’s overheard exchange and no private reply', async () => {
    const { VillageGreeting } = await server.ssrLoadModule('/src/world/villageGreeting.ts');
    const { socialActor } = await server.ssrLoadModule('/src/game/social.ts');
    const at = { x: 0, y: 0, z: 0 };
    const by = { x: 1.8, y: 0, z: 0 };
    const heroes = [{ id: 'friend', player: { obj: { position: { x: 7, y: 0, z: 0 } } } }];
    const peer = socialActor({ id: 'village:east', root: { position: by }, room: 'village' });
    peer.step(0, true, false);
    const meeting = new VillageGreeting('westNeighbour');
    meeting.said('friend', { talk: true, word: '+village:east' });
    const audience = meeting.decide(heroes, at, null, null, false);
    assert.equal(audience.x, by.x);
    assert.ok(!meeting.observe(audience).prompted);
    assert.deepEqual(Object.keys(audience).sort(), ['owner', 'peer', 'since', 'speaking', 'x', 'y', 'z']);
    peer.step(0, true, true);
    assert.equal(meeting.decide(heroes, at, audience, null, false), null);
    peer.step(0, false, false);
    assert.equal(meeting.decide(heroes, at, audience, null, false), null);
  });
});
