import { mergeGeometries, Node, type Material } from '../engine/api/index.ts';
import { box, roundedBox } from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';

/** Three soft folds, turned hems and a double stripe woven into the edge. */
export function dishcloth(root: Node, linen: Material, trim: Material) {
  const cloth = new Node();
  root.add(cloth);
  const folds = [-1, 0, 1].map(i =>
    roundedBox(0.15 - Math.abs(i) * 0.003, 0.014, 0.124, 2, 0.006)
      .rotateY(i * 0.034).translate(-0.0015 * i, 0.0125 * i, i * 0.002));
  const stripes = [];
  for (const side of [-1, 1]) {
    for (const x of [0.051, 0.058]) {
      stripes.push(box(x === 0.058 ? 0.004 : 0.002, 0.001, 0.111).translate(side * x, 0.01925, 0.002));
    }
    for (let k = -5; k <= 5; k++) {
      folds.push(roundedBox(0.007, 0.002, 0.009, 1, 0.0009)
        .rotateX(-side * 0.19).translate(k * 0.011, 0.012, side * 0.064 + 0.002));
    }
  }
  part(mergeGeometries(folds), linen, cloth);
  part(mergeGeometries(stripes), trim, cloth);
  return cloth;
}
