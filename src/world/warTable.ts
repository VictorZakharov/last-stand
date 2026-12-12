// The war table in the Homestead (data/houses/records.ts, its object `warTable`; built across the opening between the
// Hall of Records and the living room, on its rug, by world/houses/records.ts): where the party picks a trial or sets
// up a battle of its own (#995, #981). A long oak table on four turned legs, an apron and stretchers under it, brass at
// its corners; its top a sand table framed in a raised rim, wide ledges along its long sides. On the sand, the Known
// Lands in relief (world/warTableMap.ts), as the chart in the library has them: their coasts and isles in the sea, the
// ranges, the river, the Thornwood, Wardenhollow and the Crypt's castle, and the war planned on them. On the ledges: a
// brass hourglass for the clock the trials run on, a spyglass, a candle, an inkwell set, a rolled map and the order of
// battle under a dagger. From Kenneth's review of the village's trestle table, "we need a better model, and place war
// table at house -- Homestead, in middle somwhere", and of the first one built, "the table should have an actual map
// of the scene that the game is based in ... in 3d on the table".
import { LitMaterial, type Geometry, type Material, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Obstacle } from '../types';
import { turned } from './decorKit';
import { model as hourglass } from './decor/hourglass';
import { model as inkwellSet } from './decor/inkwellSet';
import { model as spyglass } from './decor/spyglass';
import { box, candle, DISPLAY, drum, type Mats, writing } from './rooms';
import { buildKnownLands } from './warTableMap';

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

/** The table's own material, where the rooms' have none: the red of the map's cord. Made once. */
interface Own { cord: Material }
let own: Own | undefined;
const ownMats = (): Own => (own ??= { cord: new LitMaterial({ color: 0x8a2e24, roughness: 0.7 }) });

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
  put(t, shapes.torus(0.031, 0.003, 5, 16).rotateY(Math.PI / 2), O.cord, mx, top + 0.03, mz).rotation.y = 0.12;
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

/** A brass plate on the near rim's face, under the player's hands, naming the map: "THE KNOWN LANDS". */
function buildPlate(t: Node, M: Mats): void {
  const { deep, legs, top } = WAR_TABLE, y = (legs + 0.05 + top) / 2 - 0.004, z = deep + 0.002;
  box(t, 0.4, 0.07, 0.006, 0, y - 0.035, z, M.brass, false);
  for (const sx of [-1, 1]) put(t, shapes.sphere(0.005, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), M.brass, sx * 0.18, y, z + 0.003);
  const name = writing(M, 640, 96, 0.33, 0.05);
  name.mesh.position.set(0, y, z + 0.0035);
  t.add(name.mesh);
  name.write((cx, w, h) => {
    const g = cx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f2cf74'); g.addColorStop(0.5, '#c8973c'); g.addColorStop(1, '#8e6424');
    cx.fillStyle = g; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = 'rgba(70,44,12,0.7)'; cx.lineWidth = 3; cx.strokeRect(6, 6, w - 12, h - 12);
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `700 54px ${DISPLAY}`;
    cx.fillStyle = 'rgba(255,236,180,0.6)'; cx.fillText('THE KNOWN LANDS', w / 2, h / 2 + 2, w - 60);
    cx.fillStyle = '#3a2408'; cx.fillText('THE KNOWN LANDS', w / 2, h / 2, w - 60);
  });
}

/** The war table built into `g` at (x, z), its long sides along x, its near side +z; what keeps bodies off it into
 *  `obstacles`. */
export function buildWarTable(g: Node, M: Mats, x: number, z: number, obstacles: Obstacle[]): Node {
  const O = ownMats(), t = new Node();
  t.name = 'war table';
  t.position.set(x, 0, z);
  g.add(t);
  buildFrame(t, M);
  buildKnownLands(t, M, { ...FIELD, sand: WAR_TABLE.sand });
  buildLedges(t, M, O);
  buildPlate(t, M);
  const { half, deep, top } = WAR_TABLE;
  for (const dx of [-0.75, -0.25, 0.25, 0.75]) obstacles.push({ x: x + dx * half, z, r: deep + 0.08, h: top });
  return t;
}
