// The light the attic's round window lets in once its shutters are back: a soft shaft slanting down to the boards with
// the dust turning in it (the forest's own light, forestNodes.ts), and the pool where it lands. `open` (0 to 1) is how
// far the shutters are.
import { Color, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSE, ROUND_WINDOW } from '../data/houses/attic';
import { shaftsMaterial } from './forestNodes';

/** where on the boards its middle lands (x, z in the attic's frame), and how strong it is wide open */
export const SHAFT_LANDS = { x: -0.35, z: -0.4 };
const SUN = new Color(0.62, 0.5, 0.32), MOON = new Color(0.3, 0.35, 0.45);

export interface AtticShaft { group: Node; open(k: number, night: number): void; update(t: number): void }

export function atticShaft(): AtticShaft {
  const time = { value: 0 }, color = new Color(0, 0, 0);
  const from = new Vec3(0, ROUND_WINDOW.y, HOUSE.half[1] - 0.12), to = new Vec3(SHAFT_LANDS.x, 0, SHAFT_LANDS.z);
  const way = from.clone().sub(to), long = way.length();
  const cone = shapes.cylinder(ROUND_WINDOW.r * 0.94, ROUND_WINDOW.r * 1.2, long, 28, 1, true).translate(0, long / 2, 0);
  const shaft = new Mesh(cone, shaftsMaterial(time, color));
  shaft.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
  shaft.position.copy(to);
  shaft.renderOrder = 5;
  shaft.name = 'attic light';
  const group = new Node();
  group.add(shaft);
  return {
    group,
    // (black, it adds nothing: kept in the scene, so opening the shutters asks for no new pipeline)
    open: (k, night) => { color.copy(SUN).lerp(MOON, night).multiplyScalar(k); },
    update: (t) => { time.value = t; },
  };
}
