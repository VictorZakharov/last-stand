// `lab spotview`'s floor under the ledger stacks (Victor's review of #1309: "Books are clipping through fireplace
// base"): the stack by the trophies stood on the hearth's stone slab's edge, its lower ledgers half sunk into it. Over
// a grid round each stack, a ray down finds where its ledgers are (the stacks as drawn), and from over them a ray down
// past the ledgers must meet nothing of the room above the floor: a slab, a breast or a skirting under a stack is in
// its ledgers. Geometry alone, read off the room as built.
import { Mesh, Node, Raycaster, UnlitMaterial, Vec3, shapes } from './sceneApi.ts';
import { G } from '../../../src/state';
import { HOME_STACKS, LEDGER } from '../../../src/data/decor';
import { homeToWorld } from '../../../src/world/homeDecor';
import { isShown } from './geometry';

/** the name of the node holding the ledgers of both stacks (world/homeFurniture.ts) */
const STACKS = 'ledger stacks';
/** how far round a stack's middle the grid reaches (m, each way: past its ledgers' turned corners) and its step */
const REACH = 0.3;
const STEP = 0.02;
/** how far over the floor the room may be met under a ledger (m): the floor's own boards and their seams */
const FLOOR_SLACK = 0.004;
/** the canary's slab: its side and height (m), laid under the first stack's middle */
const CANARY = { side: 0.2, high: 0.05 };

/** What lies under one stack: points over its ledgers, those over something of the room, and what. */
export interface UnderStack {
  stack: number;
  covered: number;
  under: number;
  by: Set<string>;
  highest: number;
}

/** The node holding the stacks' ledgers, or none. */
function stacksNode(): Node | null {
  let found: Node | null = null;
  G.scene.traverse((object) => {
    if (!found && object.name === STACKS) found = object;
  });
  return found;
}

/** Whether `mesh` is one of the stacks' ledgers. */
function inStacks(mesh: Mesh, stacks: Node): boolean {
  for (let node: Node | null = mesh; node; node = node.parent) if (node === stacks) return true;
  return false;
}

/** A mesh's name for a line, or its nearest named parent's. */
function nameOf(mesh: Mesh): string {
  const source = (mesh.userData.chunkOf as Mesh | undefined) ?? mesh;
  for (let node: Node | null = source; node; node = node.parent) if (node.name) return node.name;
  return 'an unnamed mesh';
}

/** The first shown hit of a ray down from `from` among `meshes`, if any, `far` m at most. */
function downOnto(caster: Raycaster, from: Vec3, meshes: Mesh[], far: number) {
  caster.set(from, new Vec3(0, -1, 0));
  caster.near = 0;
  caster.far = far;
  return caster.intersectObjects(meshes, false)
    .find((h) => isShown((h.object.userData.chunkOf as Mesh | undefined) ?? h.object));
}

/** A slab standing under the first stack's middle, in the room: the canary's. */
export function plantUnderStack(): Mesh {
  const [x, z] = HOME_STACKS[0].at;
  const slab = new Mesh(shapes.box(CANARY.side, CANARY.high, CANARY.side), new UnlitMaterial({ color: 0xff00ff }));
  slab.name = 'the canary\'s slab';
  slab.position.copy(homeToWorld(new Vec3(x, CANARY.high / 2, z)));
  G.scene.add(slab);
  slab.updateMatrixWorld(true);
  return slab;
}

/** Each stack's floor read: `room` the room's meshes as chunks for rays
 * (`rayChunks`), the stacks' ledgers among them. */
export function underStacks(room: Mesh[]): UnderStack[] {
  const stacks = stacksNode();
  if (!stacks) throw new Error('spotview: the ledger stacks are not in the scene');
  const ledgers = room.filter((mesh) => inStacks(mesh, stacks));
  const rest = room.filter((mesh) => !inStacks(mesh, stacks));
  const caster = new Raycaster();
  return HOME_STACKS.map(({ at: [x, z], books }, stack) => {
    const top = books * LEDGER.high + 0.2;
    const floor = homeToWorld(new Vec3(x, 0, z)).y;
    const read: UnderStack = { stack, covered: 0, under: 0, by: new Set(), highest: 0 };
    for (let dx = -REACH; dx <= REACH + 1e-9; dx += STEP) {
      for (let dz = -REACH; dz <= REACH + 1e-9; dz += STEP) {
        const over = homeToWorld(new Vec3(x + dx, top, z + dz));
        const ledger = downOnto(caster, over, ledgers, top + 0.1);
        if (!ledger) continue;
        read.covered++;
        const hit = downOnto(caster, over, rest, top + 0.1);
        const height = hit ? hit.point.y - floor : 0;
        if (hit && height > FLOOR_SLACK) {
          read.under++;
          read.by.add(nameOf(hit.object as Mesh));
          read.highest = Math.max(read.highest, height);
        }
      }
    }
    return read;
  });
}
