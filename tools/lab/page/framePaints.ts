// What a frame paints, counted (`lab barshow`): the pictures painted into the overlay's atlas (a text, an icon, a
// sculpted piece: `Label.paint`), their pixels, and the copies read back off a 2D canvas (`getImageData`). A
// frame's time isn't the same twice on a shared PC (one frame of the bar's first show read 45 and 81 ms a minute
// apart), and its counts are. A read back is the one to hold at none: a canvas the browser keeps on the GPU is
// copied back through the GPU's process, which waits behind whatever that process is doing, and the lobby's first
// seconds are spent compiling there (from the owner's own report, trace SJ7N-P529: 132 ms painting the panels in
// the frame of a visit's first key, where the bar's runs each read a column of their piece back, twenty reads).
import { Label } from '../../../src/ui/overlay/layer';
import { Panel } from '../../../src/ui/kit/panel';
import { overFrame } from '../../../src/core/renderer';

/** What was painted: how many pictures, their pixels in the atlas, how many copies were read back off a canvas, and
 *  how long the paints and the painted rows' sends to the GPU took by the browser's clock (ms); each picture's
 *  size ("300x16", css px), which says what it is where a count alone doesn't. */
export interface FramePaints {
  pictures: number;
  pixels: number;
  readBacks: number;
  paintMs: number;
  sendMs: number;
  sizes: string[];
}

/** No paints. */
export const noPaints = (): FramePaints => {
  return { pictures: 0, pixels: 0, readBacks: 0, paintMs: 0, sendMs: 0, sizes: [] };
};

const realNow = (): number => window.__labClock.realNow();

/** TM2G-6JPJ and JXZZ-89Y0: time the same panel phase the report names and catch the
 *  filtered crest or a fresh village plan at the pick, even where either is fast. */
export async function firstHudPaint(run: () => Promise<void>): Promise<{ line: string; problems: string[] }> {
  const proto = OffscreenCanvasRenderingContext2D.prototype;
  const draw = proto.drawImage;
  const picture = Panel.prototype.picture;
  const part = overFrame.part;
  let began = 0, longest = 0;
  overFrame.part = (name) => {
    if (name.endsWith('sheets followed')) began = realNow();
    if (began && name.endsWith('texts painted')) longest = Math.max(longest, realNow() - began);
    part(name);
  };
  let filters = 0, crest = false, maps = 0, builds = 0, mapMs = 0;
  let watching = true;
  proto.drawImage = function (
    this: OffscreenCanvasRenderingContext2D,
    image: CanvasImageSource,
    ...args: number[]
  ): void {
    if (image instanceof HTMLImageElement && image.src.includes('logo-metal')) filters++;
    Reflect.apply(draw, this, [image, ...args]);
  };
  Panel.prototype.picture = function (this: Panel, ...args: Parameters<typeof picture>) {
    if (args[0].startsWith('crest <svg') && this.seen) crest = true;
    if (args[0].startsWith('mm-v|')) {
      const paint = args[3];
      args[3] = (c, scale) => {
        // A panel can hold onto its paint after the watch ends. Only count canvases made
        // inside the map painter, excluding new atlas rows or a resize of the game itself.
        if (!watching) return paint(c, scale);
        const create = Document.prototype.createElement;
        Document.prototype.createElement = function (this: Document, ...asked: Parameters<typeof create>) {
          if (asked[0] === 'canvas') builds++;
          return create.apply(this, asked);
        } as typeof create;
        const start = realNow();
        try {
          paint(c, scale);
        } finally {
          Document.prototype.createElement = create;
          maps++;
          mapMs += realNow() - start;
        }
      };
    }
    return picture.apply(this, args);
  };
  try {
    const paints = await paintsIn(run);
    const problems: string[] = [];
    if (!crest) problems.push('no village crest shown after the first pick');
    if (filters) problems.push(`the first HUD ran the crest's SVG metal filter (draws: ${filters})`);
    if (!longest) problems.push('the panel phase was not timed');
    if (!maps) problems.push('the pick never painted the village minimap');
    if (builds) problems.push(`the village minimap built ${builds} new canvases at the pick`);
    const line =
      `first HUD: pictures ${paints.pictures}, ${paintTimesSaid(paints)} ms, crest SVG draws ${filters}` +
      `, longest panel phase ${longest.toFixed(1)} ms, map paints ${maps} in ${mapMs.toFixed(1)} ms, new canvases ` +
      `${builds}`;
    return { line, problems };
  } finally {
    watching = false;
    proto.drawImage = draw;
    overFrame.part = part;
    Panel.prototype.picture = picture;
  }
}

/** `more` added to `sum`. */
export function addPaints(sum: FramePaints, more: FramePaints): void {
  sum.pictures += more.pictures;
  sum.pixels += more.pixels;
  sum.readBacks += more.readBacks;
  sum.paintMs += more.paintMs;
  sum.sendMs += more.sendMs;
  sum.sizes.push(...more.sizes);
}

/** `paints`' pictures by their size, the most painted first: "4 of 300x16, 2 of 48x48" ('' for none). */
export function sizesSaid(paints: FramePaints): string {
  const counts = new Map<string, number>();
  for (const size of paints.sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1]);
  return sorted.map(([size, count]) => `${count} of ${size}`).join(', ');
}

/** What `run` painted: `Label.paint`, the 2D canvas's `getImageData` and the GPU queue's copies of a canvas are
 *  counted and timed while it runs, and put back. */
export async function paintsIn(run: () => Promise<void>): Promise<FramePaints> {
  const counted = noPaints();
  const paint = Label.prototype.paint;
  const read = CanvasRenderingContext2D.prototype.getImageData;
  const send = GPUQueue.prototype.copyExternalImageToTexture;
  Label.prototype.paint = function countedPaint(this: Label, ratio: number): void {
    const { w, h } = this.size;
    if (w > 0 && h > 0) {
      counted.pictures++;
      counted.pixels += Math.ceil(w * ratio) * Math.ceil(h * ratio);
      counted.sizes.push(`${Math.round(w)}x${Math.round(h)}`);
    }
    const began = realNow();
    paint.call(this, ratio);
    counted.paintMs += realNow() - began;
  };
  const timedSend = function timedSend(this: GPUQueue, ...asked: Parameters<typeof send>): undefined {
    const began = realNow();
    send.apply(this, asked);
    counted.sendMs += realNow() - began;
  };
  GPUQueue.prototype.copyExternalImageToTexture = timedSend as typeof send;
  CanvasRenderingContext2D.prototype.getImageData = function countedRead(
    this: CanvasRenderingContext2D,
    ...asked: Parameters<typeof read>
  ): ImageData {
    counted.readBacks++;
    return read.apply(this, asked);
  };
  try {
    await run();
  } finally {
    Label.prototype.paint = paint;
    CanvasRenderingContext2D.prototype.getImageData = read;
    GPUQueue.prototype.copyExternalImageToTexture = send;
  }
  return counted;
}

/** How long `paints` took, in words: "painting 6.1, sending 2.3". */
export function paintTimesSaid(paints: FramePaints): string {
  return `painting ${paints.paintMs.toFixed(1)}, sending ${paints.sendMs.toFixed(1)}`;
}

/** `paints` in words: "143 pictures (812 thousand pixels), 0 read back". */
export function paintsSaid(paints: FramePaints): string {
  const pixels = Math.round(paints.pixels / 1000);
  return `${paints.pictures} pictures (${pixels} thousand pixels), ${paints.readBacks} read back`;
}

/** The canary's plant: a canvas read back in each frame's ticks until the call returned is made. */
export function plantReadBack(onFrame: (tick: () => void) => () => void): () => void {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d');
  return onFrame(() => {
    context?.getImageData(0, 0, 1, 1);
  });
}
