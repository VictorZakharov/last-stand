import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import type { Doing } from '../../../src/world/castle/folk.ts';

test('a worker can answer a visitor without looking away from a stroke or a grip', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, Vec3 } = await load('engine/api/index');
  const { G } = await load('state');
  const { neighbours } = await load('game/social');
  const { wardTalk } = await load('world/castle/wardTalk');
  G.arena = { room: 'castle' };
  G.player = { obj: new Node() };
  const root = new Node(), head = new Node(), parent = new Node();
  parent.add(root);
  const seen = new Vec3();
  let nod = 0;
  const chat = wardTalk({
    root, j: { head }, head: null,
    pose(_dt: number, _t: number, doing: Doing) {
      seen.copy(doing.look);
      nod = doing.nod ?? 0;
    },
  }, 'smith', { room: 'castle', role: 'smith', post: 1 });
  const dt = 1 / 30;
  const mark = new Vec3(0, 0.8, 0.3), visitor = new Vec3(-1, 1.6, 1.25);
  assert.equal(chat.step(dt, true, true), false);
  const worker = neighbours.get('castle:smith:1');
  worker.cue = { active: true, prompted: true, speaking: true, look: visitor, open: 0.5, round: 0 };
  for (const action of [{ strike: 2.8 }, { gripped: true }, {}]) {
    const occupied = 'strike' in action || 'gripped' in action;
    const doing = { look: mark, nod: 0.15, ...action };
    assert.ok(chat.step(dt, true, occupied));
    assert.equal(chat.listener, visitor);
    chat.pose(dt, 1, doing);
    assert.deepEqual(seen, occupied ? mark : visitor);
    assert.equal(nod === 0.15, occupied);
    assert.equal(doing.look, mark);
    assert.equal(doing.nod, 0.15);
  }
  parent.visible = false;
  assert.equal(chat.step(dt, true), false);
  assert.equal(chat.listener, undefined);
  assert.equal(worker.cue, null);
  assert.equal(neighbours.has(worker.id), false);

  parent.visible = true;
  const { castleTalk } = await load('world/castle/talking');
  const sample = { open: 0.6, round: 0, smile: 0, brow: 0 };
  castleTalk.with = 'smith';
  castleTalk.voice = (who: string) => {
    assert.equal(who, 'smith');
    return sample;
  };
  const addressed = wardTalk({ root, j: { head }, head: null,
    pose: (_dt: number, _t: number, doing: Doing) => { nod = doing.nod ?? 0; },
  }, 'smith', { room: 'castle', role: 'smith', name: 'Maud', post: 0 });
  const doing = { nod: 0.03, glance: 0.05, look: visitor };
  const angles = [];
  for (let k = 0; k < 45; k++) {
    sample.open = k % 2 ? 0.6 : 0;
    assert.equal(addressed.step(dt, true), false);
    addressed.pose(dt, k * dt, doing);
    angles.push(nod);
    assert.equal(doing.nod, 0.03);
    assert.equal(doing.glance, 0.05);
  }
  assert.ok(Math.min(...angles) < 0 && Math.max(...angles) > 0.06);
  assert.ok(angles.slice(27, 35).every(x => Math.abs(x - 0.03) < 0.001));
  castleTalk.with = null;
  addressed.step(dt, false);
  addressed.pose(dt, 2, doing);
  assert.equal(nod, 0.03);

  // Pruning keeps the back bent and the blades together during a
  // greeting. Only the head should rise to clear the broad straw brim.
  castleTalk.with = 'gardener';
  castleTalk.voice = () => sample;
  const alder = wardTalk({ root, j: { head }, head: null,
    pose(_dt: number, _t: number, action: Doing) {
      assert.equal(action.lean, 0.97);
      assert.equal(action.left, mark);
      nod = action.nod ?? 0;
    },
  }, 'gardener', { room: 'castle', role: 'gardener', name: 'Alder', post: 0 });
  const pruning = { lean: 0.97, left: mark, gripped: true, nod: 0 };
  alder.step(dt, true, true);
  alder.pose(dt, 0, pruning);
  assert.ok(Math.abs(nod + pruning.lean * 0.55) < 0.08);
  assert.equal(pruning.nod, 0);
  castleTalk.with = null;
  alder.step(dt, false);
  alder.pose(dt, 1, pruning);
  assert.equal(nod, 0);
});
