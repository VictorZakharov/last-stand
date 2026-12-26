// The Furnish cutaway is a view of the room. Keep the trim and veneer out of the ordinary
// room batches, shadow casters, floor plan and saved furniture.
import { ashlar, pbrMaterialMaps, wood } from '../../../core/textures';
import { HOME_CASES } from '../../../data/decor';
import { HOUSES, roomAt } from '../../../data/houses';
import { LOFT } from '../../../data/houses/home';
import { LitMaterial, Mesh, Node, mergeGeometries, type Geometry, type Vec3 } from '../../../engine/api/index.ts';
import { box } from '../../../engine/api/shapes/index.ts';
import { FURNITURE } from '../../../furniture/data/furniture';
import { floor, loftFloor } from '../../../furniture/game/furniture';
import { furnitureNode } from '../../../furniture/world/furniture';
import { WALL_THICK, type Room } from '../../../world/rooms';

const cases = ['doorCase', 'trophyCase', 'hallCase'] as const;

function makeTrim() {
  // A little reflected light in the grain. The back faces see no lamp from inside the room.
  const map = pbrMaterialMaps(wood(), 1).map;
  const oak = (color: number, strength: number) => new LitMaterial({
    map, color, emissiveMap: map, emissive: color, emissiveIntensity: strength, roughness: .88,
  });
  const joint = oak(0x685340, .34), inset = oak(0xc29f81, .42), rim = oak(0xd4ad89, .50);

  // Merge boards of one finish within each moving piece. Length follows v in the wood map.
  const parts = new Map<LitMaterial, Geometry[]>();
  function board(mat: LitMaterial, x: number, bottom: number, z: number, depth: number, height: number,
    length: number, vertical = false) {
    const geo = box(depth, height, length);
    const { uv, position: p, normal: n } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      const across = Math.abs(n.getY(i)) > .5 ? p.getX(i) : p.getY(i);
      uv.setXY(i, vertical ? p.getZ(i) + .3 : across + .5, (vertical ? p.getY(i) : p.getZ(i)) * .65 + z);
    }
    geo.translate(x, bottom + height / 2, z);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat)!.push(geo);
  }
  function finish(name: string) {
    const group = new Node();
    group.name = name;
    for (const [material, boards] of parts) {
      group.add(new Mesh(mergeGeometries(boards), material));
      for (const geo of boards) geo.dispose();
    }
    parts.clear();
    return group;
  }

  const backs = cases.map(id => {
    const f = FURNITURE[id], width = f.d - .04, h = HOME_CASES.high;
    // Stay within the planner's clearance, even against another bookcase.
    board(joint, -.0005, 0, 0, .001, h, width);
    const span = (width - .12) / 6;
    for (let i = 0; i < 6; i++) board(inset, -.002, .07, (i - 2.5) * span, .002, h - .14, span - .009, true);
    for (const s of [-1, 1]) board(rim, -.003, 0, s * (width / 2 - .035), .004, h, .07, true);
    for (const y of [.07, 1.27, h - .15]) board(rim, -.004, y, 0, .004, .085, width);
    board(rim, .19, h, 0, .38, .002, width);
    const back = finish('Furnish bookcase back');
    // The model uses its original room's coordinates, including after a change of floor.
    back.position.set(f.x - f.w / 2, 0, f.z - (id === 'hallCase' ? roomAt('records') : 0));
    return { id, back };
  });

  function edge(side: string, length: number, x: number, z: number, yaw: number, loft = false) {
    board(joint, -.17, -.15, 0, .29, .151, length);
    board(rim, -.185, .002, 0, .213, .012, length);
    board(inset, -.287, .015, 0, .013, .006, length);
    const strip = finish('Furnish edge ' + side);
    strip.position.set(x, loft ? LOFT.top : 0, z);
    strip.rotation.y = yaw;
    return { side, strip, loft };
  }
  const { x0, x1, z0, z1 } = floor;
  // Front and back run through the corners, like the walls they replace. The loft's
  // other two edges open onto the stair and railing, so keep those as they are.
  const width = x1 - x0 + WALL_THICK * 2, mid = (z0 + z1) / 2;
  const east = edge('east', z1 - z0, x1, mid, Math.PI);
  // The east wall normally seals the back of the hearth. With it cut away, cover the
  // firebox and chimney top with the room's own ashlar (world/rooms.ts, hearth).
  const stone = pbrMaterialMaps(ashlar(21, 6, 3), 1).map;
  const masonry = new LitMaterial({ map: stone, color: 0xc0b3a6, emissiveMap: stone,
    emissive: 0xffd5aa, emissiveIntensity: .96 });
  const high = HOUSES.home.high;
  board(masonry, -.01, 0, mid - .25, .02, high, 2, true);
  board(masonry, .31, high, mid - .25, .66, .012, 2);
  east.strip.add(finish('Hearth backing'));
  const edges = [
    edge('west', z1 - z0, x0, mid, 0),
    east,
    edge('back', width, 0, z0, -Math.PI / 2),
    edge('records front', width, 0, z1, Math.PI / 2),
    edge('back', x1 - loftFloor.x0 + WALL_THICK, (x1 + loftFloor.x0 + WALL_THICK) / 2, z0, -Math.PI / 2, true),
    edge('east', loftFloor.z1 - z0, x1, (loftFloor.z1 + z0) / 2, Math.PI, true),
  ];
  return { backs, edges };
}

// Reuse the same small set of meshes between visits, like the snap grid.
let trim: ReturnType<typeof makeTrim> | undefined;

export function dressHouse(room: Room) {
  const { backs, edges } = trim ??= makeTrim();
  // The hearth's flame volume extends past the brickwork. From behind, its entrance
  // face passes the depth test and draws fire through the stone. Leave the light on.
  const fire = room.own?.home?.children.find(node => node.userData.fireFlames && node.visible);
  for (const { id, back } of backs) furnitureNode(id).add(back);
  for (const { strip } of edges) room.group.add(strip);
  return {
    cut(eye: Vec3, upstairs: boolean) {
      room.cutAway(eye);
      const hidden = room.cutNow();
      if (fire) fire.visible = !hidden.includes('east');
      for (const { side, strip, loft } of edges) {
        strip.visible = (!loft || upstairs) && hidden.includes(side);
      }
    },
    release() {
      if (fire) fire.visible = true;
      for (const { back } of backs) back.removeFromParent();
      for (const { strip } of edges) strip.removeFromParent();
    },
  };
}
