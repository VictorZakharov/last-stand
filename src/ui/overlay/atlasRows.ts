// The labels painted in a frame and sent to the atlas together (#973): each painted into a row of its shelf's height
// at its slot's own place along the shelf, and every run of slots side by side on a shelf sent in one copy as the
// frame is drawn (`sendPainted`). A slot sent alone as it was painted was a copy of its own: a guide's page is a
// label a word, some 950 of them, and the copies were 2 to 3 s of a walk through its pages (`lab guide`). New
// labels of one height take the slots after each other on their shelf, so a page's words go in a few copies.
import type { overlayPaint } from '../../engine/overlay';

/** A slot of the atlas: its place and size (px). */
interface Box { x: number; y: number; w: number; h: number }

/** A row a shelf's labels are painted on, and the spans painted on it since it was last sent. */
interface Row {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  stream: boolean;
  /** the shelf's top in the atlas (px) */
  shelf: number;
  /** each span painted since it was last sent: from, to (px along the shelf) */
  spans: [number, number][];
}

/** the least width of a row (px), doubled as one needs more */
const LEAST_WIDTH = 256;
/** the most rows kept, the longest unused let go past it (sent first): a row a shelf, as a slot given back and
 *  taken again may be on any shelf of its height, and a row a height sent its spans at every change of shelf,
 *  hundreds of copies a page again */
const MOST_ROWS = 64;

/** Small labels are batched on the CPU. For a shelf carrying a frequently repainted map or compass,
 *  let the browser keep the canvas on the GPU for its repeated copies to the WebGPU atlas. */
function rowCanvas(w: number, h: number, stream: boolean): { canvas: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, c: canvas.getContext('2d', { willReadFrequently: !stream })! };
}

/** `need` rounded up to `LEAST_WIDTH` doubled, at most `most`. */
function widthFor(need: number, most: number): number {
  let width = LEAST_WIDTH;
  while (width < need) width *= 2;
  return Math.min(most, width);
}

/** The spans joined where they meet or overlap, in order along the shelf. */
function joined(spans: [number, number][]): [number, number][] {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const runs: [number, number][] = [];
  for (const [from, to] of sorted) {
    const last = runs[runs.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else runs.push([from, to]);
  }
  return runs;
}

/** a slot of this many px or more is painted on a canvas of its own size, let go as it's sent: on its shelf's, as wide as
 *  the shelf is filled, half a megapixel of a hero's scene had 5 copied, 25 to 50 ms of its frame (`lab guidewalk`) */
export const ALONE = { px: 100_000, stream: false };

/** The rows of an atlas `side` px square, its slots `gutter` px apart. */
export class AtlasRows {
  private rows = new Map<number, Row>();
  /** the large pictures painted since the last send, each on a canvas of its own */
  private alone: { canvas: HTMLCanvasElement; slot: Box }[] = [];
  /** the row (or the canvas of its own) the label being painted is on, and its slot */
  private painting: { row: Row | null; c: CanvasRenderingContext2D; canvas: HTMLCanvasElement; slot: Box } | null = null;

  private readonly side: number;
  private readonly gutter: number;
  private readonly upload: typeof overlayPaint;

  constructor(side: number, gutter: number, upload: typeof overlayPaint) {
    this.side = side;
    this.gutter = gutter;
    this.upload = upload;
  }

  /** The context a label of `slot` is painted on, cleared over it and its gutter and held to it, and how far along
   *  it the slot starts (px: its art's own place, unscaled). */
  paint(slot: Box, stream = false, canStream = stream): { c: CanvasRenderingContext2D; x: number } {
    if (!stream && slot.w * slot.h >= ALONE.px) {
      const { canvas, c } = rowCanvas(slot.w + this.gutter, slot.h + this.gutter, ALONE.stream && canStream);
      c.save();
      c.beginPath();
      c.rect(0, 0, slot.w, slot.h);
      c.clip();
      this.painting = { row: null, c, canvas, slot };
      return { c, x: 0 };
    }
    const row = this.rowFor(slot, stream);
    const c = row.c;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(slot.x, 0, slot.w + this.gutter, slot.h + this.gutter);
    // (art painted past its slot would land in its neighbour's)
    c.beginPath();
    c.rect(slot.x, 0, slot.w, slot.h);
    c.clip();
    this.painting = { row, c, canvas: row.canvas, slot };
    return { c, x: slot.x };
  }

  /** The label painted on `slot` done: its span kept to send with the frame. */
  painted(slot: Box): void {
    const now = this.painting;
    this.painting = null;
    if (!now || now.slot !== slot) return;
    now.c.restore();
    if (!now.row) {
      this.alone.push({ canvas: now.canvas, slot });
      return;
    }
    const to = Math.min(this.side, slot.x + slot.w + this.gutter);
    now.row.spans.push([slot.x, to]);
  }

  /** Every span painted since the last, sent: a copy a run of slots side by side. */
  send(): void {
    for (const row of this.rows.values()) this.sendRow(row);
    for (const { canvas, slot } of this.alone) {
      const w = Math.min(canvas.width, this.side - slot.x);
      this.upload(canvas, 0, 0, w, Math.min(canvas.height, this.side - slot.y), slot.x, slot.y);
    }
    this.alone.length = 0;
  }

  /** Every row let go, its spans unsent (the atlas emptied). */
  forget(): void {
    this.rows.clear();
    this.alone.length = 0;
  }

  /** The row for `slot`'s shelf, made or widened to reach it (its spans sent first), the last used. */
  private rowFor(slot: Box, stream: boolean): Row {
    let row = this.rows.get(slot.y);
    const need = slot.x + slot.w + this.gutter;
    // A neighbour on this shelf must not switch the canvas back on every paint. Flush pending spans
    // before replacing it, just as when growing a row. Pixels already sent live in the atlas.
    if (!row || (stream && !row.stream) || row.canvas.width < need || row.canvas.height < slot.h + this.gutter) {
      if (row) this.sendRow(row);
      const keep = stream || !!row?.stream;
      const width = Math.max(row?.canvas.width ?? 0, widthFor(need, this.side));
      const made = rowCanvas(width, slot.h + this.gutter, keep);
      row = { ...made, stream: keep, shelf: slot.y, spans: [] };
    }
    // (kept in the order used: the first is the longest unused)
    this.rows.delete(slot.y);
    this.rows.set(slot.y, row);
    if (this.rows.size > MOST_ROWS) this.letGoOldest();
    return row;
  }

  /** The longest unused row let go, its spans sent. */
  private letGoOldest(): void {
    const [shelf, row] = this.rows.entries().next().value!;
    this.sendRow(row);
    this.rows.delete(shelf);
  }

  /** `row`'s spans sent, a copy a run, each read where it was painted (copied to a canvas's top left first, every
   *  run was drawn twice on the CPU: 267 ms of a wave's run at wave 36). */
  private sendRow(row: Row): void {
    if (!row.spans.length) return;
    const h = Math.min(row.canvas.height, this.side - row.shelf);
    for (const [from, to] of joined(row.spans)) this.upload(row.canvas, from, 0, to - from, h, from, row.shelf);
    row.spans = [];
  }
}
