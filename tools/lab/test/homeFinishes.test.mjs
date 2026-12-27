import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { FINISHES, CUSTOM, finishRGB, swatches } from '../../../src/furniture/data/joinery.ts';
import { isFrame, tintable } from '../../../src/furniture/data/gallery.ts';
import { homePicture } from '../../../src/furniture/world/homePictures.ts';

test('the room and sample tray have a colour for every labelled material', () => {
  for (const [key, labels] of Object.entries(FINISHES)) {
    assert.equal(new Set(labels).size, labels.length);
    if (isFrame(key)) continue;
    assert.equal(swatches[key].length, labels.length);
    for (const i of labels.keys()) {
      const rgb = finishRGB(key, i);
      assert.ok(Number.isInteger(rgb) && rgb >= 0 && rgb < CUSTOM);
    }
  }
});

test('each frame keeps the original four indices and paints twelve distinct repeatable canvases', () => {
  const original = globalThis.Path2D;
  globalThis.Path2D = Path2D;
  try {
    for (const frame of ['tableArt', 'deskArt', 'loftArt']) {
      assert.ok(isFrame(frame));
      assert.equal(tintable(frame), false);
      assert.deepEqual(FINISHES[frame].slice(0, 4), ['Valley', 'Beacon', 'Citadel', 'Hart']);
      assert.equal(FINISHES[frame].length, 12);
      const canvas = createCanvas(128, 128);
      const context = canvas.getContext('2d');
      const draw = index => {
        homePicture(frame, index)(context, 128, 128);
        return canvas.toDataURL();
      };
      const paintings = FINISHES[frame].map((_, index) => draw(index));
      assert.equal(new Set(paintings).size, paintings.length);
      paintings.forEach((painting, index) => assert.equal(draw(index), painting));
    }
  } finally {
    if (original === undefined) delete globalThis.Path2D;
    else globalThis.Path2D = original;
  }
});

test('custom colours include black and white without aliasing old save indices', () => {
  assert.equal(finishRGB('colour', 1), 0x15798c);
  for (const rgb of [0, 1, 0x12ab34, 0xffffff]) {
    assert.equal(finishRGB('colour', CUSTOM + rgb), rgb);
  }
});
