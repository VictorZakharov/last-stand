// Odo's hat: a broad teal felt with a pleated silk band, a braid, a turquoise pin and two swept plumes, seated round his
// head (merchant.ts), and which of his hair it holds.
import {
  CatmullRom3, Geometry, Mat4, Material, Mesh, mergeGeometries, type Node, Quat, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { toGroup } from './head';
import { cord, rowsSurface } from './merchant';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** The middle of its band as it's shaped below (mm, the face's frame), and the rounds its brim goes between there. */
const BASE = 186, CZ = -14, INNER = 89, EDGE = 190;
/** Where it sits: how large it is of what's shaped (across and along, and up), how far it tips back (rad) and where the
 *  middle of its band goes (mm). Left as shaped, it perched 63 mm over his eyes on the top 4 cm of his head, with air all
 *  round it (from play: "hat is floating"). Now its brim's inner edge goes round his brow and the back of his skull;
 *  `lab folkheads` reads how close. */
const SEATED = { wide: 0.89, high: 0.96, back: 0.12, y: 150, z: 1.7 };
const SEAT = new Mat4().compose(
  V(0, SEATED.y, SEATED.z), new Quat().setFromAxisAngle(V(1, 0, 0), -SEATED.back), V(SEATED.wide, SEATED.high, SEATED.wide),
).multiply(new Mat4().makeTranslation(0, -BASE, -CZ));
/** no point of the brim within `NEAR_HEAD` of its middle is lower or higher over the band than these (mm) */
const NEAR_HEAD = 135, LOWEST = -12, HIGHEST = 12;

/** A geometry made in the face's frame (mm) moved into his head's place's (m). */
function inHead(g: Geometry): Geometry {
  const p = g.attributes.position, v = new Vec3();
  for (let i = 0; i < p.count; i++) {
    toGroup(p.getX(i), p.getY(i), p.getZ(i), v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** The brim `a` round from the front and `r` out, as shaped: its front lifts clear of his eyes and its left edge curls up
 *  to frame the stone. */
function brimAt(a: number, r: number): Vec3 {
  const t = clamp((r - INNER) / (EDGE - INNER), 0, 1), side = Math.sin(a), front = Math.cos(a);
  const curl = (4 + 64 * Math.max(0, side) ** 3 - 8 * front) * t ** 3;
  return V(r * side, BASE - 2 - 10 * Math.sin(t * Math.PI) + curl, CZ + 1.08 * r * front);
}

/** Whether his hat on `place` (person/headSpot.ts) holds a point (m, his head's joint's frame): inside its crown, or over
 *  its brim, where hair would come through the felt. */
export function hatHolds(place: Node): (point: Vec3) => boolean {
  place.updateMatrix();
  const shaped = toGroup(0, 0, 0), along = toGroup(1, 0, 0).x - shaped.x;
  const into = place.matrix.clone()
    .multiply(new Mat4().makeTranslation(shaped.x, shaped.y, shaped.z))
    .multiply(new Mat4().makeScale(along, along, along)).multiply(SEAT).invert();
  const at = new Vec3();
  return (point) => {
    at.copy(point).applyMatrix4(into);
    // (most of his hair is well under it: only what's by the brim asks where that is)
    if (at.y < BASE + LOWEST) return false;
    if (at.y > BASE + HIGHEST) return true;
    const across = at.x, front = (at.z - CZ) / 1.08, out = Math.hypot(across, front);
    return at.y > (out < NEAR_HEAD ? brimAt(Math.atan2(across, front), out).y : BASE);
  };
}

/** His hat put on `place` (person/headSpot.ts), shaped in the face's frame (mm) and seated (`SEATED`): its pieces. */
export function* hatOn(place: Node, hatFelt: Material, band: Material, feather: Material,
  gold: Material, stone: Material, thread: Material): Generator<void, Mesh[]> {
  const pieces: Mesh[] = [];
  const put = (geo: Geometry, mat: Material, name: string, cast = true) => {
    const m = new Mesh(inHead(geo.applyMatrix4(SEAT)), mat);
    m.name = `odo ${name}`;
    m.castShadow = cast;
    place.add(m);
    pieces.push(m);
    return m;
  };
  // --- the hat: its crown over the head from the band at the brow, its brim turned up a little at the edge ---
  const crown = shapes.lathe([[92, BASE], [96, BASE + 20], [94, BASE + 50], [86, BASE + 72], [60, BASE + 84], [0, BASE + 86]]
    .map(([r, y]) => new Vec2(r, y)), 32);
  crown.scale(1, 1, 1.18).translate(0, 0, CZ);
  // (a dent down the middle of its top, and pinched in at either side of the front, as a felt hat is shaped by the
  // hand that puts it on)
  {
    const p = crown.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i), z = p.getZ(i) - CZ;
      if (y > BASE + 60) p.setY(i, y - 10 * Math.exp(-((x / 28) ** 2)) * smooth(clamp((y - BASE - 60) / 26, 0, 1)));
      const pinch = 0.11 * Math.exp(-(((z - 62) / 42) ** 2)) * smooth(clamp((y - BASE - 32) / 36, 0, 1));
      p.setX(i, x * (1 - pinch));
    }
  }
  put(crown, hatFelt, 'hat crown');
  // The front lifts clear of his eyes and the left edge curls up to frame the stone. The braid follows the
  // very same curve as the brim, even on the underside where his customers see it.
  const circle = (r: number) => Array.from({ length: 57 }, (_, i) => brimAt(i * Math.PI / 28, r));
  put(rowsSurface([89, 110, 135, 150, 165, 174, 182, 187, 190].map(circle), 0.0015), hatFelt, 'hat brim');
  put(cord(circle(190).slice(0, -1), 3.6, true, 72), band, 'brim welt', false);
  const trim = [cord(circle(187).slice(0, -1), 1.65, true, 72)];
  const sash = (r: number, y: number) => Array.from({ length: 49 }, (_, i) => {
    const a = i * Math.PI / 24;
    return V(r * Math.sin(a), BASE + y + 3 * Math.sin(a + y * 0.12), CZ + 1.18 * r * Math.cos(a));
  });
  // (its foot is down on the brim: ended at the crown's, it left 8 mm open all round, the back of his skull in it)
  put(rowsSurface([[98, -7], [97, 0], [100, 5], [99, 12], [102, 17], [99, 22], [100, 31], [95, 33]]
    .map(([r, y]) => sash(r, y)), 0.002), band, 'pleated hat silk');
  for (const y of [5, 30]) trim.push(cord(sash(101, y).slice(0, -1), 1.7, true, 48));
  const pin = V(70, BASE + 18, 73);
  const atPin = (g: Geometry) => g.rotateY(0.73).translate(pin.x, pin.y, pin.z);
  trim.push(atPin(shapes.torus(16, 3, 5, 12)));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    trim.push(atPin(shapes.sphere(3.6, 6, 4).translate(19 * Math.sin(a), 19 * Math.cos(a), 1)));
  }
  put(atPin(shapes.sphere(13, 8, 5).scale(1, 1, 0.58).translate(0, 0, 3)), stone, 'turquoise hat pin');
  put(mergeGeometries(trim), gold, 'hat braid and setting', false);
  yield;
  // Two swept plumes pinned together. Each vane tapers independently and breaks at a few barbs.
  const shafts: Geometry[] = [];
  for (const [i, material] of [feather, thread].entries()) {
    const spine = new CatmullRom3([pin, V(108, 265, 42), V(150, 322 - i * 29, -5),
      V(182 + i * 23, 352 - i * 42, -88), V(211 + i * 32, 329 - i * 57, -185 + i * 49)]);
    const vanes: Geometry[] = [];
    for (const side of [-1, 1]) {
      const rows: Vec3[][] = [];
      for (let k = 0; k <= 44; k++) {
        const t = k / 44, centre = spine.getPointAt(t);
        const across = new Vec3().crossVectors(spine.getTangentAt(t), V(0.3, 0.35, 1)).normalize();
        const notch = (k + side * 2 + i) % 9 === 0 ? 0.48 : 1;
        const w = side * (22 - 6 * i) * Math.sin(Math.PI * t) ** 0.67;
        const edge = centre.clone().addScaledVector(across, w * notch).addScaledVector(spine.getTangentAt(t), Math.abs(w) * 0.75);
        const ridge = centre.clone().lerp(edge, 0.56);
        ridge.z += 3 * Math.sin(t * Math.PI);
        rows.push(side === 1 ? [centre, ridge, edge] : [edge, ridge, centre]);
      }
      vanes.push(rowsSurface(rows));
    }
    put(mergeGeometries(vanes), material, 'plume');
    shafts.push(shapes.tube(spine, 24, 1.45, 5));
  }
  put(mergeGeometries(shafts), gold, 'plume shafts', false);
  return pieces;
}
