// A scored honey biscuit. The breaks in the cake, the jaw and the two
// crunches use the same clock, including when a guest arrives between bites.
import { LitMaterial, Node, mergeGeometries } from '../engine/api/index.ts';
import { cylinder, roundedBox } from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';

export const FIRST_BITE = 2.32, LAST_BITE = 5.31;
export const CAKE_HALF = 0.018;
export const CAKE_X = 0.033, CAKE_Y = -0.1, CAKE_Z = -0.052;

/** Place the near half between index and thumb. The honey sits inside a toasted rim. */
export function honeyCake(palm: Node) {
  const root = new Node();
  root.visible = false;
  root.position.set(CAKE_X, CAKE_Y, CAKE_Z);
  palm.add(root);
  const crust = new LitMaterial({ color: 0xad5720, roughness: 0.91 });
  const crumb = new LitMaterial({ color: 0xf4b65a, roughness: 0.96 });
  const honey = new LitMaterial({ color: 0xd17512, roughness: 0.32 });
  const pieces = [0, 1].map(i => {
    const toasted = [roundedBox(0.036, 0.014, 0.043, 3, 0.0045)];
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * k / 3;
      toasted.push(cylinder(0.0016, 0.0014, 0.0012, 6).toNonIndexed()
        .translate(Math.sin(a) * 0.012, -0.008, Math.cos(a) * 0.014));
    }
    const piece = part(mergeGeometries(toasted), crust, root, i * 0.036, 0, 0);
    part(roundedBox(0.032, 0.004, 0.039, 2, 0.0019), crumb, piece, 0, -0.0058, 0);
    part(cylinder(0.009, 0.008, 0.002, 6), honey, piece, 0, -0.008, 0);
    return piece;
  });
  const fracture = part(roundedBox(0.003, 0.011, 0.034, 2, 0.001), crumb, pieces[0], CAKE_HALF - 0.001, 0, 0);
  return { root, outer: pieces[1], fracture };
}
