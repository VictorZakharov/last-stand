// What a hero's save leaves out (slim.ts): only what nothing reads, whoever of the slot saves first, and nothing of his.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slimProfile } from './slim.ts';
import type { Profile } from '../types';

const DAY_MS = 24 * 60 * 60_000;
/** a hero as stored, with `more` of what these tests are about */
const hero = (classId: string, more: object = {}): Profile =>
  ({ classId, equipped: {}, inventory: [], stash: [], records: { runs: 3 }, ...more }) as unknown as Profile;
const plan = (name: string, at: number) => ({ name, at, layout: { chest: { x: 1, z: 2, turn: 3 } }, spots: {}, angles: {} });

test('only the slot\'s newest house is kept, each floor, display and saved layout by its own time', () => {
  const mage = hero('mage', { furniture: { at: 5, layout: { sofa: 1 } }, decorShown: { at: 9, spots: { desk: 'owl' } },
    homePlans: [plan('mine', 4), plan('older', 2), plan('alone', 1)] });
  const ranger = hero('ranger', { furniture: { at: 6, layout: { sofa: 2 } }, decorShown: { at: 8, spots: {} },
    homePlans: [plan('older', 3), plan('newer', 7)] });
  const before = structuredClone(mage);
  const kept = slimProfile(mage, [ranger]);
  assert.equal(kept.furniture, undefined);
  assert.deepEqual(kept.decorShown, mage.decorShown);
  assert.deepEqual(kept.homePlans?.map((p) => p?.name), ['mine', undefined, 'alone']);
  assert.deepEqual(mage, before, 'the hero in play is left as he is');
  const other = slimProfile(ranger, [mage]);
  assert.deepEqual([other.furniture, other.decorShown], [ranger.furniture, undefined]);
  assert.deepEqual(other.homePlans?.map((p) => p?.name), [undefined, 'newer']);
});

test('a house nobody arranged since stays: the same time, a broken one, or none of another hero\'s', () => {
  const mage = hero('mage', { furniture: { at: 5, layout: {} }, homePlans: [plan('mine', 4)] });
  const broken = hero('ranger', { furniture: { at: '9' }, homePlans: [{ at: 9, layout: {} }] });
  for (const others of [[], [hero('warrior')], [broken], [hero('warrior', { furniture: { at: 5, layout: {} } })]]) {
    const kept = slimProfile(mage, others);
    assert.deepEqual([kept.furniture, kept.homePlans], [mage.furniture, mage.homePlans]);
  }
});

test('a collected curio\'s receipt goes, but his newest; one on its way and another hero\'s stay', () => {
  const orders = { 'mage/owl/100': { id: 'owl', at: 0 }, 'mage/bell/300': { id: 'bell', at: 0 },
    'mage/bust/200': { id: 'bust', at: 0 }, 'mage/lyre/400': { id: 'lyre', at: 900 }, 'ranger/owl/50': { id: 'owl', at: 0 } };
  const kept = slimProfile(hero('mage', { curioOrders: orders, decor: ['owl', 'bell', 'bust'] }), []);
  assert.deepEqual(Object.keys(kept.curioOrders!), ['mage/bell/300', 'mage/lyre/400', 'ranger/owl/50']);
  assert.deepEqual(kept.decor, ['owl', 'bell', 'bust'], 'every curio still his');
});

test('a time keeps its day in every time zone, its party and its wave', () => {
  const at = 1_791_645_691_503;
  const time = { t: 261.7, at, with: ['Kenneth'], reached: 24, kills: 933 };
  const [kept] = slimProfile(hero('mage', { records: { trials: { 'survival:crypt': [time] } } }), []).records.trials!['survival:crypt'];
  assert.deepEqual({ ...kept, at }, { t: 261.7, at, with: ['Kenneth'], reached: 24 });
  for (let zone = -12 * 4; zone <= 14 * 4; zone++) {
    const dayOf = (ms: number): number => Math.floor((ms + zone * 15 * 60_000) / DAY_MS);
    assert.equal(dayOf(kept.at), dayOf(at), `${zone / 4} h from UTC`);
  }
});

test('an Insight nearly used up is not used up by its save, and one used up stays so', () => {
  const known = { imp: { used: 899.99, on: true, studied: 2 }, husk: { used: 900, on: false, studied: 1 } };
  const kept = slimProfile(hero('mage', { insights: { met: ['imp'], known, last: 'imp' } }), []).insights!;
  assert.deepEqual(kept, { met: ['imp'], last: 'imp', known: { ...known, imp: { used: 899, on: true, studied: 2 } } });
});

test('saved again it loses nothing more, and a hero with none of it is stored as he is', () => {
  const others = [hero('ranger', { furniture: { at: 9, layout: {} } })];
  const once = slimProfile(hero('mage', { furniture: { at: 5, layout: {} }, homePlans: [plan('mine', 4)] }), others);
  assert.deepEqual(slimProfile(once, others), once);
  assert.deepEqual(slimProfile(hero('mage'), others), hero('mage'));
  assert.doesNotThrow(() => slimProfile(hero('mage', { records: { trials: { x: [null, 3], y: 4 } }, homePlans: {}, insights: {} }), []));
});
