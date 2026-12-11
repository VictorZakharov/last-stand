// The war table in the Homestead (data/houses/records.ts, its object `warTable`; built into the Hall of Records'
// middle, on its rug, by world/houses/records.ts): where the party picks a trial or sets up a battle of its own (#995,
// #981). A long oak table on four turned legs, an apron and stretchers under it, brass at its corners; its top a sand
// table framed in a raised rim, wide ledges along its long sides. On the sand, one battlefield in little: a heightfield
// of dunes and grassed hills, a river wound across it out of a lake, a road from the defenders' walled castle on the
// near bank over a plank bridge to the foes' camp of tents on the far one; woods, rocks, the two sides' pieces, the
// foes' crowned leader, and lacquered arrows of their advance and the defenders' sally. On the ledges: a brass
// hourglass for the clock the trials run on, a spyglass, a candle, an inkwell set, a rolled map and the order of
// battle under a dagger. From Kenneth's review of the village's trestle table, "we need a better model, and place war
// table at house -- Homestead, in middle somwhere".
import { CatmullRom3, floats, Geometry, LitMaterial, type Material, mergeGeometries, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import type { Obstacle } from '../types';
import { turned } from './decorKit';
import { model as hourglass } from './decor/hourglass';
import { model as inkwellSet } from './decor/inkwellSet';
import { model as spyglass } from './decor/spyglass';
import { box, candle, DISPLAY, drum, type Mats, writing } from './rooms';

/** The table's size (m): its top's half width and half depth, the rim's top over the floor, the sand's, the legs' top. */
export const WAR_TABLE = { half: 1.1, deep: 0.75, top: 0.88, sand: 0.82, legs: 0.7 };
/** the ledges inside the rim: the near one (the player's side, +z), the far one, and the ends (m) */
const LEDGE = { near: 0.19, far: 0.27, end: 0.12 };
/** the field: its half width and depth, and its middle's z (m, in the table's frame) */
const FIELD = {
  half: WAR_TABLE.half - LEDGE.end,
  deep: (WAR_TABLE.deep * 2 - LEDGE.near - LEDGE.far) / 2,
  z: (LEDGE.far - LEDGE.near) / 2,
};
/** how fine the field's heightfield is (quads across, quads deep) */
const GRID = [112, 64] as const;
/** the water's height over the sand's foot, and the base the sand stands at round it (m) */
const WATER = 0.006, BASE = 0.014;

/** A field's place (u across, +x; v deep, +z toward the near side), in the field's own frame (its middle 0, 0). */
type UV = readonly [number, number];

/** the hills: where, how wide, how high */
const HILLS: readonly { at: UV; r: number; high: number }[] = [
  { at: [0.64, -0.3], r: 0.2, high: 0.085 },
  { at: [0.84, -0.06], r: 0.13, high: 0.05 },
  { at: [-0.62, -0.32], r: 0.17, high: 0.065 },
  { at: [-0.05, -0.4], r: 0.14, high: 0.045 },
  { at: [-0.58, 0.33], r: 0.16, high: 0.055 },
  { at: [0.82, 0.32], r: 0.12, high: 0.04 },
];
/** the lake the river runs out of, at the field's west end */
const LAKE = { at: [-0.8, 0.02] as UV, r: 0.13 };
/** the river's middle line's z at `u`, and its half width; where it leaves the lake */
const riverZ = (u: number): number => 0.01 + 0.075 * Math.sin(u * 3.1 + 0.9) + 0.02 * Math.sin(u * 7.3);
const RIVER = { half: 0.042, from: -0.7 };
/** the castle on the near bank, on its levelled mound: where, its walls' half side, the mound's height */
const CASTLE = { at: [0.4, 0.3] as UV, half: 0.11, mound: 0.032 };
/** the bridge over the river, where the road crosses it */
const BRIDGE_U = 0.08;
/** the road, castle gate to the foes' camp */
const ROAD: readonly UV[] = [[0.4, 0.17], [0.28, 0.1], [BRIDGE_U, riverZ(BRIDGE_U)], [-0.05, -0.12], [-0.22, -0.26], [-0.3, -0.34]];
/** the foes' camp: its tents (the first the leader's, the largest) */
const CAMP: readonly UV[] = [[-0.3, -0.36], [-0.42, -0.28], [-0.18, -0.4], [-0.44, -0.42], [-0.22, -0.27], [-0.36, -0.45]];
/** the woods: where, how far they spread, how many trees */
const WOODS: readonly { at: UV; r: number; n: number }[] = [
  { at: [-0.72, 0.3], r: 0.13, n: 14 },
  { at: [0.78, 0.28], r: 0.1, n: 9 },
  { at: [-0.84, -0.3], r: 0.1, n: 9 },
  { at: [0.2, -0.38], r: 0.09, n: 8 },
  { at: [-0.16, 0.34], r: 0.08, n: 6 },
];
/** the defenders' pieces, round the castle and holding the bridge's near end */
const OURS: readonly UV[] = [[0.24, 0.2], [0.17, 0.14], [0.06, 0.18], [0.55, 0.16], [0.58, 0.38], [0.24, 0.38]];
/** the foes' pieces, massed on the far bank, their leader behind them */
const THEIRS: readonly UV[] = [
  [0.02, -0.2], [-0.08, -0.19], [0.12, -0.23], [-0.02, -0.29], [0.08, -0.31],
  [0.46, -0.12], [0.56, -0.15], [0.5, -0.06], [-0.5, -0.14], [-0.6, -0.12],
];
const LEADER: UV = [-0.12, -0.42];
/** the arrows on the sand: the foes' two advances, the defenders' sally (their course, whose) */
const ARROWS: readonly { course: readonly UV[]; ours: boolean }[] = [
  { course: [[-0.2, -0.24], [-0.06, -0.12], [0.04, 0.0]], ours: false },
  { course: [[0.6, -0.2], [0.52, -0.06], [0.46, 0.04]], ours: false },
  { course: [[0.3, 0.22], [0.36, 0.14], [0.47, 0.1]], ours: true },
];

/** the field's colours, sand to grass, and a road's, the woods' floor's and a bank's (r, g, b) */
const TINT = {
  sand: [0.82, 0.68, 0.45], dune: [0.88, 0.76, 0.52], grass: [0.47, 0.53, 0.3], moss: [0.36, 0.43, 0.24],
  wet: [0.56, 0.47, 0.32], road: [0.6, 0.46, 0.3], wood: [0.32, 0.36, 0.2],
} as const;

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};
const bump = (u: number, v: number, at: UV, r: number): number => Math.exp(-((u - at[0]) ** 2 + (v - at[1]) ** 2) / (r * r));
const lerp3 = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((x, k) => x + (b[k] - x) * t);

/** How far (u, v) is from a line through `pts`. */
function offLine(u: number, v: number, pts: readonly UV[]): number {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(u - ax - dx * t, v - az - dz * t));
  }
  return best;
}

/** How deep the water cuts at (u, v): 1 in the river's bed and the lake's, 0 on dry ground. */
function wetness(u: number, v: number): number {
  const across = 1 - smooth(RIVER.half * 0.55, RIVER.half * 1.35, Math.abs(v - riverZ(u)));
  // (the river eased out of the lake, not cut off at its start)
  const river = across * (u < RIVER.from ? smooth(LAKE.at[0], RIVER.from, u) : 1);
  const lake = 1 - smooth(LAKE.r * 0.6, LAKE.r * 1.25, Math.hypot(u - LAKE.at[0], v - LAKE.at[1]));
  return Math.max(river, lake);
}

/** The field's height over the sand's foot at (u, v) (m): low dunes, the hills, the castle's mound levelled, the water
 *  cut in, its edges eased down to the rim. */
function heightAt(u: number, v: number): number {
  let h = BASE + 0.007 * valueNoise3(u * 9, 0, v * 9, 3) + 0.004 * valueNoise3(u * 23, 1, v * 23, 5);
  for (const hill of HILLS) h += hill.high * bump(u, v, hill.at, hill.r) * (0.85 + 0.3 * valueNoise3(u * 14, 2, v * 14, 7));
  const mound = 1 - smooth(CASTLE.half * 1.25, CASTLE.half * 2.1, Math.max(Math.abs(u - CASTLE.at[0]), Math.abs(v - CASTLE.at[1])));
  h += (BASE + CASTLE.mound - h) * mound;
  h -= (h - (WATER - 0.012)) * wetness(u, v);
  // (the road worn a little into what it crosses)
  h -= 0.003 * (1 - smooth(0.012, 0.03, offLine(u, v, ROAD)));
  const edge = Math.min(FIELD.half - Math.abs(u), FIELD.deep - Math.abs(v));
  return h * smooth(0, 0.05, edge) + 0.004;
}

/** The field's colour at (u, v), its height `h`. */
function tintAt(u: number, v: number, h: number): number[] {
  const n = valueNoise3(u * 17, 4, v * 17, 11);
  let c = lerp3(TINT.sand, TINT.dune, n);
  // (grass on the hills' crowns and the near bank's meadows, the low sand bare)
  const green = smooth(BASE + 0.012, BASE + 0.04, h) * (0.6 + 0.4 * n) + 0.55 * smooth(0.05, 0.3, v) * smooth(0.4, 0.7, n);
  c = lerp3(c, lerp3(TINT.grass, TINT.moss, valueNoise3(u * 31, 6, v * 31, 13)), Math.min(1, green));
  for (const w of WOODS) c = lerp3(c, TINT.wood, 0.85 * bump(u, v, w.at, w.r * 1.15));
  c = lerp3(c, TINT.road, 0.9 * (1 - smooth(0.012, 0.022, offLine(u, v, ROAD))));
  // (the banks darkened wet)
  return lerp3(c, TINT.wet, smooth(0.15, 0.6, wetness(u, v)));
}

/** The field as one mesh, its heights and colours its own; its foot at y 0, its middle at x 0, z 0. */
function fieldGeometry(): Geometry {
  const [nx, nz] = GRID, positions: number[] = [], colours: number[] = [], index: number[] = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx - 0.5) * FIELD.half * 2, v = (j / nz - 0.5) * FIELD.deep * 2, h = heightAt(u, v);
      positions.push(u, h, v);
      colours.push(...tintAt(u, v, h));
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i, b = a + nx + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('color', floats(colours, 3));
  g.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The table's own materials, where the rooms' have none: the field, its water, the models' stone and roofs, the
 *  pieces' lacquers, canvas, the woods. Made once. */
interface Own {
  field: Material; water: Material; stone: Material; roof: Material; ours: Material; theirs: Material; canvas: Material;
  leaf: Material; bark: Material; rock: Material; gilt: Material; plank: Material;
}
let own: Own | undefined;
const ownMats = (): Own => (own ??= {
  field: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 }),
  water: new LitMaterial({ color: 0x2c5a76, roughness: 0.12, metalness: 0.15, envMapIntensity: 1.4 }),
  stone: new LitMaterial({ color: 0xc4b8a2, roughness: 0.85 }),
  roof: new LitMaterial({ color: 0x8a2e24, roughness: 0.7 }),
  ours: new LitMaterial({ color: 0xb02428, roughness: 0.35, envMapIntensity: 1.2 }),
  theirs: new LitMaterial({ color: 0x24262c, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.2 }),
  canvas: new LitMaterial({ color: 0xd8ccae, roughness: 0.9 }),
  leaf: new LitMaterial({ color: 0x3e5a2c, roughness: 0.9 }),
  bark: new LitMaterial({ color: 0x4a3626, roughness: 0.9 }),
  rock: new LitMaterial({ color: 0x8c8678, roughness: 0.9 }),
  gilt: new LitMaterial({ color: 0xe8b84c, metalness: 0.9, roughness: 0.3 }),
  plank: new LitMaterial({ color: 0x7a5636, roughness: 0.8 }),
});

/** A mesh of `geo` in `mat` at (x, y, z) in `g`, casting and taking shadows. */
function put(g: Node, geo: Geometry, mat: Material, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** The table's frame: four turned legs, an apron with brass bosses, stretchers, the top's board, the rim and its
 *  ledges, a moulding round its edge, brass on the rim's corners and a brass line round the field. */
function buildFrame(t: Node, M: Mats): void {
  const { half, deep, top, sand, legs } = WAR_TABLE;
  const leg = turned([[0, 0], [0.06, 0], [0.065, 0.03], [0.05, 0.06], [0.042, 0.12], [0.055, 0.2], [0.06, 0.28],
    [0.048, 0.36], [0.036, 0.44], [0.05, 0.47], [0.05, 0.5], [0.04, 0.53], [0.044, 0.58], [0.055, 0.6], [0.055, legs],
    [0, legs]], 14);
  const lx = half - 0.13, lz = deep - 0.13;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(t, leg, M.timber, sx * lx, 0, sz * lz);
  // (the apron, set in from the top's edge; a brass boss in each long side's middle)
  for (const sz of [-1, 1]) {
    box(t, lx * 2, 0.13, 0.05, 0, legs - 0.13, sz * lz, M.panel);
    put(t, shapes.cylinder(0.05, 0.05, 0.012, 20).rotateX(Math.PI / 2), M.brass, 0, legs - 0.065, sz * (lz + 0.03)).castShadow = false;
    put(t, shapes.torus(0.05, 0.006, 6, 20), M.brass, 0, legs - 0.065, sz * (lz + 0.036));
  }
  for (const sx of [-1, 1]) box(t, 0.05, 0.13, lz * 2, sx * lx, legs - 0.13, 0, M.panel);
  // (the stretchers: one across between each end's legs, one along under the middle)
  for (const sx of [-1, 1]) box(t, 0.05, 0.05, lz * 2, sx * lx, 0.16, 0, M.timber);
  box(t, lx * 2, 0.05, 0.05, 0, 0.16, 0, M.timber);
  // (the top's board, its edge a little proud of the apron)
  box(t, half * 2, 0.05, deep * 2, 0, legs, 0, M.panel);
  // (the bed under the sand, hidden by it)
  box(t, FIELD.half * 2, sand - legs - 0.05, FIELD.deep * 2, 0, legs + 0.05, FIELD.z, M.timber);
  // (the rim: its ledges, oak, their top the table's)
  const rimFoot = legs + 0.05, rimHigh = top - rimFoot;
  box(t, half * 2, rimHigh, LEDGE.near, 0, rimFoot, deep - LEDGE.near / 2, M.oak);
  box(t, half * 2, rimHigh, LEDGE.far, 0, rimFoot, -deep + LEDGE.far / 2, M.oak);
  for (const sx of [-1, 1]) box(t, LEDGE.end, rimHigh, FIELD.deep * 2, sx * (half - LEDGE.end / 2), rimFoot, FIELD.z, M.oak);
  // (a moulding round the top's edge, a shade darker)
  for (const sz of [-1, 1]) box(t, half * 2 + 0.02, 0.022, 0.02, 0, top - 0.04, sz * (deep + 0.005), M.timber);
  for (const sx of [-1, 1]) box(t, 0.02, 0.022, deep * 2 + 0.02, sx * (half + 0.005), top - 0.04, 0, M.timber);
  // (a brass line round the field at the rim's inner edge)
  const inZ0 = FIELD.z - FIELD.deep, inZ1 = FIELD.z + FIELD.deep;
  for (const z of [inZ0, inZ1]) box(t, FIELD.half * 2 + 0.012, 0.004, 0.012, 0, top, z, M.brass, false).castShadow = false;
  for (const sx of [-1, 1]) box(t, 0.012, 0.004, FIELD.deep * 2, sx * FIELD.half, top, FIELD.z, M.brass, false).castShadow = false;
  // (brass caps on the rim's four corners, studded)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(t, 0.1, 0.004, 0.1, sx * (half - 0.05), top, sz * (deep - 0.05), M.brass, false).castShadow = false;
    put(t, shapes.sphere(0.012, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.brass, sx * (half - 0.05), top + 0.004, sz * (deep - 0.05));
  }
}

/** The field on the sand: its heightfield and its water. */
function buildField(t: Node, O: Own): void {
  const { sand } = WAR_TABLE;
  put(t, fieldGeometry(), O.field, 0, sand, FIELD.z).castShadow = false;
  const water = shapes.plane(FIELD.half * 2 - 0.02, FIELD.deep * 2 - 0.02).rotateX(-Math.PI / 2);
  put(t, water, O.water, 0, sand + WATER, FIELD.z).castShadow = false;
}

/** (u, v) on the field to the table's frame, standing on the field there (`over` it). */
const onField = (u: number, v: number, over = 0): [number, number, number] => [u, WAR_TABLE.sand + heightAt(u, v) + over, v + FIELD.z];

/** The castle on its mound: four walls, battlemented, round towers at their corners under red caps, a gatehouse
 *  toward the river, a keep in its yard with the defenders' banner, a hall against the near wall. */
function buildCastle(t: Node, M: Mats, O: Own): void {
  const [cu, cv] = CASTLE.at, h = CASTLE.half, [, y] = onField(cu, cv), z = cv + FIELD.z;
  const WALL = { high: 0.05, thick: 0.016 }, foot = y - 0.004;
  /** a wall's run from (x, zz), `w` along x or `d` along z, battlemented along its top */
  const wall = (x: number, zz: number, w: number, d: number): void => {
    box(t, w, WALL.high, d, x, foot, zz, O.stone, false);
    const along = w > d, n = Math.max(1, Math.round(Math.max(w, d) / 0.022));
    for (let k = 0; k < n; k += 2) {
      const s = (k + 0.5) / n - 0.5;
      box(t, along ? 0.011 : WALL.thick, 0.012, along ? WALL.thick : 0.011,
        x + (along ? s * w : 0), foot + WALL.high, zz + (along ? 0 : s * d), O.stone, false);
    }
  };
  // (the far wall in two, round the gate)
  const gate = 0.05, part = h - gate / 2;
  for (const sx of [-1, 1]) wall(cu + sx * (gate / 2 + part / 2), z - h, part, WALL.thick);
  wall(cu, z + h, h * 2, WALL.thick);
  for (const sx of [-1, 1]) wall(cu + sx * h, z, WALL.thick, h * 2);
  // (the gatehouse: two squat towers either side of the gate, its door shut, dark)
  box(t, gate, 0.036, 0.006, cu, foot, z - h - 0.004, M.dark, false);
  for (const sx of [-1, 1]) box(t, 0.026, 0.07, 0.03, cu + sx * (gate / 2 + 0.013), foot, z - h, O.stone, false);
  box(t, gate + 0.052, 0.012, 0.03, cu, foot + 0.058, z - h, O.stone, false);
  // (the corner towers, round, under conical red caps)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    drum(t, 0.024, 0.027, 0.082, cu + sx * h, foot, z + sz * h, O.stone, 12);
    drum(t, 0.03, 0.03, 0.008, cu + sx * h, foot + 0.082, z + sz * h, O.stone, 12);
    put(t, shapes.cone(0.032, 0.05, 12), O.roof, cu + sx * h, foot + 0.09 + 0.025, z + sz * h);
  }
  // (the keep: a tall square tower, its pyramid roof, the defenders' banner over it)
  const kx = cu + 0.01, kz = z + 0.02;
  box(t, 0.07, 0.11, 0.07, kx, foot, kz, O.stone, false);
  box(t, 0.078, 0.01, 0.078, kx, foot + 0.11, kz, O.stone, false);
  put(t, shapes.cone(0.058, 0.06, 4), O.roof, kx, foot + 0.12 + 0.03, kz).rotation.y = Math.PI / 4;
  put(t, shapes.cylinder(0.0025, 0.0025, 0.09, 6), M.brass, kx, foot + 0.18, kz);
  box(t, 0.05, 0.03, 0.003, kx + 0.026, foot + 0.19, kz, O.ours, false).rotation.y = 0.25;
  // (a little hall against the near wall, its roof red)
  box(t, 0.08, 0.04, 0.04, cu - 0.03, foot, z + h - 0.035, O.stone, false);
  const hall = put(t, shapes.cylinder(0.026, 0.026, 0.084, 3).rotateZ(Math.PI / 2), O.roof, cu - 0.03, foot + 0.05, z + h - 0.035);
  hall.scale.set(1, 0.7, 0.9);
}

/** The bridge where the road crosses the river: a deck of planks on piers, a rail either side. */
function buildBridge(t: Node, M: Mats, O: Own): void {
  const u = BRIDGE_U, v = riverZ(u), banks = Math.max(onField(u, v - 0.07)[1], onField(u, v + 0.07)[1]);
  const g = new Node();
  g.position.set(u, banks - 0.004, v + FIELD.z);
  g.rotation.y = 0.45;
  t.add(g);
  box(g, 0.05, 0.008, 0.16, 0, 0, 0, O.plank);
  for (let k = -3; k <= 3; k++) box(g, 0.056, 0.003, 0.014, 0, 0.008, k * 0.021, O.plank, false);
  for (const sx of [-1, 1]) {
    box(g, 0.004, 0.004, 0.16, sx * 0.025, 0.024, 0, O.plank, false);
    for (let k = -2; k <= 2; k++) box(g, 0.004, 0.018, 0.004, sx * 0.025, 0.008, k * 0.036, O.plank, false);
  }
  for (const sz of [-1, 1]) box(g, 0.044, 0.03, 0.012, 0, -0.03, sz * 0.032, M.timber, false);
}

/** The foes' camp: tents round their leader's, larger, a dark standard on it; a line of stakes on its river side. */
function buildCamp(t: Node, M: Mats, O: Own): void {
  CAMP.forEach(([u, v], k) => {
    const s = k === 0 ? 1.45 : 1, [x, y, z] = onField(u, v, -0.004);
    put(t, shapes.cone(0.036 * s, 0.05 * s, k === 0 ? 8 : 4), O.canvas, x, y + 0.025 * s, z).rotation.y = k * 0.7;
    if (k === 0) {
      put(t, shapes.cylinder(0.002, 0.002, 0.07, 5), M.iron, x, y + 0.08, z);
      box(t, 0.036, 0.024, 0.003, x + 0.019, y + 0.087, z, O.theirs, false).rotation.y = -0.3;
    }
  });
  for (let k = 0; k < 12; k++) {
    const [x, y, z] = onField(-0.5 + k * 0.03, -0.22 - 0.03 * Math.sin(k * 0.6));
    put(t, shapes.cone(0.004, 0.034, 5), O.plank, x, y + 0.012, z).rotation.x = -0.35;
  }
}

/** The woods and the rocks: trees as one mesh of trunks and one of crowns, the rocks as one, scattered by a seed. */
function buildWoods(t: Node, O: Own): void {
  const rng = mulberry(995), trunks: Geometry[] = [], crowns: Geometry[] = [], rocks: Geometry[] = [];
  const clear = (u: number, v: number): boolean => wetness(u, v) < 0.05 && offLine(u, v, ROAD) > 0.035 &&
    Math.max(Math.abs(u - CASTLE.at[0]), Math.abs(v - CASTLE.at[1])) > CASTLE.half + 0.05 &&
    Math.abs(u) < FIELD.half - 0.03 && Math.abs(v) < FIELD.deep - 0.03 &&
    CAMP.every(([cu, cv]) => Math.hypot(u - cu, v - cv) > 0.05);
  for (const w of WOODS) {
    for (let k = 0, tries = 0; k < w.n && tries < w.n * 8; tries++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * w.r, u = w.at[0] + Math.cos(a) * r, v = w.at[1] + Math.sin(a) * r;
      if (!clear(u, v)) continue;
      k++;
      const [x, y, z] = onField(u, v), s = 0.8 + rng() * 0.45;
      trunks.push(shapes.cylinder(0.004 * s, 0.006 * s, 0.03 * s, 5).translate(x, y + 0.012 * s, z));
      // (a pine's two tiers, or a broadleaf's round crown)
      if (rng() < 0.65) {
        crowns.push(shapes.cone(0.026 * s, 0.05 * s, 7).rotateY(rng() * 3).translate(x, y + 0.045 * s, z));
        crowns.push(shapes.cone(0.019 * s, 0.04 * s, 7).rotateY(rng() * 3).translate(x, y + 0.07 * s, z));
      } else {
        crowns.push(shapes.icosahedron(0.026 * s, 1).scale(1, 1.15, 1).rotateY(rng() * 3).translate(x, y + 0.055 * s, z));
      }
    }
  }
  for (let k = 0, tries = 0; k < 16 && tries < 200; tries++) {
    const hill = HILLS[k % HILLS.length], a = rng() * Math.PI * 2, r = rng() * hill.r * 1.1;
    const u = hill.at[0] + Math.cos(a) * r, v = hill.at[1] + Math.sin(a) * r;
    if (!clear(u, v)) continue;
    k++;
    const [x, y, z] = onField(u, v), s = 0.008 + rng() * 0.012;
    rocks.push(shapes.icosahedron(1, 0).scale(s, s * (0.55 + rng() * 0.3), s * (0.8 + rng() * 0.4)).rotateY(rng() * 3).translate(x, y + s * 0.2, z));
  }
  for (const [parts, mat] of [[trunks, O.bark], [crowns, O.leaf], [rocks, O.rock]] as const) {
    const one = parts.length ? mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))) : null;
    if (one) put(t, one, mat, 0, 0, 0);
  }
}

/** The pieces: turned pawns, the defenders' red, the foes' black, the foes' leader taller under a gilt crown; a
 *  pennant on a pin by each band. */
function buildPieces(t: Node, M: Mats, O: Own): void {
  const pawn = turned([[0.017, 0], [0.017, 0.006], [0.011, 0.011], [0.007, 0.03], [0.012, 0.034], [0.001, 0.036]], 14);
  const head = shapes.sphere(0.0095, 12, 8);
  const piece = (u: number, v: number, mat: Material, size = 1): void => {
    const p = new Node();
    p.position.set(...onField(u, v, -0.002));
    p.scale.setScalar(size);
    put(p, pawn, mat, 0, 0, 0);
    put(p, head, mat, 0, 0.043, 0);
    t.add(p);
  };
  for (const [u, v] of OURS) piece(u, v, O.ours);
  for (const [u, v] of THEIRS) piece(u, v, O.theirs);
  const LEAD = 1.7;
  piece(LEADER[0], LEADER[1], O.theirs, LEAD);
  const [lx, ly, lz] = onField(LEADER[0], LEADER[1], -0.002), crown = ly + 0.052 * LEAD;
  put(t, shapes.torus(0.011, 0.003, 5, 14).rotateX(Math.PI / 2), O.gilt, lx, crown, lz);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    put(t, shapes.cone(0.003, 0.01, 4), O.gilt, lx + Math.cos(a) * 0.011, crown + 0.006, lz + Math.sin(a) * 0.011);
  }
  const pennants: readonly [UV, boolean][] = [[[0.14, 0.22], true], [[0.6, 0.26], true], [[0.08, -0.27], false],
    [[0.52, -0.1], false], [[-0.55, -0.17], false]];
  for (const [[u, v], ours] of pennants) {
    const [x, y, z] = onField(u, v);
    put(t, shapes.cylinder(0.002, 0.002, 0.1, 5), M.brass, x, y + 0.05, z);
    box(t, 0.04, 0.024, 0.002, x + 0.02, y + 0.074, z, ours ? O.ours : O.theirs, false).rotation.y = ours ? 0.25 : -0.3;
  }
}

/** A lacquered arrow laid on the field along `course`: a ribbon over the ground, its tail narrow, its head a wide point. */
function arrowGeometry(course: readonly UV[]): Geometry {
  const curve = new CatmullRom3(course.map(([u, v]) => new Vec3(u, 0, v)));
  const N = 28, HEAD = 0.25, SHAFT = 0.013, WIDE = 0.034, positions: number[] = [], index: number[] = [];
  for (let k = 0; k <= N; k++) {
    const s = k / N, p = curve.getPointAt(s), d = curve.getTangentAt(s);
    const side = new Vec3(-d.z, 0, d.x).normalize();
    const head = s > 1 - HEAD ? (1 - s) / HEAD : -1;
    const w = head >= 0 ? WIDE * head : SHAFT * Math.min(1, 0.6 + s * 3);
    const y = heightAt(p.x, p.z) + 0.004;
    positions.push(p.x - side.x * w, y, p.z - side.z * w, p.x + side.x * w, y, p.z + side.z * w);
    if (k > 0) {
      const a = (k - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The arrows of the battle as planned: the foes' advances in black, the defenders' sally in red. */
function buildArrows(t: Node, O: Own): void {
  for (const a of ARROWS) put(t, arrowGeometry(a.course), a.ours ? O.ours : O.theirs, 0, WAR_TABLE.sand, FIELD.z).castShadow = false;
}

/** What lies on the ledges: on the far one the hourglass the trials are timed by, a spyglass and a candle in a brass
 *  stick; on the near one an inkwell set, a rolled map tied with a cord, and the order of battle under a dagger. */
function buildLedges(t: Node, M: Mats, O: Own): void {
  const { half, deep, top } = WAR_TABLE;
  const farZ = -deep + LEDGE.far / 2, nearZ = deep - LEDGE.near / 2;
  const at = (x: number, z: number, turn: number, scale = 1): Node => {
    const n = new Node();
    n.position.set(x, top + 0.004, z);
    n.rotation.y = turn;
    n.scale.setScalar(scale);
    t.add(n);
    return n;
  };
  hourglass(at(-half + 0.34, farZ, 0.4, 1.1), M);
  spyglass(at(0.18, farZ + 0.01, 0.15), M);
  // (a brass stick with its candle, lit, no light of its own: the room's chandeliers light the table)
  const cx = half - 0.3, cz = farZ;
  drum(t, 0.045, 0.055, 0.012, cx, top, cz, M.brass, 16);
  drum(t, 0.011, 0.016, 0.1, cx, top + 0.012, cz, M.brass, 10);
  drum(t, 0.03, 0.014, 0.014, cx, top + 0.112, cz, M.brass, 12);
  candle(t, M, cx, top + 0.126, cz, 0.12);
  inkwellSet(at(-half + 0.36, nearZ, -0.2, 0.85), M);
  // (the map rolled, tied in its middle)
  const mx = half - 0.34, mz = nearZ + 0.01;
  put(t, shapes.cylinder(0.03, 0.03, 0.36, 16).rotateZ(Math.PI / 2), M.paper, mx, top + 0.03, mz).rotation.y = 0.12;
  put(t, shapes.torus(0.031, 0.003, 5, 16).rotateY(Math.PI / 2), O.roof, mx, top + 0.03, mz).rotation.y = 0.12;
  // (the order of battle: a sheet laid flat, its two bands' musters, a dagger across it to hold it down)
  const order = writing(M, 384, 192, 0.3, 0.15);
  order.mesh.rotation.set(-Math.PI / 2, 0, 0.05);
  order.mesh.position.set(0.12, top + 0.003, nearZ + 0.005);
  order.mesh.receiveShadow = true;
  t.add(order.mesh);
  order.write((cx2, w, h) => {
    cx2.fillStyle = '#e8d8b0'; cx2.fillRect(0, 0, w, h);
    cx2.strokeStyle = 'rgba(90,60,30,0.5)'; cx2.lineWidth = 3; cx2.strokeRect(8, 8, w - 16, h - 16);
    cx2.fillStyle = '#4a2a14'; cx2.textAlign = 'center'; cx2.font = `700 26px ${DISPLAY}`;
    cx2.fillText('ORDER OF BATTLE', w / 2, 42, w - 40);
    cx2.strokeStyle = 'rgba(74,42,20,0.55)'; cx2.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      for (const sx of [0, 1]) {
        const x0 = 30 + sx * (w / 2), y0 = 76 + k * 24;
        cx2.beginPath(); cx2.moveTo(x0, y0); cx2.lineTo(x0 + w / 2 - 60 - (k * 13) % 40, y0); cx2.stroke();
      }
    }
    cx2.fillStyle = '#a8262a'; cx2.beginPath(); cx2.arc(w - 44, h - 38, 16, 0, Math.PI * 2); cx2.fill();
  });
  const dagger = new Node();
  dagger.position.set(0.14, top + 0.012, nearZ + 0.02);
  dagger.rotation.y = 0.5;
  t.add(dagger);
  put(dagger, shapes.cone(0.012, 0.17, 4).rotateZ(-Math.PI / 2), M.iron, 0.085, 0, 0).scale.set(1, 0.25, 1);
  put(dagger, shapes.box(0.008, 0.006, 0.06), M.brass, 0, 0, 0);
  put(dagger, shapes.cylinder(0.007, 0.008, 0.07, 8).rotateZ(Math.PI / 2), M.leather, -0.04, 0, 0);
  put(dagger, shapes.sphere(0.01, 8, 6), M.brass, -0.078, 0, 0);
}

/** The war table built into `g` at (x, z), its long sides along x, its near side +z; what keeps bodies off it into
 *  `obstacles`. */
export function buildWarTable(g: Node, M: Mats, x: number, z: number, obstacles: Obstacle[]): Node {
  const O = ownMats(), t = new Node();
  t.name = 'war table';
  t.position.set(x, 0, z);
  g.add(t);
  buildFrame(t, M);
  buildField(t, O);
  buildCastle(t, M, O);
  buildBridge(t, M, O);
  buildCamp(t, M, O);
  buildWoods(t, O);
  buildPieces(t, M, O);
  buildArrows(t, O);
  buildLedges(t, M, O);
  const { half, deep, top } = WAR_TABLE;
  for (const dx of [-0.75, -0.25, 0.25, 0.75]) obstacles.push({ x: x + dx * half, z, r: deep + 0.08, h: top });
  return t;
}
