// Use the real War Table lineup and headless round referee. No models,
// skills or rendering are needed for falls already reported to the host.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('War Table doubles judge the last fighter and preserve the deciding point', async t => {
  const stubs: Record<string, string> = {
    'combat/damage': 'DAMAGE_TYPES, hurtByRival',
    'combat/projectiles': 'clearProjectiles',
    'core/audio': 'sfx',
    'core/timers': 'clearTimers',
    'entities/rival': 'Rival',
    'fx/effects': 'clearEffects',
    'game/aiHeroes': 'aiHeroSpecs, startAiHeroes, endAiHeroes',
    'ui/floaters': 'floatText',
    'world/collision': 'resolveWorld',
  };
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'duel-referee',
      load(id) {
        const names = stubs[id.split('/src/').pop()!.replace(/\.ts$/, '')];
        if (names) return 'export let ' + names + ';';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
  const { G } = await load('state');
  const { PVP } = await load('data/balance');
  const { aiDuelSetup } = await load('game/aiDuel');
  const { newDuel, updateDuel, duelFall, quitDuel, duelQuit } = await load('game/duel');
  const { duelObjective } = await load('ui/duelHud');

  function tick(dt: number) {
    G.time += dt;
    updateDuel(dt);
  }

  function start(size = 2, wins = 1, practice = true) {
    const team = Array.from({ length: 2 * size }, (_, slot) => ({
      slot, alive: true, life: 100, stats: { maxLife: 100 },
      reset() { this.alive = true; },
    }));
    G.time = 0;
    G.run = null;
    G.player = team[0];
    G.players = [G.player];
    const setup = aiDuelSetup({ ground: 'crypt', aSide: size, seed: 123, level: 'medium', wins });
    assert.deepEqual(setup.parts, team.map(p => [p.slot, p.slot < size ? 0 : 1]));
    const d = newDuel(practice ? setup : { ...setup });
    assert.equal(d.practice, practice);
    G.players = team;
    G.run = { duel: d, started: 0 };
    tick(0);
    tick(PVP.countdown);
    assert.equal(d.phase, 'fight');
    function fall(slot: number) {
      team[slot].alive = false;
      team[slot].life = 0;
      duelFall(team[slot]);
    }
    return { d, fall, team };
  }

  await t.test('both sides fall within the last fighter’s trade window, then restart', () => {
    const { d, fall, team } = start();
    fall(0);
    tick(0.35);
    fall(1);
    tick(0.10);
    assert.equal(d.phase, 'fight', 'judged from the first casualty');
    fall(2);
    fall(3);
    tick(0.31);
    assert.equal(d.last, 'draw');
    assert.deepEqual(d.score, [0, 0]);
    tick(PVP.between);
    assert.equal(d.round, 2);
    assert.equal(d.judgeAt, -1);
    assert.ok(team.every(p => p.alive && p.life === 100));
    tick(PVP.countdown);
    fall(2);
    fall(3);
    tick(PVP.trade + 0.01);
    assert.equal(duelObjective(d), 'The duel is over');
    quitDuel();
    assert.equal(d.winner, 0);
    assert.deepEqual(d.score, [1, 0]);
  });

  await t.test('a late quit by the winning side cannot reverse its victory', () => {
    const { d, fall, team } = start(1, 1, false);
    fall(0);
    tick(PVP.trade + 0.01);
    duelQuit(team[1]);
    assert.equal(d.winner, 1);
    assert.deepEqual(d.score, [0, 1]);
  });

  await t.test('a missing survivor ends the round, not a first-to-three match', () => {
    const { d, fall, team } = start(2, 3, false);
    fall(2);
    tick(PVP.trade + 0.01);
    assert.equal(d.phase, 'fight');
    team.pop();
    tick(0.01);
    tick(PVP.trade + 0.01);
    assert.deepEqual(d.score, [1, 0]);
    assert.equal(duelObjective(d), 'The next round is coming');
    quitDuel();
    assert.equal(d.winner, 1, 'forfeits still count before the deciding point');
  });
});
