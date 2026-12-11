// A skill's glyph slot shaded at a quarter of its colour (src/ui/kit/theme.ts `faint`, painted by ui/slotFace.ts): the
// page's slot gives the colour as the browser reads it back, `rgb(185, 140, 255)`, and `rgb(...)40` threw in the
// canvas, so every panel with a skill without a painted icon stopped drawing (Backhand, #982; Staveswipe, #904).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faint } from '../../../src/ui/kit/theme.ts';

test('a colour the browser read back comes out a valid rgba at a quarter', () => {
  assert.equal(faint('rgb(185, 140, 255)'), 'rgba(185, 140, 255, 0.251)');
  assert.equal(faint('rgba(185, 140, 255, 1)'), 'rgba(185, 140, 255, 0.251)');
});

test('a hex colour keeps its short form', () => {
  assert.equal(faint('#b98cff'), '#b98cff40');
  assert.equal(faint('#abc'), '#aabbcc40');
});

test('anything else falls back to a faint white, never a colour the canvas rejects', () => {
  assert.equal(faint('violet'), 'rgba(255, 255, 255, 0.251)');
});
