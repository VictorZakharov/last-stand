import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Pip sounds farther away in the room above the cage', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, Vec3 } = await load('engine/api/index');
  const { finchFlight } = await load('world/hearthfinch');
  const { hearthfinch, cageMix } = await load('core/sounds/hearthfinch');
  const { TAVERN_LOFT } = await load('data/houses/tavern');
  const { G } = await load('state');
  const { placeLife } = await load('net/placeLife');
  const old = hearthfinch.sing;
  t.after(() => { hearthfinch.sing = old; });
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false } });
  t.after(() => {
    if (doc) Object.defineProperty(globalThis, 'document', doc);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  G.arena = { room: 'tavern' };
  G.camera = new Node();
  const obj = new Node(), head = new Node();
  head.position.y = 1.56;
  obj.add(head);
  G.player = { pos: new Vec3(3.65, 0, 3.5), obj, model: { joints: { head } } };
  function listen(floor: number) {
    // The hero's navigation point stays at ground level on both floors.
    obj.position.set(G.player.pos.x, floor, G.player.pos.z);
    const cage = new Node(), feet = new Node();
    cage.position.set(4.95, 1.24, 3.5);
    cage.add(feet);
    const update = finchFlight({
      feet, body: new Node(), head: new Node(), eyes: new Node(), bill: new Node(),
      tail: new Node(), crest: new Node(), wings: [],
    }, () => false);
    const calls = new Map<string, { gain: number; pan: number }>();
    hearthfinch.sing = (kind: string, distance: number, right: number) => calls.set(kind, cageMix(distance, right));
    placeLife.lived = 1 / 30;
    for (let frame = 0; frame <= 38 * 30; frame++) {
      placeLife.time = frame / 30;
      update();
    }
    return calls;
  }
  const downstairs = listen(0), upstairs = listen(TAVERN_LOFT.top);
  for (const kind of ['chirp', 'wings', 'feet']) {
    const low = downstairs.get(kind)!, high = upstairs.get(kind)!;
    assert.ok(low && high, 'missing ' + kind);
    t.diagnostic(kind + ' gain, downstairs ' + low.gain.toFixed(3) + ', upstairs ' + high.gain.toFixed(3));
    assert.ok(low.gain > 0.4 && high.gain > 0 && high.gain < low.gain / 4);
    assert.ok(low.pan > 0 && high.pan > 0);
  }
});
