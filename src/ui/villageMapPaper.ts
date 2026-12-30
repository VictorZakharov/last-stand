// The village's map's paper (ui/villageMapArt.ts paints on it): a sheet of parchment worn ragged at its edges, and
// the creases its folding left in it (from the owner: "it should have realistic creases from folding"). A paper map
// folded and opened many times doesn't lie flat again: each leaf catches the light a little differently, the paint
// is rubbed off along every fold in a pale broken line with a hairline of shade beside it, the paper is worn through
// where two folds cross, and its edge is nicked where a fold runs out. All of it is drawn once into the sheet's
// picture, over the painting, on the lines the sheet is cut into panels at (ui/villageMapFold.ts).
import { mulberry } from '../util';
import { FOLDS } from './villageMapFold';

/** the parchment's colour, its darker edges, the bare paper a crease wears down to, and the ink's shade in one */
/** how dark the world behind the open map is */
export const BEHIND = 0.55;
export const PAPER = '#ead9b4', PAPER_DARK = '#c8ad7c';
const WORN = [247, 237, 212], SHADE = [58, 40, 20];
/** the margin worn ragged, a share of the sheet's shorter side */
export const EDGE = 0.022;
/** the sheet's width its sizes below are given for (px): everything scales with the sheet */
const REF = 1500;

const rgba = ([r, g, b]: readonly number[], alpha: number): string => `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

/** how strong the paper's fibres are inked, and its foxing: the least and how much more */
const GRAIN = { fibre: 0.11, fox: [0.06, 0.15] };

/** `value` in steps of `step`: each pen of its own is kept with the map, and no eye tells these apart. */
const ofPens = (value: number, step = 0.1): number => Math.max(1, Math.round(value / step)) * step;

/** Smooth noise along a line: `knots` random values, eased between, `at` in 0..1 (wrapping). */
function noiseAlong(rng: () => number, knots: number): (at: number) => number {
  const values = Array.from({ length: knots }, () => rng());
  return (at) => {
    const along = ((at % 1) + 1) % 1 * knots;
    const from = Math.floor(along), share = along - from;
    const eased = share * share * (3 - 2 * share);
    return values[from % knots] * (1 - eased) + values[(from + 1) % knots] * eased;
  };
}

/** The folds' lines on a sheet `w` by `h`: the x of each fold across it and the y of each down it. */
export function foldLines(w: number, h: number): { xs: number[]; ys: number[] } {
  const xs = Array.from({ length: FOLDS.across - 1 }, (_, i) => ((i + 1) * w) / FOLDS.across);
  const ys = Array.from({ length: FOLDS.down - 1 }, (_, i) => ((i + 1) * h) / FOLDS.down);
  return { xs, ys };
}

/** The sheet's outline: its margin worn in soft waves and small bites, nicked deeper where a fold runs out. */
export function paperOutline(w: number, h: number): Path2D {
  const rng = mulberry(41);
  const edge = Math.min(w, h) * EDGE;
  const wave = noiseAlong(rng, 37), bite = noiseAlong(rng, 211);
  const { xs, ys } = foldLines(w, h);
  /** how deep a fold's nick is at `along` px of a side whose folds are at `folds` */
  const nick = (along: number, folds: readonly number[]): number => {
    const near = Math.min(...folds.map((fold) => Math.abs(along - fold)), Infinity);
    return Math.max(0, 1 - near / (edge * 0.9)) * edge * 0.75;
  };
  const outline = new Path2D();
  const steps = 260;
  for (let k = 0; k < steps * 4; k++) {
    const t = (k % steps) / steps, side = Math.floor(k / steps);
    const round = (side + t) / 4;
    const flat = side % 2 === 0;
    const along = (side < 2 ? t : 1 - t) * (flat ? w : h);
    // (a corner is handled most: worn round and bitten deeper)
    const toCorner = Math.min(along, (flat ? w : h) - along);
    const corner = Math.pow(Math.max(0, 1 - toCorner / (edge * 2.6)), 2) * edge * (0.9 + bite(round * 3) * 0.9);
    const worn = edge * (0.25 + wave(round) * 0.5 + Math.pow(bite(round), 3) * 0.6);
    const inset = worn + corner + nick(along, flat ? xs : ys);
    const [x, y] = side === 0 ? [along, inset] : side === 1 ? [w - inset, along]
      : side === 2 ? [along, h - inset] : [inset, along];
    if (k === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  outline.closePath();
  return outline;
}

/** The parchment's fibres and foxing, over the painting too, so the paint lies in the paper and not on a card over it. */
export function paperGrain(g: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = mulberry(977);
  const unit = w / REF;
  g.lineWidth = Math.max(0.6, unit);
  g.strokeStyle = `rgba(120, 90, 50, ${GRAIN.fibre})`;
  for (let k = 0; k < 1100; k++) {
    const x = rng() * w, y = rng() * h, turn = rng() * Math.PI, long = (4 + rng() * 16) * unit;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long);
    g.stroke();
  }
  for (let k = 0; k < 420; k++) {
    const x = rng() * w, y = rng() * h, r = (0.5 + rng() * 1.6) * unit;
    g.fillStyle = `rgba(110, 74, 36, ${ofPens(GRAIN.fox[0] + rng() * GRAIN.fox[1], 0.02).toFixed(2)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

/** The bare parchment within `outline`: its colour, mottled, stained and darker to its edges, its grain. */
export function paintPaper(g: CanvasRenderingContext2D, w: number, h: number, outline: Path2D): void {
  const rng = mulberry(4129);
  g.fillStyle = PAPER;
  g.fill(outline);
  g.save();
  g.clip(outline);
  const vignette = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
  vignette.addColorStop(0, 'rgba(200, 173, 124, 0)');
  vignette.addColorStop(1, PAPER_DARK);
  g.fillStyle = vignette;
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < 34; k++) {
    const x = rng() * w, y = rng() * h, r = (0.03 + rng() * 0.1) * w;
    const pale = rng() < 0.35;
    const stain = g.createRadialGradient(x, y, 0, x, y, r);
    const ink = pale ? WORN : [150, 110, 60];
    stain.addColorStop(0, rgba(ink, 0.04 + rng() * 0.07));
    stain.addColorStop(1, rgba(ink, 0));
    g.fillStyle = stain;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();
}

/** The sheet's edge darkened as old paper's is, within `outline` (over the painting too). */
export function ageEdges(g: CanvasRenderingContext2D, w: number, h: number, outline: Path2D): void {
  const edge = Math.min(w, h) * EDGE;
  g.save();
  g.clip(outline);
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(92, 58, 22, 0.55)';
  g.shadowBlur = edge * 2.2;
  g.strokeStyle = 'rgba(112, 76, 34, 0.45)';
  g.lineWidth = edge * 0.5;
  g.stroke(outline);
  g.shadowBlur = edge * 0.6;
  g.strokeStyle = 'rgba(84, 52, 20, 0.35)';
  g.lineWidth = Math.max(1, edge * 0.12);
  g.stroke(outline);
  g.restore();
}

/** A fold's line from (x0, y0) to (x1, y1) as points a few px apart, each a little off the line, as a crease
 *  pressed by hand runs. */
function creasePoints(rng: () => number, x0: number, y0: number, x1: number, y1: number, unit: number): number[][] {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const count = Math.max(2, Math.round(long / (7 * unit)));
  const nx = -(y1 - y0) / long, ny = (x1 - x0) / long;
  const drift = noiseAlong(rng, Math.max(4, Math.round(count / 9)));
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const off = ((drift(t * 0.999) - 0.5) * 1.6 + (rng() - 0.5) * 0.7) * unit;
    return [x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off];
  });
}

/** A fold's relief: which way the paper turns at it. A ridge stands up toward the eye, a valley lies back. */
type Turn = 'ridge' | 'valley';
/** how a fold across the sheet (a line down it) turns: a ridge, a valley, a ridge, as an accordion's do */
const turnAcross = (fold: number): Turn => (fold % 2 === 0 ? 'ridge' : 'valley');
/** how the fold down the sheet turns within leaf `column`: folded in half after the accordion, it turns the other
 *  way in every other leaf */
const turnDown = (column: number): Turn => (column % 2 === 0 ? 'ridge' : 'valley');
/** the relief's light and shade (a share of full ink) and their reach (a share of the sheet's width): the lit flank
 *  brightens slowly up to the fold, the shaded one starts dark at it and recovers; the fold in half the stronger */
const RELIEF = { lit: 0.2, shade: 0.27, litReach: 0.009, shadeReach: 0.014, down: 1.45 };

/** How each leaf catches the light, lying not quite flat: every other leaf a shade darker, the lower half a little
 *  under the upper, and at each fold its relief under a light from the top left: a ridge lit on the side toward the
 *  light and dark just past its crest, a valley the other way round. */
function lightLeaves(g: CanvasRenderingContext2D, w: number, h: number): void {
  const { xs, ys } = foldLines(w, h);
  const leaf = w / FOLDS.across;
  for (let column = 0; column < FOLDS.across; column++) {
    const away = column % 2 === 1;
    g.fillStyle = away ? rgba(SHADE, 0.04) : rgba(WORN, 0.035);
    g.fillRect(column * leaf, 0, leaf, h);
  }
  for (const y of ys) {
    g.fillStyle = rgba(SHADE, 0.025);
    g.fillRect(0, y, w, h - y);
  }
  /** a band from a fold's line `from` out to `to`, full at the fold: across the sheet (x) over `span` of y, or
   *  down it (y) over `span` of x */
  const flank = (across: boolean, from: number, to: number, span: readonly number[], ink: readonly number[],
    alpha: number): void => {
    const gradient = across ? g.createLinearGradient(from, 0, to, 0) : g.createLinearGradient(0, from, 0, to);
    gradient.addColorStop(0, rgba(ink, alpha));
    gradient.addColorStop(0.35, rgba(ink, alpha * 0.45));
    gradient.addColorStop(1, rgba(ink, 0));
    g.fillStyle = gradient;
    const [low, size] = [Math.min(from, to), Math.abs(to - from)];
    if (across) g.fillRect(low, span[0], size, span[1] - span[0]);
    else g.fillRect(span[0], low, span[1] - span[0], size);
  };
  /** a fold's two flanks at `at`: the side toward the light (before it) and the side past it */
  const relief = (across: boolean, at: number, span: readonly number[], turn: Turn, strength: number): void => {
    const lit = RELIEF.litReach * w, shade = RELIEF.shadeReach * w;
    const toLight = turn === 'ridge' ? -1 : 1;
    flank(across, at, at + toLight * lit, span, WORN, RELIEF.lit * strength);
    flank(across, at, at - toLight * shade, span, SHADE, RELIEF.shade * strength);
  };
  xs.forEach((x, fold) => relief(true, x, [0, h], turnAcross(fold), 1));
  for (const y of ys) {
    for (let column = 0; column < FOLDS.across; column++) {
      relief(false, y, [column * leaf, (column + 1) * leaf], turnDown(column), RELIEF.down);
    }
  }
}

/** A crease along `points`: the paint rubbed off it in two or three pale strands of fibre that break and start
 *  again, a hairline of warm shade on its dark side, and flecks of paint gone in a narrow band either side.
 *  `acrossSheet`: the crease runs down the sheet (its band lies to its left and right); `dark`: which side its shade
 *  falls on (-1 before it, 1 past it); `strength`: the fold in half is the more worn; `thin`: a share of its width. */
function wearCrease(g: CanvasRenderingContext2D, rng: () => number, points: number[][], unit: number,
  acrossSheet: boolean, dark: number, strength: number, thin: number): void {
  g.lineCap = 'round';
  const [sideX, sideY] = acrossSheet ? [1, 0] : [0, 1];
  /** the strands' places across the crease (px of the reference), and which are being drawn now */
  const strands = [-0.75, 0.2, 0.95];
  const running = strands.map(() => rng() > 0.3);
  for (let i = 0; i + 1 < points.length; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1];
    strands.forEach((off, strand) => {
      // (a strand breaks and starts again every few segments)
      if (rng() < (running[strand] ? 0.16 : 0.3)) running[strand] = !running[strand];
      if (!running[strand]) return;
      g.strokeStyle = rgba(WORN, ofPens(Math.min(1, (0.4 + rng() * 0.5) * strength) * Math.sqrt(thin)));
      g.lineWidth = ofPens(0.55 + Math.pow(rng(), 2) * 1.5) * unit * strength * thin;
      g.beginPath();
      g.moveTo(x0 + sideX * off * unit * thin, y0 + sideY * off * unit * thin);
      g.lineTo(x1 + sideX * off * unit * thin, y1 + sideY * off * unit * thin);
      g.stroke();
    });
    if (rng() > 0.2) {
      const off = dark * 1.9 * unit * thin;
      g.strokeStyle = rgba(SHADE, ofPens(Math.min(1, (0.2 + rng() * 0.24) * strength)));
      g.lineWidth = ofPens(0.6 + rng() * 0.6) * unit * thin;
      g.beginPath();
      g.moveTo(x0 + sideX * off, y0 + sideY * off);
      g.lineTo(x1 + sideX * off, y1 + sideY * off);
      g.stroke();
    }
    const flecks = Math.floor(rng() * 3.4 * strength);
    for (let k = 0; k < flecks; k++) {
      const far = (rng() - 0.5) * 7 * unit;
      const share = rng();
      const cx = x0 + (x1 - x0) * share + sideX * far, cy = y0 + (y1 - y0) * share + sideY * far;
      g.fillStyle = rgba(WORN, ofPens(0.3 + rng() * 0.45));
      g.beginPath();
      g.ellipse(cx, cy, (0.4 + rng() * 1.3) * unit * thin, (0.3 + rng() * 0.7) * unit * thin, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Where two folds cross at (x, y): the paint worn off round it, fine wrinkles running out of it at a slant, each
 *  with a pale side and a dark one, and a hole worn through at the crossing itself, dark with a pale torn rim. No
 *  two are alike: `worn` (about 0.6 to 1.4) is how far this one has gone. */
function wearCrossing(g: CanvasRenderingContext2D, rng: () => number, x: number, y: number, unit: number,
  worn: number): void {
  const reach = 20 * unit * worn;
  const pale = g.createRadialGradient(x, y, 0, x, y, reach);
  pale.addColorStop(0, rgba(WORN, 0.8));
  pale.addColorStop(0.4, rgba(WORN, 0.32));
  pale.addColorStop(1, rgba(WORN, 0));
  g.fillStyle = pale;
  g.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  g.lineCap = 'round';
  const wrinkles = Math.round(5 + worn * 4);
  for (let k = 0; k < wrinkles; k++) {
    // (20 to 60 degrees off a fold, into one of the four quarters)
    const quarter = Math.floor(rng() * 4) * (Math.PI / 2);
    const turn = quarter + (20 + rng() * 40) * (Math.PI / 180);
    const long = (14 + rng() * 30) * unit * worn, bend = (rng() - 0.5) * 0.6;
    const from = rng() * 5 * unit;
    const sx = x + Math.cos(turn) * from, sy = y + Math.sin(turn) * from;
    const mx = x + Math.cos(turn) * long * 0.5, my = y + Math.sin(turn) * long * 0.5;
    const ex = x + Math.cos(turn + bend) * long, ey = y + Math.sin(turn + bend) * long;
    for (const [ink, alpha, off] of [[WORN, 0.5, 0], [SHADE, 0.26, 1]] as const) {
      g.strokeStyle = rgba(ink, alpha);
      g.lineWidth = (0.5 + rng() * 0.6) * unit;
      g.beginPath();
      g.moveTo(sx + off * unit, sy + off * unit);
      g.quadraticCurveTo(mx + off * unit, my + off * unit, ex + off * unit, ey + off * unit);
      g.stroke();
    }
  }
  const hole = new Path2D();
  const corners = 9;
  // (longer along one fold than the other: a diamond at one crossing, a keyhole at the next)
  const longWays = 1 + rng() * 1.3, lean = rng() < 0.5 ? 0 : Math.PI / 2;
  for (let k = 0; k < corners; k++) {
    const turn = (k / corners) * Math.PI * 2;
    const along = Math.pow(Math.abs(Math.cos(turn * 2)), 1.5);
    const stretch = 1 + (longWays - 1) * Math.pow(Math.abs(Math.cos(turn - lean)), 2);
    const r = (1.2 + along * 2.2 + rng() * 1.1) * unit * worn * stretch;
    if (k === 0) hole.moveTo(x + Math.cos(turn) * r, y + Math.sin(turn) * r);
    else hole.lineTo(x + Math.cos(turn) * r, y + Math.sin(turn) * r);
  }
  hole.closePath();
  g.strokeStyle = rgba(WORN, 0.92);
  g.lineWidth = 1.6 * unit;
  g.lineJoin = 'round';
  g.stroke(hole);
  g.fillStyle = 'rgba(38, 26, 14, 0.84)';
  g.fill(hole);
}

/** The creases of the sheet's folding over what's painted on it (the sheet `w` by `h`, clipped by the caller), `thin` of
 *  their width for a sheet looked at close: three times as wide with all else, they hid what lay under them. */
export function wearCreases(g: CanvasRenderingContext2D, w: number, h: number, thin = 1): void {
  const rng = mulberry(7331);
  const unit = w / REF;
  const { xs, ys } = foldLines(w, h);
  const leaf = w / FOLDS.across;
  g.save();
  lightLeaves(g, w, h);
  xs.forEach((x, fold) => {
    const dark = turnAcross(fold) === 'ridge' ? 1 : -1;
    wearCrease(g, rng, creasePoints(rng, x, 0, x, h, unit), unit, true, dark, 1, thin);
  });
  for (const y of ys) {
    // (a leaf at a time: the fold in half steps a hair aside at each fold it crosses, and turns the other way)
    for (let column = 0; column < FOLDS.across; column++) {
      const step = (rng() - 0.5) * 3 * unit;
      const dark = turnDown(column) === 'ridge' ? 1 : -1;
      const points = creasePoints(rng, column * leaf, y + step, (column + 1) * leaf, y + step, unit);
      wearCrease(g, rng, points, unit, false, dark, 1.3, thin);
    }
  }
  const wear = [1.35, 0.7, 1.05, 0.85, 1.2];
  let crossing = 0;
  for (const x of xs) {
    for (const y of ys) wearCrossing(g, rng, x, y, unit, wear[crossing++ % wear.length]);
  }
  g.restore();
}
