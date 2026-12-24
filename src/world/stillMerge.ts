// What stands still drawn as one a material (`mergeStill`): the village's and the rooms' still parts merged by
// material, a part merged within itself (`userData.mergeWithin`) or apart (`userData.mergeApart`, in cells of
// `userData.mergeCell` m, those under `mergeCellLeast` triangles joined) kept to its own merges; and a thing's own
// parts merged in its space (`mergeChildren`).
import {
  Attribute, Box3, boundsOf, Geometry, InstancedMesh, Mat3, Mat4, Material, Mesh, Node, SkinnedMesh, Sphere, Vec3,
} from '../engine/api/index.ts';
import { sameKind } from '../engine/api/geometry/attribute.ts';
import { perfClock } from '../core/perfClock';
import { keepMiddle, thinsByMiddle } from '../core/seeThroughMarks';

/** Whether `mesh` can be drawn merged with others of its material (`mergeStill`): a plain mesh standing still, one
 *  material, nothing run round its draw. */
function mergeable(mesh: Mesh, kept = false): boolean {
  if (!mesh.isMesh || (mesh as InstancedMesh).isInstancedMesh || (mesh as SkinnedMesh).isSkinnedMesh) return false;
  if (Array.isArray(mesh.material) || (mesh.userData.noMerge && !kept)) return false;
  // (its points moved each frame: a trophy's live flames, world/trophyKit.ts `moving`)
  if (mesh.userData.moving) return false;
  // (a mesh with parts of its own stays: merged, it went from the scene and they with it, the library's books' pages)
  if (mesh.children.length) return false;
  if (Object.keys(mesh.geometry.morphAttributes).length) return false;
  return !mesh.matrixAutoUpdate && mesh.visible && !mesh.onBeforeRender;
}

/** What sets a geometry's merge apart: its material, its attributes, whether it's indexed. */
function mergeKey(mesh: Mesh): string {
  const geometry = mesh.geometry;
  const attributes = Object.keys(geometry.attributes).sort().join(',');
  const material = mesh.material as Material;
  return `${material.uuid}|${attributes}|${geometry.index ? 'indexed' : 'flat'}|${mesh.receiveShadow}|${mesh.castShadow}`;
}

/**
 * Every mesh standing still under `root` (`standStill`) drawn as one with the others of its material: a draw each,
 * the village's cottages, walls and lamps were most of its 257 draws a frame, and three's work for each (its program,
 * its uniforms) most of the render's 7 ms on the CPU (`npm run lab -- perf --village --profile=render`). The wall and
 * the baked shadow caster keep copies of their own, so the originals go; their shadows are the caster's
 * (`bakeStaticShadows`, run first).
 */
/** `mergeStill` in time-sliced steps (~16 ms per slice) so village boot doesn't stall ~160 ms on static merging. */
export function* mergeStillSteps(root: Node, fine = false): Generator<void, void, undefined> {
  root.updateMatrixWorld(true);
  // (what thins by its own middle keeps it through the merge: merged, each column stood at the origin, and thinned
  // nowhere, core/seeThrough.ts `keepMiddle`)
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && thinsByMiddle(mesh.material)) keepMiddle(mesh);
  });
  if (fine) yield;
  yield* mergeUnderSteps(root, false, fine);
  // (a part merged apart, its still meshes merged among themselves with a sphere of their own, so they're culled with
  // it: merged into the village's, the Trials' ruins behind the hall, 117 thousand triangles, were drawn from every
  // stand that saw any of the village's ashlar or coping)
  const apart: Node[] = [];
  root.traverse((object) => { if (object !== root && object.userData.mergeApart && !object.userData.stillDone) apart.push(object); });
  for (const part of apart) {
    if (fine) yield;
    yield* mergeUnderSteps(part, false, fine);
  }
  // (what's kept out of that merge, a part with materials of its own that's shown and hidden as one, is merged
  // within itself: the hall's roof and front wall were some 100 draws of their rafters, slates and courses)
  const within: Node[] = [];
  root.traverse((object) => { if (object.userData.mergeWithin && !object.userData.stillDone) within.push(object); });
  for (const part of within) {
    if (fine) yield;
    yield* mergeUnderSteps(part, true, fine);
  }
}

export function mergeStill(root: Node): void {
  for (const _ of mergeStillSteps(root)) { /* run synchronously */ }
}

/**
 * A copy of `geometry` moved by `matrix`, its faces' winding kept: a mirrored part (a scale of -1, the tavern's axe head
 * on its shield) drawn by three as it is turns its winding round, which a merge's identity matrix doesn't, and its
 * faces were culled as backs.
 */
export function placedPart(geometry: Geometry, matrix: Mat4): Geometry {
  const part = geometry.clone().applyMatrix4(matrix);
  if (matrix.determinant() >= 0) return part;
  if (part.index) {
    const index = part.index;
    for (let i = 0; i + 2 < index.count; i += 3) {
      const second = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, second);
    }
    return part;
  }
  for (const attribute of Object.values(part.attributes) as Attribute[]) {
    const size = attribute.itemSize;
    const array = attribute.array;
    for (let vertex = 0; vertex + 2 < attribute.count; vertex += 3) {
      for (let k = 0; k < size; k++) {
        const second = array[(vertex + 1) * size + k];
        array[(vertex + 1) * size + k] = array[(vertex + 2) * size + k];
        array[(vertex + 2) * size + k] = second;
      }
    }
  }
  return part;
}

const _normMat = new Mat3();

/**
 * Merge `meshes` directly into one geometry in target space (`matrixFor(mesh)`), transforming positions and normals
 * straight from each source attribute into the single output typed array (zero intermediate `geometry.clone()` /
 * `applyMatrix4` / `mergeGeometries` copies) and preserving face winding on mirrored transforms (`det < 0`).
 * When `center` is true, also centers vertices around the bounding-box midpoint and sets `boundingSphere` in one pass.
 */
function mergeDirect(
  meshes: readonly Mesh[], matrixFor: (mesh: Mesh) => Mat4, center: boolean,
): { geometry: Geometry; middle: Vec3 } | null {
  const firstGeo = meshes[0].geometry;
  const indexed = firstGeo.index !== null;
  const names = Object.keys(firstGeo.attributes);
  let totalVerts = 0;
  let totalIndices = 0;
  for (let m = 0; m < meshes.length; m++) {
    const geo = meshes[m].geometry;
    if (indexed !== (geo.index !== null)) return null;
    totalVerts += geo.attributes.position.count;
    if (indexed) totalIndices += geo.index!.count;
  }
  const out = new Geometry();
  let idxOut: Uint16Array | Uint32Array | null = null;
  if (indexed) idxOut = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
  const attrMeta = names.map((name) => {
    const firstAttr = firstGeo.attributes[name];
    return {
      name,
      itemSize: firstAttr.itemSize,
      normalized: firstAttr.normalized,
      ctor: firstAttr.array.constructor,
      out: sameKind(firstAttr.array, totalVerts * firstAttr.itemSize),
    };
  });
  let vBase = 0;
  let iWrite = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let m = 0; m < meshes.length; m++) {
    const geo = meshes[m].geometry;
    const mat = matrixFor(meshes[m]);
    const e = mat.elements;
    const m0 = e[0], m1 = e[1], m2 = e[2], m4 = e[4], m5 = e[5], m6 = e[6];
    const m8 = e[8], m9 = e[9], m10 = e[10], m12 = e[12], m13 = e[13], m14 = e[14];
    const flip = mat.determinant() < 0;
    const vCount = geo.attributes.position.count;
    if (idxOut) {
      const srcIdx = geo.index!.array;
      const iCount = geo.index!.count;
      if (!flip) {
        for (let j = 0; j < iCount; j++) idxOut[iWrite++] = srcIdx[j] + vBase;
      } else {
        for (let j = 0; j + 2 < iCount; j += 3) {
          idxOut[iWrite++] = srcIdx[j] + vBase;
          idxOut[iWrite++] = srcIdx[j + 2] + vBase;
          idxOut[iWrite++] = srcIdx[j + 1] + vBase;
        }
      }
    }
    for (let a = 0; a < attrMeta.length; a++) {
      const meta = attrMeta[a];
      const srcAttr = geo.attributes[meta.name];
      if (!srcAttr || srcAttr.itemSize !== meta.itemSize || srcAttr.array.constructor !== meta.ctor) return null;
      const src = srcAttr.array;
      const dst = meta.out;
      const size = meta.itemSize;
      const dstOff = vBase * size;
      if (meta.name === 'position') {
        for (let i = 0; i < vCount; i++) {
          const s = i * 3, d = dstOff + s;
          const x = src[s], y = src[s + 1], z = src[s + 2];
          const wx = m0 * x + m4 * y + m8 * z + m12;
          const wy = m1 * x + m5 * y + m9 * z + m13;
          const wz = m2 * x + m6 * y + m10 * z + m14;
          dst[d] = wx; dst[d + 1] = wy; dst[d + 2] = wz;
          if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
          if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz;
        }
      } else if (meta.name === 'normal') {
        _normMat.getNormalMatrix(mat);
        const ne = _normMat.elements;
        const n0 = ne[0], n1 = ne[1], n2 = ne[2], n3 = ne[3], n4 = ne[4], n5 = ne[5], n6 = ne[6], n7 = ne[7], n8 = ne[8];
        for (let i = 0; i < vCount; i++) {
          const s = i * 3, d = dstOff + s;
          const x = src[s], y = src[s + 1], z = src[s + 2];
          const nx = n0 * x + n3 * y + n6 * z;
          const ny = n1 * x + n4 * y + n7 * z;
          const nz = n2 * x + n5 * y + n8 * z;
          const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
          if (len > 0) { const inv = 1 / len; dst[d] = nx * inv; dst[d + 1] = ny * inv; dst[d + 2] = nz * inv; }
          else { dst[d] = 0; dst[d + 1] = 0; dst[d + 2] = 0; }
        }
      } else {
        dst.set(src, dstOff);
      }
      if (flip && !idxOut) {
        for (let v = 0; v + 2 < vCount; v += 3) {
          const b1 = dstOff + (v + 1) * size, b2 = dstOff + (v + 2) * size;
          for (let k = 0; k < size; k++) {
            const tmp = dst[b1 + k]; dst[b1 + k] = dst[b2 + k]; dst[b2 + k] = tmp;
          }
        }
      }
    }
    vBase += vCount;
  }
  const middle = new Vec3();
  if (center && totalVerts > 0) {
    const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
    middle.set(cx, cy, cz);
    const posOut = attrMeta.find((a) => a.name === 'position')!.out;
    let maxR2 = 0;
    for (let i = 0; i < totalVerts; i++) {
      const b = i * 3;
      const dx = posOut[b] - cx, dy = posOut[b + 1] - cy, dz = posOut[b + 2] - cz;
      posOut[b] = dx; posOut[b + 1] = dy; posOut[b + 2] = dz;
      const r2 = dx * dx + dy * dy + dz * dz;
      if (r2 > maxR2) maxR2 = r2;
    }
    out.boundingBox = new Box3(new Vec3(minX - cx, minY - cy, minZ - cz), new Vec3(maxX - cx, maxY - cy, maxZ - cz));
    out.boundingSphere = new Sphere(new Vec3(0, 0, 0), Math.sqrt(maxR2));
  }
  if (idxOut) out.setIndex(new Attribute(idxOut, 1));
  for (let a = 0; a < attrMeta.length; a++) {
    const meta = attrMeta[a];
    out.setAttribute(meta.name, new Attribute(meta.out, meta.itemSize, meta.normalized));
  }
  return { geometry: out, middle };
}

/** The nearest of `object` and what's over it that's merged within itself (`userData.mergeWithin`), if any. */
function withinOf(object: Node): Node | null {
  for (let o: Node | null = object; o; o = o.parent) if (o.userData.mergeWithin) return o;
  return null;
}

/** The nearest of `object` and what's over it that's merged apart (`userData.mergeApart`), if any. */
function apartOf(object: Node): Node | null {
  for (let o: Node | null = object; o; o = o.parent) if (o.userData.mergeApart) return o;
  return null;
}

const _middleOf = new Vec3();

/** The cell of a grid `size` m square on the ground that `mesh`'s middle stands in, or none with no size (a part
 *  merged apart in cells, `userData.mergeCell`: each cell's merge culled on its own, as the hall of heroes hides the
 *  Trials' ruins behind it cell by cell, `behindWalls.ts`; or a material's, whatever it's on: the houses' boards and
 *  tiles, 85 thousand triangles of them drawn from every stand). */
function cellOf(mesh: Mesh, size: number | undefined): string {
  if (!size) return '';
  const geometry = mesh.geometry;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const middle = _middleOf.copy(geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld);
  return `${Math.floor(middle.x / size)},${Math.floor(middle.z / size)}`;
}

/** Stones that lie wholly at `under` or lower (m) merged apart from those over them, and what's told each such merge
 *  (`userData.mergeDeep`: the Trials' sunken stair, left out where the ground hides it, `underGround.ts`). */
export interface MergeDeep { under: number; made(merged: Mesh): void }
/** the cell of what's merged as one for lying that deep */
const DEEP_CELL = 'deep';

const _whole = new Box3();

/** The cell `mesh` is merged in, of `root`'s. */
function placeOf(mesh: Mesh, { mergeCell, mergeDeep }: { mergeCell?: number; mergeDeep?: MergeDeep }): string {
  if (mergeDeep && boundsOf(mesh, _whole).max.y <= mergeDeep.under) return DEEP_CELL;
  return cellOf(mesh, mergeCell ?? (mesh.material as Material).userData.mergeCell);
}

/** How many triangles `meshes` hold. */
const trianglesIn = (meshes: readonly Mesh[]): number =>
  meshes.reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count / 3, 0);

/** `groups` (by material and cell, `…|cell`) with every cell of a material under `least` triangles joined into one of
 *  that material's: a draw of its own for a handful of triangles costs more than drawing them unseen. */
function smallCellsJoined(groups: Map<string, Mesh[]>, least: number): Map<string, Mesh[]> {
  const joined = new Map<string, Mesh[]>();
  for (const [key, meshes] of groups) {
    const to = trianglesIn(meshes) < least ? `${key.slice(0, key.lastIndexOf('|'))}|small` : key;
    const cell = joined.get(to);
    if (cell) cell.push(...meshes);
    else joined.set(to, [...meshes]);
  }
  return joined;
}

/** The mergeable meshes under `root` drawn as one a material, yielding between groups past ~16 ms. */
function* mergeUnderSteps(root: Node, kept: boolean, fine: boolean): Generator<void, void, undefined> {
  const fromWorld = root.matrixWorld.clone().invert(), toRoot = new Mat4();
  const groups = new Map<string, Mesh[]>();
  const collect = (object: Node): void => {
    const mesh = object as Mesh;
    if (!mergeable(mesh, kept) || (kept && !mesh.userData.noMerge)) return;
    // (a part merged within itself takes its own meshes alone, never those of another such part within it: the house
    // of records' trophies hang on a wall merged within itself, and merged into the wall's mesh each was shown with
    // the wall, its boss beaten or not)
    if (kept && withinOf(mesh) !== root) return;
    // (a part merged apart takes its own still meshes, and no other merge takes them)
    if (!kept && (apartOf(mesh) ?? root) !== (apartOf(root) ?? root)) return;
    const key = `${mergeKey(mesh)}|${placeOf(mesh, root.userData)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(mesh);
  };
  if (fine) {
    // Preserve traversal and material order. The outer room scheduler shares its
    // clock across sections, even when each is too small to hit the inner timer.
    const stack = [root];
    let count = 0;
    while (stack.length) {
      const node = stack.pop()!;
      collect(node);
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
      if (++count % 256 === 0) yield;
    }
    yield;
  } else root.traverse(collect);
  let sliceBegan = perfClock.now();
  const least: number | undefined = root.userData.mergeCellLeast;
  for (const [key, meshes] of least ? smallCellsJoined(groups, least) : groups) {
    if (meshes.length < 2) continue;
    if (perfClock.now() - sliceBegan >= (fine ? 2 : 16)) {
      yield;
      sliceBegan = perfClock.now();
    }
    // (in `root`'s own frame: a room's wall is turned to its side, a trophy set on its mount)
    const built = mergeDirect(meshes, (mesh) => toRoot.multiplyMatrices(fromWorld, mesh.matrixWorld), true);
    if (!built) continue;
    const { geometry: merged, middle } = built;
    const first = meshes[0];
    const one = new Mesh(merged, first.material);
    one.name = `${root.name} still: ${(first.material as Material).name || first.name || 'merged'}`;
    one.receiveShadow = first.receiveShadow;
    one.castShadow = first.castShadow;
    one.renderOrder = first.renderOrder;
    one.layers.mask = first.layers.mask;
    one.userData.noMerge = kept;
    // (its node at its sphere's middle, its vertices about it: the engine culls a record by a sphere round its node's
    // place, `reachOf` in engine/draws.ts, and at its root's place a merge's sphere took in the village, so none was
    // ever culled: the square facing the yard drew all 58 of the village's, main 24, `lab rust --census`)
    one.position.copy(middle);
    root.add(one);
    one.updateMatrixWorld(true);
    one.matrixAutoUpdate = false;
    // (merged of what stands still, it stands still: the engine keeps it, `engine/kept.ts`)
    one.userData.standsStill = true;
    // (how many meshes it's made of: what reads a thing's parts passes a merge over, `mergedParts` below)
    one.userData.mergedOf = meshes.length;
    if (key.endsWith(`|${DEEP_CELL}`)) (root.userData.mergeDeep as MergeDeep).made(one);
    for (const mesh of meshes) {
      // (dev builds keep where each part stood, on what it hung from: a check of a thing's parts against another's,
      // `lab houses`' chandeliers against the beams, finds no mesh of either once they're merged; a box a part, none
      // in a production build; `userData.preciseBox` a box round its vertices, not round its turned bounding box: a
      // plate leant back read 4 cm deeper than it is, and a pair seemed to cut into each other)
      if (import.meta.env.DEV && mesh.parent) {
        const parts = (mesh.parent.userData.mergedParts ??= []) as Box3[];
        parts.push(boundsOf(mesh, new Box3(), mesh.userData.preciseBox === true));
      }
      if (mesh.userData.keepSeatHeight) takeOut(mesh, root);
      else mesh.removeFromParent();
    }
  }
}

/**
 * `parent`'s own plain meshes drawn as one a material, each merge in `parent`'s space, so it moves, turns and is
 * scaled with it: the parts of a thing that moves as one (the stash's chest was 90 draws, and three's work
 * for each draw is most of a phone's frame in the village, traces PFQA-FY0M and 02XR-1GKY). A mesh with parts
 * of its own, or hidden, stays as it is.
 */
export function mergeChildren(parent: Node): void {
  const groups = new Map<string, Mesh[]>();
  for (const child of parent.children) {
    const mesh = child as Mesh;
    if (!mesh.isMesh || (mesh as InstancedMesh).isInstancedMesh || (mesh as SkinnedMesh).isSkinnedMesh) continue;
    if (Array.isArray(mesh.material) || mesh.children.length || !mesh.visible) continue;
    const key = `${mergeKey(mesh)}|${mesh.renderOrder}|${mesh.layers.mask}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(mesh);
  }
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const built = mergeDirect(meshes, (mesh) => { mesh.updateMatrix(); return mesh.matrix; }, false);
    if (!built) continue;
    const merged = built.geometry;
    const first = meshes[0];
    const one = new Mesh(merged, first.material);
    one.name = first.name;
    one.receiveShadow = first.receiveShadow;
    one.castShadow = first.castShadow;
    one.renderOrder = first.renderOrder;
    one.layers.mask = first.layers.mask;
    Object.assign(one.userData, first.userData);
    parent.add(one);
    for (const mesh of meshes) mesh.removeFromParent();
  }
}

/** `mesh` taken out of the tree, its merge drawn for it, kept where it stood in `root`: a seat still reads its top off
 *  it, and one on an upper floor, whose height was its group's, was read on the floor below (none of the tavern's stools
 *  upstairs could be sat on). */
function takeOut(mesh: Mesh, root: Node): void {
  const stood = root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  mesh.removeFromParent();
  stood.decompose(mesh.position, mesh.quaternion, mesh.scale);
  // (a still part's matrix is frozen: written here or never)
  mesh.updateMatrix();
}
