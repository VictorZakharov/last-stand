// Seat the guards from their actual rosters with unpainted rigs. Keep the
// social register, shift clocks, grips, gait and head joints live.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('the castle watch hears and faces its visitors', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'watch-talk',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/castle/company.ts')) {
          return code.replace('yield* folkSteps(', 'makeBody(')
            + '\nlet makeBody;export function supply(f){makeBody=f}';
        }
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/world/rooms.ts')) return 'export const keepApart = () => {};';
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev: 0}, TRAMPLES_FROM = Infinity';
        if (id.endsWith('/world/walkPath.ts')) {
          return 'export function wayTo(x,z,a,b){return {found:true,points:[[a,b]]}} export const stands=()=>true';
        }
      },
    }],
  });
  t.after(() => vite.close());
  const load = (id: string) => vite.ssrLoadModule('/src/' + id + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { Company, supply } = await load('world/castle/company');
  const { HIGH_HANDS } = await load('data/castleHigh');
  const { CELLAR_HANDS } = await load('data/castleCellars');
  const { CASTLE_HANDS, CASTLE_FOLK } = await load('data/castle');
  const { GARDEN_FOLK } = await load('data/castleGarden');
  const { neighbours } = await load('game/social');
  const { G } = await load('state');
  const mat = new LitMaterial(), mats = new Proxy({}, { get: () => mat });
  supply((id: string, colour: number | undefined, post: number) => {
    const look = outfit(id, colour, post);
    const j = buildHumanoid({ skin: mat }, proportions(look), true);
    j.root.scale.setScalar(look.tall);
    const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
    return bodyOf(j, null, hands, id === 'guard', post);
  });
  const dt = 1 / 30;
  function post(room: string, roster: unknown[], folk: unknown[] = [], hour = 12) {
    neighbours.clear();
    G.arena = { room };
    G.player = { pos: new Vec3(0, 0, 1e3), obj: new Node() };
    const group = new Node();
    const floor = room === 'castle' ? {} : { storey: group, floorId: room };
    const company = new Company({ group, mats, obstacles: [], ...floor });
    Array.from(company.seating(roster, folk));
    let clock = 0;
    function step(now = hour) {
      clock += dt;
      for (const walker of company.walkers) walker.update(dt, clock, null, now);
    }
    step();
    step();
    return { group, step, guard: company.walkers[0] };
  }
  await t.test('the upper watch speaks upstairs and never answers from the cellar', () => {
    const { group, step } = post('castleHigh', HIGH_HANDS);
    assert.deepEqual([...neighbours.keys()], ['castleHigh:guard:0', 'castleHigh:guard:1']);
    group.visible = false;
    step();
    assert.equal(neighbours.size, 0);
    group.visible = true;
    G.arena.room = 'castleCellars';
    step();
    assert.equal(neighbours.size, 0);
    post('castleCellars', CELLAR_HANDS);
    assert.deepEqual([...neighbours.keys()], ['castleCellars:guard:0']);
  });

  await t.test('the gardener can chat to the falconer at the watch fire with the shears put away', () => {
    const folk = [...GARDEN_FOLK, ...CASTLE_FOLK.filter((p: { id: string }) => p.id === 'falconer')];
    const { guard: gardener, step } = post('castle', [], folk, 18.25);
    const alder = neighbours.get('castle:gardener:0');
    const wren = neighbours.get('castle:falconer:0');
    assert.ok(alder && wren);
    const apart = alder.root.position.distanceTo(wren.root.position);
    assert.ok(apart > 0.36 && apart < 3.65);
    assert.ok(gardener.rest.packed && !gardener.walking);
    assert.equal(wren.busy, false);
    assert.equal(alder.busy, false, 'parked shears block conversation at supper');
    for (const [speaker, listener] of [[alder, wren], [wren, alder]]) {
      speaker.cue = { active: true, speaking: speaker === alder, open: 0, round: 0, peer: listener.id,
        look: listener.head.getWorldPosition(new Vec3()) };
    }
    for (let i = 0; i < 60; i++) step();
    for (const speaker of [alder, wren]) {
      const at = speaker.head.getWorldPosition(new Vec3());
      const gaze = new Vec3(0, 0, 1).transformDirection(speaker.head.matrixWorld);
      const off = gaze.angleTo(speaker.cue.look.clone().sub(at));
      t.diagnostic(speaker.role + ' at supper ' + (off * 180 / Math.PI).toFixed(1) + ' degrees off');
      assert.ok(off < 0.43);
    }
    step(18.5);
    assert.equal(alder.cue, null);
    assert.equal(wren.cue, null);
  });

  await t.test('the gatehouse round brings a watchman to the archer with both on duty', async test => {
    const { GATE, WALLS, walkAt } = await load('data/castlePlan');
    const { onGatehouse } = await load('world/castle/gateView');
    const { setRelief, setAloft } = await load('world/ground');
    // The gatehouse patch alone. Check both boots against the full plan below.
    const deck = WALLS.top;
    setRelief({ n: 3, half: 40, cell: 40, heights: new Float32Array(9),
      upper: { heights: new Float32Array(9).fill(deck), top: deck, from: 3, stair: [] } });
    setAloft(true);
    test.after(() => setRelief(null));
    const posts = [];
    for (const [i, hand] of CASTLE_HANDS.entries()) {
      if (hand.up !== deck || !onGatehouse(...hand.round[0].at)) continue;
      assert.equal(i % 2, posts.length % 2, 'preserve the watch assignment');
      posts.push(hand);
    }
    assert.equal(posts.length, 3);
    const { guard, step } = post('castle', posts);
    const { root, j } = guard.body;
    const spear = root.getObjectByName('spear shaft');
    const center = root.position.clone();
    const archer = neighbours.get('castle:archer:2'), sentry = neighbours.get('castle:guard:0');
    assert.ok(archer && sentry);
    let reached = 0, home = 0, elapsed = 0, still = 0, separation = Infinity, clearance = Infinity;
    let soleLow = Infinity, soleHigh = -Infinity;
    const sole = new Vec3(), previous = center.clone();
    // The front parapet (gate.ts) runs 0.12 m beyond the floor, 24 cm
    // thick on each side. The drums are open onto the deck.
    const front = GATE.z + GATE.deep + 0.12 - 0.24;
    while (elapsed < 85) {
      step();
      elapsed += dt;
      const p = root.position;
      assert.equal(p.y, deck);
      assert.ok(p.distanceTo(previous) < 0.04, 'no jump on arrival or departure');
      previous.copy(p);
      assert.ok(Math.abs(p.x - GATE.x) < GATE.half - 1);
      const at = spear.getWorldPosition(sole);
      clearance = Math.min(clearance, front - at.z, front - p.z - 0.3);
      for (const ankle of [j.ankleL, j.ankleR]) {
        ankle.getWorldPosition(sole);
        assert.equal(walkAt(sole.x, sole.z), deck, 'boots stay on the roof');
        soleLow = Math.min(soleLow, sole.y - deck);
        soleHigh = Math.max(soleHigh, sole.y - deck);
      }
      const apart = p.distanceTo(archer.root.position);
      separation = Math.min(separation, apart);
      if (guard.walking) continue;
      still += dt;
      if (!guard.stop) {
        if (reached) break;
        home += dt;
      } else if (!reached && !sentry.busy && !archer.busy && apart < 3.65) {
        reached = elapsed;
        const viewer = new Vec3(GATE.x + 3.65, deck, GATE.z);
        for (const actor of [archer, sentry]) {
          const d = actor.root.position.distanceTo(viewer);
          assert.ok(d > 2.48 && d < 7, 'in earshot without a direct talk prompt');
        }
        for (const [a, b] of [[viewer, p], [viewer, archer.root.position], [p, archer.root.position]]) {
          for (let n = 0; n <= 30; n++) {
            const point = a.clone().lerp(b, n / 30);
            assert.equal(walkAt(point.x, point.z), deck);
            if (point.z < front - 0.05) continue;
            assert.ok(point.x > GATE.x + GATE.drum.apart - GATE.drum.r + 0.25);
            assert.ok(Math.hypot(point.x - GATE.x - GATE.drum.apart, point.z - GATE.drum.z) < GATE.drum.r - 0.3);
          }
        }
      }
    }
    test.diagnostic(`home ${home.toFixed(1)}, met ${reached.toFixed(1)}, back ${elapsed.toFixed(1)} s`);
    test.diagnostic(`separation ${separation.toFixed(2)}, parapet ${clearance.toFixed(2)} m`);
    test.diagnostic(`ankles ${soleLow.toFixed(3)} to ${soleHigh.toFixed(3)} m`);
    assert.ok(reached && elapsed < 85 && center.distanceTo(root.position) < 0.001);
    assert.ok(home / elapsed > 0.6 && still / elapsed > 0.8);
    assert.ok(clearance > 0.5 && separation > 2);
    guard.done = posts[0].round[0].secs;
    for (let i = 0; i < 50; i++) step();
    assert.ok(guard.walking && root.position.distanceTo(center) > 0.3);
    step(2);
    assert.ok(!root.visible && !neighbours.has(sentry.id));
    step(10);
    step(10);
    assert.ok(root.visible && neighbours.has(sentry.id));
    assert.ok(root.position.distanceTo(center) < 0.001);
  });

  for (const [job, index] of [['inner gate', 2], ['road patrol', 4], ['tower archer',
    CASTLE_HANDS.findIndex((h: { bow?: boolean }) => h.bow)]] as const) {
    await t.test(job + ' acknowledges a visitor behind him without leaving his post', () => {
      const { guard, step } = post('castle', [CASTLE_HANDS[index]]);
      const { root, j } = guard.body;
      if (job === 'road patrol') {
        for (let k = 0; k < 360 && !guard.walking; k++) step();
        assert.ok(guard.walking);
        for (let k = 0; k < 42; k++) step();
      }
      const start = root.position.clone();
      const actor = neighbours.get('castle:' + (job === 'tower archer' ? 'archer' : 'guard') + ':0');
      assert.ok(actor, job + ' is available');
      const look = root.localToWorld(new Vec3(0.13, 1.58, -1.4));
      actor.cue = { active: true, prompted: true, speaking: true, open: 0, round: 0, elapsed: 0, look };
      for (let k = 0; k < 55; k++) step();
      assert.ok(actor.cue, 'must not drop the visitor while turning');
      const ahead = j.head.getWorldPosition(new Vec3());
      const offset = new Vec3(0, 0, 1).transformDirection(j.head.matrixWorld).angleTo(look.clone().sub(ahead));
      t.diagnostic(job + ' gaze ' + (offset * 180 / Math.PI).toFixed(1) + ' degrees off');
      assert.ok(offset < 0.32);
      assert.ok(start.distanceTo(root.position) < 0.24, 'came to a stop');
      actor.cue = null;
      for (let k = 0; k < 75; k++) step();
      if (guard.sentry) assert.ok(guard.sentry.arrived, 'ready for relief');
      if (job === 'road patrol') assert.ok(start.distanceTo(root.position) > 0.5, 'resumed patrol');
    });
  }
});
