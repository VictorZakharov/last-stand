// The joined room has separate floor, wall and ghost materials in each half. Collect the actual
// rendered copies once, after room assembly. No new meshes or lamps when cycling through finishes.
import { ashlar, flagstone, floorboards, limewash, pbrMaterialMaps, wood } from '../core/textures';
import type { Palette } from '../data/joinery';
import { LitMaterial, Mesh, PointLight } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import { inlaidFloor } from './inlaidFloor';
import type { Node } from '../engine/api/index.ts';
import { paint } from './joineryKit';
import type { Room } from './rooms';

const fabric = [0x9d213b, 0x15798c, 0x38704c, 0xd29126];
const rooms = new WeakMap<Room, ReturnType<typeof surfaces>>();

function surfaces(room: Room) {
  const floor = new Set<LitMaterial>(), walls = new Set<LitMaterial>();
  // Newly unpacked pieces share the maker's velvet. The chair baked with the room can have a tinted copy.
  const accents = new Set<LitMaterial>([paint().velvet]), plaid = new Set<LitMaterial>();
  const rails: Node[] = [];
  const lights = new Map<PointLight, number>();
  room.group.traverse(o => {
    if (o.userData.railStyle !== undefined) rails.push(o);
    if (o instanceof PointLight) lights.set(o, o.color.getHex());
    if (!(o instanceof Mesh) || !(o.material instanceof LitMaterial)) return;
    const m = o.material;
    if (m.name === 'Home floor') floor.add(m);
    if (m.name === 'room plaster') walls.add(m);
    if (m.name === 'Home fabric') accents.add(m);
    if (m.name === 'Home plaid') plaid.add(m);
  });
  return { floor, walls, rails, lights, accents, plaid, last: '' };
}

export function finishHome(room: Room, palette: Palette = {}): void {
  let group = rooms.get(room);
  if (!group) rooms.set(room, group = surfaces(room));
  const { floor = 0, walls = 0, light = 0, colour = 0, stairs = 0 } = palette;
  const key = [floor, walls, light, colour, stairs].join();
  if (group.last === key) return;
  group.last = key;
  for (const rail of group.rails) {
    const shown = stairs === rail.userData.railStyle;
    if (rail.visible !== shown) { rail.visible = shown; AHEAD.propsRev++; }
  }
  for (const mat of group.floor) {
    Object.assign(mat, floor >= 4 ? pbrMaterialMaps(inlaidFloor(floor), .5, .71)
      : floor === 3 ? pbrMaterialMaps(flagstone(47, 5), .55, .84) : pbrMaterialMaps(floorboards(), .5, .68));
    mat.color.setHex([0x9c8067, 0x734334, 0xf7e2be, 0xc0bdb5, 0xd1a77e, 0xdedbd1][floor]);
  }
  for (const mat of group.walls) {
    const surface = walls === 4 ? ashlar(21, 6, 3) : walls === 5 ? wood() : limewash();
    Object.assign(mat, pbrMaterialMaps(surface, 1, .8));
    mat.color.setHex([0xc3b9ad, 0x87af98, 0xc17e60, 0x728eb7, 0xe6dbca, 0xab805e, 0xfff8e9, 0xd1b797, 0xb5a99c, 0x929799, 0x545459][walls]);
  }
  for (const mat of group.accents) mat.color.setHex(fabric[colour]);
  for (const mat of group.plaid) mat.color.setHex(colour ? fabric[colour] : 0x812e1e);
  for (const [lamp, original] of group.lights) {
    lamp.color.setHex(light === 1 ? 0xffe6c5 : light === 2 ? 0x9fbfff : original);
  }
}
