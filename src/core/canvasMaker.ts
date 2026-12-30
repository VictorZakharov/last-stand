// Where the game's drawn pictures take their canvases (`canvasOf` in textures.ts): the page's own, which the page
// sets as it boots (`core/pageCanvas.ts`, main.ts's first import), else an `OffscreenCanvas`, all a worker has. What a
// room's builder draws runs in both (#1506), so this module names nothing of the page: `npm run check:worker-imports`.

/** A canvas `width` by `height`, as the place that runs it makes one. */
export type CanvasMaker = (width: number, height: number) => HTMLCanvasElement;

/** Off the page: an `OffscreenCanvas`, which draws as a page's canvas does (its context a 2D one with the same calls;
 *  only what a page's alone has, `toDataURL` and the like, is missing, and nothing a room draws asks for it). */
const offscreen: CanvasMaker = (width, height) => new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement;

let maker: CanvasMaker = offscreen;

/** Canvases made by `make` from now on: the page's, set once as it boots, before anything is drawn. */
export function makeCanvasesWith(make: CanvasMaker): void {
  maker = make;
}

/** `run` with every canvas in it made by `make`. */
export function withCanvases<T>(make: CanvasMaker, run: () => T): T {
  const before = maker;
  maker = make;
  try {
    return run();
  } finally {
    maker = before;
  }
}

/** What's kept of pictures drawn once to be laid many times, `empty` to begin with: one for each maker of canvases, as a canvas is
 *  laid only on those of its own kind. */
export function keptByMaker<T>(empty: () => T): () => T {
  const kept = new WeakMap<CanvasMaker, T>();
  return () => {
    let own = kept.get(maker);
    if (!own) kept.set(maker, own = empty());
    return own;
  };
}

/** A canvas `width` by `height`, the page's where there's a page. */
export const newCanvas = (width: number, height: number): HTMLCanvasElement => maker(width, height);
