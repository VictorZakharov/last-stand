// Makes the trees a ray meets foes' bodies by, off the page (hullsAside.ts asks, hullTree.ts makes).
import { hullTreeOf } from './hullTree.ts';
import type { HullAsked, HullMade } from './hullsAside.ts';
import type { Geometry } from '../../engine/api/index.ts';

/** Numbers read as a geometry's attribute is. */
class Numbers {
  constructor(private readonly array: ArrayLike<number>, private readonly size: number) {}
  get count(): number { return this.array.length / this.size; }
  getX(i: number): number { return this.array[i * this.size]; }
  getY(i: number): number { return this.array[i * this.size + 1]; }
  getZ(i: number): number { return this.array[i * this.size + 2]; }
  getComponent(i: number, k: number): number { return this.array[i * this.size + k]; }
}

const numbers = (array: ArrayLike<number> | null, size: number): Numbers | undefined =>
  (array ? new Numbers(array, size) : undefined);

self.onmessage = ({ data }: MessageEvent<HullAsked>) => {
  const geometries = data.geometries.map(({ position, skinIndex, skinWeight, index }) => ({
    index: numbers(index, 1) ?? null,
    attributes: {
      position: numbers(position, 3), skinIndex: numbers(skinIndex, 4), skinWeight: numbers(skinWeight, 4),
    },
  }) as unknown as Geometry);
  const made: HullMade = { id: data.id, tree: hullTreeOf(...geometries) };
  self.postMessage(made);
};
