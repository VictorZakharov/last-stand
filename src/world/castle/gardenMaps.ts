import { readCtx2d } from '../../core/textures';
// Canvas painting stays on the page. The scenery worker only needs geometry and material slots.
import { seeThrough } from '../../core/seeThrough';
import { CanvasTexture, DoubleSide, LitMaterial, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { leafClusterTexture } from '../foliage';
import { CLIPPED } from './hedgePaint';
import { fillHedge } from './surfaceMaps';
import { turfMat } from './turf';

/** Leaves in layers, dark between them, tiling: their colour, and the way each one's face is turned. */
export function clippedMaps(): { map: CanvasTexture; normalMap: CanvasTexture } {
  const { side } = CLIPPED;
  const [colour, relief] = [0, 1].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    return canvas;
  });
  const g = readCtx2d(colour), n = readCtx2d(relief);
  fillHedge(g, n);
  const map = new CanvasTexture(colour), normalMap = new CanvasTexture(relief);
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = RepeatWrapping;
    one.anisotropy = 8;
  }
  map.colorSpace = SRGBColorSpace;
  return { map, normalMap };
}

/** how many flowers a cluster of blossom has */
const BLOOMS = 30;
/** A cluster of open blossom, cut out, for a tree in flower. */
function blossomMap(): CanvasTexture {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = readCtx2d(canvas);
  const rng = mulberry(5);
  // (few enough that the sky shows between them, the under ones in the upper ones' shade: packed to a solid patch, each
  // card read as a scrap of paper)
  for (let k = 0; k < BLOOMS; k++) {
    const way = k * 2.39996 + rng() * 0.5, out = Math.sqrt((k + 0.5) / BLOOMS) * side * 0.4, r = side * (0.058 + rng() * 0.02);
    const x = side / 2 + Math.cos(way) * out, y = side / 2 + Math.sin(way) * out;
    const light = 0.62 + 0.38 * rng();
    g.fillStyle = `rgb(${Math.round(255 * light)},${Math.round(250 * light)},${Math.round(250 * light)})`;
    for (let p = 0; p < 5; p++) {
      const turn = (TAU * p) / 5 + k;
      g.beginPath();
      g.ellipse(x + Math.cos(turn) * r * 0.8, y + Math.sin(turn) * r * 0.8, r * 0.75, r * 0.55, turn, 0, TAU);
      g.fill();
    }
    g.fillStyle = `rgb(${Math.round(225 * light)},${Math.round(120 * light)},${Math.round(130 * light)})`;
    g.beginPath();
    g.arc(x, y, r * 0.3, 0, TAU);
    g.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** The garden's own materials. */
export function greenMats() {
  return {
    hedge: seeThrough(new LitMaterial({ ...clippedMaps(), color: 0xa9bf8c, roughness: 0.9, vertexColors: true }), 'prop'),
    tuft: seeThrough(new LitMaterial({ map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    /** the tufts again, in white: a blossom tree's crown takes its own colour */
    blossom: seeThrough(new LitMaterial({ map: blossomMap(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    /** the short grass, for `turf` */
    turf: turfMat(),
    petal: seeThrough(new LitMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.75 }), 'prop'),
    /** blooms.ts's flowers, coloured corner by corner */
    bloom: seeThrough(new LitMaterial({ color: 0xffffff, vertexColors: true, side: DoubleSide, roughness: 0.8 }), 'prop'),
  };
}
export type GreenMats = ReturnType<typeof greenMats>;
