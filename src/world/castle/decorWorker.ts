// Build the static parts of the keep's rooms off the page. The page runs
// the same placements and registers each seat against its live circles.
import { InstancedMesh, LitMaterial, Mesh, Node } from '../../engine/api/index.ts';
import { standing } from '../solids';
import { dress, type Shell } from './dressing';
import { guestRoom } from './guestRoom';
import { armouryStock, kitchenDresser, stairKnight, tables } from './hallDecor';
import { linenStorage, pagesRoom } from './householdRooms';
import type { CastleMats } from './mats';
import { galleries, musicians } from './musicians';
import { ridersBeds, ridersWalls } from './riderDecor';
import { furnishings } from './place';
import { restSpec } from './rest';
import { flatten } from './sceneryData';

export function collectDecor(send: (part: ReturnType<typeof flatten>) => void): void {
  // Each transfer shares a vertex buffer, but Chrome still has to unpack every
  // node and attribute in one task. Keep each piece intact across messages.
  let group = new Node(), nodes = 0;
  const flush = () => {
    if (!nodes) return;
    send(flatten({ group, obstacles: [], stretches: [], cuts: [], perches: [], solids: [] }));
    group = new Node();
    nodes = 0;
  };
  const mats = new Proxy({} as CastleMats, {
    get(target, name: keyof CastleMats) {
      if (!(name in target)) Object.assign(target, { [name]: new LitMaterial({ userData: { slot: name } }) });
      return target[name];
    },
  });
  const shell: Shell = {
    inner: { west: new Node(), east: new Node(), between: new Node() },
    sides: { west: new Node(), east: new Node(), south: new Node(), north: new Node() },
    storey: new Node(),
  };
  let section = 'lower', index = 0;
  furnishings.set(mats, (target, builds, solid) => {
    const order = index++;
    const node = new Node();
    node.name = target.name;
    builds(node, mats);
    let local = false, size = 0;
    node.traverse(part => {
      size++;
      const seat = restSpec(part);
      if ((seat && (part !== node || seat.slide)) || part instanceof InstancedMesh || part.userData.noMerge ||
          (part instanceof Mesh && (Array.isArray(part.material) || !part.material.userData.slot))) local = true;
    });
    if (!local && node.position.lengthSq() === 0 && node.quaternion.w === 1) {
      node.userData.orderInKeep = section + order;
      const seat = restSpec(node);
      if (seat) node.userData.fixedSeat = seat;
      if (nodes + size > 192) flush();
      group.add(node);
      if (solid) {
        // Work in the same floor-local frame as stood(). Project and sort
        // the vertices here before the full geometry leaves the worker.
        node.position.copy(target.position);
        node.quaternion.copy(target.quaternion);
        node.userData.keepCircles = standing(node, group, [], solid);
      }
      nodes += size;
    }
    return 'collected';
  });
  const yard = { group: new Node(), obstacles: [], mats, updaters: [] };
  section = 'hall';
  for (const _ of tables(yard)) { /* static pieces only */ }
  kitchenDresser(yard);
  for (const _ of armouryStock(yard, shell)) { /* static pieces only */ }
  section = 'knights';
  index = 0;
  for (let i = 0; i < 2; i++) stairKnight(new Node(), yard);
  flush();
  section = 'lower';
  index = 0;
  for (const _ of dress(yard, shell)) { /* all steps here */ }
  const floor = { above: shell.inner, sides: shell.sides };
  for (const [name, steps] of [
    ['riders', ridersWalls(yard, floor)], ['beds', ridersBeds(yard, floor)],
    ['pages', pagesRoom(yard, floor)], ['guests', guestRoom(yard, floor)],
    ['linen', linenStorage(yard, { ...floor, ceiling: new Node() })], ['music', musicians(yard)], ['gallery', galleries(yard, floor)],
  ] as const) {
    section = name;
    index = 0;
    for (const _ of steps) { /* detached props only */ }
  }
  flush();
}
