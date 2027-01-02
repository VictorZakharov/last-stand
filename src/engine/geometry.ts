// The game's geometry handed to the engine: a mesh's vertices (written in place where they only moved), an instanced
// mesh's set of matrices and tints, and a skinned mesh's bones, written into the frame's own memory.
import {
  Attribute, Geometry, InstancedMesh, Mat4, Node, Skeleton, SkinnedMesh,
} from './api/index.ts';
import { takeMesh } from './pkg/bulwark.js';
import { Clustered } from './clusters';
import type { Core } from './core';
import { HANDED, PIPELINES } from './pipelinesAside';
import { meshTaken, ownerName } from './slowMeshes';
import { tunable } from '../core/tuning';

/** (its attributes as handed over too: a geometry given others in their place, a hero's piece at another detail,
 *  has their versions begin again, and drew with the buffers it had: the ranger's boots without their shafts) */
interface GeometryEntry {
  id: number; version: number; position: unknown; index: unknown; draws: number; indexVersion: number;
  dispose: () => void;
  /** its vertices' version alone (the position's and the colour's), and the other attributes it was handed with */
  vertexVersion: number; others: readonly unknown[];
}

/** The attributes besides the position a mesh's vertices are made of, as `add_mesh` takes them. */
function othersOf(attributes: Geometry['attributes']): unknown[] {
  return [attributes.normal, attributes.uv, attributes.color, attributes.skinIndex, attributes.skinWeight];
}

/** Whether `entry` was handed the vertices `others` with its position, at `vertexVersion`. */
function sameVertices(entry: GeometryEntry, others: readonly unknown[], vertexVersion: number): boolean {
  return entry.vertexVersion === vertexVersion && others.every((other, at) => other === entry.others[at]);
}

/** Whether meshes share their vertices in the engine (`--tune meshesShared.on=0`: each handed its own, as before). */
const MESHES_SHARED = tunable('meshesShared', { on: 1 });
interface SetEntry {
  id: number; count: number;
  matrices: Attribute; matrixVersion: number;
  tints: Attribute | null; tintVersion: number;
}
const scratchMatrix = new Mat4();
const IDENTITY = new Mat4();
const EMPTY_FLOATS = new Float32Array(0), EMPTY_SHORTS = new Uint16Array(0), EMPTY_INDICES = new Uint32Array(0);

/** An attribute's values as floats, whatever array holds them (normalized bytes...). */
function floatsOf(attribute: Attribute | undefined): Float32Array {
  if (!attribute) return EMPTY_FLOATS;
  if (attribute.array instanceof Float32Array) {
    return attribute.array.length === attribute.count * attribute.itemSize ? attribute.array
      : attribute.array.subarray(0, attribute.count * attribute.itemSize);
  }
  const size = attribute.itemSize, out = new Float32Array(attribute.count * size);
  for (let i = 0; i < attribute.count; i++) {
    for (let c = 0; c < size; c++) out[i * size + c] = attribute.getComponent(i, c);
  }
  return out;
}

export class Geometries {
  private geometries = new WeakMap<Geometry, GeometryEntry>();
  /** the geometry whose mesh in the engine holds the vertices of a position attribute: another geometry drawn from
   *  the same vertices under its own indices (a hero's slot at a coarser level, `makeFarTwin`) shares them */
  private holders = new WeakMap<Attribute, Geometry>();
  private sets = new WeakMap<InstancedMesh, SetEntry>();
  private skeletonFrames = new WeakMap<Skeleton, { frame: number; binds: { bind: number[]; at: number }[] }>();
  private forgetGen = 0;
  /** the geometries' clusters handed to the engine's pool */
  readonly clustered: Clustered;

  constructor(private core: Core) {
    this.clustered = new Clustered(core);
  }

  /** `geometry`'s mesh in the engine as last handed over (0: none). */
  idOf(geometry: Geometry): number {
    return this.geometries.get(geometry)?.id ?? 0;
  }

  /** What's kept of the geometry handed over forgotten: the next frame hands each over again. */
  forget(): void {
    this.forgetGen++;
    this.geometries = new WeakMap();
    this.holders = new WeakMap();
    this.sets = new WeakMap();
  }

  /** A geometry's mesh in the engine, its vertices placed by the attribute `positions`; 0: it has none. `owner`:
   *  what draws it, to name it by where it's slow (`slowMeshes.ts`). */
  geometryId(geometry: Geometry, positions = 'position', owner?: Node): number {
    const core = this.core, attributes = geometry.attributes;
    const position = attributes[positions] as Attribute | undefined;
    if (!position) return 0;
    const index = geometry.index;
    // (a geometry rewritten in place says so by its attributes' versions)
    const colorVersion = (attributes.color as Attribute | undefined)?.version ?? 0;
    const version = position.version + (index?.version ?? 0) * 4096 + colorVersion * 16777216;
    const entry = this.geometries.get(geometry);
    const draws = index ? index.count : position.count;
    const sameShape = !!entry && entry.position === position && entry.index === index && entry.draws === draws;
    if (entry && entry.version === version && sameShape) return entry.id;
    const color = attributes.color;
    // (the same vertices moved, none added or taken: written into the buffer it has. Made anew, the hero's cloth and a
    // blade's trail were three meshes made and dropped every frame)
    if (entry?.id && sameShape && entry.indexVersion === (index?.version ?? 0) && !core.tapeFrozen) {
      // A combined caster can contain hundreds of thousands of vertices. A prop toggles
      // just its stretches. Keep the full path for tapes, shared levels and other streams.
      const ranges = position.updateRanges;
      const plain = !index && !color && !attributes.normal && !attributes.uv && !attributes.skinIndex
        && !attributes.skinWeight && position.itemSize === 3 && position.array instanceof Float32Array;
      const set = (plain && !core.tape && ranges.length > 0 && ranges.length <= 32
        && ranges.every(({ start, count }) => start >= 0 && start % 3 === 0 && count > 0 && count % 3 === 0
          && start + count <= position.array.length
          && core.engine.set_mesh_span(entry.id, start / 3, floatsOf(position).subarray(start, start + count))))
        || core.engine.set_mesh_vertices(entry.id, floatsOf(position), floatsOf(attributes.normal),
          floatsOf(attributes.uv), floatsOf(color), color?.itemSize ?? 3);
      core.freshViews();
      if (set) {
        if (plain) position.clearUpdateRanges();
        // (the pool keeps a copy of a mesh's vertices: written again, so are they)
        this.clustered.handOver(geometry, entry.id);
        entry.version = version;
        core.stats.movedMeshes++;
        return entry.id;
      }
    }
    const vertexVersion = position.version + colorVersion * 16777216;
    const others = othersOf(attributes);
    const sharing = MESHES_SHARED.on > 0 && !!index && !core.tape;
    // (the same vertices under other indices: the indices alone written. Made anew, a slot's level was its vertices
    // sent again each time its pieces' fewer triangles came, 2.9 GB for 63 partners' first frames)
    if (sharing && entry?.id && entry.position === position && sameVertices(entry, others, vertexVersion)) {
      const indices = index!.array instanceof Uint32Array ? index!.array : Uint32Array.from(index!.array);
      const since = performance.now();
      if (core.engine.set_mesh_indices(entry.id, indices)) {
        meshTaken(geometry.name || ownerName(owner), 0, index!.count, performance.now() - since,
          !Number.isFinite(PIPELINES.waitLeft), 'indices', indices.byteLength);
        HANDED.bytes += indices.byteLength;
        Object.assign(entry, { version, index, draws, indexVersion: index!.version });
        core.freshViews();
        return entry.id;
      }
    }
    if (entry?.id) { core.engine.drop_mesh(entry.id); core.held.meshes--; }
    const holder = sharing ? this.holders.get(position) : undefined;
    const held = holder && holder !== geometry ? this.geometries.get(holder) : undefined;
    if (held?.id && held.position === position && sameVertices(held, others, vertexVersion)) {
      const indices = index!.array instanceof Uint32Array ? index!.array : Uint32Array.from(index!.array);
      const since = performance.now();
      const id = core.engine.add_mesh_sharing(held.id, indices);
      if (id) {
        meshTaken(geometry.name || ownerName(owner), 0, index!.count, performance.now() - since,
          !Number.isFinite(PIPELINES.waitLeft), 'shared', indices.byteLength);
        HANDED.bytes += indices.byteLength;
        return this.kept(geometry, entry, { id, version, position, index, draws, indexVersion: index!.version,
          vertexVersion, others });
      }
    }
    // Commit worker data only when this mesh is actually requested. A tape needs the source arrays.
    const packet = !core.tape && positions === 'position' ? takeMesh(geometry) : undefined;
    if (packet) {
      const since = performance.now();
      const id = core.engine.add_packed_mesh(packet);
      if (id) {
        HANDED.bytes += packet.byteLength;
        meshTaken(geometry.name || ownerName(owner), position.count, index?.count ?? 0, performance.now() - since,
          !Number.isFinite(PIPELINES.waitLeft), 'packed', packet.byteLength);
        if (MESHES_SHARED.on > 0) this.holders.set(position, geometry);
        return this.kept(geometry, entry, { id, version, position, index, draws, indexVersion: index?.version ?? 0,
          vertexVersion, others });
      }
    }
    const skinIndex = attributes.skinIndex as Attribute | undefined;
    const joints = !skinIndex ? EMPTY_SHORTS
      : skinIndex.array instanceof Uint16Array ? skinIndex.array : Uint16Array.from(skinIndex.array);
    const indices = !index ? EMPTY_INDICES : index.array instanceof Uint32Array ? index.array : Uint32Array.from(index.array);
    const arrays = [floatsOf(position), floatsOf(attributes.normal), floatsOf(attributes.uv), floatsOf(color),
      indices, joints, floatsOf(attributes.skinWeight)] as const;
    const since = performance.now();
    const id = core.engine.add_mesh(arrays[0], arrays[1], arrays[2], arrays[3], color?.itemSize ?? 3, arrays[4],
      arrays[5], arrays[6]);
    let bytes = 0;
    for (const array of arrays) bytes += array.byteLength;
    HANDED.bytes += bytes;
    meshTaken(geometry.name || ownerName(owner), position.count, index?.count ?? 0, performance.now() - since,
      !Number.isFinite(PIPELINES.waitLeft), !entry ? 'new' : sameShape ? 'version' : 'shape', bytes);
    if (MESHES_SHARED.on > 0) this.holders.set(position, geometry);
    return this.kept(geometry, entry, { id, version, position, index, draws, indexVersion: index?.version ?? 0,
      vertexVersion, others });
  }

  /** A mesh the engine took for `geometry` kept (`entry` the one it had), let go with it. */
  private kept(geometry: Geometry, entry: GeometryEntry | undefined,
    made: Omit<GeometryEntry, 'dispose'>): number {
    const core = this.core;
    if (!made.index && made.position instanceof Attribute) made.position.clearUpdateRanges();
    const gen = this.forgetGen;
    const dispose = entry?.dispose ?? geometry.onDispose(() => {
      if (this.forgetGen !== gen || core.tapeFrozen) return;
      const held = this.geometries.get(geometry);
      if (!held) return;
      this.geometries.delete(geometry);
      if (held.id) {
        core.engine.drop_mesh(held.id);
        core.held.meshes--;
      }
      held.dispose();
    });
    this.geometries.set(geometry, { ...made, dispose });
    this.clustered.handOver(geometry, made.id);
    core.held.meshes++;
    core.stats.newMeshes++;
    core.freshViews();
    return made.id;
  }

  private colourScratch = new Float32Array(0);

  /** An instanced mesh's set of matrices and tints in the engine, sent again as their versions or its count move. */
  setId(mesh: InstancedMesh): number {
    const core = this.core, matrices = mesh.instanceMatrix, tints = mesh.instanceColor;
    const matrixVersion = matrices.version, tintVersion = tints?.version ?? 0;
    const entry = this.sets.get(mesh);
    if (entry && entry.matrices === matrices && entry.matrixVersion === matrixVersion
      && entry.tints === tints && entry.tintVersion === tintVersion && entry.count === mesh.count) return entry.id;
    let colours = EMPTY_FLOATS;
    if (tints) {
      const need = mesh.count * 4;
      if (this.colourScratch.length < need) this.colourScratch = new Float32Array(need);
      colours = this.colourScratch.subarray(0, need);
      for (let i = 0; i < mesh.count; i++) {
        colours[i * 4] = tints.getX(i); colours[i * 4 + 1] = tints.getY(i); colours[i * 4 + 2] = tints.getZ(i);
        colours[i * 4 + 3] = 1;
      }
    }
    const placed = (matrices.array as Float32Array).subarray(0, mesh.count * 16);
    const id = core.engine.set_instances(entry?.id ?? 0, placed, colours);
    if (!entry) core.held.sets++;
    this.sets.set(mesh, { id, matrices, matrixVersion, tints, tintVersion, count: mesh.count });
    core.freshViews();
    return id;
  }

  /** A look's list (`RustLook.list`) written after the frame's bones, and where it begins (in rows of 16). */
  listOf(floats: Float32Array): number {
    const core = this.core;
    // (whole rows: a row is a matrix to the shader)
    const from = core.boneFloats, room = Math.ceil(floats.length / 16) * 16;
    if (from + room > core.boneCapacity) core.takeViews(core.capacity, (from + room) * 2);
    core.bones.set(floats, from);
    core.boneFloats = from + room;
    return from / 16;
  }

  /**
   * A skinned mesh's bones written after the frame's others, and where they begin (in matrices): each bone times
   * the mesh's own bind matrix, so a skeleton's are written once for each way its meshes are bound. (A hero's pieces
   * each hang on a joint of their own, bound where that joint stood: written once for them all by the first's, the
   * ranger's boots drew without their shafts, skinned from the wrong place.)
   */
  bonesOf(mesh: SkinnedMesh): number {
    const core = this.core, skeleton = mesh.skeleton;
    let written = this.skeletonFrames.get(skeleton);
    if (!written || written.frame !== core.frame) {
      skeleton.update();
      written = { frame: core.frame, binds: [] };
      this.skeletonFrames.set(skeleton, written);
    }
    const bind = mesh.bindMatrix.elements;
    for (const one of written.binds) {
      if (one.bind.every((value, index) => value === bind[index])) return one.at;
    }
    const from = core.boneFloats, floats = skeleton.boneMatrices?.length ?? skeleton.bones.length * 16;
    if (from + floats > core.boneCapacity) core.takeViews(core.capacity, (from + floats) * 2);
    const matrices = skeleton.boneMatrices as Float32Array;
    if (mesh.bindMatrix.equals(IDENTITY)) {
      core.bones.set(matrices, from);
    } else {
      for (let bone = 0; bone < floats; bone += 16) {
        scratchMatrix.fromArray(matrices, bone).multiply(mesh.bindMatrix).toArray(core.bones, from + bone);
      }
    }
    core.boneFloats = from + floats;
    written.binds.push({ bind: bind.slice(), at: from / 16 });
    return from / 16;
  }
}
