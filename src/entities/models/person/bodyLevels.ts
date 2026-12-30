// A dressed body's part as the engine's pool of clustered meshes draws it (Bulwark's gpu/pool.rs): each level the whole part
// with as few triangles as an error of its surface allows, cut into clusters, and what casts its shadow. Made by the worker
// that grows him, after he's sent: he's drawn whole till they come. The pool then draws each at the level its size on the
// screen asks, tests every cluster against the view where its bone has carried it, and draws a material's in one draw.
import { MeshoptClusterizer } from 'meshoptimizer/clusterizer';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { packClusters, type PackedClusters } from '../../../engine/pkg/bulwark.js';
import type { GrownBodyPart, GrownPart } from './growing';
import { onNeck } from './throat';

/** how far off its surface each level's triangles may lie (m); the first is the part as it was sewn */
const ERRORS = [0, 0.001, 0.002, 0.004, 0.01, 0.025] as const;
/** and its shadow's: a map's texel is some 2 cm, and softened over a few */
const SHADOW_ERROR = 0.012;
/** A point's looks beside its place: its normal, its colour, where it's on its map (two of its widths to a metre of cloth), and
 *  which cloth it's cut from. A weight of w: a look off by 1/w over some width counts as a surface off by that width, whatever
 *  the level's error. (Given as shares of the error they came to nothing: the scrolls of his bracers and the wear on his boots
 *  ran out in streaks, belts lost their buckles and sleeves their folds, and each level kept more triangles for it.) */
const WORN = { looks: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 6, 6, 1], share: 1 };
/** A skin has no map: a head's `uv` says how his face moves there, read at its points alone. And it's held to a share of the
 *  error it's said to have: his brows' hairs lie a millimetre off it and his teeth behind his lips. Held to all of it, his
 *  brows went under it and his teeth came through at 2.5 m. The last is how thin his ear is there, which light comes
 *  through: without it his ears were pale flat slabs from behind. */
const BARE = { looks: [1, 1, 1, 0.5, 0.5, 0.5, 0, 0, 2], share: 0.16 };
const WIDE = WORN.looks.length;
/** skin, his body's and his head's: where it ends the next begins, and no level may move that edge */
const HEAD = 1, SKINS = [HEAD, 9];
/** the fewest triangles worth a coarser level */
const WORTH = 200;

/** A part's clusters, and the triangles that cast its shadow (over its own points). */
export interface PartLevels { clusters: PackedClusters; shadow: Uint32Array }

/** What of a part is read here: a body's as it comes, a head's skin with its joints (`headSkin`). */
export type Bound = Pick<GrownBodyPart, 'kind' | 'mesh' | 'joints' | 'weights'>;

/** A head's skin as `levelsOf` reads a part. */
export const headSkin = ({ kind, meshes: [mesh], follow }: GrownPart): Bound => ({ kind, mesh, ...onNeck(follow!) });

/** How thin a head's skin is at `point` (Bulwark's people/ear.rs: past -1 on its map). */
const thinAt = (uv: Float32Array, point: number): number => Math.max(0, -1 - uv[2 * point]);

function looksOf({ kind, mesh: { positions, normals, colors, uv } }: Bound): Float32Array {
  const points = positions.length / 3, looks = new Float32Array(points * WIDE);
  for (let point = 0; point < points; point++) {
    const to = point * WIDE;
    looks.set(normals.subarray(3 * point, 3 * point + 3), to);
    looks.set(colors.subarray(4 * point, 4 * point + 3), to + 3);
    looks.set(uv.subarray(2 * point, 2 * point + 2), to + 6);
    looks[to + 8] = kind === HEAD ? thinAt(uv, point) : colors[4 * point + 3];
  }
  return looks;
}

/** `part`'s levels and its shadow's triangles. */
export async function levelsOf(part: Bound): Promise<PartLevels> {
  await Promise.all([MeshoptSimplifier.ready, MeshoptClusterizer.ready]);
  const { mesh: { positions, indices }, joints, weights } = part, looks = looksOf(part);
  const skin = SKINS.includes(part.kind), held = skin ? ['LockBorder' as const] : [], { looks: counts, share } = skin ? BARE : WORN;
  const levels = [indices], errors: number[] = [0];
  for (const error of ERRORS.slice(1)) {
    const from = levels[levels.length - 1];
    if (from.length < 3 * WORTH) break;
    const [fewer] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, looks, WIDE, counts, null, 3, error * share,
      ['ErrorAbsolute', ...held]);
    if (fewer.length > 0.85 * from.length || !fewer.length) continue;
    levels.push(fewer.slice());
    errors.push(error);
  }
  const [shadow] = MeshoptSimplifier.simplify(indices, positions, 3, 3, SHADOW_ERROR, ['ErrorAbsolute', 'Prune', ...held]);
  return { clusters: packClusters(MeshoptClusterizer, { levels, errors, positions, joints, weights }), shadow: shadow.slice() };
}
