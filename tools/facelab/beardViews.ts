// Face harness: a beard seen square from the front and from his left (beard.ts): the skin, the painted beard on it,
// the beard's own meshes and the body, each drawn into a depth of its own a millimetre a cell in the face's frame,
// then what shows in each cell and where the body hides the beard's meshes.
import { Mesh, Node } from '../../src/engine/api/index.ts';
import { beardAt, FACES, LOOKS } from '../../src/entities/models/face';
import { eachTriangle, faceOf, isShown, isUnder, placeOnFace, type Point } from './meshes';
import { type Corner, eachCell } from './raster';

/** The height of a view's lowest row (mm in the face's frame). */
export const BOTTOM = -280;
/** How many rows a view has, a millimetre each. */
export const HEIGHT = 450;

/** What a view looks along: the axis across it (0 x, 2 z), its first column's place on it (mm), how many columns, and
 *  the axis toward the viewer. */
interface Sight {
  across: 0 | 2;
  from: number;
  width: number;
  toward: 0 | 2;
}

/** From straight ahead. */
export const FRONT: Sight = { across: 0, from: -130, width: 260, toward: 2 };
/** From his left (+x). */
export const SIDE: Sight = { across: 2, from: -120, width: 340, toward: 0 };

/** What a cell of a view shows. */
export const SHOWS = { nothing: 0, skin: 1, painted: 2, cards: 3, body: 4 };

/** Whether a cell shows beard, painted or its own meshes. */
export const isBeard = (shown: number): boolean => shown === SHOWS.painted || shown === SHOWS.cards;

/** What a view shows, cell by cell (rows from the bottom), and which cells' cards the body hides; how many cells have
 *  cards, and how many of those the body hides. */
export interface BeardView {
  sight: Sight;
  shows: Uint8Array;
  hides: Uint8Array;
  cards: number;
  cardsHidden: number;
}

/** nothing drawn in a cell, and anything drawn */
const EMPTY = -1e9;
const DRAWN = -1e8;
/** the body hides a card standing this far behind it (mm) */
const HIDDEN_BY = 2;
/** a triangle whose doubled area is under this covers nothing (mm²) */
const THINNEST = 1e-9;
/** painted beard is looked for below this height and ahead of this depth (mm) */
const PAINTED = { below: 125, ahead: -40 };
/** the pictures' colours, by what a cell shows, the cards the body hides and the chin's line; and a cell's side (px) */
const COLOURS = ['#8a8f96', '#e6d2c0', '#7a4a2c', '#2a1a10', '#4a5a7a'];
const HIDDEN_COLOUR = '#c03030';
const CHIN_COLOUR = '#ff0';
const CELL_PX = 2;

/** One kind of thing drawn into a view: how near the viewer it stands in each cell, and the mark of what's there. */
class Layer {
  readonly near: Float32Array;
  readonly marks: Uint8Array;

  constructor(private readonly sight: Sight) {
    this.near = new Float32Array(sight.width * HEIGHT).fill(EMPTY);
    this.marks = new Uint8Array(sight.width * HEIGHT);
  }

  /** a triangle drawn, the nearest kept in each cell, marked `mark` */
  draw(corners: readonly [Point, Point, Point], mark = 0): void {
    const { across, from, width, toward } = this.sight;
    const onGrid = (point: Point): Corner => [point[across] - from, point[1] - BOTTOM];
    const [a, b, c] = corners;
    const grid = { width, height: HEIGHT, thinnest: THINNEST };
    eachCell([onGrid(a), onGrid(b), onGrid(c)], grid, (cell, inA, inB, inC) => {
      const near = inA * a[toward] + inB * b[toward] + inC * c[toward];
      if (near > this.near[cell]) {
        this.near[cell] = near;
        this.marks[cell] = mark;
      }
    });
  }
}

/** The body, the skin and the beard's own meshes as one view has them. */
class Layers {
  readonly body: Layer;
  readonly skin: Layer;
  readonly cards: Layer;

  constructor(private readonly sight: Sight) {
    this.body = new Layer(sight);
    this.skin = new Layer(sight);
    this.cards = new Layer(sight);
  }

  /** what shows: the nearest of the three in each cell */
  view(): BeardView {
    const cells = this.sight.width * HEIGHT;
    const shows = new Uint8Array(cells);
    const hides = new Uint8Array(cells);
    let cards = 0;
    let cardsHidden = 0;
    for (let cell = 0; cell < cells; cell++) {
      const body = this.body.near[cell];
      const skin = this.skin.near[cell];
      const card = this.cards.near[cell];
      const nearest = Math.max(body, skin, card);
      if (nearest < DRAWN) continue;
      if (nearest === card) shows[cell] = SHOWS.cards;
      else shows[cell] = nearest === skin ? this.skin.marks[cell] : SHOWS.body;
      if (card <= DRAWN) continue;
      cards++;
      if (body <= card + HIDDEN_BY) continue;
      hides[cell] = 1;
      cardsHidden++;
    }
    return { sight: this.sight, shows, hides, cards, cardsHidden };
  }
}

/** Whether the skin's triangle is painted as beard, told at its middle. */
function isPainted([a, b, c]: readonly [Point, Point, Point], who: keyof typeof FACES): boolean {
  const look = LOOKS[who];
  const [x, y, z] = [0, 1, 2].map((axis) => (a[axis] + b[axis] + c[axis]) / 3);
  if (y >= PAINTED.below || z <= PAINTED.ahead) return false;
  return look.beard * beardAt(Math.abs(x), y, z, FACES[who], 1.5 + 2.5 * (look.stubble ?? 0)) > 0.5;
}

/** `who`'s beard as his model is posed and dressed now, seen from the front and the side. */
export function viewBeard(root: Node, who: keyof typeof FACES): { front: BeardView; side: BeardView } {
  root.updateMatrixWorld(true);
  const face = faceOf(root)!;
  const head = face.parent!;
  const place = placeOnFace(head);
  const front = new Layers(FRONT);
  const side = new Layers(SIDE);
  root.traverse((node) => {
    if (!(node as Mesh).isMesh || isUnder(node, head) || !isShown(node)) return;
    eachTriangle(node as Mesh, place, (...corners) => {
      front.body.draw(corners);
      side.body.draw(corners);
    });
  });
  eachTriangle(face, place, (...corners) => {
    const mark = isPainted(corners, who) ? SHOWS.painted : SHOWS.skin;
    front.skin.draw(corners, mark);
    side.skin.draw(corners, mark);
  });
  const beards = head.children.filter((node) => node.name === 'beard' && node.visible) as Mesh[];
  for (const beard of beards) {
    eachTriangle(beard, place, (...corners) => {
      front.cards.draw(corners);
      side.cards.draw(corners);
    });
  }
  return { front: front.view(), side: side.view() };
}

/** Where a row of a view shows something: its first and last column, how many columns, and the runs they fall into. */
export interface Runs {
  from: number;
  to: number;
  count: number;
  runs: number;
}

/** The columns of the row at height `y` whose cell `wanted` takes, null when none; a gap of `split` columns or more
 *  parts two runs. */
export function runsIn(view: BeardView, y: number, wanted: (shown: number) => boolean, split = 1): Runs | null {
  const { width } = view.sight;
  const start = (y - BOTTOM) * width;
  let found: Runs | null = null;
  for (let column = 0; column < width; column++) {
    if (!wanted(view.shows[start + column])) continue;
    if (!found) {
      found = { from: column, to: column, count: 1, runs: 1 };
      continue;
    }
    if (column - found.to - 1 >= split) found.runs++;
    found.to = column;
    found.count++;
  }
  return found;
}

/** A view as a PNG (a data url): what shows by its colour, the cards the body hides in red, the chin's underside a
 *  line. */
export function picture(view: BeardView, chin: number): string {
  const { width } = view.sight;
  const canvas = document.createElement('canvas');
  canvas.width = width * CELL_PX;
  canvas.height = HEIGHT * CELL_PX;
  const pen = canvas.getContext('2d')!;
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < width; column++) {
      const cell = row * width + column;
      const hidden = view.hides[cell] && view.shows[cell] === SHOWS.body;
      pen.fillStyle = hidden ? HIDDEN_COLOUR : COLOURS[view.shows[cell]];
      pen.fillRect(column * CELL_PX, (HEIGHT - 1 - row) * CELL_PX, CELL_PX, CELL_PX);
    }
  }
  pen.fillStyle = CHIN_COLOUR;
  pen.fillRect(0, (HEIGHT - 1 - (chin - BOTTOM)) * CELL_PX, width * CELL_PX, 1);
  return canvas.toDataURL('image/png');
}
