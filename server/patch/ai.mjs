// What AI heroes on the server must bear, in one arena: whole parties of them and parties shared with players, played
// against mob players who take foes over, then made again from their saves and played on beside the ones that never
// stopped. What they say and the whole state after must be the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiSpecs } from './aiSpecs.ts';
import { createFight } from './dist/server/fight.js';
import { play, playOn } from './played.mjs';

const PARTY = 4;
/** the ticks a fight made again is played on for, and how many of its saves are tried */
const ON = 60, TRIED = 3;
/** the most a save may take: a room keeps two groups' in 512 KB */
const MOST = 200_000;

/** A fight of `players` heroes a player's and the rest of the party AI heroes. */
const fightOf = ({ players, wave, level, seed, ...rest }) => ({
  players, wave, seed, aiLevel: level, ai: aiSpecs(PARTY - players, wave, level, seed), every: 30, ...rest,
});

/** What each AI hero did: the kinds of act he told of (`aie`), and how often he said where he stood. */
function deeds(played) {
  const heroes = played.options.ai.map(() => ({ acts: new Set(), reports: 0 }));
  for (const text of played.said.flat()) {
    const [, data] = JSON.parse(text);
    if (data.t === 'aip') heroes[data.i].reports++;
    if (data.t === 'aie') for (const act of data.a) heroes[data.i].acts.add(act.t);
  }
  return heroes;
}

const standing = ({ heroes }, slot) => heroes.find((hero) => hero.slot === slot).alive;

/** The fight played, and made again from `TRIED` of its saves and any `more` of them. */
async function madeAgain(t, options, more = () => []) {
  const played = await play(createFight, options);
  assert.deepEqual(played.saves.flatMap((save) => save.problems), []);
  const heroes = deeds(played);
  for (const { acts, reports } of heroes) {
    assert.ok(acts.has('fire'), 'a hero who cast nothing: ' + [...acts]);
    assert.ok(reports > options.ticks / 3, reports + ' reports of a hero');
  }
  assert.ok(options.players || heroes.some(({ acts }) => acts.has('hurt')), 'none was struck');
  assert.ok(played.said.flat().some((text) => text.includes('"t":"vsy"')), 'no foe was taken over');
  const { kills } = played.saves.at(-1);
  assert.ok(kills > 10, kills + ' kills');
  const saves = played.saves.filter(({ tick }) => tick + ON <= options.ticks);
  const spread = Array.from({ length: TRIED }, (_, i) => saves[Math.floor((i + 0.5) / TRIED * saves.length)]);
  for (const save of [...spread, ...more(played.saves)]) await playOn(createFight, played, save, ON);
  const most = Math.max(...played.saves.map((save) => save.text.length));
  t.diagnostic(`${kills} kills, up to ${Math.max(...played.saves.map((save) => save.foes))} foes, ${most} bytes at most`);
  assert.ok(most <= MOST, most + ' bytes');
  return played;
}

export function checkAi(biome) {
  test(biome + ': four AI heroes', { timeout: 120_000 }, async (t) => {
    const played = await madeAgain(t, fightOf({ biome, players: 0, level: 'expert', wave: 8, seed: 1, ticks: 1200 }));
    // (the canary: the mob players' steering turned the other way from a save on)
    const save = played.saves[Math.floor(played.saves.length / 2)];
    const turned = played.inputs.map((sent, tick) => tick < save.tick ? sent
      : sent.map(([ch, data, from]) => [ch, data.t === 'vsc' ? { ...data, mx: -data.mx, mz: -data.mz } : data, from]));
    await assert.rejects(playOn(createFight, { ...played, inputs: turned }, save, 300), /differs at tick/);
  });

  test(biome + ': two players beside two AI heroes, who raise the one that falls', { timeout: 120_000 }, async (t) => {
    const falls = 300, fallen = 1;
    const downAt = (saves) => saves.findIndex((save) => !standing(save, fallen));
    const played = await madeAgain(t, fightOf({ biome, players: 2, level: 'expert', wave: 5, seed: 2, ticks: 900, falls }),
      (saves) => [saves[downAt(saves)]]);
    const after = played.saves.slice(downAt(played.saves));
    assert.ok(after.some((save) => standing(save, fallen)), 'nobody raised the player');
  });

  test(biome + ': four in a late crowd', { timeout: 120_000 }, async (t) => {
    await madeAgain(t, fightOf({ biome, players: 0, level: 'expert', wave: 22, seed: 11, ticks: 900 }));
  });
}
