// The light in a picture evened out, for a map made of it (`squareRead.ts`, in its worker): a room under its own lamps is a
// bright pool in the dark, and laid on a map as it came, what stood by a fire was lost in its glow and what stood in a corner
// was black. Each px is divided by how light it is round it (a wide blur of the picture, what's not drawn on left out of
// it), most of the way, and a little by that light's own colour, so a kitchen by its hearth isn't pink.

/** how light it's made, how far a dim or a bright place is taken there, and the most and the least a px is multiplied by */
const LIGHT = 0.3;
const TAKEN = 0.72;
const GAIN = { least: 0.45, most: 3.2 } as const;
/** how much of the light's own colour is taken out */
const HUE = 0.3;
/** how wide the light is read (m), and how fine (px a metre) */
const WIDE = 1.5;
const READ = 2;
/** what counts as drawn on (its channels together, of 765) */
const DRAWN = 10;

/** what a channel multiplied so comes to: what would go past white comes up to it slower and slower */
const CURVE = Uint8ClampedArray.from({ length: 1200 }, (_, value) => {
  const lit = value / 255;
  return 255 * (lit < 0.6 ? lit : 1 - 0.4 * Math.exp(-(lit - 0.6) / 0.4));
});

/** Three means of `reach` cells either side, one over another, across and down: near a round blur. */
function blurred(cells: Float32Array, wide: number, tall: number, reach: number): Float32Array {
  let from = cells;
  for (let pass = 0; pass < 6; pass++) {
    const to = new Float32Array(from.length), across = pass % 2 === 0;
    const [lines, long, step, line] = across ? [tall, wide, 1, wide] : [wide, tall, wide, 1];
    for (let nth = 0; nth < lines; nth++) {
      const start = nth * line;
      let sum = 0;
      for (let k = -reach; k < long; k++) {
        if (k + reach < long) sum += from[start + (k + reach) * step];
        if (k - reach - 1 >= 0) sum -= from[start + (k - reach - 1) * step];
        if (k >= 0) to[start + k * step] = sum;
      }
    }
    from = to;
  }
  return from;
}

/** `image`'s light evened out in place, `metre` px a metre. */
export function evenLight({ data, width, height }: { data: Uint8ClampedArray; width: number; height: number }, metre: number): void {
  const cell = Math.max(1, Math.round(metre / READ)), wide = Math.ceil(width / cell), tall = Math.ceil(height / cell);
  // (red, green, blue, and how many px of a cell are drawn on)
  const sums = [0, 1, 2, 3].map(() => new Float32Array(wide * tall));
  const [redSums, greenSums, blueSums, counts] = sums;
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / cell) * wide;
    for (let x = 0, at = y * width * 4; x < width; x++, at += 4) {
      const r = data[at], g = data[at + 1], b = data[at + 2];
      if (r + g + b < DRAWN) continue;
      const to = row + ((x / cell) | 0);
      redSums[to] += r;
      greenSums[to] += g;
      blueSums[to] += b;
      counts[to]++;
    }
  }
  const all = [redSums, greenSums, blueSums].map((cells) => cells.reduce((sum, one) => sum + one, 0));
  const reach = Math.max(1, Math.round(WIDE * (metre / cell) * 0.6));
  const [red, green, blue, drawn] = sums.map((cells) => blurred(cells, wide, tall, reach));
  const mean = (all[0] + all[1] + all[2]) / 3 || 1;
  // (what each cell's px are multiplied by, a channel each)
  const gains = [red, green, blue].map(() => new Float32Array(wide * tall));
  for (let at = 0; at < drawn.length; at++) {
    const count = drawn[at] * 255;
    if (count < 1) continue;
    const light = (red[at] + green[at] + blue[at]) / 3 / count;
    const gain = Math.min(GAIN.most, Math.max(GAIN.least, (LIGHT / (light + 0.01)) ** TAKEN));
    [red, green, blue].forEach((channel, nth) => {
      const hue = channel[at] / count / (light + 1e-4) / (all[nth] / mean || 1);
      gains[nth][at] = gain * Math.max(0.4, hue) ** -HUE;
    });
  }
  // (each row's gains between the cells over and under it first, then each px's between two of those)
  const rows = gains.map(() => new Float32Array(wide + 1));
  const lefts = new Uint16Array(width), alongs = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const along = Math.min(wide - 1, Math.max(0, (x + 0.5) / cell - 0.5));
    lefts[x] = Math.floor(along);
    alongs[x] = along - lefts[x];
  }
  const [reds, greens, blues] = rows;
  for (let y = 0; y < height; y++) {
    const down = Math.min(tall - 1, Math.max(0, (y + 0.5) / cell - 0.5)), top = Math.floor(down), low = down - top;
    const [over, under] = [top * wide, Math.min(tall - 1, top + 1) * wide];
    rows.forEach((row, nth) => {
      for (let k = 0; k < wide; k++) row[k] = gains[nth][over + k] * (1 - low) + gains[nth][under + k] * low;
      row[wide] = row[wide - 1];
    });
    for (let x = 0, at = y * width * 4; x < width; x++, at += 4) {
      if (data[at] + data[at + 1] + data[at + 2] < DRAWN) continue;
      const left = lefts[x], far = alongs[x];
      data[at] = CURVE[(data[at] * (reds[left] + (reds[left + 1] - reds[left]) * far)) | 0];
      data[at + 1] = CURVE[(data[at + 1] * (greens[left] + (greens[left + 1] - greens[left]) * far)) | 0];
      data[at + 2] = CURVE[(data[at + 2] * (blues[left] + (blues[left + 1] - blues[left]) * far)) | 0];
    }
  }
}

/** A piece of a picture, and where it lies in it (px). */
export interface PicturePiece { snapshot: ImageBitmap; x: number; y: number }

/** `pieces` drawn on `context`, their light evened out as one (`metre` px a metre), and let go. */
export function liftedOn(context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, pieces: readonly PicturePiece[], metre: number): void {
  for (const { snapshot, x, y } of pieces) {
    context.drawImage(snapshot, x, y);
    snapshot.close();
  }
  const { width, height } = context.canvas, image = context.getImageData(0, 0, width, height);
  evenLight(image, metre);
  context.putImageData(image, 0, 0);
}
