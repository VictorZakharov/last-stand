import { COURT } from '../../data/castlePlan';
import type { Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { lumpy } from '../propKit';
import { piece } from '../solids';
import { clippedMesh, crownDark } from './clipped';
import { Planting, type GreenMats } from './greenery';
import { add, type Yard } from './kit';
import { LAND, landHigh, onLand, roughGround, wallFeet } from './land';

/** how many ways round the woods are drawn apart by: those behind him aren't drawn */
const WOODS = 6;

/** Woods in clumps on the hillside round the walls, thinner towards the haze: crowns, trunks and leaves, each one mesh a
 *  way round. */
export function* woods(yard: Yard, green: GreenMats): Generator<void> {
  const rng = mulberry(145);
  const ways = Array.from({ length: WOODS }, (_, k) => ({
    parts: [] as Geometry[], stems: [] as Geometry[], leaves: new Planting(146 + k),
  }));
  for (let k = 0; k < 96; k++) {
    if (k % 4 === 0) yield;
    const way = rng() * TAU, out = 50 + rng() * 36;
    if (!onLand(LAND.x + Math.sin(way) * out, LAND.z + Math.cos(way) * out)) continue;
    const { parts, stems, leaves } = ways[Math.floor((way / TAU) * WOODS)];
    const x = LAND.x + Math.sin(way) * out, z = LAND.z + Math.cos(way) * out;
    const size = 1.7 + rng() * 2, y = landHigh(x, z);
    const lumps = out < 60 ? 5 : 3;
    for (let n = 0; n < lumps; n++) {
      const round = (TAU * n) / lumps + k, off = n ? size * 0.55 : 0, r = size * (n ? 0.62 : 0.85);
      const spot = [x + Math.sin(round) * off, y + size * (1.55 + (n % 3) * 0.28), z + Math.cos(round) * off] as const;
      // (the dark of the crown, and its leaves all over it: bare, its facets were what was seen)
      parts.push(crownDark(lumpy(shapes.icosahedron(1, 1), 0.11, k * 5 + n).scale(r * 0.82, r * 0.86, r * 0.82).translate(...spot), size * 2.4, y + size * 0.7));
      const count = out < 60 ? 58 : 24;
      for (let leaf = 0; leaf < count; leaf++) {
        const up = 1 - 1.72 * ((leaf + 0.5) / count), turn = leaf * 2.39996 + n, flat = Math.sqrt(1 - up * up);
        const off = r * (0.82 + 0.28 * rng());
        leaves.sheaf(spot[0] + Math.sin(turn) * flat * off, spot[1] + up * off, spot[2] + Math.cos(turn) * flat * off, r * (out < 60 ? 0.52 : 0.72),
          [0x4f6d34, 0x5d7d3c, 0x46622f][leaf % 3], [x, y + size * 1.1, z], false);
      }
    }
    stems.push(shapes.cylinder(0.14, 0.32, size * 1.2 + 3, 7).translate(x, y + size * 0.6 - 1.5, z));
  }
  for (const { parts, stems, leaves } of ways) {
    yield;
    const node = piece(yard.group, 'woods');
    // (the garden is lifted onto the court: the land lies by the ward's own zero)
    node.position.y = -COURT;
    node.userData.mergeApart = true;
    node.add(clippedMesh(parts, green));
    for (const stem of stems) add(node, stem, yard.mats.bark);
    yield* leaves.steps(node, green);
    // (too far out for any shadow of theirs to be seen)
    node.traverse((one) => { one.castShadow = false; });
  }
}

// Wall-foot grass uses instance transforms that aren't part of the static transfer.
export function* outskirts(yard: Yard, green: GreenMats): Generator<void> {
  const rough = piece(yard.group, 'rough ground');
  rough.position.y = -COURT;
  rough.userData.mergeApart = true;
  const tussocks = new Planting(145);
  yield;
  roughGround(rough, tussocks, yard.mats);
  yield;
  wallFeet(tussocks);
  yield* tussocks.steps(rough, green);
  rough.traverse((one) => { one.castShadow = false; });
}
