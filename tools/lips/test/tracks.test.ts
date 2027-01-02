// The tracks the game ships (src/audio/<who>/lips.json) against what they were made from: every recording has one, made
// from the recording and the words as they are now, and the engine's mouth goes through each as those sounds are said.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { test } from 'node:test';
import { readWebmHeader } from '../../music/containers.ts';
import { everyLine, nameOf, printOf, readMade, readTracks } from '../kept.ts';
import { curveOf, spokenBy } from '../mouth.ts';
import { readWords } from '../phones.ts';
import { folderOf, SPEAKERS, type Line } from '../script.ts';
import { soundsIn } from '../track.ts';

const LINES = everyLine();
const trackOf = (line: Line): string => readTracks(line.speaker)[line.id] ?? '';
/** how far shut the lips are on every "m", "b" and "p", and pushed out on every "oo" that isn't hurried over, at the
 *  least; and how long one of those is (s: a "you" of 0.03 s is said through whatever lips there are) */
const SHUT = 0.75;
const PUSHED = 0.45;
const UNHURRIED = 0.08;
/** the least a line opens his mouth at its widest */
const OPENS = 0.3;
/** how long a pause must be to be read at its middle (s: in a shorter one he's drawing breath by
 *  then), and how far open
 *  a mouth may be there */
const PAUSE = 0.6;
const AT_REST = 0.02;
/** how close together a sound is looked through (s) */
const CLOSE = 0.01;

/** The most `part` of the mouth reaches in each of `phones` through `track` that lasts `least` seconds. */
function reached(track: string, part: string, phones: readonly string[], least = 0): number[] {
  const at = curveOf(track, part);
  const those = soundsIn(track).filter(({ phone, from, to }) => phones.includes(phone) && to - from >= least);
  return those.map(({ from, to }) => {
    let most = 0;
    for (let seconds = from; seconds <= to; seconds += CLOSE) most = Math.max(most, at(seconds));
    return most;
  });
}

test('every recording is in its script, and has a track made from both as they are now', () => {
  const words = readWords();
  const made = readMade();
  for (const { path, fallback } of LINES) {
    assert.ok(existsSync(path), path);
    if (fallback) assert.ok(existsSync(fallback), fallback);
  }
  const stale = LINES.filter((line) => !trackOf(line) || made[nameOf(line)] !== printOf(line, words)).map(nameOf);
  assert.deepEqual(stale, [], 'npm run lips -- make');
  for (const speaker of SPEAKERS) {
    const written = new Set(LINES.filter((line) => line.speaker === speaker)
      .flatMap(({ path, fallback }) => fallback ? [basename(path), basename(fallback)] : [basename(path)]));
    if (speaker === 'castle') {
      // Rowan's escort is a cutscene. Eight retired road and keep captions have no active dialogue.
      const retired = ['castellan-s8ed3n', 'castellan-ujgmzj', 'gateSergeant-1hqtobt', 'gateSergeant-36eu1v',
        'gateSergeant-g0a5yk', 'housekeeper-7d2mp', 'housekeeper-9yc8s4', 'stablehand-1ccv0dh'];
      for (const id of retired) {
        written.add(id + '.mp3');
        written.add(id + '.webm');
      }
    }
    const unwritten = readdirSync(folderOf(speaker)).filter((file) => /\.(mp3|webm)$/.test(file)
      && !(speaker === 'castle' && file.startsWith('rowan-')) && !written.has(file));
    assert.deepEqual(unwritten, [], `recordings with no line in src/audio/${speaker}/AGENTS.md`);
  }
});

test('each WebM voice line holds one mono Opus track', () => {
  for (const { path } of LINES) {
    if (!path.endsWith('.webm')) continue;
    const { docType, tracks } = readWebmHeader(readFileSync(path));
    assert.equal(docType, 'webm', path);
    assert.equal(tracks.length, 1, path);
    assert.equal(tracks[0].type, 2, path);
    assert.equal(tracks[0].codec, 'A_OPUS', path);
    assert.equal(tracks[0].channels, 1, path);
  }
});

test('a changed word or recording is told', () => {
  const [line] = LINES;
  const other = { ...line, words: line.words.slice(1) };
  assert.notEqual(printOf(other, readWords()), readMade()[nameOf(line)]);
});

test('every track has its words, each begun after the one before it', () => {
  for (const line of LINES) {
    const starts = spokenBy(trackOf(line)).words();
    assert.equal(starts.length, line.words.length, nameOf(line));
    assert.ok(starts.every((start, at) => !at || start > starts[at - 1]), nameOf(line));
  }
});

test('his lips shut on every m, b and p, push out on every oo, and he opens his mouth in every line', () => {
  for (const line of LINES) {
    const track = trackOf(line);
    assert.ok(Math.min(1, ...reached(track, 'shut', ['m', 'b', 'p'])) >= SHUT, `${nameOf(line)}: an m, b or p unshut`);
    assert.ok(Math.min(1, ...reached(track, 'round', ['uw'], UNHURRIED)) >= PUSHED, `${nameOf(line)}: an oo not round`);
    assert.ok(Math.max(...reached(track, 'open', soundsIn(track).map(({ phone }) => phone))) >= OPENS, nameOf(line));
  }
});

test('Odo pauses and resumes with the recording when he offers the wagon escort', () => {
  const track = readTracks('odo').wagon;
  const open = curveOf(track, 'open'), starts = spokenBy(track).words();
  // Gaps in odo-ngy5hg.webm measured at -36 dB, independent of the fitted track.
  // Odo starts shaping "needs", "he's" and "can" just before the sound returns.
  for (const [from, to, word] of [[1.10, 1.62, 3], [3.76, 4.61, 11], [6.31, 7.40, 17]]) {
    assert.ok(open((from + to) / 2) <= AT_REST, `still talking after ${from}s`);
    assert.ok(Math.abs(starts[word] - to) < 0.08, `word ${word} at ${starts[word]}s, expected near ${to}s`);
  }
});

test('his mouth is at rest in the middle of a pause', () => {
  for (const line of LINES) {
    const track = trackOf(line);
    const open = curveOf(track, 'open');
    for (const { phone, from, to } of soundsIn(track)) {
      if (phone === 'x' && to - from > PAUSE) assert.ok(open((from + to) / 2) <= AT_REST, `${nameOf(line)} at ${from}`);
    }
  }
});
