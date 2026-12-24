// The bottom bar's sculpted pieces as the game paints them (`barPieces.ts` makes them, in a worker;
// `barPieceStore.ts` keeps them, a set for each scale of the HUD the bar's been drawn at): each painted into a
// panel's picture from the set made for the pixels it's drawn at, or, until that set is made, from another scale's
// stretched. A piece not made yet paints nothing. A set is shown whole, all in one frame (`pieceKey` changes for
// each of its pieces at once), and a change of the window's size to a scale whose set is kept (full screen and back)
// paints from that set in the frame the size changes.
import { USUAL_SLOTS, pieceSize, slotsName, type PieceName } from './barPieces.ts';
import { SCULPT_PLANT, drawnAt, pieceAt, runColumn, want, wantPainted } from './barPieceStore';
import { paintWhole } from './kit/kitCounts';
import type { Panel } from './kit/panel';
import { BLOOD, TIDE, emptyTube, tubeColumn } from './sculpt/glass.ts';

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** `pixels` as a canvas `w` by `h`. */
function canvasOf(pixels: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // (CPU-backed like barPieceStore.ts and AtlasRows: avoids a GPU->CPU readback stall when blitted onto AtlasRows)
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context) {
    const image = context.createImageData(w, h);
    image.data.set(pixels);
    context.putImageData(image, 0, 0);
  }
  return canvas;
}

/** Every piece a desktop's bar shows is wanted at `ratio` pixels a px of the HUD. */
function wantAll(ratio: number): void {
  for (const side of ['L', 'R'] as const) {
    const kinds = ['neck', 'empty', 'plain', 'crown', 'surface', 'shine'] as const;
    for (const kind of kinds) want(`${kind}${side}`, ratio);
  }
  want(slotsName(USUAL_SLOTS), ratio);
  want(slotsName(USUAL_SLOTS, true), ratio);
}

/** what the bar's tick last said of the scale drawn */
let said = { ratio: 0, ahead: 0, desktop: false, oneSet: false };

/** The bar is drawn at `ratio` pixels a px of the HUD from now on (the bar's tick says so each frame, before its
 *  pictures are followed). With `desktop`, the pieces a desktop's bar shows are asked for ahead of its paints, at
 *  `ratio` and, after those, at `ahead`: the pixels the bar would have with the window gone full screen (0 for
 *  none), so that change draws with its own pieces from its first frame. */
export function barDrawnAt(ratio: number, ahead: number, desktop: boolean): void {
  if (!(ratio > 0)) return;
  // (said each frame: nothing to do but in the frame something of it changes)
  const oneSet = SCULPT_PLANT.oneSet;
  if (ratio === said.ratio && ahead === said.ahead && desktop === said.desktop && oneSet === said.oneSet) return;
  said = { ratio, ahead, desktop, oneSet };
  const made = drawnAt(ratio, desktop ? ahead : 0);
  if (!desktop) return;
  wantAll(ratio);
  if (made > 0) wantAll(made);
}

/** A picture's key for `name` as it's drawn now: another once it's made, made again, or the scale drawn is one
 *  whose own piece is kept. */
const pieceKey = (name: PieceName): string => `sculpt-${name}@${pieceAt(name)?.serial ?? 0}`;

/** A hair under a pixel: a size in px of the HUD that is `n` pixels less this, times its ratio, rounds up to `n`. */
const HAIR = 0.01;

/** The piece `name`'s size as a picture (px of the HUD): its box until it's made, then its pixels' own, which are its
 *  box rounded up to whole pixels. A picture is painted into those pixels and drawn stretched over its panel's box:
 *  in a panel of the box's size it's squeezed by a part of a pixel in all, which blurs every row some and its last
 *  rows by half a pixel, and the mouldings' runs, cut from a piece's rows, stepped where they left it. */
function wholeSize(name: PieceName): { w: number; h: number } {
  const piece = pieceAt(name);
  if (!piece) return pieceSize(name);
  return { w: (piece.canvas.width - HAIR) / piece.ratio, h: (piece.canvas.height - HAIR) / piece.ratio };
}

/** A panel's picture made of a piece: which, the key it was last painted under, and how it's painted. */
interface Shown { piece: PieceName; scaled: string; key: string; show: () => string }

/** The panels showing pictures made of the pieces: each is painted again as its piece is made (`follow`, each
 *  frame), so a panel made before its piece shows it once it's come, and a new scale's pieces as they're ready. A
 *  frame in which any is painted again paints them all (`paintWhole`): a set's pictures, held to the frame's
 *  paints, came over two or three frames. */
export class SculptedPictures {
  private readonly shown: Shown[] = [];
  /** whether its panels are out of sight, made or kept ahead of their showing: their pictures are then painted under
   *  the frame's paints like any other, not all in the frame one changes */
  ahead = false;

  /** `panel` shows the whole of `piece`. With `sized`, the panel and its picture are as large as the piece's pixels
   *  once it's made (`wholeSize`), so it's drawn a pixel a pixel: for metalwork, whose runs are cut from its rows.
   *  Without, the panel keeps the size it was given and the picture is drawn into it (an orb's glass, whose layers
   *  must keep one box). */
  show(panel: Panel, piece: PieceName, sized = true): void {
    const show = (): string => {
      const key = pieceKey(piece);
      const { w, h } = sized ? wholeSize(piece) : pieceSize(piece);
      if (sized) panel.style({ width: w, height: h });
      panel.picture(key, w, h, paintPiece(piece), true);
      return key;
    };
    this.shown.push({ piece, scaled: panel.scaled, key: show(), show });
    if (!this.ahead) paintWhole(panel.scaled);
  }

  /** A narrow crop of a finished rail for the moving clasp. Only its box stretches. */
  clasp(panel: Panel, piece: PieceName, x: number, width: number): void {
    const show = (): string => {
      const key = pieceKey(piece);
      panel.picture(key + '-clasp' + x, width, pieceSize(piece).h, (c, scale) => {
        c.translate(-x, 0);
        paintPiece(piece)(c, scale);
      }, true);
      return key;
    };
    this.shown.push({ piece, scaled: panel.scaled, key: show(), show });
  }

  /** `panel` shows a moulding run `length` long from where `piece` ends (`paintRun`): the piece's `rows`, moved
   *  onto its own pixel rows once it's made, where `lay` then puts the panel (its top from the piece's, its height).
   *  A run a part of a pixel off its piece's rows is a step in the moulding where the two meet. `run` says how long
   *  it is and how much of each end lies under another picture. The panel is made a whole count of pixels wide
   *  (`wholeLength`): its picture squeezed into less, the far end's lap moved by up to a pixel and left a hairline
   *  down the energy's rails, whose lapped end is the far one. */
  run(panel: Panel, piece: PieceName, last: boolean, rows: Rows, run: Run, lay: (y: number, h: number) => void): void {
    const show = (): string => {
      const ratio = pieceAt(piece)?.ratio;
      const whole = ratio ? wholeRows(rows, ratio) : rows;
      lay(whole.y, whole.h);
      const drawn = ratio ? wholeLength(run.length, ratio) : run.length;
      panel.style({ width: drawn });
      const key = pieceKey(piece);
      const named = `${key}run${rows.y}x${run.length}l${run.start}r${run.end}`;
      panel.picture(named, drawn, whole.h, paintRun(piece, last, whole, run, drawn), true);
      return key;
    };
    this.shown.push({ piece, scaled: panel.scaled, key: show(), show });
    if (!this.ahead) paintWhole(panel.scaled);
  }

  /** Every picture whose piece was made since it was painted, painted again. */
  follow(): void {
    for (const picture of this.shown) {
      if (pieceKey(picture.piece) === picture.key) continue;
      picture.key = picture.show();
      if (!this.ahead) paintWhole(picture.scaled);
    }
  }

  /** Its panels are gone. */
  clear(): void {
    this.shown.length = 0;
  }
}

/** `name` painted across its box (`pieceSize`). */
function paintPiece(name: PieceName): Paint {
  return (c, scale) => {
    wantPainted(name, scale);
    const piece = pieceAt(name, scale);
    if (!piece) return;
    const { w, h } = pieceSize(name);
    // (at the pixels it was made for it lands a pixel a pixel)
    const same = piece.ratio === scale;
    c.drawImage(piece.canvas, 0, 0, same ? piece.canvas.width / scale : w, same ? piece.canvas.height / scale : h);
  };
}

/** Rows of a piece: from its top, and how many (px of the HUD). */
export interface Rows { y: number; h: number }

/** `rows` moved onto the pixel rows of a piece made at `ratio` pixels a px of the HUD. */
function wholeRows(rows: Rows, ratio: number): Rows {
  return { y: Math.round(rows.y * ratio) / ratio, h: Math.ceil(rows.h * ratio) / ratio };
}

/** A run's length, and how much of its start and of its end lies under another picture (px of the HUD). `fromEnd`:
 *  its panel is laid from its end (the energy's rails, from the right), so the part of a pixel it grows by to be
 *  whole pixels long is at its start. */
export interface Run { length: number; start: number; end: number; fromEnd?: boolean }

/** `length` grown to a whole count of pixels at `ratio` (less a hair, as `wholeSize`). */
function wholeLength(length: number, ratio: number): number {
  return (Math.ceil(length * ratio) - HAIR) / ratio;
}

/** how much of a lapped end a run keeps (pixels): the other picture's last half pixel fades (it is sampled against
 *  the atlas's clear gutter). At 1.5 the shadows of both lay on each other over a pixel and a half, a dark tick at
 *  4K; at 0.5 the two fades left a faint line down the rail. Kept on the solid rows alone (`softRows`): a soft
 *  shadow's row drawn twice over that pixel was still a 1 px notch under each rail, which a reviewer found at 3x. */
const LAP_KEPT = 1;

/** Rows of a picture: the first and how many (pixels). */
interface RowSpan { from: number; count: number }

/** A moulding run from where the piece `name` ends: its `rows` of its last column, or of its first where the piece
 *  is a mirrored one (`last` false), drawn along `run`. What of it lies under another picture is left clear but a
 *  sliver at its end: drawn whole there, the shadows of both lay on each other, a dark tick under the moulding.
 *  It is drawn `drawn` long (the run's length in whole pixels), its ends where the run's own are. */
function paintRun(name: PieceName, last: boolean, rows: Rows, run: Run, drawn: number): Paint {
  const length = drawn;
  const first = run.fromEnd ? drawn - run.length : 0;
  return (c, scale) => {
    wantPainted(name, scale);
    const piece = pieceAt(name, scale);
    if (!piece) return;
    const column = runColumn(piece.canvas.width, piece.ratio, last);
    if (piece.ratio !== scale) {
      // (a piece of another scale, until this one's is made: stretched, smoothed)
      c.drawImage(piece.canvas, column, rows.y * piece.ratio, 1, rows.h * piece.ratio, 0, 0, length, rows.h);
      return;
    }
    // (the piece's own pixel rows, each copied whole: `wholeRows`)
    const from = Math.round(rows.y * scale);
    const count = Math.min(Math.round(rows.h * scale), piece.canvas.height - from);
    c.imageSmoothingEnabled = false;
    c.drawImage(piece.canvas, column, from, 1, count, 0, 0, length, count / scale);
    c.imageSmoothingEnabled = true;
    const kept = LAP_KEPT / scale;
    const startsAt = first + run.start;
    const endsAt = first + run.length - run.end;
    if (run.start > kept) c.clearRect(0, 0, startsAt - kept, rows.h + 1);
    if (run.end > kept) c.clearRect(endsAt + kept, 0, run.end + 1, rows.h + 1);
    for (const soft of softRows(last ? piece.edges.last : piece.edges.first, from, count)) {
      const y = soft.from / scale;
      const h = soft.count / scale;
      if (run.start > kept) c.clearRect(startsAt - kept, y, kept, h);
      if (run.end > kept) c.clearRect(endsAt, y, kept, h);
    }
  };
}

/** a pixel this opaque is solid: drawn twice it's the same */
const SOLID = 250;

/** The stretches of `count` rows from `from` down a piece's run column that aren't solid (soft shadows, a
 *  moulding's antialiased edge), by the column's `opacity` as the piece keeps it (`Made.edges`): drawn twice they
 *  darken, so a run keeps none of its lap on them (`LAP_KEPT`). */
function softRows(opacity: Uint8Array, from: number, count: number): RowSpan[] {
  const spans: RowSpan[] = [];
  let open: RowSpan | null = null;
  for (let row = 0; row < count; row++) {
    const soft = opacity[from + row] < SOLID;
    if (soft && !open) {
      open = { from: row, count: 0 };
      spans.push(open);
    }
    if (soft && open) open.count++;
    if (!soft) open = null;
  }
  return spans;
}

/** A bar's glass `w` by `h`, full of `side`'s liquid or empty, `bright` times as bright (low health's pulse). */
export function paintTube(side: 'L' | 'R', w: number, h: number, full: boolean, bright = 1): Paint {
  return (c, scale) => {
    const hue = side === 'L' ? BLOOD : TIDE;
    const count = Math.max(1, Math.round(h * scale));
    const column = canvasOf(full ? tubeColumn(count, hue) : emptyTube(count, hue), 1, count);
    c.filter = bright === 1 ? 'none' : `brightness(${bright})`;
    c.imageSmoothingEnabled = false;
    c.drawImage(column, 0, 0, 1, count, 0, 0, w, h);
    c.imageSmoothingEnabled = true;
    c.filter = 'none';
  };
}
