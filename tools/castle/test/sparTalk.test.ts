// Both sparring rigs keep their own weapons. Only substitute unpainted materials
// and omit the costume while measuring contacts and the conversation window.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('recruits speak only between complete rounds on the sand', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'spar-talk',
      transform(code, id) {
        if (id.endsWith('/castle/folk.ts')) return code + '\nexport { bodyOf };';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (path: string) => vite.ssrLoadModule('/src/' + path + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf, fistAxisLocal } = await load('entities/models/hands');
  const { outfit, proportions, PRACTICE } = await load('world/castle/outfit');
  const { bodyOf } = await load('world/castle/folk');
  const { practiceArms } = await load('world/castle/acts');
  const { Sparring } = await load('world/castle/spar');
  const { neighbours, advanceSocial } = await load('game/social');
  const { holdHour } = await load('game/clock');
  const { G } = await load('state');
  const mat = new LitMaterial(), mats = new Proxy({}, { get: () => mat });
  const visitor = new Node();
  visitor.position.set(-10.6, 0, 9.5);
  G.arena = { room: 'castle' };
  G.player = { pos: visitor.position, obj: visitor };
  const pair = [0, 1].map(k => {
    const look = outfit('recruit', PRACTICE[k]);
    const j = buildHumanoid({ skin: mat }, proportions(look), true);
    j.root.scale.setScalar(look.tall);
    const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
    return bodyOf(j, null, hands, false, k);
  });
  const weapons = pair.map((body, k) => practiceArms(body, mats, !k));
  const blades = pair.map(body => body.root.getObjectByName('practice sword'));
  const dt = 1 / 30, eye = visitor.position.clone().setY(1.56);
  const answer = { active: true, prompted: true, speaking: true, open: 0.5, round: 0, elapsed: 1, look: eye };
  const point = new Vec3(), boss = new Vec3();
  for (const speaker of [0, 1]) {
    holdHour(12);
    const bout = new Sparring(pair, weapons);
    const hits = new Set<string>();
    let frame = 0;
    function runTo(seconds: number) {
      while (frame < seconds * 30) {
        advanceSocial(dt);
        bout.update(dt, ++frame * dt);
        for (const [k, body] of pair.entries()) {
          const tip = blades[k].localToWorld(point.set(0, 0.86, 0));
          const shield = weapons[1 - k].shield.localToWorld(boss.set(0, 0, 0.078));
          if (tip.distanceTo(shield) < 0.06) hits.add(body.root.userData.task);
          if (neighbours.size) {
            const grip = body.hands.R;
            const centre = grip.vis.localToWorld(fistAxisLocal(grip, 0.016, point));
            assert.ok(centre.distanceTo(blades[k].getWorldPosition(boss)) < 0.003);
            assert.ok(blades[k].localToWorld(point.set(0, 0.86, 0)).y > 1.7, 'sword out of guard');
          }
        }
        if (frame <= 19 * 30) assert.equal(neighbours.size, 0, 'prompt during the bout');
      }
    }
    runTo(20);
    assert.equal(hits.size, 10);
    hits.clear();
    assert.equal(neighbours.size, 2);
    const recruit = neighbours.get('castle:recruit:' + speaker);
    assert.ok(recruit.head.getWorldPosition(point).distanceTo(eye) < 2.48);
    recruit.cue = answer;
    const marks = pair.map(body => body.root.position.clone());
    runTo(35);
    assert.ok(Math.abs(recruit.head.rotation.y) > 0.45, 'did not look at the visitor');
    for (const [k, body] of pair.entries()) assert.ok(body.root.position.distanceTo(marks[k]) < 1e-4);
    assert.equal(hits.size, 0);
    recruit.cue = null;
    runTo(54);
    assert.equal(neighbours.size, 0);
    assert.ok(hits.size >= 5, 'did not resume the drill');
    runTo(62);
    assert.equal(neighbours.size, 2);
    const nextMark = recruit.root.position.clone();
    recruit.cue = answer;
    runTo(65);
    assert.ok(recruit.root.position.distanceTo(nextMark) < 1e-4, 'orbit reset on a later conversation');
    holdHour(19);
    runTo(66);
    assert.equal(neighbours.size, 0);
    assert.equal(recruit.cue, null);
    assert.ok(pair.every(body => !body.root.visible));
  }

  holdHour(12);
  const lastCall = new Sparring(pair, weapons);
  visitor.position.set(-11.6, 0, 12);
  lastCall.update(dt, 25);
  assert.equal(neighbours.size, 0, 'offered a conversation through the nearer recruit');
  visitor.position.set(-10.6, 0, 9.5);
  lastCall.update(dt, 26.25);
  const late = neighbours.get('castle:recruit:0');
  late.cue = answer;
  lastCall.update(0.08, 26.33);
  assert.equal(late.cue, answer, 'missed the last prompt on a long frame');
  for (let i = 1; i <= 90; i++) lastCall.update(dt, 26.33 + i * dt);
  assert.equal(neighbours.get(late.id), late);
  G.arena.room = 'castleKeep';
  lastCall.update(dt, 29.33 + dt);
  assert.equal(late.cue, null);
  assert.equal(neighbours.size, 0);

  G.arena.room = 'castle';
  visitor.position.set(-12.2, 0, 10);
  const crossing = new Sparring(pair, weapons);
  for (let i = 0; i < 125; i++) {
    crossing.update(0.08, 20 + i * 0.08);
    assert.equal(neighbours.size, 2, 'swung with visitor standing between the recruits');
  }
});
