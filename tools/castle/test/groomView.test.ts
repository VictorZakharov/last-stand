// Put a raised brushing arm between the preferred eye and the mouth, then
// try the same approach with the brush down. Only the first needs a new eye.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the conversation sees past a raised grooming sleeve on both screen shapes', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'groom-view',
      transform(code, id) {
        if (id.endsWith('/game/talkCam.ts')) return code + '\nexport { shotOf, fitted };';
        if (id.endsWith('/game/folkPlaces.ts')) return 'export const walkerOf=o=>o.root,headOf=o=>o.head';
        if (id.endsWith('/world/castle/talking.ts')) return 'export const castleBodies = new Map()';
        if (id.endsWith('/data/houses.ts')) return 'export const HOUSES={castle:{half:[40,40]}}';
        if (id.endsWith('/data/talkShots.ts')) return 'export const TALK_SHOTS = {}';
        if (id.endsWith('/state.ts')) return 'export const G = {player:{}}';
        if (id.endsWith('/core/renderer.ts') || id.endsWith('/ui/kit/motion.ts')
          || id.endsWith('/data/balance.ts') || id.endsWith('/core/flight.ts')) return 'export {}';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (id: string) => vite.ssrLoadModule('/src/' + id + '.ts');
  const { Node, Vec3, Ray } = await load('engine/api/index');
  const { G } = await load('state');
  const { castleBodies } = await load('world/castle/talking');
  const { shotOf, fitted } = await load('game/talkCam');
  const group = new Node(), root = new Node(), head = new Node(), elbow = new Node(), wrist = new Node();
  group.add(root);
  root.add(head, elbow);
  elbow.add(wrist);
  head.position.y = 1.54;
  wrist.name = 'right wrist';
  wrist.position.set(0.1, 0.22, 0.12);
  const actor = { id: 'stablehand', room: 'castle', head, root };
  castleBodies.set(actor.id, root);
  G.player.pos = new Vec3(-0.6, 0, 0.9);
  const lowered = shotOf(actor, group);
  elbow.position.set(-0.195, 1.49, 0.31);
  const brushing = shotOf(actor, group);
  const target = new Vec3(0, 1.585, 0);
  const sleeve = wrist.localToWorld(wrist.position.clone().multiplyScalar(-0.5));
  for (const aspect of [16 / 9, 9 / 16]) {
    const gap = (shot: typeof lowered) => new Ray(target).lookAt(fitted(shot, aspect).eye).distanceToPoint(sleeve);
    assert.ok(gap(lowered) < 0.05, 'the brush must actually cross the original view');
    t.diagnostic(`${(1000 * gap(lowered)).toFixed(1)} to ${(1000 * gap(brushing)).toFixed(1)} mm`);
    assert.ok(gap(brushing) > 0.1, 'leave the cinched cuff room to move');
  }
  elbow.position.y = 1;
  assert.deepEqual(shotOf(actor, group), lowered);
});
