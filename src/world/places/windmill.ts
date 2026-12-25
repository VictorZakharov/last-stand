// The farm's windmill (from Kenneth: "Windmill"; "Add forest, the river windmill etc"): a tapering tower of field stone,
// a cap of split shakes on oak, and four lattice sails in canvas turning before it (`engine/looks/sails.ts`). A body is
// kept off its tower; its door is held to go in and see its works (data/houses/mill.ts).
import { Color, DoubleSide, LitMaterial, Mat4, Mesh, Node, Vec3, mergeGeometries, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { MILL, SAILS } from '../../data/windmill';
import { rustLook } from '../../engine/custom';
import { sailsLook } from '../../engine/looks/sails';
import { seeThrough } from '../../core/seeThrough';
import { mulberry } from '../../util';
import { boarded, sagging } from '../farmKit';
import { Blocks, layTiles, tinted, type HouseMats } from '../houseKit';
import { hullOf } from '../hull';
import type { PlaceKit } from '../placeKit';
import { bar } from './oddments';

const STONE = [0x9b9484, 0x8c8577, 0xa8a08e, 0x7f796d, 0xb0a792, 0x89857c], OAK = 0x7a5a3c, DARK = 0x4c3826, IRON = 0x35322e, MOSS = new Color(0x5a6b34);
const SHAKES = [0x7c6a55, 0x6a5946, 0x8a785f, 0x5e5142], CANVAS = 0xcfc3a4, SHEATHING = [0x6b5138, 0x5f4731, 0x75593e], HAZEL = 0x8a6c48;
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const radiusAt = (y: number): number => MILL.foot + (MILL.top - MILL.foot) * Math.min(1, y / MILL.high);

/** The tower: courses of stones round a dark core, broken for its door and its windows, a string course under the cap. */
function tower(b: Blocks, H: HouseMats): void {
  const rng = mulberry(6121), openings = [{ a: 0, half: 0.5, low: 0, high: 2.05 }, { a: 0, half: 0.27, low: 3.5, high: 4.3 }, { a: 1.9, half: 0.27, low: 2.6, high: 3.4 }, { a: -2.1, half: 0.27, low: 4, high: 4.8 }];
  b.mesh(shapes.cylinder(MILL.top - 0.1, MILL.foot - 0.1, MILL.high, 28), H.dressed, 0x5d574b).position.y = MILL.high / 2;
  const tone = new Color();
  for (let y = 0, row = 0; y < MILL.high - 0.12; row++) {
    const high = Math.min(0.2 + rng() * 0.07, MILL.high - y), r = radiusAt(y + high / 2), many = Math.round(r * 6.283 / 0.42), turn = rng() * 6.283;
    for (let a = turn; ;) {
      const share = 6.283 / many * (0.78 + rng() * 0.44), at = a + share / 2, left = turn + 6.283 - a;
      a += share;
      if (left < 0.05) break;
      const away = (o: number): number => Math.abs(Math.atan2(Math.sin(at - o), Math.cos(at - o))) * r;
      if (openings.some((o) => y + high > o.low + 0.02 && y < o.high && away(o.a) < o.half + 0.1)) continue;
      const w = Math.min(share, left) * r - 0.018, deep = 0.22 + rng() * 0.05;
      tone.set(STONE[Math.floor(rng() * STONE.length)]).multiplyScalar(0.84 + rng() * 0.26).lerp(MOSS, Math.max(0, 0.6 - y * 0.3) * rng());
      const stone = b.box(w, high - 0.018, deep, 0, 0, 0, H.dressed, tone.getHex());
      stone.position.set(Math.sin(at) * (r - 0.09), y + high / 2, Math.cos(at) * (r - 0.09));
      stone.rotation.set(-(MILL.foot - MILL.top) / MILL.high, at, 0, 'YXZ');
      stone.castShadow = false;
    }
    y += high;
  }
  for (const [y, wide, tall] of [[MILL.high - 0.16, 0.13, 0.2], [0, 0.16, 0.3]]) {
    const r = radiusAt(y) + wide;
    b.mesh(shapes.cylinder(r, r + 0.03, tall, 28), H.dressed, 0x8f897a).position.y = y + tall / 2;
  }
  // (its windows: a deep oak frame, dark within, a sill)
  for (const o of openings.slice(1)) {
    const y = (o.low + o.high) / 2, at = b.at(Math.sin(o.a) * (radiusAt(y) - 0.04), o.low, Math.cos(o.a) * (radiusAt(y) - 0.04), o.a), tall = o.high - o.low;
    at.trim(o.half * 2, tall, 0.04, 0, 0, 0.02, H.dressed, 0x1d1a17);
    for (const s of [-1, 1]) at.box(0.09, tall + 0.1, 0.16, s * (o.half + 0.02), 0, 0.04, H.oak);
    for (const up of [0, tall]) at.box(o.half * 2 + 0.24, 0.1, 0.18, 0, up, 0.05, H.oak);
    for (const up of [-0.2, tall + 0.02]) at.box(o.half * 2 + 0.42, 0.26, 0.2, 0, up, -0.03, H.dressed, 0x9b9484);
    at.trim(0.035, tall, 0.05, 0, 0.05, 0.05, H.oak);
    at.trim(o.half * 2, 0.035, 0.05, 0, tall * 0.52, 0.05, H.oak);
  }
  // (its door, shut: boards on straps in a frame, a stone step and a hood of shakes over it)
  const door = b.at(0, 0, radiusAt(1) - 0.02);
  door.trim(1, 2, 0.05, 0, 0, -0.03, H.dressed, 0x1d1a17);
  boarded(door, H, 0.94, 0.08, 0.06, 6, () => 1.86, rng, [OAK, 0x86663f, 0x6f5236]);
  for (const s of [-1, 1]) door.box(0.13, 2.06, 0.24, s * 0.54, 0, 0.04, H.oak);
  door.box(1.4, 0.16, 0.26, 0, 2.0, 0.05, H.oak);
  for (const y of [0.4, 1.55]) door.trim(0.7, 0.045, 0.014, -0.1, y, 0.066, H.dressed, IRON);
  door.mesh(shapes.torus(0.055, 0.011, 5, 12), H.dressed, IRON).position.set(0.32, 1.02, 0.085);
  door.box(1.3, 0.13, 0.55, 0, 0, 0.36, H.dressed, 0x8b8577);
  const hood = v(-0.8, 2.22, 0.72), up = v(0, 0.42, -0.62).normalize();
  // (boards under its shakes, which are drawn from above alone: seen from the step, the sky showed through it)
  sheathed(door, H, hood, v(1, 0, 0), up, 1.6, 0.74);
  door.mesh(layTiles({ corner: hood, along: v(1, 0, 0), up, long: 1.6, deep: 0.74 }, { wide: 0.16, course: 0.19, thick: 0.026, tones: SHAKES }, 9), H.tiles);
  for (const s of [-1, 1]) bar(door, H, v(s * 0.68, 1.72, 0.05), v(s * 0.68, 2.21, 0.64), 0.035, OAK);
}

/** The boards a slope's shakes are nailed to, whole from below: from its eave's `corner`, `long` along and `deep` up it. */
function sheathed(b: Blocks, H: HouseMats, corner: Vec3, along: Vec3, up: Vec3, long: number, deep: number): void {
  const thick = 0.035, out = new Vec3().crossVectors(along, up), n = Math.max(2, Math.round(deep / 0.19)), wide = deep / n;
  for (let k = 0; k < n; k++) {
    const board = b.mesh(shapes.box(long, wide - 0.006, thick), H.tiles, SHEATHING[k % SHEATHING.length]);
    board.position.copy(corner).addScaledVector(along, long / 2).addScaledVector(up, (k + 0.5) * wide).addScaledVector(out, -thick / 2 - 0.004);
    board.quaternion.setFromRotationMatrix(new Mat4().makeBasis(along, up, out));
    board.castShadow = k === 0;
  }
}

/** The cap: eight slopes of shakes to a point, a finial, its beam out before it to carry the sails and a tail pole behind. */
function cap(b: Blocks, H: HouseMats): void {
  const sides = 8, eave = MILL.top + 0.42, low = MILL.high - 0.06, half = Math.tan(Math.PI / sides) * eave, deep = Math.hypot(eave, MILL.cap);
  // (its boards under the shakes, out to their eaves on every side: cut to the eight corners' circle, the shakes hung past
  // it at each side's middle and the sky showed up through them)
  b.mesh(shapes.cone(eave / Math.cos(Math.PI / sides) - 0.01, MILL.cap - 0.03, sides).rotateY(Math.PI / sides), H.tiles, SHEATHING[0]).position.y = low + MILL.cap / 2 - 0.035;
  for (let k = 0; k < sides; k++) {
    const a = k / sides * 6.283, out = v(Math.sin(a), 0, Math.cos(a)), along = v(Math.cos(a), 0, -Math.sin(a));
    const up = out.clone().multiplyScalar(-eave).add(v(0, MILL.cap, 0)).normalize(), corner = out.clone().multiplyScalar(eave).addScaledVector(along, -half).add(v(0, low, 0));
    const keep = (at: Vec3): boolean => Math.abs(at.dot(along)) < half * (1 - (at.y - low) / MILL.cap) + 0.03;
    b.mesh(layTiles({ corner, along, up, long: half * 2, deep }, { wide: 0.155, course: 0.2, thick: 0.03, tones: SHAKES, keep }, 200 + k), H.tiles);
    const hip = a + Math.PI / sides, far = eave / Math.cos(Math.PI / sides);
    bar(b, H, v(Math.sin(hip) * far, low + 0.02, Math.cos(hip) * far), v(0, low + MILL.cap + 0.05, 0), 0.045, 0x6a5038, false);
  }
  b.mesh(shapes.sphere(0.1, 10, 8), H.dressed, DARK).position.y = low + MILL.cap + 0.12;
  const rise = (z: number): number => SAILS.hub + (z - SAILS.out) * Math.tan(SAILS.lean);
  // (the beam's house, a gable of boards standing out of the cap before the sails)
  b.box(0.62, 0.72, 1.3, 0, SAILS.hub - 0.42, 1.0, H.dressed, 0x6f5236);
  for (const s of [-1, 1]) {
    const corner = v(s * 0.45, SAILS.hub + 0.2, s > 0 ? 1.8 : 0.1), along = v(0, 0, -s), up = v(-s * 0.7071, 0.7071, 0);
    sheathed(b, H, corner, along, up, 1.7, 0.62);
    b.mesh(layTiles({ corner, along, up, long: 1.7, deep: 0.62 },
      { wide: 0.15, course: 0.17, thick: 0.026, tones: SHAKES }, 230 + s), H.tiles);
  }
  bar(b, H, v(0, rise(0.6), 0.6), v(0, rise(SAILS.out + 0.12), SAILS.out + 0.12), 0.12, DARK);
  // (the pole it's turned to the wind by, down behind, its foot on a post)
  bar(b, H, v(0, MILL.high + 0.3, -1.3), v(0, 0.75, -3.5), 0.06, OAK);
  for (const s of [-1, 1]) bar(b, H, v(s * 0.9, MILL.high + 0.1, -1.1), v(0, 1.6, -3.15), 0.035, OAK, false);
  bar(b, H, v(0, 0, -3.5), v(0, 0.95, -3.5), 0.075, DARK);
}

/** The four sails as one mesh in the village's own coordinates: stocks, lattice and canvas, turned by their look. */
function sails(): Mesh {
  const parts: Geometry[] = [], rng = mulberry(311), at = new Mat4(), stood = new Mat4();
  stood.makeRotationY(MILL.facing).setPosition(MILL.x, 0, MILL.z);
  const add = (g: Geometry, tone: number, sail: number): void => {
    at.makeRotationZ(sail * Math.PI / 2);
    const leant = new Mat4().makeRotationX(-SAILS.lean).setPosition(0, SAILS.hub, SAILS.out);
    parts.push(tinted(g, tone).applyMatrix4(at).applyMatrix4(leant).applyMatrix4(stood));
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number): Geometry => shapes.box(w, h, d).translate(x, y, z);
  for (let k = 0; k < 4; k++) {
    const { long, wide, from } = SAILS, inner = -0.2, outer = inner + wide;
    add(box(0.13, long, 0.12, 0, long / 2, 0), OAK, k);
    for (const x of [inner, (inner + outer) / 2 + 0.05, outer]) add(box(0.034, long - from, 0.034, x, (long + from) / 2, 0.075), HAZEL, k);
    const bars = 11;
    for (let n = 0; n <= bars; n++) add(box(wide + 0.06, 0.036, 0.03, (inner + outer) / 2, from + n * (long - from) / bars, 0.05), HAZEL, k);
    // (its canvas, set over the lattice, bellied by the wind and patched)
    const spread = wide * 0.7, cloth = shapes.plane(spread, long - from - 0.1, 5, 12), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const across = p.getX(i) / spread + 0.5, up = p.getY(i) / (long - from) + 0.5;
      p.setZ(i, 0.1 + 0.05 * Math.sin(across * 3.14) * (0.6 + 0.4 * Math.sin(up * 34)));
    }
    cloth.computeVertexNormals();
    add(cloth.translate(inner + spread / 2, (long + from) / 2, 0), CANVAS, k);
    for (let n = 0; n < 2; n++) add(shapes.plane(0.3, 0.26).translate(inner + 0.2 + rng() * 0.3, from + 0.6 + rng() * 2, 0.165), n ? 0xb5a683 : 0xa58f68, k);
  }
  add(shapes.cylinder(0.24, 0.24, 0.3, 12).rotateX(Math.PI / 2), DARK, 0);
  add(shapes.cylinder(0.26, 0.26, 0.05, 12).rotateX(Math.PI / 2).translate(0, 0, 0.12), IRON, 0);
  const g = mergeGeometries(parts);
  g.computeBoundingSphere();
  const turn = v(Math.sin(MILL.facing), 0, Math.cos(MILL.facing));
  const hub = v(MILL.x + turn.x * SAILS.out, SAILS.hub, MILL.z + turn.z * SAILS.out), shaft = turn.multiplyScalar(Math.cos(SAILS.lean)).add(v(0, Math.sin(SAILS.lean), 0));
  g.boundingSphere!.center.copy(hub);
  g.boundingSphere!.radius = SAILS.long + 0.4;
  const m = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, side: DoubleSide });
  const mesh = new Mesh(g, rustLook(seeThrough(m, 'prop'), sailsLook(hub, shaft, SAILS.speed)));
  mesh.name = 'windmill sails';
  mesh.receiveShadow = true;
  mesh.userData.noMerge = mesh.userData.noBake = true;
  return mesh;
}

export function build({ scene, wall, M, obstacles }: PlaceKit): void {
  const node = new Node(), H = M.house;
  node.name = 'windmill';
  node.userData.mergeApart = true;
  node.position.set(MILL.x, 0, MILL.z);
  node.rotation.y = MILL.facing;
  scene.add(node);
  const b = new Blocks(node);
  tower(b, H);
  cap(b, H);
  // (what waits by its door: a millstone leant on the wall, sacks of grain)
  const stone = b.at(1.42, 0, 1.86, 0.62);
  const round = stone.mesh(shapes.cylinder(0.5, 0.5, 0.17, 26).rotateX(Math.PI / 2), H.dressed, 0x9a9484);
  round.position.y = 0.5;
  round.rotation.x = -0.2;
  const eye = stone.mesh(shapes.cylinder(0.09, 0.09, 0.18, 12).rotateX(Math.PI / 2), H.dressed, 0x2c2822);
  eye.position.set(0, 0.5, 0.004);
  eye.rotation.x = -0.2;
  for (const [x, z, high] of [[-1.25, 2.05, 0.62], [-1.62, 1.72, 0.7], [-1.05, 2.5, 0.5]]) sagging(b.at(x, 0, z, x * 3), H, high, Math.round(high * 50));
  scene.add(sails());
  const body = hullOf(shapes.cylinder(MILL.top + 0.12, MILL.foot + 0.16, MILL.high, 16));
  wall.addGeometry(body.geometry, new Mat4().makeTranslation(MILL.x, MILL.high / 2, MILL.z), true, 'wall', body.planes, 'windmill');
  const placed = (x: number, z: number, r: number, h: number): void => {
    const c = Math.cos(MILL.facing), s = Math.sin(MILL.facing);
    obstacles.push({ x: MILL.x + x * c + z * s, z: MILL.z - x * s + z * c, r, h });
  };
  placed(1.42, 1.9, 0.45, 1);
  placed(-1.35, 2.0, 0.55, 0.6);
  placed(0, -3.5, 0.15, 1);
}
