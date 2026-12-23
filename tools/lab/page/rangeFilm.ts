// `lab range --film`: its walks filmed at the game's own speed, a clip a scenario and view (`node/sceneFilm.mjs`), so
// a change to how he turns is judged moving: a leg that left the ground a few frames late reads as nothing in a still.
// Nothing is measured here. With `--ab` the other side's clips stand beside this one's by their names.
import { rangeWalk } from './range';
import type { Lab, Pictured, ViewName } from './lab';
import { showOverlays, showPanels } from '../../../src/core/renderer';

/** a frame in this many is kept: 30 a second of the game's 60, and half the pictures held */
const EVERY = 2;

/** the views a walk is filmed from: his side shows the stride, his front the width of it */
const VIEWS: ViewName[] = ['left', 'front'];
/** where every walk starts, as the measure's do: open ground */
const START: [number, number] = [14, 17];

/** A clip's frame: this tall, a JPEG (whole and as PNGs, two walks' pictures were too large to hand back at once). */
const TALL = 540;
const QUALITY = 0.92;

/** A picture made a clip's frame. */
async function asFrame(picture: Pictured): Promise<Pictured> {
  const [tile] = picture.tiles;
  const image = new Image();
  image.src = tile.png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.height = TALL;
  canvas.width = Math.round((image.width / image.height) * TALL);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height } = canvas;
  return { ...picture, tiles: [{ ...tile, png: canvas.toDataURL('image/jpeg', QUALITY), width, height }] };
}

/** The scenarios filmed by name, each view's pictures under a label of its own (`<scenario>_<view>-<frame>`). */
export async function filmWalks(lab: Lab, scenarios: string[]): Promise<Pictured[]> {
  const kept: Pictured[] = [];
  // (the interface left out: his feet are under the skill bar)
  showPanels(false);
  showOverlays(false);
  for (const scenario of scenarios) {
    await lab.setup({ at: START, facing: 0, nocked: Boolean(lab.player.cls.quiver), fresh: true });
    let frame = 0;
    let taken: Pictured[] = [];
    const picture = (): void => {
      if (frame % EVERY === 0) {
        for (const view of VIEWS) taken.push(lab.picture(`${scenario}_${view}-${frame}`, [view]));
      }
      frame++;
    };
    // (made small a leg at a time: held whole, a walk's pictures took the browser down)
    for (const leg of rangeWalk(scenario)) {
      await lab.step(leg.frames, leg.input, picture);
      kept.push(...await Promise.all(taken.map(asFrame)));
      taken = [];
    }
  }
  showPanels(true);
  showOverlays(true);
  // (a view's pictures together, in their order)
  return VIEWS.flatMap((view) => kept.filter((one) => one.label.includes(`_${view}-`)));
}
