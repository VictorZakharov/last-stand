// Inspect the content *after* recording the live ledger. Reading source pixels would skew a timed walk.
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';
import { atlasSide, atlasUse } from '../../../src/ui/overlay/atlas';
import * as labels from '../../../src/ui/overlay/layer';
import type { Mesh, Texture } from './sceneApi.ts';
import { type HeldThing, megabytes } from './gpuHeld';
import { classify } from './mapPixels';

const fields = ['map', 'roughnessMap', 'metalnessMap', 'bumpMap', 'normalMap', 'emissiveMap', 'alphaMap'] as const;

/** Only count images the bridge actually holds. A repeated material, cloned map or second
 *  reference to the same picture is one source. Skip inaccessible or non-RGBA pictures. */
function mapLines(): string[] {
  const bridge = RUST.bridge;
  if (!bridge?.mapHeld) throw Error('bootgpu audit needs the bridge texture ledger');
  const seen = new Map<object, Set<string>>();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const groups = new Map<string, Uint32Array[]>();
  const byKind = new Map<string, number>();
  let inspected = 0, skipped = 0;
  const inspect = (texture: Texture, field: string): void => {
    const image = texture.image;
    if (!image || !bridge.mapHeld(texture)) return;
    const { width, height } = image;
    // (a picture of shapes has no pixels on the page: the engine drew it)
    if (width * height < 256 * 256 || 'depth' in image || 'shapes' in image) return;
    const key = [width, height, texture.flipY, texture.colorSpace].join('/');
    const ways = seen.get(image) ?? new Set<string>();
    if (ways.has(key)) return;
    ways.add(key);
    seen.set(image, ways);
    let pixels: Uint32Array;
    if ('data' in image) {
      const data = image.data;
      if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray)
        || data.byteLength !== width * height * 4 || data.byteOffset % 4) {
          skipped++;
          return;
        }
      pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
    } else {
      try {
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(image, 0, 0);
        pixels = new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer);
      } catch {
        skipped++;
        return;
      }
    }
    inspected++;
    const kind = classify(pixels, key, groups);
    if (!kind) return;
    const name = kind + ' ' + field + ' ' + width + 'x' + height;
    byKind.set(name, (byKind.get(name) ?? 0) + pixels.byteLength);
  };
  G.scene.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const maps = material as Partial<Record<typeof fields[number], Texture | null>>;
      for (const field of fields) {
        const texture = maps[field];
        if (texture) inspect(texture, field);
      }
    }
  });
  canvas.width = canvas.height = 1;
  return [
    `Scene image candidates, base RGBA MiB before mips, ${inspected} held sources ≥65536 pixels, ${skipped} unreadable`,
    ...[...byKind].sort((a, b) => b[1] - a[1]).map(([name, bytes]) => `  ${name}  ${megabytes(bytes)}`),
  ];
}

/** Logical occupancy and potential savings in the already captured live ledger. */
export function contentLines(live: HeldThing[]): string[] {
  const bytes = (name: string): number => live.filter(x => x.label === name).reduce((n, x) => n + x.bytes, 0);
  const atlas = bytes('overlay atlas'), vertices = bytes('vertices');
  if (!atlas || !vertices) throw Error('bootgpu audit found no atlas or mesh vertices');
  const lines = ['Allocation and content (MiB)'];
  const use = labels.atlasOccupancy?.();
  lines.push(`  UI atlas  ${megabytes(atlas)} physical, ${megabytes(atlasSide() ** 2 * 4)} logical, `
    + `${Math.round(atlasSide() * atlasUse())} rows assigned`
    + (use
      ? `, ${megabytes(use.slots * 4)} in ${use.count} slots, ${megabytes(use.painted * 4)} in label rectangles` : ''));
  const pool = RUST.bridge?.poolHeld?.();
  if (pool?.made) lines.push(`  Active vertex pool  ${megabytes(pool.made)} allocated, `
    + `${megabytes(pool.taken - pool.lost)} live, `
    + `${megabytes(pool.lost)} retired, ${megabytes(pool.made - pool.taken)} spare`);
  const colors = bytes('vertex colors'), white = bytes('shared white');
  if (colors || white) {
    lines.push(`  Meshes  ${megabytes(vertices)} geometry, ${megabytes(colors)} private colors, `
      + `${megabytes(white)} shared white, `
      + `${megabytes(vertices / 24 * 16 - colors - white)} saved against the same vertices interleaved`);
  }
  const shadows = RUST.bridge?.lampShadowsNow?.();
  if (shadows) lines.push(`  Lamp storage  ${megabytes(bytes('lamps'))}, ${shadows.drawn} village and `
    + `${shadows.own} room lights ready, ${shadows.waiting} pending`);
  return [...lines, ...mapLines()];
}
