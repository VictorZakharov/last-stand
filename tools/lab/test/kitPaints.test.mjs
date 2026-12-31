// Per-frame UI text/picture paint and restale budgets (`src/ui/kit/kitCounts.ts`):
// - `mayRestale` honours the pixel cap after its first restale so large stale banners never pile up on resize;
// - `paintWhole('bar')` isolates the bar's atomic swap from unrelated stale panels in the same frame;
// - invisible `paintedUnshown` panels (`drawn = false`) stay under the pixel cap during `refittedFrames`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const clock = { now: 1000, moving: false, fitted: 0 };
globalThis.kitPaintsTest = clock;

const STAND_INS = {
  '../../core/perfClock': 'export const perfClock = { now: () => globalThis.kitPaintsTest.now };',
  '../../core/tuning': 'export const tunable = (_name, defs) => defs;',
  '../scale':
    'export const SCALE_FITS = { get fitted() { return globalThis.kitPaintsTest.fitted; } }; export const ' +
    'sizeMoving = () => globalThis.kitPaintsTest.moving;',
  '../domCache': 'export const takeKeptWrites = () => {};',
};
registerHooks({
  resolve(specifier, context, next) {
    const standIn = context.parentURL?.endsWith('/src/ui/kit/kitCounts.ts') ? STAND_INS[specifier] : undefined;
    if (standIn === undefined) return next(specifier, context);
    return { url: `data:text/javascript,${encodeURIComponent(standIn)}`, shortCircuit: true };
  },
});

const { beginPaints, labelsWaiting, mayPaint, mayQuietPaint, mayRestale, paintWhole, textsSharpened } = await import(
  '../../../src/ui/kit/kitCounts.ts'
);

test('mayRestale caps large stale pictures by the frame pixel budget without starving the first one', () => {
  beginPaints();
  assert.equal(mayRestale(200_000), true);
  assert.equal(mayRestale(100_000), false);
  assert.equal(labelsWaiting(), true);
});

test('mayRestale defers when missing paints already spent the frame pixel budget', () => {
  beginPaints();
  assert.equal(mayPaint('ui', 220_000, true), true);
  assert.equal(mayRestale(40_000), false);
  assert.equal(labelsWaiting(), true);
});

test('mayQuietPaint shares the 12-picture budget with mayRestale without inflating textsSharpened', () => {
  beginPaints();
  const before = textsSharpened();
  for (let i = 0; i < 8; i++) assert.equal(mayQuietPaint(4_000), true);
  for (let i = 0; i < 4; i++) assert.equal(mayRestale(4_000), true);
  assert.equal(mayQuietPaint(4_000), false);
  assert.equal(mayRestale(4_000), false);
  assert.equal(textsSharpened() - before, 4);
  assert.equal(labelsWaiting(), true);
});

test('paintWhole defers all stale sharpens and quiet resize paints so atomic swaps only paint missing pieces', () => {
  paintWhole('bar');
  beginPaints();
  assert.equal(mayPaint('bar', 200_000, true), true);
  assert.equal(mayPaint('bar', 200_000, true), true);
  assert.equal(mayRestale(10_000), false);
  assert.equal(mayQuietPaint(10_000), false);
  assert.equal(labelsWaiting(), true);
});

test('refittedFrames lets visible missing texts paint while holding invisible paintedUnshown panels to budget', () => {
  clock.fitted++;
  beginPaints();
  assert.equal(mayPaint('hud', 300_000, true), true);
  assert.equal(mayPaint('hud', 100_000, true), true);
  // Invisible (`drawn = false`) panels do not bypass the pixel cap already spent by visible texts.
  assert.equal(mayPaint('ui', 100_000, false), false);
  assert.equal(labelsWaiting(), true);
});
