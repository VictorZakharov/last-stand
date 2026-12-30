// The classes' data as the icons tool reads it (skills.mjs, keyData.mjs): on a made-up class, then on the game's own
// classes, each of whose skills must have words for the key diagrams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page } from '../draw.mjs';
import { NOTES, classKeys, keysIn } from '../keyData.mjs';
import { wordsFitted } from '../keys.mjs';
import { classSkills, skillsIn } from '../skills.mjs';

/** a class's data as the game writes it, cut down */
const SOURCE = `export const TEST: ClassDef = {
  id: 'test', name: 'Tester', accent: '#a0b0c0',
  skills: [
    { key: 'mouse0', impl: 'boltA', name: 'Bolt A', school: 'arcane', icon: { glyph: 'x', color: '#112233' } },
    { key: 'mouse0', impl: 'boltF', name: 'Bolt F', school: 'fire', channel: true, icon: { color: '#445566' } },
    { key: 'mouse2', impl: 'guard', name: 'Guard', needs: 'shield', fallback: { dual: 'fangs' }, icon: {} },
    { key: '1', impl: 'fangs', name: 'Fangs', draw: { time: 1 }, icon: { color: '#778899' } },
    { key: '1', impl: 'later', name: 'Later', icon: { color: '#aabbcc' } },
    { key: '2', impl: 'charge', name: 'Charge', holds: 'crossbow', swap: 'rain', draw: 0.2, snap: true, icon: {} },
    { key: '2', impl: 'rain', name: 'Rain', holds: 'bow', swap: 'charge', channel: true, icon: {} },
    { key: '3', impl: 'vines', name: 'Vines', draw: 0.9, styles: { crossbow: { draw: 0.2, snap: true } }, icon: {} },
  ],
};`;

test("skills are read in order, each with its own icon's colour, white without one", () => {
  const skills = skillsIn(SOURCE);
  const order = ['boltA', 'boltF', 'guard', 'fangs', 'later', 'charge', 'rain', 'vines'];
  assert.deepEqual(skills.map((skill) => skill.impl), order);
  assert.equal(skills[0].colour, '#112233');
  assert.equal(skills[2].colour, '#778899');
});

test("a key's schools are listed last first, its fallbacks after it, and the last skill listing a key wins", () => {
  const keys = keysIn(SOURCE);
  assert.equal(keys.name, 'Tester');
  assert.equal(keys.accent, '#a0b0c0');
  const left = keys.keys.get('mouse0');
  assert.deepEqual(left.map((bound) => [bound.impl, bound.gear, bound.held]), [
    ['boltF', 'Fire staff', true],
    ['boltA', 'Arcane staff', false],
  ]);
  const right = keys.keys.get('mouse2');
  assert.deepEqual(right.map((bound) => [bound.impl, bound.gear, bound.held]), [
    ['guard', 'With a shield', false],
    ['fangs', 'A weapon in each hand', true],
  ]);
  assert.deepEqual(keys.keys.get('1').map((bound) => bound.impl), ['later']);
  assert.deepEqual(keys.keys.get('q'), []);
});

test("a crossbow's skill comes after the bow's it takes the place of, and a shot let go on a tap isn't held", () => {
  const { keys } = keysIn(SOURCE);
  assert.deepEqual(keys.get('2').map((bound) => [bound.impl, bound.gear, bound.held, Boolean(bound.swapped)]), [
    ['rain', '', true, false],
    ['charge', 'Crossbow', false, true],
  ]);
  // (drawn with a bow, whatever a crossbow makes of it)
  assert.deepEqual(keys.get('3').map((bound) => [bound.impl, bound.held]), [['vines', true]]);
});

test('words that take more lines than their card has are refused, by the skill they are on', () => {
  const { context } = page(10, 10, 'black');
  const bound = { impl: 'rattlebox', name: 'Full Auto', held: true, gear: 'Crossbow' };
  assert.throws(() => wordsFitted(context, bound, 1, 1), /Full Auto/);
  assert.deepEqual(wordsFitted(context, bound, 1e4, 1), [NOTES.rattlebox]);
});

test("every class of the game's binds every key, each skill with words for the diagram", () => {
  const classes = classSkills();
  assert.ok(classes.size >= 3);
  for (const classId of classes.keys()) {
    for (const [key, bound] of classKeys(classId).keys) {
      assert.ok(bound.length > 0, `${classId} ${key}`);
      for (const skill of bound) {
        assert.ok(skill.impl in NOTES, `${classId} ${skill.impl}`);
      }
    }
  }
});
