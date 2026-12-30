// The words of a picture the GPU draws from its shapes, made off the page (shapesMade.ts asks for them). It loads its own copy of
// the engine's module, whichever of the two draws the game: making them needs no GPU.
import init, { ShapesMaking } from './pkg/bulwark.js';
import type { ShapesAsk } from './shapesMade';

self.onmessage = async ({ data: { told, cells } }: MessageEvent<ShapesAsk>) => {
  await init();
  const words = new ShapesMaking(told.numbers, told.colours, told.sizes, told.pixels, cells.cell, cells.margin).words();
  self.postMessage(words, { transfer: [words.buffer] });
};
// (a promise that fails tells the page nothing by itself)
self.addEventListener('unhandledrejection', ({ reason }) => {
  setTimeout(() => { throw reason; });
});
