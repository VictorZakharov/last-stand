// The partner's chess chair as `lab coop --scenarios chess-chair` judges it (node/coopChairJudge.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bothMoved, deeperThanHis, judgeChair, lagOf } from '../node/coopChairJudge.mjs';

const LAG = 12;
const FRAMES = 240;

/** A sit's log: he walks round, the chair drawn out 48 cm and back in, his left hand on it, his right by his side. */
function sit(frame) {
  const share = Math.min(1, Math.max(0, frame / FRAMES));
  const drawn = 0.48 * Math.sin(Math.PI * share) ** 2;
  return {
    drawn, at: [share, share * share], facing: 0, down: share, own: false, taken: true,
    head: 1.6 - 0.5 * share, lit: share <= 0 || share >= 1,
    wrists: [[0, 1, 0.2], [0, 1, -share]], ankles: [[0, 0, 0], [0, 0, 0]],
  };
}

const own = Array.from({ length: FRAMES + 60 }, (_, frame) => sit(frame));
const shown = own.map((_, frame) => sit(frame - LAG));
/** the last frames, where his own chair is back in its place exactly */
for (const log of [own, shown]) for (const frame of log.slice(-20)) frame.drawn = 0;

test('his copy\'s lag is found by the way he went', () => {
  assert.equal(lagOf(own, shown), LAG);
});

test('a chair that follows him passes', () => {
  assert.deepEqual(judgeChair(own, shown, 1000 / 60).problems, []);
});

test('a chair that never moves is a problem', () => {
  const still = shown.map((frame) => ({ ...frame, drawn: 0 }));
  const { problems } = judgeChair(own, still, 1000 / 60);
  assert.ok(problems.some((each) => /chair was 4\d\.\d cm off/.test(each)), problems.join('; '));
});

test('a chair moved at each report alone, 20 a second, is a problem', () => {
  const stepped = shown.map((frame, index) => ({ ...frame, drawn: shown[index - index % 12].drawn }));
  const { problems } = judgeChair(own, stepped, 1000 / 60);
  assert.ok(problems.some((each) => /cm in a frame/.test(each)), problems.join('; '));
});

test('a chair left out of its place, or free as he draws it, is a problem', () => {
  const last = shown.length - 1;
  const left = shown.map((frame, index) => ({ ...frame, ...(index < last ? { taken: false } : { drawn: 0.02 }) }));
  const { problems } = judgeChair(own, left, 1000 / 60);
  assert.ok(problems.some((each) => /left 2\.0 cm out/.test(each)));
  assert.ok(problems.some((each) => /free for his partner/.test(each)));
});

test('a hand off the chair where he holds it is a problem, a free hand anywhere none', () => {
  const swung = shown.map((frame) => ({ ...frame, wrists: [frame.wrists[0], [0.3, 1, 0]] }));
  assert.deepEqual(judgeChair(own, swung, 1000 / 60).problems, []);
  const hung = shown.map((frame) => ({ ...frame, wrists: [[0.1, 1, 0.2], frame.wrists[1]] }));
  const { problems } = judgeChair(own, hung, 1000 / 60);
  assert.ok(problems.some((each) => /hands were 10\.0 cm off/.test(each)), problems.join('; '));
});

test('an old pose shown for one frame is a problem', () => {
  const flashed = [...shown];
  flashed[100] = { ...shown[100], wrists: [[0.3, 1.2, -0.1], shown[100].wrists[1]] };
  const { problems } = judgeChair(own, flashed, 1000 / 60);
  assert.ok(problems.some((each) => /flashed into another pose at frame 100/.test(each)), problems.join('; '));
});

test('his body hopping up for a frame is a problem', () => {
  const hopped = [...shown];
  hopped[290] = { ...shown[290], head: shown[290].head + 0.029 };
  const { problems } = judgeChair(own, hopped, 1000 / 60);
  assert.ok(problems.some((each) => /hopped 2\.9 cm in a frame at frame 290/.test(each)), problems.join('; '));
});

test('his copy bending a frame later than he does is no hop', () => {
  const bent = (log, from) => log.map((frame, index) => (
    { ...frame, head: frame.head - 0.027 * Math.min(4, Math.max(0, index - from)) }));
  const { problems } = judgeChair(bent(own, 268), bent(shown, 268 + LAG + 1), 1000 / 60);
  assert.deepEqual(problems.filter((each) => /hopped/.test(each)), []);
});

test('his hand left glowing on his partner\'s screen is a problem', () => {
  const { problems } = judgeChair(own, shown.map((frame) => ({ ...frame, lit: true })), 1000 / 60);
  assert.ok(problems.some((each) => /glowed on one screen alone for 2\d\d frames/.test(each)), problems.join('; '));
});

test('his copy deeper in the chair than he is on his own game is a problem, as deep none', () => {
  const inSeat = (part, depth) => ({ part, into: 'the chair\'s seat', depth, at: '12', frames: 4 });
  const his = [inSeat('his right shin', 0.05)];
  assert.deepEqual(deeperThanHis(his, [inSeat('his right shin', 0.055)]), []);
  assert.match(deeperThanHis(his, [inSeat('his right shin', 0.13)])[0], /right shin 13\.0 cm .* \(his own 5\.0\)/);
  assert.match(deeperThanHis([], [inSeat('his left shin', 0.02)])[0], /left shin 2\.0 cm .* \(his own 0\.0\)/);
});

test('frames both heroes moved it are counted', () => {
  const moving = [true, true, false].map((moves) => ({ own: moves }));
  assert.equal(bothMoved(moving, [{ own: false }, { own: true }, { own: true }]), 1);
});
