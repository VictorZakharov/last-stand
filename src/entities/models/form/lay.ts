// A creature's list of pieces (form/pieces.ts) laid on its model's sculpt, each as a worker made it. Apart from the
// lists, which the workers read: a worker's code never loads what starts workers. The fight's server lays its rig's own
// limbs in their stead (headless/swap/entities/models/form/lay.ts), and holds none of the lists.
import { Geometry, type Material, type Node } from '../../../engine/api/index.ts';
import type { Joints } from '../rig';
import { skipping, type Sculpt } from '../shapes';
import type { Pieces } from './pieces';
import { sculptReady, takeSculpted } from './sculpts';

/** a sculpted creature's joints: the humanoid rig's, and any of its own */
export interface SculptRig {
  j?: Joints;
  /** a body that isn't the humanoid rig's (a bell, a stag): the plain shapes a server lays in its pieces' stead, each in
   *  its joint's space, for a shot to meet */
  stand?: () => { on: Node; geometry: Geometry }[];
}

interface PieceList { sculpt: (rig: SculptRig) => Pieces }
const LISTS = import.meta.glob<PieceList>('../sculpts/*/pieces.ts', { eager: true });
/** the bosses' lists, each loaded with its boss's own file at its wave (entities/bosses.ts) */
const BOSS_LISTS = import.meta.glob<PieceList>('../sculpts/bosses/*/pieces.ts');
const loaded = new Map<string, PieceList>();

/** Boss `kind`'s list of pieces loaded, for its model's build to read: what its file in entities/bosses/ is ready by. */
export async function bossList(kind: string): Promise<void> {
  loaded.set(kind, await BOSS_LISTS[`../sculpts/bosses/${kind}/pieces.ts`]());
}

/** A sculpt that is no creature's body (a boss's ghost): its list loaded and its pieces made, for `pieceOf` to give. */
export const piecesReady = (kind: string): Promise<unknown> => Promise.all([bossList(kind), sculptReady(kind)]);

const kept = new Map<string, Geometry>();

/** Piece `name` of such a sculpt, made once and shared: never disposed of by who draws it. */
export function pieceOf(kind: string, name: string): Geometry {
  const key = `${kind} ${name}`;
  let piece = kept.get(key);
  if (!piece) kept.set(key, piece = takeSculpted(kind)?.get(name) ?? listOf(kind).sculpt({})[name].make());
  return piece;
}

function listOf(kind: string): PieceList {
  const list = LISTS[`../sculpts/${kind}/pieces.ts`] ?? loaded.get(kind);
  if (!list) throw new Error(`${kind} is built before its list of pieces is loaded (bossList)`);
  return list;
}

/**
 * Every piece of `kind` (its folder in models/sculpts, or a boss's in sculpts/bosses) on `rig` laid on `sculpt`, each as a worker made it, else made
 * here, and the sculpt built of them: a piece a step (models/steps.ts). A body built again replays its kind's pieces in
 * one step: a step in the middle of a replay would leave every other builder's shapes skipped (`skipping`).
 */
export function* sculptSteps(
  sculpt: Sculpt, kind: string, rig: SculptRig, materials: Record<string, Material>,
): Generator<void, void, undefined> {
  const again = skipping();
  const sculpted = again ? null : takeSculpted(kind);
  sculpt.shareCorners();
  for (const [name, piece] of Object.entries(listOf(kind).sculpt(rig))) {
    const material = materials[piece.in];
    if (!material) throw new Error(`${kind}: ${name} is in ${piece.in}, a material its model has not`);
    const geometry = again ? new Geometry() : sculpted?.get(name) ?? piece.make();
    if (Array.isArray(piece.on)) sculpt.body(geometry, material, piece.on);
    else if (piece.twin) sculpt.pair(geometry, material, piece.on, piece.twin);
    else sculpt.add(geometry, material, piece.on);
    if (!again) yield;
  }
  yield* sculpt.buildSteps();
}
