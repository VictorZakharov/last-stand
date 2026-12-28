// Build the static parts of the keep's rooms off the page. The page runs
// the same placements and registers each seat against its live circles.
import { boundsOf, InstancedMesh, LitMaterial, Mesh, Node } from '../../engine/api/index.ts';
import { standing } from '../solids';
import { mergeChildren } from '../stillMerge';
import { castellanDecor } from './castellanDecor';
import { chapel } from './chapelRoom';
import { dress, type Shell } from './dressing';
import { guestRoom } from './guestRoom';
import { armouryStock, kitchenDresser, landingPieces, ringAt, stairKnight, tables } from './hallDecor';
import { GREAT_HEARTH, hearth, OVEN_HEARTH } from './hearths';
import { linenStorage, pagesRoom } from './householdRooms';
import { onlyLargeCast } from './kit';
import type { CastleMats } from './mats';
import { galleries, musicians } from './musicians';
import { archiveCases, archiveFurniture } from './records';
import { ridersBeds, ridersWalls } from './riderDecor';
import { furnishings } from './place';
import { restSpec } from './rest';
import { dressWalls } from './roomWalls';
import { flatten } from './sceneryData';

// Collapse sibling meshes before they cross the worker boundary. Never pull
// faces out of a child group (a bed's canopy still hides with the ceiling).
function compact(node: Node): void {
  for (const child of node.children) if (child.children.length) compact(child);
  if (node.children.length < 2 || node.children.some(child => child instanceof Mesh &&
      (!child.matrixAutoUpdate || Object.keys(child.userData).length || child.onBeforeRender))) return;
  mergeChildren(node);
}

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
  let section = 'hall', index = 0;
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
      const onFloor = target.parent === yard.group && !target.children.length;
      if (solid || onFloor) {
        // Work in the same floor-local frame as stood(). Project and sort
        // the vertices here before the full geometry leaves the worker.
        node.position.copy(target.position);
        node.quaternion.copy(target.quaternion);
        if (solid) node.userData.keepCircles = standing(node, group, [], solid);
      }
      // Fixed seats stay separate for outlining. As on the page, every part
      // of a seat casts, including fittings smaller than the shadow threshold.
      if (seat) node.updateMatrixWorld(true);
      else onlyLargeCast(node);
      if (onFloor) {
        // A single rotated box around a whole dresser can reach through a
        // wall. Keep the original union in floor coordinates for room culling.
        const box = boundsOf(node);
        if (!box.isEmpty()) node.userData.keepBounds = [...box.min.toArray(), ...box.max.toArray()];
      }
      compact(node);
      nodes += size;
    }
    return 'collected';
  });
  const yard = { group: new Node(), obstacles: [], mats, updaters: [] };
  // Send the costly one-off pieces first. The page can hang repeated
  // panels locally if it reaches the shell before the worker catches up.
  for (const _ of landingPieces(yard, shell.sides.north)) { /* chair and canopy */ }
  for (const _ of tables(yard)) { /* static pieces only */ }
  hearth(yard, ...GREAT_HEARTH, 'plate');
  ringAt(new Node(), yard);
  hearth(yard, ...OVEN_HEARTH, 'crocks');
  kitchenDresser(yard);
  for (const _ of armouryStock(yard, shell)) { /* static pieces only */ }
  for (const _ of archiveCases(yard)) { /* cases and their sealed records */ }
  for (const _ of archiveFurniture(yard)) { /* desk and table */ }
  flush();
  section = 'walls';
  index = 0;
  for (const _ of dressWalls({ ...shell, above: shell.inner }, yard.group, mats)) { /* detached wall faces */ }
  flush();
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
    ['pages', pagesRoom(yard, floor)], ['chapel', chapel(yard, floor)],
    ['castellan', castellanDecor(yard, floor)], ['guests', guestRoom(yard, floor)],
    ['linen', linenStorage(yard, { ...floor, ceiling: new Node() })], ['music', musicians(yard)], ['gallery', galleries(yard, floor)],
  ] as const) {
    section = name;
    index = 0;
    for (const _ of steps) { /* detached props only */ }
  }
  flush();
}
