// Odo's curios built by id (each piece's model its own file, world/decor/<id>.ts, found by the folder): the shop's
// stands (world/shopDecor.ts) and the house of records' shelves (world/homeDecor.ts) build them alike.
import { Mesh, Node } from '../engine/api/index.ts';
import { DECOR_IDS, type DecorId } from '../data/decor';
import type { DecorModel } from './decorKit';
import { mergeChildren } from './stillMerge';
import type { Mats } from './rooms';

/** the curios whose models are the page's alone, each given by its own module as it loads (`modelOnPage`): the Marble
 *  Bust's head is the mage's, grown and carved ahead (bustAhead.ts), which a room's worker can't wait for (#1506) */
export const ON_PAGE: ReadonlySet<DecorId> = new Set<DecorId>(['bust']);

const MODELS: Record<string, DecorModel> = import.meta.glob<DecorModel>(['./decor/*.ts', '!./decor/bust.ts'],
  { eager: true, import: 'model' });

/** Every piece with a model, checked as the module loads: a piece in the data with no model fails here. */
for (const id of DECOR_IDS) {
  if (ON_PAGE.has(id)) continue;
  if (!MODELS[`./decor/${id}.ts`]) throw new Error(`no model for the curio "${id}" (world/decor/${id}.ts)`);
}

/** Curio `id`'s model given by its own module on the page (`ON_PAGE`). */
export function modelOnPage(id: DecorId, model: DecorModel): void {
  MODELS[`./decor/${id}.ts`] = model;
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
  const steps = buildPieceSteps(id, M, merged);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** `buildPiece` a step at a time: its model, then its merge (the Marble Bust's, built on the page as the Homestead
 *  is dressed, 2 ms and 11). */
export function* buildPieceSteps(id: DecorId, M: Mats, merged = true): Generator<void, Node, undefined> {
  const g = new Node();
  g.name = `curio ${id}`;
  g.userData.curio = id;
  const model = MODELS[`./decor/${id}.ts`];
  if (!model) throw new Error(`the curio "${id}" is built on the page alone, its module loaded (world/decor/${id}.ts)`);
  model(g, M);
  if (merged) {
    yield;
    flatten(g);
    mergeChildren(g);
  }
  return g;
}
