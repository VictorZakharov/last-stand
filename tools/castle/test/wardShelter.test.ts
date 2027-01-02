// Exercise the walkers with their real task and tool clocks. The room-scale
// weather lab checks paths through the built ward. Here a single missed route
// and a second shower on the walk back are reproducible on a small stage.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Alder parks his shears and Wren waits for Needle before sheltering', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'ward-shelter',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/castle/company.ts')) return code + '\nexport { Walker };';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev: 0}, TRAMPLES_FROM = Infinity';
        if (id.endsWith('/world/walkPath.ts')) {
          return `
            export function stands() { return true; }
            export const stage = { attempts: 0, miss: false };
            export function wayTo(x, z, tx, tz) {
              stage.attempts++;
              const found = !stage.miss;
              stage.miss = false;
              return { found, points: [[(x + tx) / 2, (z + tz) / 2], [tx, tz]] };
            }`;
        }
      },
    }],
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { equip } = await load('world/castle/acts');
  const { Routine } = await load('world/castle/routine');
  const { Walker } = await load('world/castle/company');
  const { Jess, FIST } = await load('world/castle/fist');
  const { needle } = await load('world/castle/birds');
  const { weather } = await load('game/weatherState');
  const { stage } = await load('world/walkPath');
  const { CASTLE_FOLK, PLACES } = await load('data/castle');
  const { inFrame } = await load('data/castlePlan');
  const { GARDEN_FOLK, byFountain, ROTUNDA } = await load('data/castleGarden');
  const mat = new LitMaterial(), mats = new Proxy({}, { get: () => mat });
  const dt = 1 / 30;
  for (const id of ['gardener', 'falconer']) {
    const garden = id === 'gardener';
    const { round } = [...CASTLE_FOLK, ...GARDEN_FOLK].find(p => p.id === id);
    const look = outfit(id), j = buildHumanoid({ skin: mat }, proportions(look), true);
    j.root.scale.setScalar(look.tall);
    const size = look.woman ? 0.94 : 1.05;
    const hands = { L: jointsOf(j.handL, 1, size), R: jointsOf(j.handR, -1, size) };
    const body = bodyOf(j, null, hands, false, 0);
    const group = new Node();
    group.add(j.root);
    const routine = new Routine(id, 0, false);
    const chat = { step: () => false, pose: body.pose };
    const bird = garden ? undefined : needle(group);
    const walker = new Walker(body, id, round, 0, equip(id, body, mats), 0, { group, mats, horses: [] },
      false, [], routine, false, chat, undefined, undefined, garden ? undefined : new Jess(body, mats));
    const blade = j.root.getObjectByName('shears blade')?.parent;
    const hook = j.root.getObjectByName('apron clip');
    const clipped = () => !!hook && blade?.parent === hook;
    const [x, z] = garden ? byFountain(ROTUNDA.east, 0) : inFrame(PLACES.mews, -0.4, 1.9);
    const distance = () => Math.hypot(j.root.position.x - x, j.root.position.z - z);
    const initial = j.root.position.clone();
    let time = 0, hour = 12;
    const step = () => {
      const at = j.root.position.clone();
      walker.update(dt, time += dt, null, hour);
      bird?.update(time, dt);
      assert.ok(at.distanceTo(j.root.position) < 0.06, id + ' jumped at ' + time);
      if (walker.shelter && walker.walking && walker.detour === walker.shelter.out) {
        if (garden) assert.ok(clipped());
        else assert.ok(FIST.held && !FIST.airborne && bird.at.distanceTo(FIST.at) < 0.01);
      }
    };
    function until(check: () => boolean, limit: number, what: string) {
      for (let n = 0; n < limit * 30 && !check(); n++) step();
      assert.ok(check(), id + ' missed ' + what + ' at ' + time);
    }
    weather.shelter = false;
    step();
    if (garden) until(() => routine.action === 'prune' && routine.u > 0.31, 7, 'pruning');
    else until(() => FIST.away && FIST.whistle > 0.3, 22, 'flight');
    weather.shelter = true;
    stage.miss = garden;
    stage.attempts = 0;
    if (garden) {
      until(() => stage.attempts > 0, 3, 'first route attempt');
      for (let k = 0; k < 6; k++) step();
      assert.equal(stage.attempts, 1);
      until(clipped, 6, 'apron transfer');
    } else {
      until(() => !FIST.away, 22, 'return flight');
      until(() => !FIST.airborne, 10, 'landing');
      assert.equal(stage.attempts, 0);
      assert.ok(distance() > 1);
    }
    until(() => distance() < 0.01, 30, 'shelter');
    t.diagnostic(id + ' sheltered after ' + time.toFixed(2) + ' s from first task');
    for (let k = 0; k < 100; k++) {
      step();
      assert.ok(distance() < 0.01);
      if (garden) assert.ok(clipped());
      else assert.ok(FIST.held && !FIST.airborne && bird.at.distanceTo(FIST.at) < 0.01);
    }
    weather.shelter = false;
    until(() => distance() > 1.6, 6, 'walk back');
    weather.shelter = true;
    until(() => distance() < 0.01, 7, 'second shelter');
    weather.shelter = false;
    until(() => !walker.shelter && !walker.walking && !!routine.action, 38, 'resumed job');
    if (garden) {
      assert.ok(!clipped());
      assert.ok(j.root.position.distanceTo(initial) < 0.01, 'the same flower bed');
      const paused = j.root.position.clone();
      weather.shelter = true;
      until(() => !!walker.shelter, 3, 'brief rain');
      weather.shelter = false;
      until(clipped, 3, 'brief transfer');
      until(() => !walker.shelter && !clipped() && !!routine.action, 8, 'same job');
      assert.ok(j.root.position.distanceTo(paused) < 0.01);
    } else {
      assert.ok(round.some(({ at }: { at: number[] }) =>
        Math.hypot(at[0] - j.root.position.x, at[1] - j.root.position.z) < 0.01));
    }
    weather.shelter = true;
    until(() => distance() < 0.01, 46, 'third shelter');
    hour = 18.05;
    until(() => walker.shift === 'supper', 5, 'supper');
    assert.ok(!walker.shelter);
    if (garden) assert.ok(clipped());
    else {
      assert.equal(FIST.held, false);
      assert.ok(FIST.airborne);
      until(() => !FIST.airborne, 2, 'return to the block at supper');
    }
  }
});
