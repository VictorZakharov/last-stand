// The page's canvases for every picture the game draws (`core/canvasMaker.ts`), and its cookies for the choices it
// keeps (`core/choicesKept.ts`): loaded first of all by main.ts, so nothing is drawn or read before it. A worker never
// loads it, and draws on an `OffscreenCanvas` instead, keeping no choice.
import { makeCanvasesWith } from './canvasMaker';
import { keepChoicesWith } from './choicesKept';
import { readCookie, writeCookie } from './cookies';

keepChoicesWith({ read: readCookie, write: writeCookie });

makeCanvasesWith((width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
});
