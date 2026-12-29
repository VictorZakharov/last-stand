// The basic attack kept on the left button as a loadout loads (src/loot/loadoutFit.ts `keepAttack`, #999): a warrior
// back from a two-hander to a sword and shield found his left button empty, saved so in the shield's loadout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROSSBOW_KEYS, defaultLoadout, fit, forStyle, keepAttack, rekeyed, SKILL_KEYS, usableWith,
  weaponStyle } from '../../../src/loot/loadoutFit.ts';
import ranger from '../../../src/data/classes/ranger.ts';
import warrior from '../../../src/data/classes/warrior.ts';

const SWORD_AND_SHIELD = { weapon: true, shield: true, twoHanded: false, offWeapon: false };
const BARE = { weapon: false, shield: false, twoHanded: false, offWeapon: false };

/** A loadout with every key empty, `over` laid on it. */
const loadout = (over = {}) => ({ ...Object.fromEntries(SKILL_KEYS.map((key) => [key, null])), ...over });

test('an empty left button gets the attack back', () => {
  const l = keepAttack(warrior, loadout({ mouse2: 'raiseShield' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, 'cleave');
});

test('with empty hands it is the fists', () => {
  assert.equal(keepAttack(warrior, loadout(), BARE).mouse0, 'savageFists');
});

test('an attack moved to another key stays there, the left button empty', () => {
  const l = keepAttack(warrior, loadout({ 1: 'cleave' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, null);
  assert.equal(l[1], 'cleave');
});

test('another skill on the left button stays', () => {
  const l = keepAttack(warrior, loadout({ mouse0: 'tempest' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, 'tempest');
});

const held = (weapon) => ({ weapon, twoHanded: !!weapon, shield: false, offWeapon: null });

test('a crossbow has a bar of its own, and every other bow keeps the one saved before', () => {
  assert.equal(weaponStyle(ranger, held('Crossbow')), 'crossbow');
  for (const base of [...ranger.bases.weapon.filter((each) => each !== 'Crossbow'),
    null]) assert.equal(weaponStyle(ranger, held(base)), null);
});

test('no key of the ranger\'s first bar is empty or can\'t be cast, with any weapon or none', () => {
  for (const base of [...ranger.bases.weapon, null]) {
    const bar = defaultLoadout(ranger, held(base));
    for (const key of SKILL_KEYS) {
      const def = ranger.skills.find((each) => each.impl === bar[key]);
      assert.ok(def && usableWith(def, held(base)), `${base}: ${key} ${bar[key]}`);
    }
  }
});

test('a bow\'s saved keys take the crossbow\'s skills where they were bound, and come back', () => {
  const saved = loadout({ mouse2: 'arrowRain', 2: 'fanShot', 1: 'strawman' });
  const cross = fit(ranger, { ...saved }, held('Crossbow'));
  assert.deepEqual([cross.mouse2, cross[2], cross[1], cross[3]], ['powderhead', 'rattlebox', 'strawman', null]);
  assert.deepEqual(fit(ranger, { ...cross }, held('Longbow')), saved);
});

test('a crossbow\'s bar saved by its first keys takes the new ones, once, and any other stays', () => {
  const first = loadout({ mouse2: 'powderhead', 2: 'rattlebox' });
  const moved = rekeyed({ ...first }, undefined);
  assert.deepEqual([moved.mouse2, moved[2]], ['rattlebox', 'powderhead']);
  assert.deepEqual(rekeyed({ ...first }, CROSSBOW_KEYS), first);
  const own = loadout({ mouse2: 'powderhead', 2: 'strawman' });
  assert.deepEqual(rekeyed({ ...own }, undefined), own);
});

test('a crossbow\'s drawn shots are all full on a tap', () => {
  for (const def of ranger.skills.filter((each) => each.draw && each.holds !== 'bow' && each.impl !== 'nockShot'
    && each.impl !== 'crimsonFlight'))
  {
    assert.equal(forStyle(def, 'crossbow').minDraw, 1, def.impl);
    assert.equal(forStyle(def, 'crossbow').snap, true, def.impl);
  }
});
