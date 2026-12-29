import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { paintedMessage, posted, receivedData } from '../headless/webWorkers.mjs';

test('worker paints retain native ImageData and dimensions through a Node structured clone', () => {
  const paint = new ImageData(3, 2);
  paint.data.set([41, 15, 92, 255]);
  const raw = Uint8Array.of(12);
  const message = paintedMessage({ pixels: { paint, raw } });
  const { port1, port2 } = new MessageChannel();
  let pixels;
  try {
    posted(port1, message, [paint.data.buffer, raw.buffer]);
    ({ pixels } = receivedData(receiveMessageOnPort(port2).message));
  } finally {
    port1.close();
    port2.close();
  }
  assert.ok(pixels.paint instanceof ImageData);
  assert.equal(pixels.paint.width, 3);
  assert.equal(pixels.paint.height, 2);
  const context = createCanvas(3, 2).getContext('2d');
  context.putImageData(pixels.paint, 0, 0);
  assert.deepEqual([...context.getImageData(0, 0, 1, 1).data], [41, 15, 92, 255]);
  assert.deepEqual(pixels.raw, Uint8Array.of(12));
});
