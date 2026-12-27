// The moods marked in what the village's folk say (`{worried}…`, src/data/moods.ts): each one there is, said where it
// begins, and none of it shown.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { feelingsOf, moodAt, MOODS, wordsOf } from '../../../src/data/moods.ts';

/** where lines are written */
const WRITTEN = ['src/audio/bertramSpeech.ts', 'src/core/hollisVoice.ts',
  'src/data/talk.ts', 'src/game/hollisVoice.ts'];
/** a mood's mark, not a template's `${name}` */
const MARK = /(?<!\$)\{(\w+)\}(\s*)/g;

for (const file of WRITTEN) {
  test(`every mood marked in ${file} is one of src/data/moods.ts`, () => {
    const marks = [...readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8').matchAll(MARK)];
    assert.ok(marks.length > 0, 'no line there has a mood');
    const unknown = marks.map(([, name]) => name).filter((name) => !Object.hasOwn(MOODS, name));
    assert.deepEqual(unknown, [], `no such mood; there are ${Object.keys(MOODS).join(', ')}`);
  });
}

test('a line turns through its moods where they are marked, and is shown without them', () => {
  const line = '{worried}Mind the candle! {warm}Come in.';
  assert.equal(wordsOf(line), 'Mind the candle! Come in.');
  const feelings = feelingsOf(line);
  assert.equal(moodAt(feelings, 0), 'worried');
  assert.equal(moodAt(feelings, 0.6), 'worried');
  assert.equal(moodAt(feelings, 0.7), 'warm');
});

test('a line with no mood is said with a plain face, and a mood there is not is passed over', () => {
  assert.equal(moodAt(feelingsOf('What else?'), 0.5), 'calm');
  assert.deepEqual(feelingsOf('{hungry}What else?'), []);
  assert.equal(wordsOf('{hungry}What else?'), 'What else?');
});
