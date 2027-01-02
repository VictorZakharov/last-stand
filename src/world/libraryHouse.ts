// Brother Hollis's library from outside, a little abbey of books (from Kenneth: "also remake houses for Odo, and
// Hollis"): pale dressed stone from the ground to a blue slate roof, pointed windows lit within, buttresses, a rose
// window in each end, and a round-roofed study tower at its corner, which no other house has and which tells it from
// above. Its footprint, door and roof's slopes are the cottage's; the tower stands out of its corner on the yard's
// side. Its centre and scale follow the cottage, including the tower's collision.
import { Node, Vec2, Vec3, type Geometry, type Material, type Mesh } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { LIBRARY_OUTSIDE } from '../data/houses/library';
import { Blocks, doorLanterns, footLedge, type HouseMats, type Outside, type OutsideMats, type Tiling } from './houseKit';
import { gableEnds, layCone, outlineOf, tiledRoof } from './houseRoof';
import { MORTAR, layBlock, layStones, type Block, type Opening } from './stonework';
import { COTTAGE } from './villagePlan';

if (COTTAGE.w !== LIBRARY_OUTSIDE.size[0] || COTTAGE.d !== LIBRARY_OUTSIDE.size[1]) throw new Error("the library's windows are for another cottage's size");

const PALE = [0xaaa394, 0xb4ad9e, 0xa09a8d, 0xbab2a0, 0xa7a092], DRESSED = 0xc6beac, JOINED = 0xbab29f, GOLD = 0xe0ad45;
const SLATE = [0x40557e, 0x384a70, 0x4a6290, 0x344464, 0x556d99];
const TILING: Tiling = { wide: 0.32, course: 0.27, thick: 0.035, tones: SLATE };
const BOARD = 0x4a4038;
/** the footing's top, over which the walls' stones are laid (m up) */
const FOOT = 0.5;
/** the tower: its middle in the cottage's frame, how far out its eight faces stand, its walls' height, its roof's eave
 *  past them and how high the roof rises */
export const TOWER = { ...LIBRARY_OUTSIDE.tower, high: 5.6, eave: 0.32, roof: 2.5 };
const SIDES = 8, FACE = 2 * TOWER.out * Math.tan(Math.PI / SIDES);

/** A pointed window: its sill's middle on its wall, half its width, and how high its sides rise to the arch (m). */
interface Lancet { x: number; y: number; half: number; side: number }
/** how high a lancet stands, sill to point: its arch is struck from one side's top to the other's */
const pointOf = (l: Lancet): number => l.side + l.half * Math.sqrt(3);
/** the stone round a window, how broad and how far out (m) */
const SURROUND = { wide: 0.12, out: 0.085 };

// (where they stand is the data's, which the room inside is built from too)
const lancets = (along: readonly number[]): Lancet[] => along.map((x) => ({ x, y: 1.25, half: LIBRARY_OUTSIDE.half, side: 1.05 }));
const FRONT = lancets(LIBRARY_OUTSIDE.front), BACK = lancets(LIBRARY_OUTSIDE.back);
const RIGHT = lancets(LIBRARY_OUTSIDE.right), LEFT = lancets(LIBRARY_OUTSIDE.left);

/** The wall a lancet and its surround stand on, left open by the stones laid round it (from `foot` up, x from `left`). */
const openingOf = (l: Lancet, left: number, foot: number): Opening => ({
  x0: l.x - left - l.half - SURROUND.wide * 0.6, x1: l.x - left + l.half + SURROUND.wide * 0.6,
  y0: l.y - foot, y1: l.y - foot + pointOf(l) - l.half * 0.3,
});

/** The library built into `g`; its door is its caller's. */
export function libraryHouse(g: Node, M: OutsideMats, h: number, rise: number): Outside {
  const b = new Blocks(g), H = M.house, { w, d, eave } = COTTAGE, top = h + rise * eave / (d / 2 + eave);
  const all: Block['sides'] = ['front', 'back', 'left', 'right'];
  layBlock(b, { w: w + 0.2, d: d + 0.2, x: 0, y: 0, z: 0, courses: [FOOT], least: 0.7, most: 1.2, sides: all, quoins: 1.3, splash: 0.6, tones: PALE, quoin: DRESSED }, H.render, 511);
  footLedge(b, H, { w, d }, FOOT - 0.015, 0x9d9586);
  const rows = Math.round((top - FOOT) / 0.34), door: Opening = { x0: w / 2 - 0.62, x1: w / 2 + 0.62, y0: 0, y1: 2.0 };
  const body = layBlock(b, {
    w, d, x: 0, y: FOOT, z: 0, courses: Array.from({ length: rows }, () => (top - FOOT) / rows), least: 0.42, most: 0.86, sides: all,
    quoins: 1, splash: 0.5, tones: PALE, quoin: DRESSED,
    openings: {
      front: [door, ...FRONT.map((l) => openingOf(l, -w / 2, FOOT))], back: BACK.map((l) => openingOf(l, -w / 2, FOOT)),
      right: RIGHT.map((l) => openingOf(l, -d / 2, FOOT)), left: LEFT.map((l) => openingOf(l, -d / 2, FOOT)),
    },
  }, H.render, 521);
  const faces = [
    { wall: b.at(0, 0, d / 2), lights: FRONT }, { wall: b.at(0, 0, -d / 2, Math.PI), lights: BACK },
    { wall: b.at(w / 2, 0, 0, Math.PI / 2), lights: RIGHT }, { wall: b.at(-w / 2, 0, 0, -Math.PI / 2), lights: LEFT },
  ];
  for (const { wall, lights } of faces) for (const l of lights) lancet(wall, H, l);
  // (a moulding round the walls under the eaves, which the gables' stones stand on)
  b.trim(w + 0.16, 0.13, d + 0.16, 0, h - 0.1, 0, H.render, DRESSED);
  const walls = [body, ...buttresses(b, H)];
  const roof = tiledRoof(b, H, h, rise, { tiling: TILING, board: BOARD, under: 0x1f2735, seed: 531 });
  gableEnds(b, H, h, rise, MORTAR.tone, (end, side) => rose(end, H, h, rise, 541 + side));
  const { shaft, cone } = tower(b, H, h);
  doorLanterns(b, M, d / 2);
  return { walls: [...walls, shaft], roof: [...roof, cone], steps: PALE };
}

/** `geometry` with its texture laid once over its own width and height, indexed as the other panes are. */
function onePane(geometry: Geometry): Geometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, at = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) - min.x) / (max.x - min.x), (at.getY(i) - min.y) / (max.y - min.y));
  if (!geometry.index) geometry.setIndex(Array.from({ length: at.count }, (_, i) => i));
  return geometry;
}

/** A pointed window on `wall`: its glass, its stone surround, two bars and a sill. */
function lancet(wall: Blocks, H: HouseMats, l: Lancet): void {
  const { half, side } = l, b = wall.at(l.x, l.y, 0), steps = 6, arch: [number, number][] = [];
  // (the arch's right half, struck from the left side's top, from its foot to the point)
  for (let k = 0; k <= steps; k++) {
    const turn = k / steps * Math.PI / 3;
    arch.push([-half + Math.cos(turn) * half * 2, side + Math.sin(turn) * half * 2]);
  }
  const left = arch.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y]);
  const pane = b.mesh(onePane(shapes.extrude(outlineOf([[-half, 0], [half, 0], ...arch, ...left, [-half, 0]]), { depth: 0.03, bevelEnabled: false })), H.pane);
  pane.position.z = 0.005;
  pane.castShadow = false;
  const { wide, out } = SURROUND;
  for (const s of [-1, 1]) {
    b.trim(wide, side, out, s * (half + wide / 2), 0, out / 2, H.render, DRESSED);
    // (each stone cut to the arch, its inside and its outside struck from the one middle, the last meeting its twin
    // upright at the point: laid as boxes, the two sides' last stones left a notch there)
    const outer = half * 2 + wide, reach = Math.acos(half / outer);
    const at = (k: number): [number, number][] => {
      const turn = k / steps * Math.PI / 3, far = k === steps ? reach : turn;
      return [arch[k], [-half + Math.cos(far) * outer, side + Math.sin(far) * outer]];
    };
    for (let k = 0; k < steps; k++) {
      const [in0, out0] = at(k), [in1, out1] = at(k + 1), ring = [in0, out0, out1, in1, in0].map(([x, y]): [number, number] => [x * s, y]);
      const cut = shapes.extrude(outlineOf(s > 0 ? ring : ring.reverse()), { depth: out + (k & 1) * 0.004, bevelEnabled: false });
      b.mesh(cut, H.render, k & 1 ? DRESSED : JOINED).castShadow = false;
    }
  }
  b.trim(half * 2 + wide * 2 + 0.1, 0.08, out + 0.07, 0, -0.08, (out + 0.07) / 2, H.render, DRESSED);
  for (const y of [side * 0.42, side * 0.94]) b.trim(half * 2, 0.022, 0.02, 0, y, 0.04, H.dressed, 0x2a2622);
}

/** The buttresses against the walls' outward thrust: one by the front's corner, two on the end and two on the back,
 *  each stepped in once under a sloped slab. Their cores are returned. */
function buttresses(b: Blocks, H: HouseMats): Mesh[] {
  const { w, d } = COTTAGE, spots: [number, number, number][] = [
    [w / 2 - 0.26, d / 2, 0], [w / 2, d / 2 - 0.3, Math.PI / 2], [w / 2, -d / 2 + 0.3, Math.PI / 2],
    [w / 2 - 0.3, -d / 2, Math.PI], [-w / 2 + 0.3, -d / 2, Math.PI], [-w / 2, -d / 2 + 0.3, -Math.PI / 2],
  ];
  return spots.flatMap(([x, z, turn], n) => {
    const at = b.at(x, 0, z, turn), stages = [{ deep: 0.52, from: 0, courses: 5 }, { deep: 0.32, from: 1.7, courses: 3 }];
    return stages.map(({ deep, from, courses }, k) => {
      const core = layBlock(at, {
        w: 0.4 - k * 0.04, d: deep, x: 0, y: from, z: deep / 2, courses: Array.from({ length: courses }, () => 0.34), least: 0.2, most: 0.5,
        sides: ['front', 'left', 'right'], splash: k ? undefined : 0.5, tones: PALE,
      }, H.render, 561 + n * 10 + k);
      const slab = at.trim(0.46 - k * 0.04, 0.06, 0.36 - k * 0.02, 0, 0, 0, H.render, DRESSED);
      slab.position.set(0, from + courses * 0.34 + 0.07, deep - 0.13);
      slab.rotation.x = 0.55;
      return core;
    });
  });
}

/** An end's stones up to the slopes, round a rose window. */
function rose(end: Blocks, H: HouseMats, h: number, rise: number, seed: number): void {
  const half = COTTAGE.d / 2, run = half + COTTAGE.eave, rows = Math.floor((rise - 0.25) / 0.3), y = 0.95, r = 0.4;
  const across = (up: number): number => Math.min(half, run * (1 - up / rise) - 0.02);
  const stones = layStones({ corner: new Vec3(-half, h, 0.03), along: new Vec3(1, 0, 0), long: half * 2 }, {
    courses: Array.from({ length: rows }, () => 0.3), least: 0.34, most: 0.72, tones: PALE,
    ends: (k) => { const cut = half - across((k + 1) * 0.3); return [cut, cut]; },
    openings: [{ x0: half - r - 0.04, x1: half + r + 0.04, y0: y - r, y1: y + r }],
  }, seed);
  end.mesh(stones, H.gable).castShadow = false;
  // (a kneeler at the slopes' feet, the block a gable's edge stands on: past the corner a low eye saw out under the roof)
  const foot = rise * (1 - (half + 0.05) / run) - 0.09;
  for (const s of [-1, 1]) end.trim(0.22, foot + 0.14, 0.17, s * (half - 0.06), h - 0.14, 0.01, H.gable, DRESSED);
  const at = end.at(0, h + y, 0.03);
  const pane = at.mesh(onePane(shapes.circle(r, 20)), H.pane);
  pane.position.z = 0.006;
  pane.castShadow = false;
  for (let k = 0; k < 14; k++) {
    const turn = k / 14 * Math.PI * 2, stone = at.trim(0.215, 0.15, 0.08 + (k & 1) * 0.006, 0, 0, 0, H.gable, k & 1 ? DRESSED : 0xb8b09e);
    stone.position.set(Math.sin(turn) * (r + 0.06), Math.cos(turn) * (r + 0.06), 0.035);
    stone.rotation.z = -turn;
  }
  for (let k = 0; k < 4; k++) {
    const bar = at.trim(0.035, r * 2, 0.03, 0, 0, 0, H.gable, DRESSED);
    bar.position.set(0, 0, 0.022);
    bar.rotation.z = k * Math.PI / 4;
  }
  const boss = at.mesh(shapes.cylinder(0.1, 0.1, 0.05, 12).rotateX(Math.PI / 2), H.gable, DRESSED);
  boss.position.z = 0.03;
  boss.castShadow = false;
}

/** The tower at the corner: eight faces of stone between ribs, a window low and a ring of them high, a round roof and
 *  a gilt quill for its vane. What bodies meet of it and its roof are returned. */
function tower(b: Blocks, H: HouseMats, h: number): { shaft: Mesh; cone: Mesh } {
  const T = TOWER, t = b.at(T.x, 0, T.z), step = Math.PI * 2 / SIDES, corner = 1 / Math.cos(Math.PI / SIDES);
  const drum = (out: number, y: number, high: number, tone: number, material: Material = H.render): Mesh => {
    const mesh = t.mesh(shapes.cylinder(out * corner, out * corner, high, SIDES).rotateY(step / 2), material, tone);
    mesh.position.y = y + high / 2;
    return mesh;
  };
  const shaft = drum(T.out - MORTAR.deep, 0, T.high, MORTAR.tone);
  for (const [out, y, high] of [[T.out + 0.1, 0, 0.45], [T.out + 0.06, h - 0.02, 0.12], [T.out + 0.07, T.high - 0.24, 0.12], [T.out + 0.15, T.high - 0.12, 0.14]]) {
    drum(out, y, high, DRESSED).castShadow = false;
  }
  for (let k = 0; k < SIDES; k++) {
    const turn = k * step, n = new Vec3(Math.sin(turn), 0, Math.cos(turn)), along = new Vec3(Math.cos(turn), 0, -Math.sin(turn));
    // (the faces inside the house are laid from over its eaves alone)
    const within = k >= 2 && k <= 4, foot = within ? h : 0.45, rows = Math.round((T.high - 0.24 - foot) / 0.34);
    const face = t.at(n.x * T.out, 0, n.z * T.out, turn), lights: Lancet[] = [];
    // (none toward the house, whose roof ran across their feet; the one by its gable shorter, over the barge board)
    const lift = k === 5 ? 0.2 : 0;
    if (!within) lights.push({ x: 0, y: h + 0.55 + lift, half: 0.17, side: 0.5 - lift });
    if (k === 0 || k === 6) lights.push({ x: 0, y: 1.3, half: 0.17, side: 0.8 });
    const place = n.clone().multiplyScalar(T.out).addScaledVector(along, -FACE / 2);
    place.y = foot;
    const stones = layStones({ corner: place, along, long: FACE }, {
      courses: Array.from({ length: rows }, () => (T.high - 0.24 - foot) / rows), least: 0.26, most: 0.5, tones: PALE,
      splash: within ? undefined : 0.5, openings: lights.map((l) => openingOf(l, -FACE / 2, foot)),
    }, 601 + k);
    t.mesh(stones, H.render).castShadow = false;
    for (const l of lights) lancet(face, H, l);
    const at = turn + step / 2, rib = t.trim(0.13, T.high - 0.2 - foot, 0.13, Math.sin(at) * T.out * corner, foot, Math.cos(at) * T.out * corner, H.render, DRESSED);
    rib.rotation.y = at;
  }
  const radius = (T.out + T.eave) * corner, roof = { radius, high: T.roof, tiling: { ...TILING, wide: 0.29, course: 0.24 } };
  const cone = t.mesh(shapes.cone(radius - 0.02, T.roof, 32), H.tiles, 0x1f2735);
  cone.position.y = T.high + T.roof / 2 - 0.02;
  // (the eave's board, up to the lowest tiles' undersides: they hang past the roof under them, and without it the sky
  // showed between, a dark broken ring round the tower)
  const lip = radius + 0.035, board = t.mesh(shapes.lathe([[T.out, -0.07], [lip, -0.07], [lip, 0.012], [radius - 0.06, 0.05]]
    .map(([r, y]) => new Vec2(r, y)), 32), H.tiles, BOARD);
  board.position.y = T.high;
  board.castShadow = false;
  const tiles = t.mesh(layCone(roof, 621), H.tiles);
  tiles.position.y = T.high;
  tiles.castShadow = false;
  vane(t.at(0, T.high + T.roof - 0.12, 0, 0.6), H);
  return { shaft, cone };
}

/** The gilt vane: a ball, a rod and a quill turned to the wind. */
function vane(b: Blocks, H: HouseMats): void {
  b.trim(0.035, 0.95, 0.035, 0, 0, 0, H.tiles, GOLD);
  const ball = b.mesh(shapes.icosahedron(0.1, 1), H.tiles, GOLD);
  ball.position.y = 0.18;
  const feather = outlineOf([[-0.5, 0], [-0.34, 0.015], [0.06, 0.13], [0.34, 0.16], [0.52, 0.1], [0.4, 0.0], [0.1, -0.09], [-0.34, -0.015], [-0.5, 0]]);
  const quill = b.mesh(shapes.extrude(feather, { depth: 0.022, bevelEnabled: false }), H.tiles, GOLD);
  quill.position.set(0, 0.76, -0.011);
  quill.rotation.z = 0.14;
}
