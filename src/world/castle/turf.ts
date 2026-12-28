import { readCtx2d } from '../../core/textures';
// The short grass of the ward and the garden's lawn: sheets of blades standing out of the ground, thick where it's green and
// thinning to nothing where it's trodden, so turf ends in blades and not in a painted edge.
import { seeThrough } from '../../core/seeThrough';
import {
  type Geometry, CanvasTexture, LitMaterial, RepeatWrapping, SRGBColorSpace, type Node,
} from '../../engine/api/index.ts';
import { mulberry } from '../../util';
import { asGrass } from '../props';
import { walkedPast } from '../solids';
import { turfCells, type Sward } from './turfCells';
import { put } from './wallwork';

/** the picture of blades: its size (px) and how many stand in it */
const STRIP = { wide: 512, high: 96, blades: 172 };

/** A row of blades, cut out, paler to their tips. */
function bladesMap(): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [STRIP.wide, STRIP.high];
  const g = readCtx2d(canvas);
  const rng = mulberry(77);
  for (let k = 0; k < STRIP.blades; k++) {
    const x = ((k + rng()) / STRIP.blades) * STRIP.wide, high = STRIP.high * (0.4 + 0.48 * rng() ** 1.4);
    const lean = (rng() - 0.5) * 26, half = 2.6 + rng() * 1.8;
    const light = 0.62 + 0.38 * rng(), dry = rng() < 0.05 ? 0.7 : 0;
    // (each rooted at a height of its own: all on one line, a sheet leaning at the turf's edge ended in a cut bar)
    const foot = STRIP.high * (1 - 0.2 * rng());
    const shade = g.createLinearGradient(0, STRIP.high, 0, STRIP.high - high);
    const ink = (by: number): string => `rgb(${[170 + dry * 60, 208, 112].map((part) => Math.round(part * light * by)).join(',')})`;
    shade.addColorStop(0, ink(0.5));
    shade.addColorStop(0.45, ink(0.86));
    shade.addColorStop(1, ink(1.16));
    g.fillStyle = shade;
    for (const off of [-STRIP.wide, 0, STRIP.wide]) {
      g.beginPath();
      g.moveTo(x + off - lean * 0.12, foot);
      g.quadraticCurveTo(x + off - half * 1.2 + lean * 0.2, STRIP.high - high * 0.5, x + off + lean, STRIP.high - high);
      g.quadraticCurveTo(x + off + half * 1.2 + lean * 0.2, STRIP.high - high * 0.5, x + off - lean * 0.12, foot);
      g.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** What short grass is drawn in. One side only: a sheet is laid from both, each lit from above. */
export const turfMat = (): LitMaterial => seeThrough(new LitMaterial({ map: bladesMap(), alphaTest: 0.42, roughness: 0.9, vertexColors: true }), 'prop');

export function* turf(parent: Node, material: LitMaterial, box: readonly [number, number, number, number], sward: Sward, seed: number): Generator<void> {
  plantTurf(parent, material, yield* turfCells(box, sward, seed));
}

export function plantTurf(parent: Node, material: LitMaterial, cells: readonly Geometry[]): void {
  for (const made of cells) {
    const mesh = put(parent, made, material, 0, 0, 0);
    mesh.name = 'turf';
    mesh.castShadow = false;
    walkedPast(mesh);
    mesh.userData.trodden = true;
    asGrass(mesh);
  }
}
