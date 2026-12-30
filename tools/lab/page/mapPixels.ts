/** Compare every byte of candidate duplicates. Sampling only narrows the search.
 *  "Grayscale" means RGB are identical and alpha is opaque at every pixel. */
export function classify(pixels: Uint32Array, view: string, groups: Map<string, Uint32Array[]>): string | null {
  const first = pixels[0];
  const key = [view, pixels.length, first, pixels[pixels.length >> 1], pixels[pixels.length - 1]].join('/');
  const group = groups.get(key) ?? [];
  for (const other of group) {
    if (pixels.every((v, i) => v === other[i])) return 'duplicate';
  }
  group.push(pixels);
  groups.set(key, group);
  let uniform = true, gray = true;
  for (let i = 0; i < pixels.length; i++) {
    const value = pixels[i];
    if (value !== first) uniform = false;
    if ((value >>> 24) !== 255 || (value & 0xffffff) !== (value & 255) * 0x10101) gray = false;
    if (!gray && !uniform) return null;
  }
  return uniform ? 'constant' : 'grayscale';
}
