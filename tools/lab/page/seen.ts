// What a frame shows, as the engine says it (Bulwark's gpu/seen.rs): at each pixel the mesh that's nearest, how far off
// it is and whether it stands thinned there. A check asks it "what is at this place" or "how much of this shows" of
// one frame, where it hid meshes in turn, drew again and compared pictures: a light a mesh throws, a rounding of the
// grade or another mesh's shadow then read as the fault it looked for. Light added to a frame (a flame, a glow) hides
// nothing and is at no pixel, nor are the particles.
import { Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine/index';
import { TUNE } from '../../../src/engine/globals';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { browserFrame } from './gpuTurns';
import { drawNow } from './light';

/** the engine's looks that say it: what's opaque alone, and with what blends by its alpha over it (a ghost, a pane),
 *  and that through what's thinned (a ghost leaves what's behind it, unless it writes its depth over it) */
const LOOK = { opaque: 13, all: 14, through: 15 };
/** the numbers a row is told in (`Engine.seen_rows`): its number, its mesh, its material, where it stands */
const ROW_NUMBERS = 6;
/** the most of the browser's frames a read is waited for */
const MOST_WAITED = 600;

/** What shows at one pixel. */
export interface SeenPixel {
  mesh: Mesh | null;
  /** how far off, along the camera's way (m) */
  depth: number;
  thinned: boolean;
}

/** How much of some meshes shows: their pixels, and of those the ones that stand thinned. */
export interface Shown { pixels: number; thinned: number }

/** One frame, by what shows at each of its pixels. */
export class Seen {
  readonly width: number;
  readonly height: number;

  constructor(private readonly told: Float32Array, private readonly meshes: Map<number, Mesh | null>) {
    this.width = told[0];
    this.height = (told.length - 1) / 2 / this.width;
  }

  /** What shows at column `x`, row `y` from the top left, or null where nothing's drawn. */
  pixel(x: number, y: number): SeenPixel | null {
    const at = 1 + (y * this.width + x) * 2;
    const row = this.told[at];
    if (row === 0) return null;
    return { mesh: this.meshes.get(Math.abs(row) - 1) ?? null, depth: this.told[at + 1], thinned: row < 0 };
  }

  /** What shows where `point` falls, or null off the frame or where nothing's drawn. */
  at(point: Vec3): SeenPixel | null {
    const place = point.clone().project(G.camera);
    const x = Math.floor(((place.x + 1) / 2) * this.width);
    const y = Math.floor(((1 - place.y) / 2) * this.height);
    if (place.z > 1 || x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    return this.pixel(x, y);
  }

  /** Whether anything shows at each pixel (1, or 0 where nothing's drawn), row by row from the top left. */
  drawn(): Uint8Array {
    return Uint8Array.from({ length: this.width * this.height }, (_, pixel) => (this.told[1 + pixel * 2] ? 1 : 0));
  }

  /** How much shows of the meshes `of` picks. */
  shown(of: (mesh: Mesh) => boolean): Shown {
    const shown = { pixels: 0, thinned: 0 };
    const picked = new Set([...this.meshes].filter(([, mesh]) => mesh && of(mesh)).map(([row]) => row + 1));
    for (let at = 1; at < this.told.length; at += 2) {
      if (!picked.has(Math.abs(this.told[at]))) continue;
      shown.pixels++;
      if (this.told[at] < 0) shown.thinned++;
    }
    return shown;
  }

  /** The pixels each mesh shows, those showing one at least. */
  pixelsByMesh(): Map<Mesh, number> {
    const byRow = new Map<number, number>();
    for (let at = 1; at < this.told.length; at += 2) {
      const row = Math.abs(this.told[at]);
      if (row) byRow.set(row, (byRow.get(row) ?? 0) + 1);
    }
    const pixels = new Map<Mesh, number>();
    for (const [row, count] of byRow) {
      const mesh = this.meshes.get(row - 1);
      if (mesh) pixels.set(mesh, (pixels.get(mesh) ?? 0) + count);
    }
    return pixels;
  }

  /** The share of the frame showing something nearer than `depth` (m). */
  nearerThan(depth: number): number {
    let nearer = 0;
    for (let at = 1; at < this.told.length; at += 2) {
      if (this.told[at] !== 0 && this.told[at + 1] < depth) nearer++;
    }
    return nearer / (this.width * this.height);
  }
}

/** What shows at a pixel as a line says it: its mesh's name (or the nearest named node's over it), how far off. */
export function saidOf(pixel: SeenPixel | null): string {
  if (!pixel) return 'nothing';
  return `${meshName(pixel.mesh)}${pixel.thinned ? ', thinned,' : ''} ${pixel.depth.toFixed(2)} m off`;
}

/** What `mesh` is called: its own name, or the nearest named node's it's under. */
export function meshName(mesh: Mesh | null): string {
  let node: Node | null = mesh;
  while (node && !node.name) node = node.parent;
  return node?.name || 'an unnamed mesh';
}

/** The scene's meshes by the engine's id of their geometry. */
export function meshesById(): Map<number, Mesh[]> {
  const found = new Map<number, Mesh[]>();
  G.scene.traverse((node) => {
    const mesh = node as Mesh;
    const id = mesh.isMesh && mesh.geometry ? RUST.bridge!.geometryIdOf(mesh.geometry) : 0;
    if (id) found.set(id, [...(found.get(id) ?? []), mesh]);
  });
  return found;
}

/** Each of the last frame's rows by its number: its mesh, of several with one geometry the one standing nearest. */
function meshOfRows(rows: Float64Array): Map<number, Mesh | null> {
  const byId = meshesById();
  const meshes = new Map<number, Mesh | null>();
  const place = new Vec3();
  for (let at = 0; at < rows.length; at += ROW_NUMBERS) {
    const stands = new Vec3(rows[at + 3], rows[at + 4], rows[at + 5]);
    const far = (mesh: Mesh): number => place.setFromMatrixPosition(mesh.matrixWorld).distanceTo(stands);
    const same = byId.get(rows[at + 1]) ?? [];
    const nearest = same.length > 1 ? same.reduce((best, one) => (far(one) < far(best) ? one : best)) : same[0];
    meshes.set(rows[at], nearest ?? null);
  }
  return meshes;
}

/** One frame drawn by `draw` and read, or null where a draw was left out of it, its pipeline still being made. */
async function frameSeen(draw: () => unknown, what: keyof typeof LOOK): Promise<Seen | null> {
  const engine = RUST.bridge!.handle;
  const kept = TUNE.debug;
  TUNE.debug = LOOK[what];
  let rows: Float64Array;
  PIPELINES.unready = 0;
  try {
    await draw();
    rows = engine.seen_rows();
  } finally {
    TUNE.debug = kept;
  }
  const whole = PIPELINES.unready === 0;
  for (let waited = 0; waited < MOST_WAITED; waited++) {
    const told = engine.take_seen();
    if (told && !whole) return null;
    if (told) return new Seen(told, meshOfRows(rows));
    await browserFrame();
  }
  throw new Error('lab: seen: the engine never said what the frame shows (a level drawn straight onto the screen?)');
}

/** The game's frame now, by what it shows: with what blends over what's opaque, or another of `LOOK`. Every draw is in
 *  it: a mesh just shown, or its material just changed, waits for its pipeline. `draw`: another camera's frame. */
export async function seenNow(lab: Lab, what: keyof typeof LOOK = 'all',
  draw: () => unknown = () => drawNow(lab)): Promise<Seen> {
  for (let tried = 0; tried < MOST_WAITED; tried++) {
    const seen = await frameSeen(draw, what);
    if (seen) return seen;
    await browserFrame();
  }
  throw new Error('lab: seen: the frame\'s pipelines were never all made');
}
