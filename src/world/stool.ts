// A stool of the houses' rooms (the tavern's, the bar's, the records', the library's), built as a joiner builds one
// (from play, "we need to update all chairs too, they are not well engineered (from topology/physics perspective)",
// "how chairs currently are, they will break on first day of service"): three pins of 2 cm splayed under a disc, held
// by nothing, it is now four legs, thicker where they're socketed into a thick seat and splayed out to a wide stance,
// their tenons wedged through its top; four stretchers joining the legs, two pairs at two heights so no two meet in a
// leg at one point (as a turner bores them); a bar stool's foot ring too. Its seat honey oak and its legs a ruddy
// stain, apart from the floor's and the walls' browns (from play, "adjust chair material too, so they stand out from
// floor/walls"). Its seat stands where it did, so what a hero sits on stays (`stoolSeat` reads its top).
import { Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node } from '../engine/api/index.ts';
import { stoolProp } from '../data/joinery';
import { drawRows } from './propRows';
import type { Furniture, Mats } from './rooms';
import { woodTint } from './woodTint';
import { walkedPast } from './solids';

/** the woods: the seat's honey oak, the legs' ruddy stain */
const SEAT_TONE = 0xd0a068;
const LEG_TONE = 0x9a4420;

/** The parts of a seat (`group`) but those `kept` joined into one mesh a material, each named as `names` says: a seat
 *  is kept out of its room's merge (`keepApart` in rooms.ts, so the one pointed at is outlined alone), and its legs,
 *  stretchers and tenons, a mesh each, took the tavern from 249 draws to 409 (`lab village --only
 *  sweepWithinBudgets`). */
export function joinParts(group: Node, kept: readonly Node[],
  names: ReadonlyMap<Material, string> = new Map()): void {
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert();
  const byMaterial = new Map<Material, Geometry[]>();
  const parts: Mesh[] = [];
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || kept.includes(mesh)) return;
    parts.push(mesh);
  });
  for (const mesh of parts) {
    const material = mesh.material as Material;
    const placed = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(placed.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') placed.deleteAttribute(name);
    }
    placed.applyMatrix4(toGroup.clone().multiply(mesh.matrixWorld));
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material)!.push(placed);
    mesh.removeFromParent();
  }
  for (const [material, geometries] of byMaterial) {
    const merged = mergeGeometries(geometries);
    // stood at its sphere's middle: the engine culls a mesh by a sphere round its place (`reachOf` in
    // engine/draws.ts), and a seat built at its room's middle reached over the whole room, never culled
    merged.computeBoundingSphere();
    const middle = merged.boundingSphere!.center.clone();
    merged.translate(-middle.x, -middle.y, -middle.z);
    const joined = new Mesh(merged, material);
    joined.position.copy(middle);
    joined.name = names.get(material) ?? '';
    joined.castShadow = joined.receiveShadow = true;
    group.add(joined);
  }
}

/** The woods a seat is made of, the rooms' woods tinted: its seat's honey oak and its frame's ruddy stain (a stool's,
 *  a bench's, a chair's). */
export function seatWoods(M: Pick<Mats, 'oak' | 'timber'>): { seat: LitMaterial; frame: LitMaterial } {
  return { seat: woodTint(M.oak, SEAT_TONE), frame: woodTint(M.timber, LEG_TONE) };
}

/** A stool at (x, z), its seat's top at `high`; `ring`, a foot ring at that height (a bar stool's). */
export function stool(g: Node, M: Mats, x: number, z: number, high = 0.5, ring?: number): Furniture {
  const s = new Node();
  // (named: `lab tavern` reads the keeper and his broom against it)
  s.name = 'stool';
  // (walked past: a room's stools are none of its obstacles, `stoolSeat` in seatKit.ts)
  walkedPast(s);
  g.add(s);
  const [top] = drawRows(s, stoolProp(high, ring), seatWoods(M), [x, 0, z]);
  joinParts(s, [top]);
  return { group: s, top };
}
