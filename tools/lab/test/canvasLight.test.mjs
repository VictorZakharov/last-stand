// A frame's pixels as light (page/canvasLight.ts): a natively drawn frame's bytes, its rows from the top, read as the
// page's canvas is, from its bottom row up, and a pixel's light by Rec. 709's weights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canvasOfBytes, pixelLight } from '../page/canvasLight.ts';

/** A frame 2 pixels wide and 3 tall, its top row white, the rest black, as a texture is read back. */
function topWhite() {
  const bytes = new Uint8Array(2 * 3 * 4);
  bytes.fill(255, 0, 2 * 4);
  return bytes;
}

test('a frame read back from the top is read from its bottom row up', () => {
  const canvas = canvasOfBytes(topWhite(), 2, 3);
  const bottomRow = 0;
  const topRow = 2 * 2 * 4;
  assert.equal(pixelLight(canvas, bottomRow), 0);
  assert.ok(Math.abs(pixelLight(canvas, topRow) - 1) < 1e-6);
  assert.equal(canvas.hdr, false);
});

test('an SDR pixel is decoded by gamma 2.2 and weighed by Rec. 709', () => {
  const bytes = new Uint8Array([0, 255, 0, 255]);
  const green = pixelLight(canvasOfBytes(bytes, 1, 1), 0);
  assert.ok(Math.abs(green - 0.7152) < 1e-6);
  const grey = pixelLight(canvasOfBytes(new Uint8Array([128, 128, 128, 255]), 1, 1), 0);
  assert.ok(Math.abs(grey - (128 / 255) ** 2.2) < 1e-6);
});
