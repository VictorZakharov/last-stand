// `lab bosshabits`' verdicts, on meetings made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { habitsRead } from '../node/bossHabitsRead.mjs';

const meeting = (habit, change = {}) => ({
  boss: 'colossus', habit, hero: 'mage', seconds: 60, slams: 0, bolts: 0, slamsBegun: 20, fansBegun: 10, deepest: 3,
  missed: [1, 2, 3], ...change,
});

test('a runner nothing lands on is a problem, one it catches is not', () => {
  assert.equal(habitsRead([meeting('runs')]).problems.length, 1);
  assert.equal(habitsRead([meeting('runs', { bolts: 9 })]).problems.length, 0);
});

test('slams on one who walks out are a problem past a prop now and then', () => {
  assert.equal(habitsRead([meeting('leaves', { slams: 1 })]).problems.length, 0);
  assert.match(habitsRead([meeting('leaves', { slams: 5 })]).problems[0], /can't be left/);
});

test('a line says the hits a minute over all the time and heroes', () => {
  const { lines } = habitsRead([meeting('runs', { bolts: 10 }), meeting('runs', { bolts: 20, hero: 'ranger' })]);
  assert.match(lines[0], /15\.0 bolts of 10\.0 volleys/);
  assert.match(lines[0], /mage 10\.0, ranger 20\.0/);
  assert.match(lines[0], /2\.0 m off him/);
});
