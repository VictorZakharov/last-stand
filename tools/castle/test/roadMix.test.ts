import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { donkeyMix, Hoofbeats, roadsideMix } from '../../../src/core/sounds/roadMix.ts';
import { GATE } from '../../../src/data/castlePlan.ts';
import { BANK, EAST_SILL, roadX, WAGON_END } from '../../../src/data/wagon.ts';

test('the bridge sounds the same approached from either room, without an escort', () => {
  for (const dx of [-2, 0, 1.3]) {
    const bank = roadsideMix(false, roadX(WAGON_END) + dx, WAGON_END);
    const arch = roadsideMix(true, GATE.x + dx, BANK);
    assert.ok(Math.abs(bank.water - arch.water) < 1e-8 && bank.water > 0.8);
    assert.equal(arch.trees + bank.trees, 0);
  }
  assert.equal(roadsideMix(true, GATE.x, 39.6).water, 1);
  assert.equal(roadsideMix(true, GATE.x, 14).water, 0);
  assert.equal(roadsideMix(false, roadX(110), 110).water, 0);
  assert.equal(roadsideMix(false, roadX(110), 110).trees, 1);
  assert.equal(roadsideMix(false, roadX(EAST_SILL), EAST_SILL).trees, 0);
});

test('each bearing hoof sounds once, with a silent reset and no clops while standing', () => {
  const hoof = new Hoofbeats();
  const step = (a: number, b: number, fresh = false) => hoof.landings([{ step: a }, { step: b }], fresh);
  assert.equal(step(-1, -1), 0);
  assert.equal(step(0.3, -1), 0);
  assert.equal(step(-1, 0.14), 1);
  assert.equal(step(-1, 0.62), 0);
  assert.equal(step(-1, -1), 2);
  assert.equal(step(-1, -1), 0);
  assert.equal(step(0.91, 0.15), 0);
  assert.equal(step(-1, -1, true), 0);
  assert.equal(donkeyMix(14, 2).gain, 0);
  assert.ok(donkeyMix(3, 2).gain > donkeyMix(7, 2).gain);
  assert.equal(donkeyMix(3, 2).pan, -donkeyMix(3, -2).pan);
});

test('a film captures real ambient triggers on game time without a running audio device', async () => {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { search: '?hour=12' } });
    type Sounds = typeof import('../../../src/core/sounds/highroad.ts');
    const sound = await vite.ssrLoadModule('/src/core/sounds/highroad.ts') as Sounds;
    const { G } = await vite.ssrLoadModule('/src/state.ts') as typeof import('../../../src/state.ts');
    const heard: string[] = [];
    const stop = sound.observeHighroad(name => heard.push(name));
    const at = { x: roadX(110), z: 110 };
    const camera = { matrixWorld: { elements: [1, 0, 0] } };
    Object.assign(G, { arena: { room: 'wagon' }, camera, player: { pos: at } });
    const listen = sound.donkeySounds('wagon');
    for (let i = 0; i <= 120; i++) {
      G.time = i / 30;
      sound.hearHighroad(false, at.x, at.z);
      listen([{ step: i < 5 ? 0.75 : -1, hind: true }], at, false);
    }
    G.time = 5;
    sound.hearHighroad(true, GATE.x, 39.6);
    sound.ravenLift(at.x + 2, at.z);
    sound.wagonRewardSound();
    // The wagon is on the road group's coordinates before the hero
    // leaves the village. Its front hoof is already audible there.
    const offset = { x: 30, z: -143 };
    const hoof = { x: at.x - offset.x, z: at.z - offset.z };
    const inTown = sound.donkeySounds('wagon', offset);
    Object.assign(G.arena, { room: null });
    inTown([{ step: 0.7, hind: false }], hoof, false);
    inTown([{ step: -1, hind: false }], hoof, false);
    stop();
    sound.wagonRewardSound();
    assert.deepEqual(heard, [
      'wind', 'birds', 'clop', 'wind', 'wind', 'wind', 'snort', 'river', 'wings', 'reward', 'clop',
    ]);
  } finally {
    if (location) Object.defineProperty(globalThis, 'location', location);
    else Reflect.deleteProperty(globalThis, 'location');
    await vite.close();
  }
});
