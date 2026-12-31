// The woods by the castle: the village's own oaks and ashes (`ezTrees.ts`: its geometry, its leaves and its bark) and firs
// among them, each its own model. Its trees stand still and nobody comes to one, so they've no obstacles.
import { LEAF_LOOK } from './treeTones';
import { bark, pbrMaterialMaps } from '../../../core/textures';
import { Color, DoubleSide, InstancedMesh, LitMaterial, type Mesh, type Node } from '../../../engine/api/index.ts';
import { drawAsClusters } from '../../../engine/clustered';
import { growTree, thinnedLeaves, TREE_KINDS } from '../../ezTrees';
import { leafClusterTexture } from '../../foliage';
import { cullInCells, eachInstance } from '../../culling';
import { asLeaves, asTree, setInstance } from '../../props';
import { simpleTree } from '../../simpleTrees';
import { strewnPastWalls } from '../pastWalls';
import { FIRS, growFir } from './firs';
import { nearTrees, type Stood } from './planted';
import { frondTexture } from './treePictures';
import { roadGroups } from './roadJoin';

/** the village's kinds of tree, and how its wood's crowns are thinned */
const LEAFY = [0, 1, 2];
const CROWN = { keep: 0.55, grow: 1.3 };

/** `mesh`'s trees stood: each its place in the woods, and its own tone. */
function stand(mesh: InstancedMesh, trees: readonly Stood[], tone?: (tree: Stood) => Color): InstancedMesh {
  trees.forEach((tree, k) => {
    setInstance(mesh, k, tree.x, tree.y - 0.3, tree.z, 0, tree.turn, 0, tree.high, tree.high, tree.high);
    if (tone) mesh.setColorAt(k, tone(tree));
  });
  // (nothing of theirs falls inside the sun's own box but by the gate, where the walls' shadow lies already)
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

/** The near trees planted under `parent`, a kind at a time. */
export function* nearWoods(parent: Node, prepared?: Stood[]): Generator<void> {
  const trees = prepared ?? (yield* nearTrees());
  yield;
  const leaves = asLeaves(new LitMaterial({
    map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.8, vertexColors: true,
  }));
  for (const [k, kind] of LEAFY.entries()) {
    const mine = trees.filter((tree) => !tree.fir && tree.kind === k);
    if (!mine.length) continue;
    const grown = growTree(TREE_KINDS[kind]);
    yield;
    const rind = new LitMaterial({ ...pbrMaterialMaps(bark(), TREE_KINDS[kind].bark, 1.6), color: 0xd8c8b0 });
    const canopy = thinnedLeaves(grown.leaves, CROWN.keep, CROWN.grow, k + 11);
    for (const [row, pass] of roadGroups(mine)) {
      const trunks = stand(new InstancedMesh(grown.bark, rind, row.length), row);
      trunks.name = `pass trees' bark: ${TREE_KINDS[kind].preset}`;
      drawAsClusters(trunks);
      const crowns = stand(new InstancedMesh(canopy, leaves, row.length), row, LEAF_LOOK.leafy);
      crowns.name = `pass trees' leaves: ${TREE_KINDS[kind].preset}`;
      if (pass) trunks.userData.roadPart = crowns.userData.roadPart = false;
      const [drawnTrunks, drawnCrowns]: Mesh[][] = [cullInCells(trunks, eachInstance), cullInCells(crowns, eachInstance)];
      parent.add(...asTree(...drawnTrunks, ...drawnCrowns));
      strewnPastWalls([trunks, crowns]);
      simpleTree(grown, drawnTrunks, drawnCrowns);
    }
    yield;
  }
  const needles = asLeaves(new LitMaterial({ map: frondTexture(), alphaTest: 0.42, side: DoubleSide, roughness: 0.9 }));
  const rind = new LitMaterial({ ...pbrMaterialMaps(bark(), [1, 6], 1.2), color: 0x9c8672 });
  yield;
  for (const [k, shape] of FIRS.entries()) {
    const mine = trees.filter((tree) => tree.fir && tree.kind === k);
    if (!mine.length) continue;
    const { bark: trunk, boughs } = growFir(shape);
    for (const [row, pass] of roadGroups(mine)) {
      const trunks = stand(new InstancedMesh(trunk, rind, row.length), row);
      trunks.name = `pass firs' bark ${k}`;
      const crowns = stand(new InstancedMesh(boughs, needles, row.length), row, LEAF_LOOK.fir);
      crowns.name = `pass firs' boughs ${k}`;
      if (pass) trunks.userData.roadPart = crowns.userData.roadPart = false;
      parent.add(...asTree(...cullInCells(trunks, eachInstance), ...cullInCells(crowns, eachInstance)));
      strewnPastWalls([trunks, crowns]);
    }
    yield;
  }
}
