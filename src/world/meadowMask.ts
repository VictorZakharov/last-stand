// Where grass grows over a square of the world (1 grass, 0 none, worn between), painted at build.
// Worker-safe (no engine/page imports) so `villagePrebuild.worker.ts` can paint, blur and transfer the mask pixels
// off the main thread during boot.
import {
  CanvasTexture, ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, RGBAFormat, type Texture,
} from '../engine/api/index.ts';
import { canvasOf, readCtx2d } from '../core/textures';

/** the mask's alpha (0 to 255) under which no blade shows (`meadowAt` under 0.08: `chance` is none) */
const GRASS_SEEN = 16;

/** Precomputed dilated grass occupancy grid (`grassCells`). */
export interface GrassCellGrid {
  has: Uint8Array;
  n: number;
  cell: number;
}

/** Prebuilt mask pixel data transferred from a worker (`MeadowMask.fromPrebuilt`). */
export interface PrebuiltMask {
  half: number;
  size: number;
  /** Raw unblurred alpha channel (1 byte per pixel, `size * size`) used by `grassCells`. */
  rawAlpha: Uint8Array;
  /** Blurred RGBA pixels (`size * size * 4`) backing `texture()` and `maskWithSolids`. */
  blurredRGBA: Uint8Array;
  /** Optional precomputed `grassCells(cell, margin)` grids keyed by `${cell}:${margin}`. */
  cells?: Record<string, GrassCellGrid>;
}

/** Where grass grows over a square of the world (1 grass, 0 none, worn between), painted at build. */
export class MeadowMask {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D | null;
  private readonly perMetre: number;
  private readonly prebuiltRawAlpha: Uint8Array | null;
  private readonly prebuiltBlurred: Uint8Array | null;
  private readonly cellCache = new Map<string, GrassCellGrid>();

  /** a mask over (-half..half) on x and z, `size` px a side, grass everywhere until painted out */
  constructor(readonly half: number, readonly size = 512, prebuilt?: PrebuiltMask) {
    this.perMetre = size / (half * 2);
    if (prebuilt) {
      this.canvas = null as unknown as HTMLCanvasElement;
      this.g = null;
      this.prebuiltRawAlpha = prebuilt.rawAlpha;
      this.prebuiltBlurred = prebuilt.blurredRGBA;
      if (prebuilt.cells) {
        for (const [key, grid] of Object.entries(prebuilt.cells)) this.cellCache.set(key, grid);
      }
      return;
    }
    this.prebuiltRawAlpha = null;
    this.prebuiltBlurred = null;
    this.canvas = canvasOf(size);
    // (read back once, on the CPU, for where grass grows at all: `grassCells`)
    this.g = readCtx2d(this.canvas);
    this.g.fillStyle = '#fff';
    this.g.fillRect(0, 0, size, size);
  }

  /** Construct a read-only `MeadowMask` from pixels painted and blurred in a worker (zero main-thread canvas work). */
  static fromPrebuilt(prebuilt: PrebuiltMask): MeadowMask {
    return new MeadowMask(prebuilt.half, prebuilt.size, prebuilt);
  }

  private px(v: number): number { return (v + this.half) * this.perMetre; }

  /** no grass (or worn to `left` of it) over the rectangle (x0, z0)..(x1, z1), turned `turn` about its middle */
  clearRect(x0: number, z0: number, x1: number, z1: number, left = 0, turn = 0): void {
    const g = this.g!;
    g.save();
    g.translate(this.px((x0 + x1) / 2), this.px((z0 + z1) / 2));
    g.rotate(-turn);
    this.wear(left);
    const w = (x1 - x0) * this.perMetre, d = (z1 - z0) * this.perMetre;
    g.fillRect(-w / 2, -d / 2, w, d);
    g.restore();
  }

  /** no grass (or worn to `left` of it) within `r` of (x, z) */
  clearCircle(x: number, z: number, r: number, left = 0): void {
    const g = this.g!;
    g.save();
    this.wear(left);
    g.beginPath();
    g.arc(this.px(x), this.px(z), r * this.perMetre, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** a ring (between `r0` and `r1` of the middle) worn to `left` */
  clearRing(r0: number, r1: number, left = 0): void {
    const g = this.g!;
    g.save();
    this.wear(left);
    g.beginPath();
    g.arc(this.px(0), this.px(0), r1 * this.perMetre, 0, Math.PI * 2);
    g.arc(this.px(0), this.px(0), r0 * this.perMetre, 0, Math.PI * 2, true);
    g.fill();
    g.restore();
  }

  /** no grass (or worn to `left` of it) along a line through `points` (x, z), `width` m wide, its ends round */
  clearPath(points: readonly (readonly [number, number])[], width: number, left = 0): void {
    const g = this.g!;
    g.save();
    this.wear(left);
    g.strokeStyle = g.fillStyle;
    g.lineWidth = width * this.perMetre;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, z], i) => (i ? g.lineTo(this.px(x), this.px(z)) : g.moveTo(this.px(x), this.px(z))));
    g.stroke();
    g.restore();
  }

  /** no grass (or worn to `left` of it) inside the polygon through `points` (x, z) */
  clearPolygon(points: readonly (readonly [number, number])[], left = 0): void {
    const g = this.g!;
    g.save();
    this.wear(left);
    g.beginPath();
    points.forEach(([x, z], i) => (i ? g.lineTo(this.px(x), this.px(z)) : g.moveTo(this.px(x), this.px(z))));
    g.closePath();
    g.fill();
    g.restore();
  }

  /** what's painted next takes away grass, leaving `left` of it */
  private wear(left: number): void {
    const g = this.g!;
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = `rgba(0,0,0,${1 - left})`;
  }

  /** Extract raw unblurred alpha channel + blurred RGBA bytes (+ optional precomputed `grassCells`) for worker transfer. */
  exportPrebuilt(blur = 0.25, precomputeCells: readonly (readonly [number, number])[] = []): PrebuiltMask {
    const rawData = this.g!.getImageData(0, 0, this.size, this.size).data;
    const count = this.size * this.size;
    const rawAlpha = new Uint8Array(count);
    for (let i = 0; i < count; i++) rawAlpha[i] = rawData[i * 4 + 3];
    const soft = canvasOf(this.size), g = readCtx2d(soft);
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.size, this.size);
    g.filter = `blur(${(blur * this.perMetre).toFixed(2)}px)`;
    g.drawImage(this.canvas, 0, 0);
    const blurredRGBA = new Uint8Array(g.getImageData(0, 0, this.size, this.size).data.buffer);
    let cells: Record<string, GrassCellGrid> | undefined;
    if (precomputeCells.length) {
      cells = {};
      for (const [cell, margin] of precomputeCells) {
        cells[`${cell}:${margin}`] = this.computeGrassCells(cell, margin, rawAlpha);
      }
    }
    return { half: this.half, size: this.size, rawAlpha, blurredRGBA, cells };
  }

  /** Where any grass grows, in cells of `cell` m over the mask's square (row by row from its -x, -z corner), each
   *  cell grown by `margin` m round it. */
  grassCells(cell: number, margin: number): GrassCellGrid {
    const key = `${cell}:${margin}`;
    const cached = this.cellCache.get(key);
    if (cached) return cached;
    const grid = this.computeGrassCells(cell, margin, this.prebuiltRawAlpha);
    if (this.prebuiltRawAlpha) this.cellCache.set(key, grid);
    return grid;
  }

  private computeGrassCells(cell: number, margin: number, rawAlpha: Uint8Array | null): GrassCellGrid {
    const n = Math.ceil((this.half * 2) / cell);
    const bare = new Uint8Array(n * n);
    const invStep = 1 / (this.perMetre * cell);
    const size = this.size;
    if (rawAlpha) {
      for (let py = 0; py < size; py++) {
        const cz = Math.min(n - 1, Math.floor(py * invStep));
        const rOff = py * size, bOff = cz * n;
        for (let px = 0; px < size; px++) {
          if (rawAlpha[rOff + px] < GRASS_SEEN) continue;
          const cx = Math.min(n - 1, Math.floor(px * invStep));
          bare[bOff + cx] = 1;
        }
      }
    } else {
      const pixels = this.g!.getImageData(0, 0, size, size).data;
      for (let py = 0; py < size; py++) {
        const cz = Math.min(n - 1, Math.floor(py * invStep));
        const rOff = py * size, bOff = cz * n;
        for (let px = 0; px < size; px++) {
          if (pixels[(rOff + px) * 4 + 3] < GRASS_SEEN) continue;
          const cx = Math.min(n - 1, Math.floor(px * invStep));
          bare[bOff + cx] = 1;
        }
      }
    }
    // Separable square dilation (horizontal pass then vertical pass): exact match to [-reach..reach]^2 in O(n^2 * reach).
    const reach = Math.ceil(margin / cell);
    const horiz = new Uint8Array(n * n);
    for (let cz = 0; cz < n; cz++) {
      const row = cz * n;
      for (let cx = 0; cx < n; cx++) {
        if (!bare[row + cx]) continue;
        const x0 = cx > reach ? cx - reach : 0;
        const x1 = cx + reach < n ? cx + reach : n - 1;
        for (let x = x0; x <= x1; x++) horiz[row + x] = 1;
      }
    }
    const has = new Uint8Array(n * n);
    for (let cz = 0; cz < n; cz++) {
      const z0 = cz > reach ? cz - reach : 0;
      const z1 = cz + reach < n ? cz + reach : n - 1;
      const srcRow = cz * n;
      for (let cx = 0; cx < n; cx++) {
        if (!horiz[srcRow + cx]) continue;
        for (let z = z0; z <= z1; z++) has[z * n + cx] = 1;
      }
    }
    return { has, n, cell };
  }

  /** The mask as a texture, its edges softened (`blur` m): read by the grass and by the ground under it. */
  texture(blur = 0.25): Texture {
    if (this.prebuiltBlurred) {
      const t = new DataTexture(this.prebuiltBlurred, this.size, this.size, RGBAFormat);
      t.colorSpace = NoColorSpace;
      t.flipY = false;
      t.wrapS = t.wrapT = ClampToEdgeWrapping;
      t.minFilter = LinearFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      return t;
    }
    // Both bakeSwardMap and maskWithSolids read the blurred pixels back during boot.
    const soft = canvasOf(this.size), g = readCtx2d(soft);
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.size, this.size);
    g.filter = `blur(${(blur * this.perMetre).toFixed(2)}px)`;
    g.drawImage(this.canvas, 0, 0);
    const t = new CanvasTexture(soft);
    t.colorSpace = NoColorSpace;
    // (its rows top to bottom as z goes: flipped, as three flips a canvas, the yard read the terrace's clearing)
    t.flipY = false;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.minFilter = LinearFilter;
    t.generateMipmaps = false;
    return t;
  }
}
