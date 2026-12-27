// Build the static parts of the keep's rooms off the page. The page runs
// the same placements, so wall frames, collisions and seats remain live.
import { InstancedMesh, LitMaterial, Mesh, Node } from '../../engine/api/index.ts';
import { dress, type Shell } from './dressing';
import { guestRoom } from './guestRoom';
import { pagesRoom } from './householdRooms';
import type { CastleMats } from './mats';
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
  furnishings.set(mats, (target, builds) => {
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
      nodes += size;
    }
    return 'collected';
  });
  const yard = { group: new Node(), obstacles: [], mats, updaters: [] };
  for (const _ of dress(yard, shell)) { /* all steps here */ }
  for (const [name, room] of [['pages', pagesRoom], ['guests', guestRoom]] as const) {
    section = name;
    index = 0;
    for (const _ of room(yard, { above: shell.inner })) { /* detached props only */ }
  }
  flush();
}
