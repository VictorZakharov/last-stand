// The woods up the mountains: some thousands of trees, each a picture of a grown one (`treePictures.ts`) on a card that faces
// the castle, which is all he ever sees them from, folded down its middle and lit round as a crown is. One mesh a piece of
// the way round, no level of theirs ever changing, so nothing of them moves as he walks.
import { Attribute, Geometry, type Node } from '../../../engine/api/index.ts';
import { COURT } from '../../../data/castlePlan';
import { TAU } from '../../../util';
import { piece } from '../../solids';
import type { CastleMats } from '../mats';
import { put } from '../wallwork';
import { LAND } from './lie';
import { farTrees, type Stood } from './planted';
import { LEAF_LOOK } from './treeTones';
import { roadGroups } from './roadJoin';

/** in how many pieces round they're drawn: those behind him aren't */
const PIECES = 8;
/** the pictures' sheet: how many across and down, the firs' row and the leafy trees' */
export const SHEET = { across: 4, down: 2, firs: 0, leafy: 1 };
/** how wide a picture is for its tree's height */
export const WIDE = { fir: 0.64, leafy: 1 };
/** how much of a picture's place on the sheet is left clear at each edge (a share): read up to the edge, a card took a line of
 *  its neighbour's along its own, and the sky over a wood was full of thin dark dashes */
export const MARGIN = 14 / 256;

/** The cards of `trees`, one geometry. */
function cards(trees: readonly Stood[]): Geometry {
  const at = new Float32Array(trees.length * 18), ways = new Float32Array(trees.length * 18);
  const uv = new Float32Array(trees.length * 12), colour = new Float32Array(trees.length * 18);
  const faces = new Uint32Array(trees.length * 12);
  trees.forEach(({ x, y, z, high, fir, kind, tone, turn }, n) => {
    const long = Math.hypot(LAND.x - x, LAND.z - z);
    // (to the castle, and a little to its own way, or a whole slope of them flashes as one)
    const facing = Math.atan2(LAND.x - x, LAND.z - z) + (turn / TAU - 0.5) * 0.5;
    const [fx, fz] = [Math.sin(facing), Math.cos(facing)];
    const half = high * (fir ? WIDE.fir : WIDE.leafy) * 0.5 * (0.9 + (turn % 1) * 0.2);
    const cell = (kind + (long > 150 ? 1 : 0) + n) % SHEET.across, row = fir ? SHEET.firs : SHEET.leafy;
    const mirrored = turn > Math.PI;
    const tint = (fir ? LEAF_LOOK.fir : LEAF_LOOK.leafy)({ tone });
    for (let k = 0; k < 6; k++) {
      const side = (k % 3) - 1, top = k > 2 ? 1 : 0;
      const bulge = side ? 0 : half * 0.55;
      const v = n * 6 + k;
      at.set([x + fz * side * half + fx * bulge, y - 0.25 + top * high, z - fx * side * half + fz * bulge], v * 3);
      const lift = top ? 0.95 : 0.3, round = side * 0.85, out = side ? 0.45 : 0.9;
      const size = Math.hypot(round, lift, out);
      ways.set([(fz * round + fx * out) / size, lift / size, (-fx * round + fz * out) / size], v * 3);
      const across = (mirrored ? -side : side) * 0.5 + 0.5;
      const [inX, inY] = [across, top].map((share) => MARGIN + share * (1 - MARGIN * 2));
      uv.set([(cell + inX) / SHEET.across, 1 - (row + 1 - inY) / SHEET.down], v * 2);
      // (dark at its foot, where its neighbours stand over it)
      const light = top ? 1.1 : 0.62;
      colour.set([tint.r * light, tint.g * light, tint.b * light], v * 3);
    }
    const v = n * 6;
    faces.set([v, v + 1, v + 4, v, v + 4, v + 3, v + 1, v + 2, v + 5, v + 1, v + 5, v + 4], n * 12);
  });
  const made = new Geometry();
  made.setAttribute('position', new Attribute(at, 3));
  made.setAttribute('normal', new Attribute(ways, 3));
  made.setAttribute('uv', new Attribute(uv, 2));
  made.setAttribute('color', new Attribute(colour, 3));
  made.setIndex(new Attribute(faces, 1));
  return made;
}

/** The woods' cards laid. */
export function* farWoods(parent: Node, mats: CastleMats): Generator<void> {
  const pieces: Stood[][] = Array.from({ length: PIECES }, () => []);
  for (const tree of yield* farTrees()) {
    const way = Math.atan2(tree.x - LAND.x, tree.z - LAND.z) / TAU + 1;
    pieces[Math.floor((way % 1) * PIECES)].push(tree);
  }
  for (const patch of pieces) for (const [trees, pass] of roadGroups(patch)) {
    yield;
    if (!trees.length) continue;
    // (the nearest first, so those behind are hidden before they're shaded)
    trees.sort((a, b) => Math.hypot(a.x - LAND.x, a.z - LAND.z) - Math.hypot(b.x - LAND.x, b.z - LAND.z));
    const node = piece(parent, 'far woods');
    if (pass) node.userData.roadPart = false;
    // (the garden is lifted onto the court: the land lies by the ward's own zero)
    node.position.y = -COURT;
    node.userData.mergeApart = true;
    put(node, cards(trees), mats.farwoods, 0, 0, 0).castShadow = false;
  }
}
