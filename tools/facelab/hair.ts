// Face harness: what makes hair read as a wig, from its meshes at rest in the head's own millimetres (the face's
// frame): how far it stands off the skin just behind the hairline (a wig's edge is a ledge; combed hair lies close
// there), where its locks end round the head (one level hem all round is a bob; combed back, they end at the nape),
// and how much of the ears it covers. The mage's old swept hair, a cap standing 6 mm off within 16 mm of the hairline
// and locks hung straight down from where they left the head to about the jaw, read as a wig. Run in the page by
// bodyMeasures.mjs.
import { Mesh, Node } from '../../src/engine/api/index.ts';
import { FACES, hairline, headSDF, LOOKS } from '../../src/entities/models/face';
import { percentile, toNearest } from './figures';
import { eachTriangle, faceOf, isPaintedSkin, placeOnFace, type Place, type Point } from './meshes';
import { type Corner, eachCell, type Grid } from './raster';

/** How a hero's hair lies on his head. */
export interface HairShape {
  /** how far the hair stands off the skin (mm, the 90th percentile) 0-10 mm behind the hairline, across the forehead
   *  and at the temples */
  edgeFront: number;
  edgeTemple: number;
  /** the locks' ends' heights (mm: 10th, 50th, 90th percentiles) at the sides (from the ear forward) and behind */
  endsSide: number[];
  endsBack: number[];
  /** the share of each ear's outline, seen from its side, that hair covers */
  ears: number;
}

/** the axis the head's angles are taken round stands this far behind the face's middle (mm) */
const AXIS_BACK = 12;
/** the hair's edge: how far behind the hairline it's read (mm), and how far under the skin a point still counts */
const EDGE_DEEP = 10;
const UNDER_SKIN = -2;
/** how far round from the front (rad) the forehead reaches, the temples, and the sides before the back */
const FOREHEAD = 0.6;
const TEMPLES = 1.2;
const SIDES = 1.9;
/** a card's end: its texture's tip (v) */
const TIP = 0.02;
/** the ears seen from their side, a millimetre a cell, from this height and this far back (mm) */
const EAR_GRID: Grid = { width: 110, height: 110, thinnest: 1e-9 };
const EAR_BOTTOM = 50;
const EAR_BACK = -70;
/** hair this far outside an ear covers it (mm) */
const OUTSIDE = 0.5;

/** Where the hair's points lie, gathered over its meshes (mm). */
interface HairPoints {
  /** how far off the skin, just behind the hairline */
  forehead: number[];
  temples: number[];
  /** the locks' ends' heights */
  side: number[];
  back: number[];
}

/** How far out from the head's middle something reaches in each cell, seen from his left and from his right. */
type Sides = [Float32Array, Float32Array];

/** Nothing seen from either side. */
const nothingSeen = (): Sides => {
  const cells = EAR_GRID.width * EAR_GRID.height;
  return [new Float32Array(cells).fill(-Infinity), new Float32Array(cells).fill(-Infinity)];
};

/** `mesh` drawn into the side each of its triangles is on, the farthest out kept. */
function drawFromSides(mesh: Mesh, place: Place, sides: Sides): void {
  const onGrid = ([, y, z]: Point): Corner => [z - EAR_BACK, y - EAR_BOTTOM];
  eachTriangle(mesh, place, (a, b, c) => {
    const farthest = a[0] + b[0] + c[0] > 0 ? sides[0] : sides[1];
    eachCell([onGrid(a), onGrid(b), onGrid(c)], EAR_GRID, (cell, inA, inB, inC) => {
      const out = inA * Math.abs(a[0]) + inB * Math.abs(b[0]) + inC * Math.abs(c[0]);
      if (out > farthest[cell]) farthest[cell] = out;
    });
  });
}

/** The share of the ears' cells that hair lies outside of. */
function shareCovered(ears: Sides, hair: Sides): number {
  let cells = 0;
  let covered = 0;
  for (const side of [0, 1]) {
    ears[side].forEach((ear, cell) => {
      if (ear === -Infinity) return;
      cells++;
      if (hair[side][cell] > ear + OUTSIDE) covered++;
    });
  }
  return covered / Math.max(1, cells);
}

/** A hair mesh's vertices added to `points`: those just behind the hairline by how far off the skin they stand, and its
 *  cards' ends by their height. */
function readPoints(mesh: Mesh, place: Place, who: keyof typeof FACES, points: HairPoints): void {
  const look = LOOKS[who];
  const { position, uv, color } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = place(mesh, i);
    const out = Math.abs(x);
    const angle = Math.atan2(out, z + AXIS_BACK);
    const round = Math.hypot(out, z + AXIS_BACK);
    const behind = y - hairline(round * Math.sin(angle), round * Math.cos(angle) - AXIS_BACK, look.hairDrop,
      look.templeDrop);
    if (behind >= 0 && behind < EDGE_DEEP && angle < TEMPLES) {
      const off = headSDF(x, y, z, FACES[who]);
      const edge = angle < FOREHEAD ? points.forehead : points.temples;
      if (off > UNDER_SKIN) edge.push(Math.max(0, off));
    }
    if (color && uv && uv.getY(i) < TIP) (angle < SIDES ? points.side : points.back).push(y);
  }
}

/** The hair of `who`'s model as it's posed and dressed now, null where none shows. */
export function measureHair(root: Node, who: keyof typeof FACES): HairShape | null {
  root.updateMatrixWorld(true);
  const head = faceOf(root)!.parent!;
  const hair = head.children.filter((node) => node.name === 'hair' && node.visible) as Mesh[];
  if (!hair.length) return null;
  const place = placeOnFace(head);
  const named = new Set(['face', 'hair', 'beard']);
  const ears = head.children.filter((node) => (node as Mesh).isMesh && !named.has(node.name)
    && isPaintedSkin(node as Mesh)) as Mesh[];
  const earSides = nothingSeen();
  for (const ear of ears) drawFromSides(ear, place, earSides);
  const hairSides = nothingSeen();
  const points: HairPoints = { forehead: [], temples: [], side: [], back: [] };
  for (const mesh of hair) {
    readPoints(mesh, place, who, points);
    if (mesh.geometry.attributes.color) drawFromSides(mesh, place, hairSides);
  }
  const tenths = (values: number[], share: number): number => toNearest(percentile(values, share), 10);
  const ends = (heights: number[]): number[] => [0.1, 0.5, 0.9].map((share) => tenths(heights, share));
  return {
    edgeFront: tenths(points.forehead, 0.9),
    edgeTemple: tenths(points.temples, 0.9),
    endsSide: ends(points.side),
    endsBack: ends(points.back),
    ears: toNearest(shareCovered(earSides, hairSides), 100),
  };
}
