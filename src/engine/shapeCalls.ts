// A canvas that keeps what a painter draws on it as the calls made of it, each a number for what it is with its own after it: the
// engine makes a picture of shapes of them (shapesMade.ts), which the GPU draws at any size. A painter draws
// on it as on any 2D context, on the page or off it, and everything made for one picture (its canvases, paths, gradients) is made of
// one `ShapeCalls`.

/** The first number told: which form the calls are in. The engine makes nothing of another. */
const FORM = 1;
/** The calls, by the engine's numbers for them. */
const CALL = {
  canvas: 1, on: 2, path: 3, into: 4, save: 5, restore: 6, turn: 7,
  alpha: 10, laid: 11, lineWidth: 12, butt: 13, sharp: 14, dash: 15, dashOffset: 16, shadow: 17, shadowBlur: 18, shadowX: 19,
  shadowY: 20, style: 21,
  gradient: 30, stop: 31, pattern: 32, patternTurn: 33,
  begin: 40, close: 41, move: 42, line: 43, quad: 44, cubic: 45, ellipse: 46, rect: 47, roundRect: 48, add: 49,
  fill: 60, stroke: 61, clip: 62, softFill: 63, fillRect: 64, strokeRect: 65, clear: 66, tone: 67, draw: 68, put: 69,
} as const;
/** How a colour is laid over what is under it. */
const LAID: Partial<Record<GlobalCompositeOperation, number>> = {
  'source-over': 0, multiply: 1, lighter: 2, 'color-dodge': 3, saturation: 4, 'source-atop': 5,
};

/** Pixels as a canvas's image data has them. */
type Pixels = Pick<ImageData, 'width' | 'height' | 'data'>;
/** A flat transform, as a canvas has it: x' = a x + c y + e, y' = b x + d y + f. */
type Turn = [a: number, b: number, c: number, d: number, e: number, f: number];
const STILL: Turn = [1, 0, 0, 1, 0, 0];
const turnOf = ({ a = 1, b = 0, c = 0, d = 1, e = 0, f = 0 }: DOMMatrix2DInit = {}): Turn => [a, b, c, d, e, f];
/** `inner` done first, then `outer`. */
const joined = ([a, b, c, d, e, f]: Turn, [p, q, r, s, t, u]: Turn): Turn =>
  [a * p + c * q, b * p + d * q, a * r + c * s, b * r + d * s, a * t + c * u + e, b * t + d * u + f];

/** What a painter drew, as the engine is told it: numbers, the colours they name, and the pixels, each width and height with its bytes
 *  one after another's. */
export interface ShapesTold { numbers: Float64Array; colours: string; sizes: Uint32Array; pixels: Uint8Array }

/** All that is drawn for one picture, the first canvas made of it. */
export class ShapeCalls {
  private readonly numbers: number[] = [FORM];
  private readonly colours = new Map<string, number>();
  private readonly pixels = new Map<Pixels, number>();
  private readonly made = { canvas: 0, path: 1, gradient: 0, pattern: 0 };
  private now = { on: 0, into: 0 };

  /** What's told is of the canvas (`on`), or the path (`into`), at `place` from here on. */
  turnTo(what: 'on' | 'into', place: number): void {
    if (this.now[what] === place) return;
    this.now[what] = place;
    this.numbers.push(CALL[what], place);
  }
  tell(call: number, numbers: readonly number[]): void {
    this.numbers.push(call, ...numbers);
  }
  /** Something made, by its call: its place among its kind. */
  make(kind: keyof ShapeCalls['made'], numbers: readonly number[] = []): number {
    this.numbers.push(CALL[kind], ...numbers);
    return this.made[kind]++;
  }
  colour(text: string): number {
    return placeIn(this.colours, text);
  }
  /** Where `from` is among the pixels (0) or the canvases (1). (The pixels are read once all is drawn.) */
  picture(from: Pixels | CalledCanvas): [kind: number, place: number] {
    if (from instanceof CalledCanvas) return [1, from.place];
    if (!from.data) throw new Error('shapes: a picture with no pixels to read');
    return [0, placeIn(this.pixels, from)];
  }

  told(): ShapesTold {
    const all = [...this.pixels.keys()];
    const pixels = new Uint8Array(all.reduce((sum, { data }) => sum + data.length, 0));
    let at = 0;
    for (const { data } of all) {
      pixels.set(data, at);
      at += data.length;
    }
    return {
      numbers: Float64Array.from(this.numbers), colours: [...this.colours.keys()].join('\n'),
      sizes: Uint32Array.from(all.flatMap(({ width, height }) => [width, height])), pixels,
    };
  }
}

function placeIn<Key>(places: Map<Key, number>, key: Key): number {
  let place = places.get(key);
  if (place === undefined) places.set(key, place = places.size);
  return place;
}

/** The steps of a path, a context's own or one made apart. */
abstract class Steps {
  protected abstract step(call: number, ...numbers: number[]): void;

  closePath(): void { this.step(CALL.close); }
  moveTo(x: number, y: number): void { this.step(CALL.move, x, y); }
  lineTo(x: number, y: number): void { this.step(CALL.line, x, y); }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void { this.step(CALL.quad, cx, cy, x, y); }
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void { this.step(CALL.cubic, ax, ay, bx, by, x, y); }
  arc(x: number, y: number, r: number, from: number, to: number, back = false): void { this.ellipse(x, y, r, r, 0, from, to, back); }
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, from: number, to: number, back = false): void {
    this.step(CALL.ellipse, x, y, rx, ry, turn, from, to, Number(back));
  }
  rect(x: number, y: number, w: number, h: number): void { this.step(CALL.rect, x, y, w, h); }
  roundRect(x: number, y: number, w: number, h: number, corner: number | readonly number[] = 0): void {
    this.step(CALL.roundRect, x, y, w, h, typeof corner === 'number' ? corner : corner[0] ?? 0);
  }
}

/** A `Path2D` of a picture's. */
export class CalledPath extends Steps {
  readonly place: number;
  private readonly calls: ShapeCalls;

  constructor(calls: ShapeCalls, from?: CalledPath) {
    super();
    this.calls = calls;
    this.place = calls.make('path');
    if (from) this.addPath(from);
  }

  addPath(from: CalledPath, turn?: DOMMatrix2DInit): void {
    this.step(CALL.add, from.place, ...turnOf(turn));
  }
  protected step(call: number, ...numbers: number[]): void {
    this.calls.turnTo('into', this.place);
    this.calls.tell(call, numbers);
  }
}

class CalledGradient {
  constructor(private readonly calls: ShapeCalls, readonly place: number) {}
  addColorStop(at: number, colour: string): void {
    this.calls.tell(CALL.stop, [this.place, at, this.calls.colour(colour)]);
  }
}
class CalledPattern {
  constructor(private readonly calls: ShapeCalls, readonly place: number) {}
  setTransform(turn?: DOMMatrix2DInit): void {
    this.calls.tell(CALL.patternTurn, [this.place, ...turnOf(turn)]);
  }
}

/** A context's settings, as its `save` keeps them. */
interface Settings {
  fillStyle: string | CalledGradient | CalledPattern;
  strokeStyle: string | CalledGradient | CalledPattern;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineDashOffset: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: ImageSmoothingQuality;
}
const START: Settings = {
  fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, lineCap: 'butt',
  lineJoin: 'miter', lineDashOffset: 0, shadowColor: 'rgba(0,0,0,0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
  imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
};

function styled(calls: ShapeCalls, strokes: number, style: Settings['fillStyle']): number[] {
  if (typeof style === 'string') return [CALL.style, strokes, 0, calls.colour(style)];
  return [CALL.style, strokes, style instanceof CalledGradient ? 1 : 2, style.place];
}
function laidBy(how: GlobalCompositeOperation): number {
  const laid = LAID[how];
  if (laid === undefined) throw new Error(`shapes: nothing is laid by ${how} yet`);
  return laid;
}
/** Each setting as it is told; none for what makes no difference to a shape. */
const TOLD: { [Name in keyof Settings]: (value: Settings[Name], calls: ShapeCalls) => number[] | null } = {
  fillStyle: (style, calls) => styled(calls, 0, style),
  strokeStyle: (style, calls) => styled(calls, 1, style),
  globalAlpha: (alpha) => [CALL.alpha, alpha],
  globalCompositeOperation: (how) => [CALL.laid, laidBy(how)],
  lineWidth: (wide) => [CALL.lineWidth, wide],
  lineCap: (cap) => [CALL.butt, Number(cap === 'butt')],
  lineJoin: (join) => [CALL.sharp, Number(join === 'miter')],
  lineDashOffset: (offset) => [CALL.dashOffset, offset],
  shadowColor: (colour, calls) => [CALL.shadow, calls.colour(colour)],
  shadowBlur: (blur) => [CALL.shadowBlur, blur],
  shadowOffsetX: (off) => [CALL.shadowX, off],
  shadowOffsetY: (off) => [CALL.shadowY, off],
  imageSmoothingEnabled: () => null,
  imageSmoothingQuality: () => null,
};
/** Whether a context takes `value` (one it doesn't leaves the setting as it was). */
const taken = (name: keyof Settings, value: unknown): boolean =>
  (name === 'globalAlpha' ? (value as number) >= 0 && (value as number) <= 1 : name !== 'lineWidth' || (value as number) > 0);

/** The calls a painter makes of a 2D context, its settings among them (below). */
export interface CalledContext extends Settings {}
export class CalledContext extends Steps {
  readonly canvas: CalledCanvas;
  private readonly calls: ShapeCalls;
  private state = { ...START, turn: STILL, dash: [] as number[] };
  private readonly kept: CalledContext['state'][] = [];

  constructor(canvas: CalledCanvas, calls: ShapeCalls) {
    super();
    this.canvas = canvas;
    this.calls = calls;
  }

  static {
    for (const name of Object.keys(START) as (keyof Settings)[]) {
      Object.defineProperty(this.prototype, name, {
        get(this: CalledContext) { return this.state[name]; },
        set(this: CalledContext, value: never) {
          if (!taken(name, value)) return;
          this.state[name] = value;
          const [call, ...numbers] = TOLD[name](value, this.calls) ?? [];
          if (call !== undefined) this.tell(call, ...numbers);
        },
      });
    }
  }

  private tell(call: number, ...numbers: number[]): void {
    this.calls.turnTo('on', this.canvas.place);
    this.calls.tell(call, numbers);
  }
  protected step(call: number, ...numbers: number[]): void {
    this.calls.turnTo('into', 0);
    this.tell(call, ...numbers);
  }

  setLineDash(lengths: Iterable<number>): void {
    this.state.dash = [...lengths];
    this.tell(CALL.dash, this.state.dash.length, ...this.state.dash);
  }
  getLineDash(): number[] { return [...this.state.dash]; }

  // --- where it draws ---
  save(): void {
    this.kept.push({ ...this.state });
    this.tell(CALL.save);
  }
  restore(): void {
    this.state = this.kept.pop() ?? this.state;
    this.tell(CALL.restore);
  }
  translate(x: number, y: number): void { this.transform(1, 0, 0, 1, x, y); }
  scale(x: number, y: number): void { this.transform(x, 0, 0, y, 0, 0); }
  rotate(turn: number): void { this.transform(Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0); }
  transform(...by: Turn): void { this.turned(joined(this.state.turn, by)); }
  resetTransform(): void { this.turned(STILL); }
  setTransform(...turn: Turn | [DOMMatrix2DInit?]): void { this.turned(turn.length === 6 ? turn : turnOf(turn[0])); }
  getTransform(): DOMMatrix {
    const [a, b, c, d, e, f] = this.state.turn;
    return { a, b, c, d, e, f } as DOMMatrix;
  }
  private turned(turn: Turn): void {
    this.state.turn = turn;
    this.tell(CALL.turn, ...turn);
  }

  // --- what it draws ---
  beginPath(): void { this.step(CALL.begin); }
  fill(first?: CalledPath | CanvasFillRule, second?: CanvasFillRule): void { this.tell(CALL.fill, ...drawn(first, second)); }
  clip(first?: CalledPath | CanvasFillRule, second?: CanvasFillRule): void { this.tell(CALL.clip, ...drawn(first, second)); }
  stroke(path?: CalledPath): void { this.tell(CALL.stroke, path?.place ?? 0); }
  /** `path` filled with a soft edge, gone `outer` outside its outline and whole `inner` inside it (its own lengths). */
  softFill(path: CalledPath, inner: number, outer: number): void { this.tell(CALL.softFill, path.place, inner, outer); }
  fillRect(x: number, y: number, w: number, h: number): void { this.tell(CALL.fillRect, x, y, w, h); }
  strokeRect(x: number, y: number, w: number, h: number): void { this.tell(CALL.strokeRect, x, y, w, h); }
  /** All of it: no painter clears less. */
  clearRect(): void { this.tell(CALL.clear); }
  /** What's drawn so far given another tone, as a reading and writing of every pixel would: each channel to the power `gamma`, then its
   *  colour made `rich` times stronger. */
  tone(gamma: number, rich: number): void { this.tell(CALL.tone, gamma, rich); }

  createLinearGradient(...line: [number, number, number, number]): CalledGradient { return this.gradient(0, line); }
  createRadialGradient(...rounds: [number, number, number, number, number, number]): CalledGradient { return this.gradient(1, rounds); }
  createConicGradient(...about: [number, number, number]): CalledGradient { return this.gradient(2, about); }
  private gradient(kind: number, numbers: number[]): CalledGradient {
    return new CalledGradient(this.calls, this.calls.make('gradient', [kind, ...numbers]));
  }
  createPattern(tile: CalledCanvas | Pixels): CalledPattern {
    return new CalledPattern(this.calls, this.calls.make('pattern', this.calls.picture(tile)));
  }

  drawImage(from: CalledCanvas | Pixels, ...at: number[]): void {
    const all = [0, 0, from.width, from.height];
    const boxes = at.length === 8 ? at : [...all, ...(at.length === 4 ? at : [at[0], at[1], from.width, from.height])];
    this.tell(CALL.draw, ...this.calls.picture(from), ...boxes);
  }
  createImageData(width: number, height: number): Pixels {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) };
  }
  putImageData(pixels: Pixels, x: number, y: number): void {
    const [, place] = this.calls.picture(pixels);
    this.tell(CALL.put, place, x, y);
  }
  /** Nothing to read: a painter that waits for its pixels waits for none. */
  getImageData(_x: number, _y: number, width: number, height: number): Pixels {
    return this.createImageData(width, height);
  }
}

/** The path drawn, 0 for the context's own, and whether it's even-odd. */
function drawn(first?: CalledPath | CanvasFillRule, second?: CanvasFillRule): [number, number] {
  const apart = first instanceof CalledPath;
  return [apart ? first.place : 0, Number((apart ? second : first) === 'evenodd')];
}

/** A canvas of a picture's. */
export class CalledCanvas {
  readonly place: number;
  readonly width: number;
  readonly height: number;
  private readonly context: CalledContext;

  constructor(calls: ShapeCalls, width: number, height: number) {
    [this.width, this.height] = [width, height];
    this.place = calls.make('canvas', [width, height]);
    this.context = new CalledContext(this, calls);
  }

  getContext(_kind?: string, _settings?: unknown): CalledContext {
    return this.context;
  }
}
