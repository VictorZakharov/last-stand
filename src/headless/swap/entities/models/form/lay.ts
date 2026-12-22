// A sculpted creature's pieces, for the fight with nothing drawn: the rig's own limbs in their stead (`buildHumanoid`'s
// capsules in the creature's proportions, which its model strips off), so a shot still meets a body and the aim's reach
// is a body's. None of the sculpts' code is bundled, nor any net meshed: each was a second or two of a room's opening.
import { Geometry, Material, Mesh, type Node } from '../../../../../engine/api/index.ts';
import { buildHumanoid, type Joints, type Proportions } from '../../../../../entities/models/rig';
import type * as Real from '../../../../../entities/models/form/lay';

type Jointed = keyof Joints;
/** a limb of the rig: the joint it hangs on, its geometry, and where it lies on it */
interface Limb { on: Jointed; geometry: Geometry; mesh: Mesh }

/** each kind's limbs, shared by every one of the kind */
const LIMBS = new Map<string, Limb[]>();
const PLAIN = new Material();

function limbsOf(kind: string, proportions: Proportions): Limb[] {
  let limbs = LIMBS.get(kind);
  if (limbs) return limbs;
  const joints = buildHumanoid({ skin: PLAIN }, proportions);
  limbs = Object.entries(joints).flatMap(([on, node]) => {
    const meshes = ((node as Node).children ?? []).filter((child) => (child as Mesh).isMesh) as Mesh[];
    return on === 'root' || on === 'P' ? [] : meshes.map((mesh) => ({ on: on as Jointed, geometry: mesh.geometry, mesh }));
  });
  LIMBS.set(kind, limbs);
  return limbs;
}

/** the shapes of each kind that stands on a rig of its own, shared by every one of the kind */
const STANDS = new Map<string, Geometry[]>();

/** A body that isn't the humanoid rig's: its own plain shapes on its joints. */
function layStand(kind: string, stand: NonNullable<Real.SculptRig['stand']>): void {
  const shapes = stand();
  const kept = STANDS.get(kind) ?? shapes.map(({ geometry }) => geometry);
  STANDS.set(kind, kept);
  shapes.forEach(({ on }, i) => on.add(new Mesh(kept[i], PLAIN)));
}

// (all in one step: the rooms wait for a kind whole)
// eslint-disable-next-line require-yield
export const sculptSteps: typeof Real.sculptSteps = function* limbSteps(sculpt, kind, { j, stand }) {
  if (stand) layStand(kind, stand);
  for (const { on, geometry, mesh } of j && !stand ? limbsOf(kind, j.P) : []) {
    const limb = new Mesh(geometry, PLAIN);
    limb.position.copy(mesh.position);
    limb.quaternion.copy(mesh.quaternion);
    limb.scale.copy(mesh.scale);
    (j![on] as Node).add(limb);
  }
  sculpt.build();
};
/** no boss's list of pieces is loaded here either */
export const bossList: typeof Real.bossList = () => Promise.resolve();
/** what draws nothing but itself (a boss's ghost) is nothing here */
export const piecesReady: typeof Real.piecesReady = () => Promise.resolve();
const NOTHING = new Geometry();
export const pieceOf: typeof Real.pieceOf = () => NOTHING;
export type { SculptRig } from '../../../../../entities/models/form/lay';
