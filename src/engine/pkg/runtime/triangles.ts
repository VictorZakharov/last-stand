// A reflected part changes handedness. Keep triangle winding at all detail levels.
export interface IndexPart {
  baseVertex: number;
  vCount: number;
  mirrored: boolean;
}

export function mergeTriangles(parts: readonly IndexPart[], sources: readonly (ArrayLike<number> | null)[],
    count: number) {
  let size = 0;
  for (let i = 0; i < parts.length; i++) size += sources[i]?.length ?? parts[i].vCount;
  const out = count <= 65535 ? new Uint16Array(size) : new Uint32Array(size);
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    const { mirrored, vCount, baseVertex } = parts[i];
    const source = sources[i];
    const n = source?.length ?? vCount;
    if (mirrored) {
      for (let j = 0; j + 2 < n; j += 3) {
        out[at++] = baseVertex + (source ? source[j] : j);
        out[at++] = baseVertex + (source ? source[j + 2] : j + 2);
        out[at++] = baseVertex + (source ? source[j + 1] : j + 1);
      }
    } else if (source) {
      for (let j = 0; j < n; j++) out[at++] = baseVertex + source[j];
    } else {
      for (let j = 0; j < n; j++) out[at++] = baseVertex + j;
    }
  }
  return out;
}
