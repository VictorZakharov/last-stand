// The joined room has separate floor, wall and ghost materials in each half. Collect the actual
// rendered copies once, after room assembly. No new meshes or lamps when cycling through finishes.
import { ashlar, flagstone, floorboards, limewash, pbrMaterialMaps, wood } from '../../core/textures';
import { finishRGB, type Palette } from '../data/joinery';
import { isFrame, type Frame } from '../data/gallery';
import { homePicture } from './homePictures';
import { LitMaterial, Mesh, PointLight } from '../../engine/api/index.ts';
import { AHEAD } from '../../engine/pipelinesAside';
import { inlaidFloor } from './inlaidFloor';
import type { Node } from '../../engine/api/index.ts';
import { paint } from './joinery/joineryKit';
import { writingOf, type Room, type Writing } from '../../world/rooms';

const rooms = new WeakMap<Room, ReturnType<typeof surfaces>>();

function surfaces(room: Room) {
  const floor = new Set<LitMaterial>(), walls = new Set<LitMaterial>();
  // Newly unpacked pieces share the maker's velvet. The chair baked with the room can have a tinted copy.
  const accents = new Set<LitMaterial>([paint().velvet]), plaid = new Set<LitMaterial>();
  const rails: Node[] = [];
  const pictures: { key: Frame; mesh: Mesh; last: number; surface?: Writing }[] = [];
  const lights = new Map<PointLight, number>();
  room.group.traverse(o => {
    if (o.userData.railStyle !== undefined) rails.push(o);
    if (o instanceof PointLight) lights.set(o, o.color.getHex());
    if (!(o instanceof Mesh) || !(o.material instanceof LitMaterial)) return;
    const m = o.material;
    if (isFrame(m.name)) pictures.push({ key: m.name, mesh: o, last: 0 });
    if (m.name === 'Home floor') floor.add(m);
    if (m.name === 'room plaster') walls.add(m);
    if (m.name === 'Home fabric') accents.add(m);
    if (m.name === 'Home plaid') plaid.add(m);
  });
  return { floor, walls, rails, lights, accents, plaid, pictures, last: '' };
}

export function finishHome(room: Room, palette: Palette = {}): void {
  let group = rooms.get(room);
  if (!group) rooms.set(room, group = surfaces(room));
  // Keep the worker's original canvas until this frame changes. A guest leaving a house
  // can switch to a different painting without changing any of the room's other finishes.
  for (const frame of group.pictures) {
    const choice = palette[frame.key] ?? 0;
    if (frame.last === choice) continue;
    frame.surface ??= writingOf(frame.mesh);
    frame.surface.write(homePicture(frame.key, choice));
    frame.last = choice;
  }
  const { floor = 0, walls = 0, light = 0, colour = 0, stairs = 0 } = palette;
  const key = [floor, walls, light, colour, stairs].join();
  if (group.last === key) return;
  group.last = key;
  for (const rail of group.rails) {
    const shown = stairs === rail.userData.railStyle;
    if (rail.visible !== shown) { rail.visible = shown; AHEAD.propsRev++; }
  }
  for (const mat of group.floor) {
    const pattern = floor === 9 ? 4 : floor === 11 ? 5 : floor === 10 ? 3 : floor;
    Object.assign(mat, pattern === 4 || pattern === 5 ? pbrMaterialMaps(inlaidFloor(pattern), .5, .71)
      : pattern === 3 ? pbrMaterialMaps(flagstone(47, 5), .55, .84) : pbrMaterialMaps(floorboards(), .5, .68));
    mat.color.setHex(finishRGB('floor', floor));
  }
  for (const mat of group.walls) {
    const surface = walls === 4 || walls === 14 ? ashlar(21, 6, 3) : walls === 5 ? wood() : limewash();
    Object.assign(mat, pbrMaterialMaps(surface, 1, .8));
    mat.color.setHex(finishRGB('walls', walls));
  }
  for (const mat of group.accents) mat.color.setHex(finishRGB('colour', colour));
  for (const mat of group.plaid) mat.color.setHex(colour ? finishRGB('colour', colour) : 0x812e1e);
  for (const [lamp, original] of group.lights) {
    lamp.color.setHex(light ? finishRGB('light', light) : original);
  }
}
