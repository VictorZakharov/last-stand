// How to play's rules (`.help-text` in src/ui/html/help.html, the notice board's sheet) and the tutorial's bank step
// (src/data/tutorial.ts) held to what the game plays (#957: the sheet spoke of an arena, of a bank moving everything
// found into the inventory with the rest to the stash, and of Play together "in the lobby"): the portals'
// battlegrounds, a bank keeping the best that fits and discarding the rest, a boss every `WAVES.bossEvery`th wave, and
// co-op opened at its own places for up to `COOP.maxPlayers` heroes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COOP, RUN } from '../../../src/data/balance.ts';
import { WAVES } from '../../../src/data/waves.ts';
import { TUTORIAL } from '../../../src/data/tutorial.ts';

const read = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

/** The sheet's rules as a reader sees them: the `.help-text` block, its tags and runs of space taken out. */
function rules() {
  const html = read('src/ui/html/help.html');
  const block = html.match(/<div class="help-text">([\s\S]*?)<\/div>/);
  assert.ok(block, 'help.html has its .help-text');
  return block[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const ORDINALS = { 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 10: 'tenth' };

test('the rules name the battlegrounds the portals lead to, not an arena', () => {
  const village = read('src/data/village.ts');
  const text = rules();
  for (const place of ['Crypt', 'Thornwood']) {
    assert.ok(village.includes(`'Portal to the ${place}'`), `the village has a portal to the ${place}`);
    assert.ok(text.includes(place), `the rules name the ${place}`);
  }
  assert.ok(!/arena/i.test(text), 'no arena: a run is fought in the Crypt or the Thornwood');
});

test('a bank keeps the best that fits in both stores and discards the rest', () => {
  assert.ok(RUN.stores.inventory > 0 && RUN.stores.stash > 0, 'both stores hold gear');
  for (const text of [rules(), TUTORIAL.flatMap((s) => s.steps).find((t) => t.id === 'bank').why]) {
    assert.match(text, /best gear that fits in your inventory and stash/);
    assert.match(text, /discarded/);
    assert.doesNotMatch(text, /keeps all you carry|everything you found|goes to your stash/);
  }
});

test('a boss comes as often as the waves say', () => {
  assert.ok(rules().includes(`Every ${ORDINALS[WAVES.bossEvery]} wave, a boss comes`));
});

test('Play together is named at its places, for as many heroes as a room takes', () => {
  const text = rules();
  assert.ok(read('src/data/places/campfire.ts').includes("name: 'Campfire', verb: 'Play together'"));
  assert.ok(read('src/data/houses/tavern.ts').includes("name: 'Party Board', verb: 'Play together'"));
  assert.match(text, /Play together at the campfire or the tavern's Party Board/);
  assert.ok(text.includes(`up to ${WORDS[COOP.maxPlayers]} heroes`), `a room takes ${COOP.maxPlayers}`);
  assert.doesNotMatch(text, /in the lobby/);
});
