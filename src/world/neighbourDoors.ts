// Like the smiths' shop door (#1706), the leaf moves independently of the baked building.
// One continuous threshold crossing. Signed seconds to the sill drive steps, latch and swing on both sides.
import { Mesh, Node, UnlitMaterial } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { HOUSES, houseDoor, type RoomId } from '../data/houses';
import { COTTAGES } from '../data/village';
import type { Resident } from '../data/neighbourTalk';
import type { Errand } from './neighbourDay';

export interface Crossing {
  house: RoomId; open: number; grip: number; left: boolean; x: number; y: number; z: number;
}
const smooth = (n: number) => { const t = Math.min(1, Math.max(0, n)); return t * t * (3 - 2 * t); };
const angle = 1.46;

export function passage(id: Resident, house: RoomId, t: number, entering: boolean): Errand {
  return { id, ...crossing(house, t, entering) };
}

export function crossing(house: RoomId, t: number, entering: boolean): Omit<Errand, 'id'> {
  const outside = entering === (t < 0), direction = entering ? -1 : 1;
  const d = houseDoor(house), size = COTTAGES[HOUSES[house].cottage!].size;
  const s = Math.abs(t) / 2, out = outside ? d.facing : Math.PI;
  const reach = outside ? 1.3 + 0.15 * size : 1.9;
  const open = smooth((1.57 - Math.abs(t)) / 1.16);
  const travel = reach * s * (1 + s - s * s);
  const turn = smooth((2 - Math.abs(t)) / 0.55) * smooth(Math.abs(t) / 0.55);
  const side = outside ? 0.29 * turn : -0.02 * turn;
  const x = outside ? d.x - 0.15 * size * Math.sin(out) : 0;
  const z = outside ? d.z - 0.15 * size * Math.cos(out) : HOUSES[house].half[1];
  const a = angle * open;
  const lateral = outside ? size * (-0.494 + 0.86 * Math.cos(a)) : 0.564 - Math.cos(a);
  const deep = outside ? size * (0.08 + 0.86 * Math.sin(a)) : -0.08 - Math.sin(a);
  const y = outside ? size * (0.25 * smooth((0.69 - travel / size) / 0.27)
    + 0.25 * smooth((0.44 - travel / size) / 0.24)) : 0;
  return {
    task: 'walk', duration: 4, at: 2 + t, seat: false, lift: y,
    x: x + Math.sin(out) * travel + Math.cos(out) * side,
    z: z + Math.cos(out) * travel - Math.sin(out) * side,
    facing: (outside ? out : 0) + (entering ? Math.PI : 0) + turn * direction * (outside ? -0.47 : 0.34),
    speed: reach / 2 * (1 + 2 * s - 3 * s * s),
    door: { house, open, left: !entering, grip: smooth((t + 1.81) / 0.56) * smooth((-t - 0.65) / 0.47),
      x: x + Math.cos(out) * lateral + Math.sin(out) * deep,
      y: outside ? size * 1.48 : 1.05,
      z: z - Math.sin(out) * lateral + Math.cos(out) * deep },
  };
}

// Farm rounds tick before the arena. A neighbour using the same tavern door
// must never close it on a worker who is still walking through it.
export const farmDoors = new Map<RoomId, number>();
const doors = new WeakMap<Node, { leaf: Node; shade: Mesh; house: string }[]>();
export function moveDoors(group: Node, room: RoomId | null, open: Map<RoomId, number>) {
  let found = doors.get(group);
  if (!found) {
    found = [];
    const leaves: Node[] = [];
    group.traverse(n => { if (n.name.startsWith('cottage hinge ')) leaves.push(n); });
    for (const leaf of leaves) {
      const frame = leaf.parent!;
      if (!room) {
        frame.updateWorldMatrix(true, false);
        const hung = new Node();
        frame.matrixWorld.decompose(hung.position, hung.quaternion, hung.scale);
        group.add(hung);
        hung.add(leaf);
      }
      const shade = new Mesh(plane(room ? 1.2 : 1, room ? 2.2 : 1.72),
        new UnlitMaterial({ color: room ? 0x222530 : 0x100c09 }));
      shade.position.set(0, room ? 1.1 : 0.86, room ? -0.6 : 0.012);
      leaf.parent!.add(shade);
      leaf.traverse(n => { n.matrixAutoUpdate = true; });
      found.push({ leaf, shade, house: leaf.name.slice('cottage hinge '.length) });
    }
    doors.set(group, found);
  }
  for (const { leaf, house, shade } of found) {
    const amount = Math.max(open.get(house as RoomId) ?? 0, farmDoors.get(house as RoomId) ?? 0);
    shade.visible = amount > 0.001;
    leaf.rotation.y = -angle * amount;
    leaf.updateMatrixWorld(true);
  }
}
