// A creature's list of pieces (form/pieces.ts) laid on its model's sculpt, each as a worker made it. Apart from the
// lists, which the workers read: a worker's code never loads what starts workers. The fight's server lays its rig's own
// limbs in their stead (headless/swap/entities/models/form/lay.ts), and holds none of the lists.
import { Geometry, type Material } from '../../../engine/api/index.ts';
import type { Joints } from '../rig';
import { skipping, type Sculpt } from '../shapes';
import type { Pieces } from './pieces';
import { takeSculpted } from './sculpts';

/** a sculpted creature's joints: the humanoid rig's, and any of its own */
export interface SculptRig { j: Joints }

const LISTS = import.meta.glob<{ sculpt: (rig: SculptRig) => Pieces }>('../sculpts/*/pieces.ts', { eager: true });

/**
 * Every piece of `kind` (its folder in models/sculpts) on `rig` laid on `sculpt`, each as a worker made it, else made
 * here, and the sculpt built of them: a piece a step (models/steps.ts). A body built again replays its kind's pieces in
 * one step: a step in the middle of a replay would leave every other builder's shapes skipped (`skipping`).
 */
export function* sculptSteps(
  sculpt: Sculpt, kind: string, rig: SculptRig, materials: Record<string, Material>,
): Generator<void, void, undefined> {
  const again = skipping();
  const sculpted = again ? null : takeSculpted(kind);
  sculpt.shareCorners();
  for (const [name, piece] of Object.entries(LISTS[`../sculpts/${kind}/pieces.ts`].sculpt(rig))) {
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
