// A hero built in Node for his body alone: no canvas is painted. What reads how he moves sees no picture, and
// the package that paints them in Node (`@napi-rs/canvas`) refuses its own pictures and paths, a run in some ten.
import { createCanvas } from '@napi-rs/canvas';

/** Every canvas left blank from now on, and the procedural maps left as their recipes. */
export async function paintNothing(load) {
  const painter = Object.getPrototypeOf(createCanvas(1, 1).getContext('2d'));
  for (const paints of ['putImageData', 'drawImage', 'fill', 'stroke', 'clip']) painter[paints] = () => undefined;
  painter.createPattern = () => null;
  (await load('/src/core/textures.ts')).mapsAsRecipes();
}
