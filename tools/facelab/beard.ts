// Face harness: a full beard's shape, in the head's own millimetres (the face's frame), seen square from the front
// and the side: its meshes (a volume over the skin and its tufts, or cards) and the painted beard on the skin,
// z-buffered against each other and the body (beardViews.ts). Row by row below the chin: its width, the runs it
// splits into (a fork, tails beside the neck), how full it is between its edges, how it tapers against the jaw's
// width; from the side its back and front edges and how deep it is (a volume, or a sheet lying on what is under it);
// where the painted cheek line runs; and how much of it the body hides (buried in a cowl). Hung straight down from
// the jaw as cards, a beard stood out as a ruff, its sides as two tails and its middle inside the robe's cowl; draped
// over the cowl, a thin sheet of cards read as a liquid. Run in the page by bodyMeasures.mjs.
import { Node } from '../../src/engine/api/index.ts';
import { FACES, headSDF, type FaceShape } from '../../src/entities/models/face';
import {
  BOTTOM, FRONT, HEIGHT, isBeard, picture, runsIn, SHOWS, SIDE, viewBeard, type BeardView,
} from './beardViews';
import { countOf, sumOf, toNearest } from './figures';

/** A beard's shape, mm in the face's frame. */
export interface BeardShape {
  /** the chin's underside, the jaw's width, the beard's visible bottom and its length below the chin */
  chin: number;
  jawW: number;
  bottom: number;
  len: number;
  /** below the chin: its widest against the jaw's width, the share of rows split in two or more, how full between its
   *  edges */
  flare: number;
  split: number;
  fill: number;
  /** its width at a quarter, half, three quarters and nine tenths of its length below the chin, against the jaw's */
  taper: number[];
  /** the share of the cards the body hides from the front */
  hidden: number;
  /** the painted cheek line's height at 20, 30, 40 and 50 mm from the middle, and at the face's outline */
  cheek: number[];
  cheekOut: number;
  /** the side view's back and front edge (z) every 20 mm down from 40, and how deep its own meshes are below the
   *  chin */
  side: string[];
  depth: number;
  /** the masks (PNG data urls): skin, painted beard, cards, body; cards the body hides in red */
  front: string;
  sideView: string;
}

/** a gap in a row this wide (mm) splits the beard: a narrower one is a ragged edge of tufts */
const SPLIT_GAP = 6;
/** the cheeks' top, above which no painted beard is looked for */
const CHEEK_TOP = 125;
/** how far below the chin its depth is read */
const DEPTH_BELOW = 60;
/** the heights the jaw's width is looked for at, and the depths */
const JAW = { from: 15, to: 45, step: 2, back: 30, front: 120, deeper: 4, widest: 100 };
/** where the chin's underside is looked for, going down */
const CHIN = { from: 40, to: -60, step: 0.25, front: 140 };

/** A row of the front view with beard in it: its height, its width between its edges, how full it is between them and
 *  the runs it splits into. */
interface Row {
  y: number;
  width: number;
  fill: number;
  runs: number;
}

/** The front view's rows with beard in them, from the bottom up. */
function beardRows(front: BeardView): Row[] {
  const rows: Row[] = [];
  for (let row = 0; row < HEIGHT; row++) {
    const found = runsIn(front, row + BOTTOM, isBeard, SPLIT_GAP);
    if (!found) continue;
    const width = found.to - found.from + 1;
    rows.push({ y: row + BOTTOM, width, fill: found.count / width, runs: found.runs });
  }
  return rows;
}

/** The chin's underside, from the distance field (in front of a column neck, which runs on down under it). */
function chinUnderside(face: FaceShape): number {
  const back = face.neckCol ? (face.neckBack ?? -8) + face.neckCol[1] + 6 : 40;
  const isFace = (y: number): boolean => {
    for (let z = back; z < CHIN.front; z += 1) {
      if (headSDF(0, y, z, face) < 0) return true;
    }
    return false;
  };
  for (let y = CHIN.from; y > CHIN.to; y -= CHIN.step) {
    if (!isFace(y)) return y;
  }
  return CHIN.from;
}

/** The jaw's width, from the distance field: a beard's volume over it hides the skin. */
function jawWidth(face: FaceShape): number {
  let widest = 0;
  for (let y = JAW.from; y <= JAW.to; y += JAW.step) {
    for (let z = JAW.back; z < JAW.front; z += JAW.deeper) {
      let x = JAW.widest;
      while (x > 0 && headSDF(x, y, z, face) > 0) x -= 0.5;
      widest = Math.max(widest, 2 * x);
    }
  }
  return widest;
}

/** The painted beard's top edge `x` out from the middle, NaN where there's none. */
function cheekLine(front: BeardView, x: number): number {
  const column = Math.round(x) - FRONT.from;
  for (let row = CHEEK_TOP - BOTTOM; row >= 0; row--) {
    if (front.shows[row * FRONT.width + column] === SHOWS.painted) return row + BOTTOM;
  }
  return NaN;
}

/** The skin's width at height `y` as the front view shows it, the painted beard with it. */
function skinWidth(front: BeardView, y: number): number {
  const skin = runsIn(front, y, (shown) => shown === SHOWS.skin || shown === SHOWS.painted);
  return skin ? skin.to - skin.from + 1 : 0;
}

/** How deep the beard's own meshes are below the chin, front to back: a volume, or a sheet lying on what's under. */
function depthBelow(side: BeardView, chin: number): number {
  let deepest = 0;
  for (let y = Math.round(chin); y > chin - DEPTH_BELOW; y--) {
    const cards = runsIn(side, y, (shown) => shown === SHOWS.cards);
    if (cards) deepest = Math.max(deepest, cards.to - cards.from);
  }
  return deepest;
}

/** The side view's back and front edge at height `y`, in words. */
function edgesAt(side: BeardView, y: number): string {
  const beard = runsIn(side, y, isBeard);
  return beard ? `${y}: ${beard.from + SIDE.from}..${beard.to + SIDE.from}` : `${y}: -`;
}

/** Measure the beard of `who`'s model (its root posed as it is, its meshes as shown). */
export function measureBeard(root: Node, who: keyof typeof FACES): BeardShape {
  const face = FACES[who];
  const { front, side } = viewBeard(root, who);
  const rows = beardRows(front);
  const chin = chinUnderside(face);
  const jaw = jawWidth(face);
  const bottom = rows.length ? Math.min(...rows.map((row) => row.y)) : chin;
  const length = chin - bottom;
  const below = rows.filter((row) => row.y < chin - 3);
  const body = below.filter((row) => row.y > chin - 0.7 * length);
  const widthAt = (y: number): number => rows.find((row) => row.y === Math.round(y))?.width ?? 0;
  const hundredth = (value: number): number => toNearest(value, 100);
  return {
    chin,
    jawW: jaw,
    bottom,
    len: length,
    flare: hundredth(Math.max(0, ...below.map((row) => row.width)) / jaw),
    split: hundredth(countOf(body, (row) => row.runs > 1) / Math.max(1, body.length)),
    fill: hundredth(sumOf(below, (row) => row.fill) / Math.max(1, below.length)),
    taper: [0.25, 0.5, 0.75, 0.9].map((share) => hundredth(widthAt(chin - share * length) / jaw)),
    hidden: toNearest(front.cardsHidden / Math.max(1, front.cards), 1000),
    cheek: [20, 30, 40, 50].map((x) => cheekLine(front, x)),
    cheekOut: cheekLine(front, skinWidth(front, 95) / 2 - 4),
    side: [40, 20, 0, -20, -40, -60, -80, -100, -120].map((y) => edgesAt(side, y)),
    depth: depthBelow(side, chin),
    front: picture(front, chin),
    sideView: picture(side, chin),
  };
}
