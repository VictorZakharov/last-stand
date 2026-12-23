// Shadowed words are drawn once for each shadow, the words themselves last, never over again (src/ui/overlay/paint.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawText, OUTLINE } from '../../../src/ui/overlay/paint.ts';

/** What `drawText` draws in a style with `shadows`: each fill's colour and the shadow under it. */
function drawn(t, shadows) {
  const before = { document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
  t.after(() => Object.assign(globalThis, before));
  globalThis.document = { documentElement: {}, querySelector: () => null };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  const fills = [];
  const context = {
    fillText(text) { fills.push([text, this.fillStyle, this.shadowColor, this.shadowBlur, this.shadowOffsetY]); },
    fillRect() { fills.push(['line', this.fillStyle, this.shadowColor]); },
  };
  const words = { text: 'Ysolde', w: 40, h: 16, ascent: 12 };
  drawText(context, words, 0, 0, { face: 'display', size: 12, color: '#fc6', shadows, underline: true }, 2);
  return { fills, context };
}

test('words with no shadow are drawn once', (t) => {
  const { fills } = drawn(t, undefined);
  assert.deepEqual(fills, [['Ysolde', '#fc6', 'transparent', 0, 0], ['line', '#fc6', 'transparent']]);
});

test('words with one shadow are drawn once, over it', (t) => {
  const { fills, context } = drawn(t, [{ x: 0, y: 1, blur: 3, color: '#000' }]);
  assert.deepEqual(fills, [['Ysolde', '#fc6', '#000', 6, 2], ['line', '#fc6', 'transparent']]);
  assert.equal(context.shadowBlur, 0);
});

test('more shadows are a draw each, the first listed on top with the words', (t) => {
  const { fills } = drawn(t, OUTLINE);
  assert.deepEqual(fills.slice(0, -1), [['Ysolde', '#000', '#000', 12, 0], ['Ysolde', '#fc6', '#000', 4, 2]]);
});
