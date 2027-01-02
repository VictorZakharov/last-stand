// The tour voice's boundary finding on takes whose answer is known: stops at a steady pace with a pause between
// stops, and a shorter one inside a stop that must not be taken for a boundary.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSilences, pickBoundaries, type Silence } from '../tourClips.ts';

const PACE = 14;

/** A take of stops `lengths` long (characters) at PACE, 0.5 s between stops, with a 0.35 s pause in the middle of every
 *  stop: its silences and where each stop really ends. */
function take(lengths: number[]): { silences: Silence[]; ends: number[]; total: number } {
  const silences: Silence[] = [];
  const ends: number[] = [];
  let at = 0;
  lengths.forEach((length, i) => {
    const seconds = length / PACE;
    silences.push({ start: at + seconds / 2, end: at + seconds / 2 + 0.35 });
    at += seconds + 0.35;
    if (i < lengths.length - 1) {
      silences.push({ start: at, end: at + 0.5 });
      ends.push(at + 0.25);
      at += 0.5;
    }
  });
  return { silences, ends, total: at };
}

test('the stops\' own gaps are chosen, not the pauses inside them', () => {
  const lengths = [80, 120, 70, 150, 100, 60];
  const { silences, ends, total } = take(lengths);
  const picked = pickBoundaries(silences, lengths, 0, total);
  assert.equal(picked.length, lengths.length - 1);
  picked.forEach((s, i) => assert.ok(Math.abs((s.start + s.end) / 2 - ends[i]) < 0.01, `boundary ${i}`));
});

test('ffmpeg\'s silencedetect log is read', () => {
  const log = '[silencedetect @ 0x1] silence_start: 4.29\n[silencedetect @ 0x1] silence_end: 4.78 | '
    + 'silence_duration: 0.49\n';
  assert.deepEqual(parseSilences(log), [{ start: 4.29, end: 4.78 }]);
});

test('too few silences is an error', () => {
  assert.throws(() => pickBoundaries([{ start: 1, end: 1.5 }], [10, 10, 10], 0, 3));
});
