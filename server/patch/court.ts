// The Crypt and Thornwood share a handful of extruded outlines. The room only
// needs their triangles, in the same order for the prop tops and arrow rays.
import { floats, Geometry } from '../../src/engine/api/index.ts';
import type * as Crypt from '../../src/world/crypt';

export interface Court {
  stone: string;
  plates: string[];
  banners: Record<string, [number, string, number[]]>;
  roof: number[];
  hulls: Record<string, number[]>;
}

declare const __COURT__: Court;
const court = __COURT__;

function solid(vertices: string | number[]): Geometry {
  const g = new Geometry();
  const points = typeof vertices === 'string'
    ? new Float32Array(Uint8Array.from(atob(vertices), c => c.charCodeAt(0)).buffer)
    : vertices;
  g.setAttribute('position', floats(points, 3));
  return g;
}

export const buildHeadstoneGeo: typeof Crypt.buildHeadstoneGeo = () => solid(court.stone);

// Only the Thornwood's fixed thicket calls this. Reuse the generated points,
// in exactly the order the page uses for the planes, outlines and top grids.
export const convexHull: typeof import('../../src/engine/api/index.ts').convexHull = points => {
  const key = points[0].toArray().join();
  const indices = court.hulls[key];
  if (!indices) throw Error('Unmeasured collision hull');
  const vertices = new Float32Array(indices.length * 3);
  indices.forEach((index, i) => points[index].toArray(vertices, i * 3));
  return new Geometry().setAttribute('position', floats(vertices, 3));
};

export function sigilPlates(tree: boolean) {
  return { back: solid(court.plates[+tree]), field: solid(court.plates[2]) };
}

export function bannerGeo(rng: () => number): Geometry {
  // The first roll identifies this banner in the fixed Crypt layout. Consume
  // the remaining draws in place so the rest of the wall keeps its seed.
  const [draws, points, index] = court.banners[rng()];
  for (let i = 1; i < draws; i++) rng();
  return solid(points).setIndex(index);
}

export const gable: typeof Crypt.gable = (width, height, length) => {
  // The unit prism runs from -1 to 1. Extrusion rounds the far end to
  // Float32 before centring it, separately from the final translation.
  const half = length / 2;
  const g = solid(court.roof.map((n, i) => i % 3 === 0 ? n * width / 2
    : i % 3 === 1 ? n * height : n < 0 ? -half : Math.fround(length) - half));
  // Tombs merge their roof with their other parts before registering a wall.
  const count = g.attributes.position.count;
  g.setAttribute('normal', floats(count * 3, 3));
  g.setAttribute('uv', floats(count * 2, 2));
  return g;
};
