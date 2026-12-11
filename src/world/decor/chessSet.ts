// The Carved Chess Set (data/decor.ts): a walnut board with a maple frame and thirty-two inlaid squares of ivory and
// ebony, on four turned feet, a game under way: pawns, rooks with their battlements, knights with horse heads and flowing
// manes, bishops mitred and slit, queens crowned in beads, kings with their crosses, each turned and carved in ivory or
// ebony on a round base.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** a square's side (m), the frame's breadth, the board's thickness and its feet's height */
const SQ = 0.029, EDGE = 0.024, THICK = 0.016, FEET = 0.012;
/** the inlaid squares' thickness over the board: the pieces stand on them (stood at the board's top, every piece's foot
 *  lay in its square's bottom face, from play: "flicker with overlap") */
const INLAY = 0.0034;
export type Kind = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
/** the position, (file 0-7, rank 0-7), the side (1 ivory), the piece, and which way a knight faces */
const GAME: readonly (readonly [number, number, 1 | -1, Kind])[] = [
  [4, 3, 1, 'pawn'], [3, 3, -1, 'pawn'], [2, 2, 1, 'knight'], [5, 2, 1, 'knight'], [2, 3, 1, 'bishop'], [4, 0, 1, 'king'],
  [3, 0, 1, 'queen'], [0, 0, 1, 'rook'], [7, 1, 1, 'pawn'], [5, 4, -1, 'knight'], [2, 5, -1, 'bishop'], [3, 7, -1, 'queen'],
  [4, 7, -1, 'king'], [7, 7, -1, 'rook'], [0, 6, -1, 'pawn'], [6, 5, -1, 'pawn'], [1, 1, 1, 'pawn'],
];

/** A turned piece's profile (radius, height over its square) by kind. */
const TURNED: Record<Kind, readonly (readonly [number, number])[]> = {
  pawn: [[0, 0], [0.0115, 0], [0.0125, 0.003], [0.01, 0.006], [0.0055, 0.012], [0.0045, 0.02], [0.008, 0.023], [0.0045, 0.026],
    [0.0075, 0.03], [0.0075, 0.036], [0.005, 0.04], [0, 0.0415]],
  rook: [[0, 0], [0.0135, 0], [0.0145, 0.004], [0.0115, 0.008], [0.008, 0.014], [0.0075, 0.03], [0.011, 0.034], [0.0125, 0.046],
    [0.0095, 0.046], [0.0095, 0.043], [0, 0.043]],
  knight: [[0, 0], [0.0135, 0], [0.0145, 0.004], [0.0115, 0.008], [0.009, 0.014], [0.008, 0.02], [0, 0.02]],
  bishop: [[0, 0], [0.0135, 0], [0.0145, 0.004], [0.011, 0.01], [0.006, 0.02], [0.005, 0.032], [0.0095, 0.036], [0.0075, 0.042],
    [0.0065, 0.054], [0.003, 0.062], [0, 0.064]],
  queen: [[0, 0], [0.0145, 0], [0.0155, 0.004], [0.012, 0.01], [0.0065, 0.022], [0.0055, 0.036], [0.01, 0.042], [0.0075, 0.046],
    [0.01, 0.056], [0.0115, 0.062], [0.0075, 0.066], [0.0065, 0.07], [0, 0.07]],
  king: [[0, 0], [0.015, 0], [0.016, 0.004], [0.0125, 0.01], [0.0068, 0.022], [0.0058, 0.038], [0.0105, 0.044], [0.008, 0.048],
    [0.0105, 0.06], [0.0095, 0.068], [0.006, 0.07], [0, 0.07]],
};

/** One piece on its square at (x, z), facing (turn about y) `facing`. */
function piece(g: Node, kind: Kind, side: 1 | -1, x: number, z: number, facing: number): void {
  const at = carvedPiece(kind, side);
  at.position.set(x, THICK + FEET + INLAY, z);
  at.rotation.y = facing;
  g.add(at);
}

/** One carved piece standing at its node's origin, a knight facing +z (the tavern's chess table, world/chessTable.ts,
 *  plays with these). */
export function carvedPiece(kind: Kind, side: 1 | -1): Node {
  const F = fineMats();
  const mat = side > 0 ? F.ivory : F.ebony;
  const trim = side > 0 ? F.gold : F.brass;
  const at = new Node();
  part(at, turned(TURNED[kind], 18), mat);
  if (kind === 'rook') {
    // (the battlements: four teeth on the top's rim)
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      part(at, shapes.box(0.007, 0.007, 0.007), mat, [Math.sin(a) * 0.0105, 0.0495, Math.cos(a) * 0.0105], [0, a, 0]);
    }
  } else if (kind === 'knight') {
    // (the horse: a thick neck up from the base, a head with a long muzzle, a mane of three combs, two ears, an eye)
    part(at, shapes.capsule(0.0075, 0.03, 4, 8), mat, [0, 0.036, -0.001], [0.35, 0, 0]);
    part(at, shapes.capsule(0.0065, 0.022, 4, 8), mat, [0, 0.054, 0.012], [1.25, 0, 0]);
    part(at, shapes.sphere(0.0078, 10, 8), mat, [0, 0.048, 0.024]);
    part(at, shapes.box(0.0014, 0.026, 0.008), mat, [0, 0.043, -0.007], [0.25, 0, 0]);
    for (const s of [-1, 1]) {
      part(at, shapes.cone(0.0028, 0.01, 5), mat, [s * 0.0035, 0.066, 0.004]);
      part(at, shapes.sphere(0.0014, 5, 4), side > 0 ? F.ebony : F.ivory, [s * 0.0066, 0.053, 0.021]);
    }
  } else if (kind === 'bishop') {
    part(at, shapes.sphere(0.0076, 12, 8).scale(1, 1.35, 1), mat, [0, 0.05, 0]);
    part(at, shapes.box(0.0016, 0.0095, 0.0085), side > 0 ? F.ebony : F.ivory, [0, 0.056, 0.003], [0.55, 0, 0]);
    part(at, shapes.sphere(0.0034, 8, 6), mat, [0, 0.066, 0]);
  } else if (kind === 'queen') {
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      part(at, shapes.sphere(0.0026, 6, 4), mat, [Math.sin(a) * 0.0105, 0.0685, Math.cos(a) * 0.0105]);
    }
    part(at, shapes.sphere(0.0044, 8, 6), mat, [0, 0.0725, 0]);
  } else if (kind === 'king') {
    part(at, shapes.box(0.0042, 0.015, 0.0042), mat, [0, 0.078, 0]);
    part(at, shapes.box(0.012, 0.0042, 0.0042), mat, [0, 0.0805, 0]);
  }
  // (its trim's foot half a mm over the piece's: level with it, the two bottoms flickered)
  part(at, shapes.cylinder(0.0155, 0.0155, 0.0014, 18), trim, [0, 0.0012, 0]);
  return at;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const wide = SQ * 8 + EDGE * 2;
  // (the frame: maple round walnut, on four turned feet; the playing field set into it)
  slab(g, wide, THICK, wide, [0, FEET, 0], F.walnut);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(g, turned([[0, 0], [0.011, 0], [0.012, 0.004], [0.008, 0.008], [0.006, FEET], [0, FEET]], 10), F.walnut,
      [sx * (wide / 2 - 0.018), 0, sz * (wide / 2 - 0.018)]);
  }
  slab(g, wide - 0.006, 0.003, EDGE - 0.004, [0, FEET + THICK, -wide / 2 + EDGE / 2 + 0.002], F.sand);
  slab(g, wide - 0.006, 0.003, EDGE - 0.004, [0, FEET + THICK, wide / 2 - EDGE / 2 - 0.002], F.sand);
  slab(g, EDGE - 0.004, 0.003, wide - EDGE * 2, [-wide / 2 + EDGE / 2 + 0.002, FEET + THICK, 0], F.sand);
  slab(g, EDGE - 0.004, 0.003, wide - EDGE * 2, [wide / 2 - EDGE / 2 - 0.002, FEET + THICK, 0], F.sand);
  const origin = -SQ * 3.5;
  for (let file = 0; file < 8; file++) for (let rank = 0; rank < 8; rank++) {
    const light = (file + rank) % 2 === 0;
    slab(g, SQ, INLAY, SQ, [origin + file * SQ, FEET + THICK, origin + rank * SQ], light ? F.ivory : F.ebony);
  }
  // (the pieces, the ivory side nearest the viewer)
  for (const [file, rank, side, kind] of GAME) {
    piece(g, kind, side, origin + file * SQ, origin + (7 - rank) * SQ, side > 0 ? 0 : Math.PI);
  }
}
