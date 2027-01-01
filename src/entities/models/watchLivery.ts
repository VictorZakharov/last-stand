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
import type { TowerId } from '../../data/watchtowers';
import { Sculpt, taperTube } from './shapes';
import { ARMHOLE, onTunic } from './tunic';
import { headOn } from './head';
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
  [1.02, 0.062], [0.94, 0.094], [0.76, 0.122], [0.48, 0.14], [0.2, 0.148], [0, 0.15],
];

function kettleHelm(cap: Node, steel: LitMaterial, cloth: LitMaterial, brass: LitMaterial, post: TowerId): void {
  // (fitted where the hat's band was: his own head's measure)
  const band = cap.children[0] as Mesh;
  band.geometry.computeBoundingBox();
  const { min, max } = band.geometry.boundingBox!;
  const wide = (max.x - min.x) / 2 + 0.003, deep = (max.z - min.z) / 2 + 0.003;
  for (const child of [...cap.children]) cap.remove(child);
  const helm = new Node(), parts = new Sculpt();
  helm.name = 'kettle helm';
  // The steel brim drops below the old felt band. Seat it higher on the
  // forehead and tip it back so the guard can see past it at eye level.
  helm.position.set((min.x + max.x) / 2, min.y + 0.018, (min.z + max.z) / 2);
  helm.rotation.x = -0.15;
  helm.scale.set(1, 1, deep / wide);
  cap.add(helm);
  const flare = { northWatch: 0.54, eastWatch: 0.42, southWatch: 0.62, westWatch: 0.33 }[post];
  const brim = (r: number) => wide * Math.min(r, 1.06 + (r - 1.06) * flare);
  parts.add(shapes.lathe(KETTLE.map(([r, y]) => new Vec2(brim(r), y)), 30), steel, helm);
  // A padded liner returns under the brim and meets the skull. From
  // below the rim, the far side of the steel shell faces away.
  const lining = [[0, 0.135], [0.43, 0.128], [0.82, 0.086], [0.94, 0.031],
    [0.945, 0.006], [0.9, -0.001], [0.5, 0.009], [0.73, -0.006], [0.92, -0.009], [0.99, -0.004]];
  parts.add(shapes.lathe(lining.map(([r, y]) => new Vec2(r * wide, y)), 30), cloth, helm);
  // a wreath of the watch's red round the crown's foot, its rivets under it
  parts.add(shapes.torus(wide * 1.055, 0.0095, 7, 30).rotateX(Math.PI / 2), cloth, helm, [0, 0.028, 0]);
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    parts.add(shapes.sphere(0.0055, 6, 4), brass, helm, [Math.sin(a) * brim(1.2), 0.0015, Math.cos(a) * brim(1.2)]);
  }
  const high = post === 'southWatch', low = post === 'westWatch';
  const shade = post === 'eastWatch' ? 0x284466 : high ? 0x822223 : low ? 0x426038 : 0xd8aa56;
  const braid = new LitMaterial({ color: shade, ...pbrMaterialMaps(wool(), 1), roughness: 0.83 });
  const rim = shapes.torus(brim(1.591), 0.003, 6, 40).rotateX(Math.PI / 2);
  parts.add(rim, brass, helm, [0, -0.038, 0]);
  parts.add(shapes.torus(1.048 * wide, 0.0045, 6, 32).rotateX(Math.PI / 2), brass, helm, [0, 0.041, 0]);
  // Rolled strips meet at the crown boss. The brim and strips follow the same profile.
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * k / 3;
    const points = KETTLE.slice(7).map(([r, y]) => new Vec3(r * wide * Math.sin(a), y, r * wide * Math.cos(a)));
    parts.add(taperTube(points, () => 0.0031, 10, 5), brass, helm);
  }
  parts.add(shapes.sphere(1, 12, 7).scale(0.024, 0.011, 0.024), brass, helm, [0, 0.151, 0]);
  const count = high ? 3 : low ? 1 : 2;
  for (let i = 0; i < count; i++) {
    const points = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8, height = high ? 0.174 : low ? 0.116 : 0.147;
      return new Vec3(-wide - (0.041 + 0.026 * i) * t, 0.036 + (height - i * 0.027) * t + 0.022 * Math.sin(Math.PI * t),
        0.012 - (0.084 + 0.056 * i) * t * t);
    });
    const vane = taperTube(points, t => 0.001 + 0.016 * Math.sin(Math.PI * t), 16, 6);
    parts.add(vane, i === 1 ? cloth : braid, helm);
    parts.add(taperTube(points.map(v => v.clone().add(new Vec3(-0.009, 0, 0.008))), t => 0.002 * (1 - t), 12, 4), brass, helm);
  }
  parts.add(shapes.sphere(0.018, 12, 8), brass, helm, [-wide * 1.066, 0.034, 0.014]);
  for (const mesh of parts.build()) mesh.castShadow = false;
}

/** `model` (the ranger's, dressed: his gear set and his colour) in the watch's uniform. It stays on: no gear is set after. */
export function wearLivery(model: Model, post: TowerId): void {
  const { root, joints } = model;
  // The tabard, pauldrons and coat replace parts of the ranger rig. Grow only the face on this uniform.
  const place = joints && headOn(joints.head);
  if (place) place.body = undefined;
  const relief = pbrMaterialMaps(wool(), 1);
  const dye = { eastWatch: 0x81b5ff, northWatch: 0xffd187, southWatch: 0xffebe1, westWatch: 0x80da93 }[post];
  const cloth = new LitMaterial({ ...relief, color: dye, map: watchCloth('tabard'), roughness: 1 });
  const red = new LitMaterial({ ...relief, color: new Color(WATCH.madder).multiply(new Color(dye)), roughness: 1 });
  const steel = new LitMaterial({ ...pbrMaterialMaps(hammered(), 1, 1), color: 0xd3d8dd, metalness: 0.3 });
  const brass = new LitMaterial({ color: 0xc89a4c, metalness: 0.7, roughness: 0.5 });
  const mantle = mantleLeather.finish(), off: Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    for (const material of [node.material].flat()) {
      if (!(material instanceof LitMaterial)) continue;
      if (material.map === mantle) off.push(node);
      const cut = material.map === needlework('body') ? 'quilt' : material.map === needlework('tails') ? 'skirt' : null;
      if (!cut) continue;
      material.map = watchCloth(cut);
      material.color.set(cut === 'quilt' ? 0xffffff : dye);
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
  if (cap) kettleHelm(cap, steel, red, brass, post);
  const piece = new Sculpt();
  const scarf = new LitMaterial({ ...relief, color: {
    northWatch: 0x9e5a1e, eastWatch: 0x203e5a, southWatch: 0x6e1b1b, westWatch: 0x355240,
  }[post] });
  for (let row = 0; row < 3; row++) {
    const r = 0.113 + row * 0.015;
    piece.add(shapes.torus(r, 0.022, 8, 30).rotateX(Math.PI / 2).scale(1.16, 1, 0.89).rotateX(0.14 + row * 0.058),
      scarf, joints!.chest, [0, 0.289 - 0.016 * row, 0]);
  }
  piece.add(shapes.torus(0.027, 0.005, 6, 18).rotateY(-0.72), brass, joints!.chest, [-0.107, 0.235, 0.104]);
  for (const s of [-1, 1]) {
    const arm = s > 0 ? joints!.shoulderL : joints!.shoulderR;
    // A fitted shoulder guard. The plates overlap on the outside and
    // climb at the armpit to clear the arm as it turns toward the bow.
    const breadth = post === 'westWatch' ? 0.93 : post === 'eastWatch' ? 1.04 : 1;
    for (let i = 0; i < 2; i++) {
      const y = -0.098 + i * 0.046, r = (0.085 + i * 0.007) * breadth;
      const plate = shapes.lathe([new Vec2(r, 0), new Vec2(r + 0.003, 0.009),
        new Vec2(r + 0.003, 0.038), new Vec2(r, 0.054),
        ...(i ? [new Vec2(r * 0.86, 0.071), new Vec2(r * 0.55, 0.082), new Vec2(0, 0.086)] : [])], 24);
      const hem = shapes.torus(r, 0.003, 6, 24).rotateX(Math.PI / 2);
      for (const shape of [plate, hem]) {
        const p = shape.attributes.position;
        for (let v = 0; v < p.count; v++) {
          const x = p.getX(v), rise = p.getY(v);
          p.setXYZ(v, x - s * Math.max(0, rise - 0.026) * 0.56,
            y + rise - s * x * 0.29, p.getZ(v) * 1.13);
        }
        shape.computeVertexNormals();
      }
      piece.add(plate, i ? scarf : steel, arm);
      piece.add(hem, brass, arm);
      for (const a of [-0.93, 0, 0.93]) piece.add(shapes.sphere(0.005, 7, 5), brass, arm,
        [s * (r + 0.003) * Math.cos(a), y + 0.018 - r * Math.cos(a) * 0.29, (r + 0.003) * 1.13 * Math.sin(a)]);
    }
  }
  for (const mesh of piece.build()) mesh.castShadow = false;
}
