// The studio's command line (arguments.mjs), by Node, no page.
import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error a plain module of the command line's, with no types of its own
import { readArguments, readSets, readTries } from '../arguments.mjs';

test('values set are read by their paths, a list by its commas', () => {
  assert.deepEqual(readSets('keeperPicks.crouch=0.2;keeperBroom.at=0.4,-0.3,0.1'), [
    { path: 'keeperPicks.crouch', value: [0.2] },
    { path: 'keeperBroom.at', value: [0.4, -0.3, 0.1] },
  ]);
  assert.throws(() => readSets('crouch=0.2'), /name\.field=number/);
  assert.throws(() => readSets('keeperPicks.crouch=low'), /name\.field=number/);
});

test('one value is tried in turn, or whole sets of them', () => {
  assert.deepEqual(readTries('keeperPicks.crouch=0|0.2'), [
    [{ path: 'keeperPicks.crouch', value: [0] }],
    [{ path: 'keeperPicks.crouch', value: [0.2] }],
  ]);
  assert.deepEqual(readTries('a.b=1;c.d=2|a.b=3'), [
    [{ path: 'a.b', value: [1] }, { path: 'c.d', value: [2] }],
    [{ path: 'a.b', value: [3] }],
  ]);
});

test('the keeper\'s task is read with its own switches', () => {
  const words = '--keeper stoke --from walk --after 30 --near right --views back,left --at 0.5,1 --name poker'
    .split(' ');
  const asked = readArguments(words);
  assert.deepEqual(asked.keeper, { task: 'stoke', from: 'walk', after: 30, seconds: 3, near: 'right' });
  assert.deepEqual(asked.views, ['back', 'left']);
  assert.deepEqual(asked.moments, [0.5, 1]);
  assert.equal(asked.name, 'poker');
});

test('the scholar\'s round is read as the keeper\'s task is', () => {
  const asked = readArguments(['--scholar', 'browse', '--from', 'getting up from his table', '--seconds', '2']);
  assert.deepEqual(asked.scholar, { task: 'browse', from: 'getting up from his table', after: 0, seconds: 2 });
  assert.equal(asked.keeper, null);
});

test('who walks is read as the keeper\'s task is', () => {
  const asked = readArguments(['--walker', 'smith', '--from', 'carry', '--seconds', '7']);
  assert.deepEqual(asked.walker, { task: 'smith', from: 'carry', after: 0, seconds: 7 });
  assert.equal(asked.keeper, null);
});

test('a Warrior film and its separate join accept the same simulation rate', () => {
  const film = ['--walker', 'warrior', '--film'];
  assert.equal(readArguments(film).fps, undefined);
  assert.equal(readArguments([...film, '--fps', '60']).fps, 60);
  assert.equal(readArguments(['great-chain.json', '--film', '--fps', '60']).fps, 60);
  assert.throws(() => readArguments(['great-chain.json', '--fps', '60']), /--fps/);
  assert.equal(readArguments(['--join', 'stop', '--fps', '60']).fps, 60);
  assert.throws(() => readArguments([...film, '--fps', '120']), /--fps/);
  assert.throws(() => readArguments(['--walker', 'smith', '--film', '--fps', '60']), /--fps/);
});

test('a Warrior can film all shield takes for joining on another machine', () => {
  const asked = readArguments([
    '--walker', 'warrior', '--weapon', 'Mace', '--shield', '--film', '--frames', '--fps', '60',
  ]);
  assert.equal(asked.walker.shield, true);
  assert.equal(asked.walker.weapon, 'Mace');
  assert.equal(asked.frames, true);
  assert.throws(() => readArguments(['--walker', 'smith', '--shield']), /--shield/);
  assert.throws(() => readArguments(['--walker', 'warrior', '--frames']), /--film/);
});

test('the merchant\'s task is read as the keeper\'s is', () => {
  const asked = readArguments(['--merchant', 'stock', '--from', 'first jar', '--seconds', '2.4']);
  assert.deepEqual(asked.merchant, { task: 'stock', from: 'first jar', after: 0, seconds: 2.4 });
  assert.equal(asked.scholar, null);
});

test('a studio is kept up or stopped with nothing to play; anything else needs a motion', () => {
  assert.equal(readArguments(['--keep']).keep, true);
  assert.equal(readArguments(['--stop']).stop, true);
  assert.throws(() => readArguments([]), /a motion's file/);
  assert.throws(() => readArguments(['--keeper', 'stoke', '--fast']), /no option --fast/);
});
