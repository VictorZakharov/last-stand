// What stands still cast as one shadow (`bakeStaticShadows`, out of props.ts): a biome's, the village's and the rooms'
// still casters merged into one caster a side their faces cast. It names nothing of the page, so a room built in a
// worker bakes its own there (#1506, roomPack/).
import { Attribute, Geometry, type InstancedMesh, Mesh, type Node, Vec3 } from '../engine/api/index.ts';
import { perfClock } from '../core/perfClock';
import { bySide, casterMaterial, piecesOf, type Piece } from './breakableShadows';
import { inShadowsOnly } from './culling';

/** the most vertices (a whole number of triangles) in one merged caster: each is handed to the engine whole, its
 *  vertices packed and its buffers made in one call (`add_mesh`), and the Homestead's 627,891 in one caster were 26 to
 *  30 ms of one frame on the 4080 as the hero neared its door (`lab walkup`, from play: "fps drop below 100 as user
 *  is approaching every building"); cut at this many, each is some 2 ms, handed over a step at a time, for a draw
 *  more in the shadow's pass a chunk */
const CASTER_MOST = 3 * 16384;

/** `pieces`' positions laid end to end and cut into runs of at most `CASTER_MOST` vertices: at any triangle, a piece's
 *  too (the caster's triangles are unindexed, three vertices each, and one merged mesh of the Homestead's alone was
 *  181,866 vertices) */
function runsOf(pieces: Piece[], cut: boolean): Float32Array[] {
  const all = new Float32Array(pieces.reduce((sum, piece) => sum + piece.positions.length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece.positions, at);
    at += piece.positions.length;
  }
  const most = CASTER_MOST * 3;
  if (!cut || all.length <= most) return [all];
  const runs: Float32Array[] = [];
  for (let start = 0; start < all.length; start += most) runs.push(all.slice(start, start + most));
  return runs;
}

/**
 * A biome's shadow casters never move, but each one cost a draw call in the shadow pass
 * every frame. Merge them (positions only) into one caster for each way their faces cast (a material's side: in one
 * front-sided caster a double-sided mesh cast from its back faces alone), drawn by the shadow map alone
 * (`inShadowsOnly`), and stop the originals casting. `cut`: a room's, handed over as he nears its door, each side cut
 * into runs of `CASTER_MOST` (the village's and a battleground's, handed over under a loading screen, kept whole: cut,
 * the village's 2 were 12 draws in the shadow's pass). Instanced props are already one call, and a mesh that can
 * still go (`userData.noBake`: a breakable prop) is cast by its biome's breakables' casters (`breakableShadows.ts`).
 */
export function bakeStaticShadows(group: Node, cut = false): void {
  for (const _ of bakeStaticShadowsSteps(group, cut)) { /* each step at once */ }
}

/** how long a step of the bake goes on (ms) */
const BAKE_MS = 1;

/** `bakeStaticShadows`, a caster's few pieces a step (a battleground's, built behind the village). */
export function* bakeStaticShadowsSteps(group: Node, cut = false, indexed = false): Generator<void, void, undefined> {
  group.updateMatrixWorld(true);
  const casters: Mesh[] = [];
  const stack: Node[] = [group];
  while (stack.length) {
    const o = stack.pop()!;
    // Subtrees built & settled in a worker (`stillDone`) already baked their own shadow casters.
    if (o !== group && o.userData.stillDone) continue;
    const m = o as Mesh;
    if (m.isMesh && m.castShadow && !(m as InstancedMesh).isInstancedMesh && !m.userData.noBake) casters.push(m);
    const kids = o.children;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  if (indexed) yield* indexedCasters(group, casters);
  const pieces: Piece[] = [];
  let since = perfClock.now();
  for (const m of casters) {
    if (!m.castShadow) continue;
    pieces.push(...piecesOf(m));
    if (indexed) m.receiveShadow = false;
    m.castShadow = false;
    if (perfClock.now() - since < BAKE_MS) continue;
    yield;
    since = perfClock.now();
  }
  for (const { side, shadowSide, pieces: ofSide } of bySide(pieces)) {
    const material = casterMaterial(side, shadowSide);
    for (const positions of runsOf(ofSide, cut)) {
      const geometry = new Geometry().setAttribute('position', new Attribute(positions, 3));
      const caster = new Mesh(geometry, material);
      caster.castShadow = true;
      inShadowsOnly(caster);
      caster.name = `${group.name} static shadow caster`;
      group.add(caster);
      yield;
    }
  }
}

/** Bake solid parts straight into indexed runs. A detailed room used to expand every triangle,
 *  transform the same corner repeatedly and make three more copies before upload. Keep the
 *  ordinary path for groups of materials and meshes larger than one run. */
function* indexedCasters(group: Node, casters: Mesh[]): Generator<void> {
  const sides = new Map<string, Mesh[]>();
  for (const mesh of casters) {
    const { material, geometry } = mesh;
    if (Array.isArray(material) || geometry.attributes.position.count > CASTER_MOST ||
      (geometry.index?.count ?? 0) > CASTER_MOST) continue;
    const key = `${material.side} ${material.shadowSide}`;
    if (!sides.has(key)) sides.set(key, []);
    sides.get(key)!.push(mesh);
  }
  const point = new Vec3();
  for (const meshes of sides.values()) {
    const first = meshes[0].material;
    if (Array.isArray(first)) continue;
    const material = casterMaterial(first.side, first.shadowSide);
    for (let start = 0; start < meshes.length;) {
      let vertices = 0, count = 0, end = start;
      while (end < meshes.length) {
        const { attributes, index } = meshes[end].geometry;
        const n = attributes.position.count, size = index?.count ?? n;
        if (vertices + n > CASTER_MOST || count + size > CASTER_MOST) break;
        vertices += n;
        count += size;
        end++;
      }
      const xyz = new Float32Array(vertices * 3), indices = new Uint16Array(count);
      let base = 0, write = 0;
      for (; start < end; start++) {
        const mesh = meshes[start];
        const { attributes: { position }, index } = mesh.geometry;
        // Indexed rooms have many small meshes. Transform packed positions
        // directly for affine world matrices, with no Vec3 round trip.
        const e = mesh.matrixWorld.elements, src = position.array;
        if (position.itemSize === 3 && !position.normalized && src instanceof Float32Array &&
            e[3] === 0 && e[7] === 0 && e[11] === 0 && e[15] === 1) {
          for (let i = 0, d = base * 3; i < src.length; i += 3) {
            const x = src[i], y = src[i + 1], z = src[i + 2];
            xyz[d++] = e[0] * x + e[4] * y + e[8] * z + e[12];
            xyz[d++] = e[1] * x + e[5] * y + e[9] * z + e[13];
            xyz[d++] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
        } else for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(xyz, (base + i) * 3);
        }
        const n = index?.count ?? position.count;
        for (let i = 0; i < n; i++) indices[write++] = base + (index ? index.array[i] : i);
        base += position.count;
        // Bulwark lights all surfaces. A still receiver would also cast a second time via TUNE.castAll.
        mesh.castShadow = mesh.receiveShadow = false;
      }
      const geometry = new Geometry().setAttribute('position', new Attribute(xyz, 3));
      geometry.setIndex(new Attribute(indices, 1));
      const caster = new Mesh(geometry, material);
      caster.castShadow = true;
      inShadowsOnly(caster);
      caster.name = `${group.name} static shadow caster`;
      group.add(caster);
      yield;
    }
  }
}
