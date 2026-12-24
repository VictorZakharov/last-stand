// A hero changed on both sides by bytes, weighed by progress (cloudSettle.ts): a save's stamps alone never ask the
// player to throw a copy away; a real change on both sides still does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameProgress, settleBoth, type Entries } from './cloudSettle.ts';
import type { Profile } from '../types';

const PROFILE = 'last-stand.profile.mage.v1';
const LOADOUT = 'last-stand-loadout-mage-fire';
const HOUR = 3_600_000;
const BASE_TIME = 1_765_000_000_000;

interface Hero { runs: number; bestWave: number; stash: string[]; saved: number; sum: string }

/** A mage as stored: his profile's JSON, stamped and signed last as `signedProfile` writes it, and a loadout. */
function stored(hero: Hero, keysReversed = false): Entries {
  const body: Record<string, unknown> = { classId: 'mage', records: { runs: hero.runs, bestWave: hero.bestWave },
    stash: hero.stash.map((id) => ({ id, rarity: 'epic' })), saved: hero.saved, sum: hero.sum };
  const keys = Object.keys(body);
  const ordered = keysReversed ? Object.fromEntries(keys.reverse().map((key) => [key, body[key]])) : body;
  return { [PROFILE]: JSON.stringify(ordered), [LOADOUT]: '1:fireball,2:frostnova' };
}

const synced: Hero = { runs: 47, bestWave: 61, stash: ['a', 'b'], saved: BASE_TIME, sum: 's0' };
/** the same hero saved again with nothing new: a reload's save, hours on */
const restamped = (hours: number, sum: string): Hero => ({ ...synced, saved: BASE_TIME + hours * HOUR, sum });
/** the hero played on: a run more, an item more */
const played = (hours: number, sum: string, item: string): Hero =>
  ({ ...synced, runs: synced.runs + 1, stash: [...synced.stash, item], saved: BASE_TIME + hours * HOUR, sum });

/** main's rule: a part changed is one whose bytes differ (cloud.ts `canon`) */
const bytesDiffer = (a: Entries, b: Entries): boolean => JSON.stringify(a) !== JSON.stringify(b);

test('the owner\'s case: the same progress on both sides, stamped hours apart, is no conflict', () => {
  const base = stored(synced);
  const cloud = stored(restamped(0.1, 's1'));
  const here = stored(restamped(5, 's2'));
  // (the canary: by bytes, as main tells it, each side changed and they differ: main asked the player)
  assert.ok(bytesDiffer(here, base) && bytesDiffer(cloud, base) && bytesDiffer(here, cloud));
  assert.equal(settleBoth(here, base, cloud), 'same');
});

test('his gear shared out between the stores as he loads, in another order, is the same progress', () => {
  const before = JSON.parse(stored(synced)[PROFILE]) as Record<string, unknown>;
  const stash = before.stash as unknown[];
  const shared = { ...before, inventory: [stash[1]], stash: [stash[0]], saved: BASE_TIME + HOUR, sum: 's1' };
  const loaded = { ...stored(synced), [PROFILE]: JSON.stringify(shared) };
  assert.ok(sameProgress(loaded, stored(synced)));
  // (played on the other device meanwhile: the cloud's is taken, not asked about)
  assert.equal(settleBoth(loaded, stored(synced), stored(played(2, 's2', 'c'))), 'download');
});

test('a piece gone from his gear is progress, whichever store held it', () => {
  assert.ok(!sameProgress(stored({ ...synced, stash: ['a'] }), stored(synced)));
});

test('a profile written with its keys in another order is the same progress', () => {
  assert.ok(sameProgress(stored(synced), stored(synced, true)));
});

test('played on another device, only restamped here: the cloud\'s is taken', () => {
  const base = stored(synced);
  assert.equal(settleBoth(stored(restamped(1, 's1')), base, stored(played(2, 's2', 'c'))), 'download');
});

test('played here, only restamped in the cloud: this device\'s goes up', () => {
  const base = stored(synced);
  assert.equal(settleBoth(stored(played(2, 's2', 'c')), base, stored(restamped(1, 's1'))), 'upload');
});

test('played on both sides: the player still chooses', () => {
  const base = stored(synced);
  assert.equal(settleBoth(stored(played(2, 's2', 'c')), base, stored(played(3, 's3', 'd'))), 'conflict');
});

test('a change beside the profile (a loadout) is progress too', () => {
  const base = stored(synced);
  const here = { ...stored(restamped(1, 's1')), [LOADOUT]: '1:frostnova,2:fireball' };
  const cloud = stored(played(2, 's2', 'c'));
  assert.equal(settleBoth(here, base, cloud), 'conflict');
  assert.ok(!sameProgress(here, stored(synced)));
});

test('an entry on one side alone is progress', () => {
  const extra = { ...stored(synced), 'last-stand.stash-filter.mage.v1': 'epic' };
  assert.ok(!sameProgress(extra, stored(synced)));
});

test('a profile that won\'t parse is told by its bytes', () => {
  assert.ok(sameProgress({ [PROFILE]: '{broken' }, { [PROFILE]: '{broken' }));
  assert.ok(!sameProgress({ [PROFILE]: '{broken' }, { [PROFILE]: '{broke' }));
});

test('a copy from before saves left out what nothing reads is the same progress as one after', () => {
  const orders = { 'mage/owl/1': { id: 'owl', at: 0 }, 'mage/bell/2': { id: 'bell', at: 0 } };
  const full = JSON.stringify({ classId: 'mage', records: {}, saved: 1, furniture: { at: 5, layout: { sofa: 1 } }, curioOrders: orders });
  const slim = JSON.stringify({ classId: 'mage', records: {}, saved: 2, curioOrders: { 'mage/bell/2': orders['mage/bell/2'] } });
  const arranged = { classId: 'ranger', furniture: { at: 9, layout: {} } } as unknown as Profile;
  assert.ok(sameProgress({ [PROFILE]: slim }, { [PROFILE]: full }, [arranged]));
  // (arranged here since the other hero did: that's this hero's change)
  const moved = full.replace('"at":5', '"at":10');
  assert.ok(!sameProgress({ [PROFILE]: slim }, { [PROFILE]: moved }, [arranged]));
  assert.ok(!sameProgress({ [PROFILE]: slim }, { [PROFILE]: full }), 'no other hero has arranged the house');
});

test('a copy with the fight server\'s long ids is the same progress as one with them cut short', () => {
  const long = `o${'7a'.repeat(16)}`;
  const of = (id: string, saved: number): Entries => stored({ ...synced, stash: ['a', id], saved });
  assert.ok(sameProgress(of(long, 1), of(long.slice(0, 11), 2)));
  assert.ok(!sameProgress(of(long, 1), of(`o${'7b'.repeat(5)}`, 2)));
});
