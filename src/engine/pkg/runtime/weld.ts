// Weld a list of rigid and skinned parts without joining distinct UV, colour or joint seams.
// The caller transforms into a common space. All scratch arrays belong to this generator.
interface Attribute {
  readonly array: ArrayLike<number>;
  readonly count: number;
  readonly itemSize: number;
  readonly normalized: boolean;
  getComponent(vertex: number, channel: number): number;
  getX(vertex: number): number;
  getY(vertex: number): number;
}

interface WeldPart {
  mesh: { geometry: { attributes: Record<string, Attribute>; index: Attribute | null } };
  joint: number;
}

/** Next power of two >= `n`, for the vertex-welding hash table. */
function nextPow2(n: number): number {
  let size = 256;
  while (size < n) size *= 2;
  return size;
}

export function* weldParts<P extends WeldPart>(
  list: readonly P[], colours: boolean, budget: number,
  transform: (part: P, position: Float32Array, normal: Float32Array) => void,
  ranges?: { start: number; count: number }[],
) {
  let rawVerts = 0;
  let totalIndices = 0;
  let colourSize = 0;
  for (let n = 0; n < list.length; n++) {
    const g = list[n].mesh.geometry;
    const vCount = g.attributes.position.count;
    rawVerts += vCount;
    totalIndices += g.index ? g.index.count : vCount;
    if (colours && !colourSize && g.attributes.color) colourSize = g.attributes.color.itemSize;
  }

  const keepUv = !ranges;
  const position = new Float32Array(rawVerts * 3);
  const normal = new Float32Array(rawVerts * 3);
  const uv = new Float32Array(rawVerts * 2);
  const colour = new Float32Array(rawVerts * colourSize);
  const skinIndex = new Uint16Array(rawVerts * 4);
  const skinWeight = new Float32Array(rawVerts * 4);
  const indices = new Uint32Array(totalIndices);

  const tableSize = nextPow2(rawVerts * 2);
  const tableMask = tableSize - 1;
  const bucketHead = new Int32Array(tableSize).fill(-1);
  const bucketNext = new Int32Array(rawVerts);

  let scratchPos = new Float32Array(0);
  let scratchNorm = new Float32Array(0);
  let merged = 0;
  let unique = 0;
  let iAt = 0;
  let remap = new Uint32Array(0);

  for (let n = 0; n < list.length; n++) {
    const { mesh, joint } = list[n];
    const g = mesh.geometry;
    const vCount = g.attributes.position.count;
    const gIdx = g.index;
    const iCount = gIdx ? gIdx.count : vCount;
    const iStart = iAt;
    if (ranges) ranges.push({ start: iStart, count: iCount });
    if (vCount === 0 || iCount === 0) continue;

    if (scratchPos.length < vCount * 3) {
      remap = new Uint32Array(vCount);
      scratchPos = new Float32Array(vCount * 3);
      scratchNorm = new Float32Array(vCount * 3);
    }

    const skin = joint < 0;
    transform(list[n], scratchPos, scratchNorm);
    if (vCount > budget) yield;

    const uvs = keepUv ? g.attributes.uv : undefined;
    const cols = colourSize ? g.attributes.color : undefined;
    const sIdxAttr = skin ? g.attributes.skinIndex : undefined;
    const sWtAttr = skin ? g.attributes.skinWeight : undefined;
    const uvArr = uvs && !uvs.normalized ? uvs.array : null;
    const colArr = cols && !cols.normalized ? cols.array : null;
    const sIdxArr = sIdxAttr && !sIdxAttr.normalized ? sIdxAttr.array : null;
    const sWtArr = sWtAttr && !sWtAttr.normalized ? sWtAttr.array : null;

    for (let i = 0; i < vCount; i++) {
      if (++merged % budget === 0) yield;
      const i2 = i * 2, i3 = i * 3, i4 = i * 4;
      const px = scratchPos[i3], py = scratchPos[i3 + 1], pz = scratchPos[i3 + 2];
      const nx = scratchNorm[i3], ny = scratchNorm[i3 + 1], nz = scratchNorm[i3 + 2];
      const u = uvArr ? uvArr[i2] : uvs ? uvs.getX(i) : 0;
      const v = uvArr ? uvArr[i2 + 1] : uvs ? uvs.getY(i) : 0;
      const si0 = sIdxArr ? sIdxArr[i4] : sIdxAttr ? sIdxAttr.getComponent(i, 0) : joint;
      const si1 = sIdxArr ? sIdxArr[i4 + 1] : sIdxAttr ? sIdxAttr.getComponent(i, 1) : 0;
      const si2 = sIdxArr ? sIdxArr[i4 + 2] : sIdxAttr ? sIdxAttr.getComponent(i, 2) : 0;
      const si3 = sIdxArr ? sIdxArr[i4 + 3] : sIdxAttr ? sIdxAttr.getComponent(i, 3) : 0;
      const sw0 = sWtArr ? sWtArr[i4] : sWtAttr ? sWtAttr.getComponent(i, 0) : 1;
      const sw1 = sWtArr ? sWtArr[i4 + 1] : sWtAttr ? sWtAttr.getComponent(i, 1) : 0;
      const sw2 = sWtArr ? sWtArr[i4 + 2] : sWtAttr ? sWtAttr.getComponent(i, 2) : 0;
      const sw3 = sWtArr ? sWtArr[i4 + 3] : sWtAttr ? sWtAttr.getComponent(i, 3) : 0;

      const qx = Math.round(px * 1e4);
      const qy = Math.round(py * 1e4);
      const qz = Math.round(pz * 1e4);
      const h = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791)) & tableMask;

      let match = -1;
      for (let cand = bucketHead[h]; cand !== -1; cand = bucketNext[cand]) {
        const c3 = cand * 3;
        if (Math.abs(position[c3] - px) > 1e-4 || Math.abs(position[c3 + 1] - py) > 1e-4
          || Math.abs(position[c3 + 2] - pz) > 1e-4) continue;
        if (Math.abs(normal[c3] - nx) > 1e-3 || Math.abs(normal[c3 + 1] - ny) > 1e-3
          || Math.abs(normal[c3 + 2] - nz) > 1e-3) continue;
        if (keepUv && (Math.abs(uv[cand * 2] - u) > 1e-4 || Math.abs(uv[cand * 2 + 1] - v) > 1e-4)) continue;
        const c4 = cand * 4;
        if (skinIndex[c4] !== si0 || skinIndex[c4 + 1] !== si1 || skinIndex[c4 + 2] !== si2
          || skinIndex[c4 + 3] !== si3) continue;
        if (Math.abs(skinWeight[c4] - sw0) > 1e-3 || Math.abs(skinWeight[c4 + 1] - sw1) > 1e-3
          || Math.abs(skinWeight[c4 + 2] - sw2) > 1e-3 || Math.abs(skinWeight[c4 + 3] - sw3) > 1e-3) continue;
        if (colourSize && cols) {
          let colMatch = true;
          const cc = cand * colourSize;
          if (colArr) {
            const ic = i * colourSize;
            for (let c = 0; c < colourSize; c++) {
              if (Math.abs(colour[cc + c] - colArr[ic + c]) > 1e-3) { colMatch = false; break; }
            }
          } else {
            for (let c = 0; c < colourSize; c++) {
              if (Math.abs(colour[cc + c] - cols.getComponent(i, c)) > 1e-3) { colMatch = false; break; }
            }
          }
          if (!colMatch) continue;
        }
        match = cand;
        break;
      }

      if (match >= 0) {
        remap[i] = match;
      } else {
        const idx = unique++;
        const o3 = idx * 3;
        position[o3] = px; position[o3 + 1] = py; position[o3 + 2] = pz;
        normal[o3] = nx; normal[o3 + 1] = ny; normal[o3 + 2] = nz;
        if (keepUv) { uv[idx * 2] = u; uv[idx * 2 + 1] = v; }
        if (colourSize && cols) {
          const oc = idx * colourSize;
          if (colArr) {
            const ic = i * colourSize;
            for (let c = 0; c < colourSize; c++) colour[oc + c] = colArr[ic + c];
          } else {
            for (let c = 0; c < colourSize; c++) colour[oc + c] = cols.getComponent(i, c);
          }
        }
        const o4 = idx * 4;
        skinIndex[o4] = si0; skinIndex[o4 + 1] = si1; skinIndex[o4 + 2] = si2; skinIndex[o4 + 3] = si3;
        skinWeight[o4] = sw0; skinWeight[o4 + 1] = sw1; skinWeight[o4 + 2] = sw2; skinWeight[o4 + 3] = sw3;
        bucketNext[idx] = bucketHead[h];
        bucketHead[h] = idx;
        remap[i] = idx;
      }
    }

    if (gIdx && !gIdx.normalized) {
      const src = gIdx.array;
      for (let i = 0; i < iCount; i++) indices[iAt++] = remap[src[i]];
    } else if (gIdx) {
      for (let i = 0; i < iCount; i++) indices[iAt++] = remap[gIdx.getX(i)];
    } else {
      for (let i = 0; i < iCount; i++) indices[iAt++] = remap[i];
    }
  }
  return { position, normal, uv, colour, colourSize, skinIndex, skinWeight, indices, unique };
}
