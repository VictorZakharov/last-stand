// `classSkillsIn`: a class file's id and skills, as `lab skillskept` reads another commit's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classSkillsIn } from '../node/mainSkills.mjs';

const RANGER = `
const ranger: ClassDef = {
  id: 'ranger', name: 'Ranger', model: 'ranger',
  skills: [
    {
      key: 'mouse0', impl: 'nockShot', name: 'Nockshot',
    },
    {
      key: '3', impl: 'moonleap', name: 'Moonleap',
    },
    {
      key: '3', impl: 'snarebloom', name: 'Snarebloom Arrow',
    },
  ],
};`;

test('reads the class id and every skill in order', () => {
  assert.deepEqual(classSkillsIn(RANGER), {
    id: 'ranger',
    skills: [
      { key: 'mouse0', impl: 'nockShot' },
      { key: '3', impl: 'moonleap' },
      { key: '3', impl: 'snarebloom' },
    ],
  });
});

test('a file naming no class is none', () => {
  assert.equal(classSkillsIn('export const CLASSES = { mage, warrior, ranger };'), null);
});
