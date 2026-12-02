// Odo's curios built by id (each piece's model its own file, world/decor/<id>.ts, found by the folder): the shop's
// stands (world/shopDecor.ts) and the house of records' shelves (world/recordsDecor.ts) build them alike.
import { Mesh, Node } from '../engine/api/index.ts';
import { DECOR_IDS, type DecorId } from '../data/decor';
import type { DecorModel } from './decorKit';
import { mergeChildren } from './props';
import type { Mats } from './rooms';

const MODELS = import.meta.glob<DecorModel>('./decor/*.ts', { eager: true, import: 'model' });

/** Every piece with a model, checked as the module loads: a piece in the data with no model fails here. */
for (const id of DECOR_IDS) {
  if (!MODELS[`./decor/${id}.ts`]) throw new Error(`no model for the curio "${id}" (world/decor/${id}.ts)`);
}

/** Every mesh under `root` brought up to be its child, its place kept (the models build in groups of their own, leaning and
 *  turned: `mergeChildren` merges only a node's own meshes, and a piece's parts left in their groups were a draw each). */
function flatten(root: Node): void {
  root.updateMatrixWorld(true);
  const nested: Mesh[] = [];
  root.traverse((part) => {
    if ((part as Mesh).isMesh && part.parent !== root) nested.push(part as Mesh);
  });
  for (const mesh of nested) root.attach(mesh);
}

/** Piece `id` built into a group of its own, its foot at the group's origin, named for the lab; its parts merged by
 *  material (`merged`: a strand of pearls is some fifty), or each a mesh of its own (the lab reads each resting on
 *  another). */
export function buildPiece(id: DecorId, M: Mats, merged = true): Node {
  const g = new Node();
  g.name = `curio ${id}`;
  g.userData.curio = id;
  MODELS[`./decor/${id}.ts`]!(g, M);
  if (merged) {
    flatten(g);
    mergeChildren(g);
  }
  return g;
}
