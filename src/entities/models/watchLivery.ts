// The watch's uniform, put on the ranger's model once it's dressed (game/watchtowers.ts, the guide's portraits): a red
// tabard with the village's insignia (watchCrest.ts) over a pale quilted coat, a red and linen skirt, and a steel
// kettle helm, in place of the leather mantle and the felt hat a player's ranger wears. From review: "Archers on towers
// need to wear special uniform with village insignia, visibly different from player".
import {
  Attribute, Color, Geometry, LitMaterial, Mesh, Node, noteChanged, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { hammered, pbrMaterialMaps, wool } from '../../core/textures';
import type { Model } from '../../types';
import { Sculpt } from './shapes';
import { ARMHOLE, onTunic } from './tunic';
import { mantleLeather, needlework } from './trailcoat';
import { WATCH, watchCloth } from './watchCrest';

/** the tabard's foot and neck on the chest joint (m), how far off the coat it lies, and the gap it leaves round an arm (rad) */
const TABARD = { foot: -0.075, neck: 0.284, lift: 0.0065, gap: 0.07, side: 1.22 };
/** its grid, across a side and up it */
const ACROSS = 16, UP = 24;

/** how far round to a side the tabard reaches at height `y` (rad): over the shoulder whole, cut away round the arm */
function reachAt(y: number): number {
  const high = (y - ARMHOLE.y) / ARMHOLE.B;
  if (high >= 1) return Math.PI / 2;
  if (high <= -1) return TABARD.side;
  return Math.min(high < 0 ? TABARD.side : Math.PI / 2, Math.PI / 2 - ARMHOLE.A * Math.sqrt(1 - high * high) - TABARD.gap);
}

/** The coat's own swell under the belt (`rangerSteps`: its lower rows), which the tabard lies over. */
function swell(p: Vec3): Vec3 {
  const t = Math.min(1, Math.max(0, (p.y + 0.103) / 0.126)), out = 1 - t * t * (3 - 2 * t);
  p.x *= 1 + 0.2 * out;
  p.z *= 1 + 0.175 * out;
  return p;
}

/** The tabard's front or back, laid on the coat's own surface, its cloth's picture square to the eye. */
function tabardSide(back: boolean): Geometry {
  const at: number[] = [], uv: number[] = [], index: number[] = [], p = new Vec3();
  for (let row = 0; row <= UP; row++) {
    const y = TABARD.foot + (TABARD.neck - TABARD.foot) * row / UP, reach = reachAt(y);
    for (let k = 0; k <= ACROSS; k++) {
      const a = (k / ACROSS * 2 - 1) * reach;
      swell(onTunic(back ? a + Math.PI : a, y, TABARD.lift, p));
      at.push(p.x, p.y, p.z);
      uv.push(0.5 + (back ? -p.x : p.x) / 0.36, (y - TABARD.foot) / (TABARD.neck - TABARD.foot));
      if (row < UP && k < ACROSS) {
        const one = row * (ACROSS + 1) + k, over = one + ACROSS + 1;
        index.push(one, one + 1, over, one + 1, over + 1, over);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(new Float32Array(at), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  g.setIndex(new Attribute(new Uint16Array(index), 1));
  g.computeVertexNormals();
  return g;
}

/** The kettle helm's outline from its inside rim out round the brim and up to the crown's top: its radius (the skull's
 *  as 1) and its height (m). */
const KETTLE: readonly [number, number][] = [
  [0.99, -0.004], [1.3, -0.022], [1.56, -0.045], [1.6, -0.04], [1.57, -0.034], [1.3, -0.008], [1.06, 0.012], [1.045, 0.03],
  [1.02, 0.062], [0.94, 0.094], [0.76, 0.122], [0.48, 0.14], [0.2, 0.148], [0.001, 0.15],
];

function kettleHelm(cap: Node, steel: LitMaterial, cloth: LitMaterial, brass: LitMaterial): void {
  // (fitted where the hat's band was: his own head's measure)
  const band = cap.children[0] as Mesh;
  band.geometry.computeBoundingBox();
  const { min, max } = band.geometry.boundingBox!;
  const wide = (max.x - min.x) / 2 + 0.003, deep = (max.z - min.z) / 2 + 0.003;
  for (const child of [...cap.children]) cap.remove(child);
  const helm = new Node(), parts = new Sculpt();
  helm.name = 'kettle helm';
  helm.position.set((min.x + max.x) / 2, min.y, (min.z + max.z) / 2);
  helm.scale.set(1, 1, deep / wide);
  cap.add(helm);
  parts.add(shapes.lathe(KETTLE.map(([r, y]) => new Vec2(r * wide, y)), 30), steel, helm);
  // a wreath of the watch's red round the crown's foot, its rivets under it
  parts.add(shapes.torus(wide * 1.055, 0.0095, 7, 30).rotateX(Math.PI / 2), cloth, helm, [0, 0.028, 0]);
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    parts.add(shapes.sphere(0.0055, 6, 4), brass, helm, [Math.sin(a) * wide * 1.2, 0.0015, Math.cos(a) * wide * 1.2]);
  }
  for (const mesh of parts.build()) mesh.castShadow = false;
}

/** `model` (the ranger's, dressed: his gear set and his colour) in the watch's uniform. It stays on: no gear is set after. */
export function wearLivery(model: Model): void {
  const { root, joints } = model;
  const relief = pbrMaterialMaps(wool(), 1);
  const cloth = new LitMaterial({ ...relief, map: watchCloth('tabard'), roughness: 1 });
  const red = new LitMaterial({ ...relief, color: new Color(WATCH.madder), roughness: 1 });
  const steel = new LitMaterial({ ...pbrMaterialMaps(hammered(), 1, 1), color: 0xd3d8dd, metalness: 0.3 });
  const brass = new LitMaterial({ color: 0xc89a4c, metalness: 0.7, roughness: 0.5 });
  const mantle = mantleLeather(), off: Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    for (const material of [node.material].flat()) {
      if (!(material instanceof LitMaterial)) continue;
      if (material.map === mantle) off.push(node);
      const cut = material.map === needlework('body') ? 'quilt' : material.map === needlework('tails') ? 'skirt' : null;
      if (!cut) continue;
      material.map = watchCloth(cut);
      material.color.set(0xffffff);
      noteChanged(material);
    }
  });
  for (const mesh of off) mesh.removeFromParent();
  for (const back of [false, true]) {
    const side = new Mesh(tabardSide(back), cloth);
    side.name = 'watch tabard';
    side.castShadow = false;
    side.receiveShadow = true;
    joints!.chest.add(side);
  }
  const cap = root.getObjectByName('cap');
  if (cap) kettleHelm(cap, steel, red, brass);
}
