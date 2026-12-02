// The house of records' reading desk's top (world/houses/records.ts builds the desk): what a clerk keeps on it, each
// resting on the top or on what's under it (from play, Kenneth's, of plain cylinders crossing through each other with a
// candle standing on one: "make them real rolled parchments... the candle on the table or in a holder... a few fitting
// items too"). Its reader sits on the stool west of it, so the ledger reads from there. Its end by the hearth is a
// display spot for a curio (`DISPLAY_SPOTS.desk`, data/decor.ts), kept clear.
import { DoubleSide, Euler, Geometry, LitMaterial, Material, Mesh, Node, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { CANDLE, candle, drum, inkedPage, writing, type Mats } from './rooms';

/** the desk's top: its height, and its middle (x across it from the stool to the wall, z along it) */
export interface DeskTop { x: number; z: number; top: number }

/** a rolled parchment's radius and length (m); where the pile lies from the desk's middle (across, along it): the two
 *  below side by side and one in the groove between them, lying along the desk, broadside to the room (lying across
 *  it, seen from the room end on, they read as rolls standing up) */
const ROLL = { r: 0.022, long: 0.28 };
const PILE = { across: 0.06, along: 0.4 };

type P3 = [number, number, number];

/** A mesh of `geo` in `mat` at `at`, turned `rot`, casting and taking shadows, added to `g`. */
function put(g: Node, geo: Geometry, mat: Material, at: P3, rot: P3 = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geo, mat);
  mesh.position.set(...at);
  mesh.rotation.set(...rot);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** The desk's own materials: parchment, its rolled ends' shade, sealing wax, a ribbon, glass, a feather. */
function deskMats(): Record<'parchment' | 'rolled' | 'wax' | 'ribbon' | 'ink' | 'feather', LitMaterial> {
  return {
    parchment: new LitMaterial({ color: 0xe4d2a6, roughness: 0.85 }),
    rolled: new LitMaterial({ color: 0xb89c6a, roughness: 0.9 }),
    wax: new LitMaterial({ color: 0x8a1414, roughness: 0.45 }),
    ribbon: new LitMaterial({ color: 0x6a1a20, roughness: 0.8 }),
    ink: new LitMaterial({ color: 0x14181e, roughness: 0.15, metalness: 0.1 }),
    feather: new LitMaterial({ color: 0xf0ece0, roughness: 0.8, side: DoubleSide }),
  };
}

/**
 * A rolled parchment lying along x with its middle at `at`: the roll, its ends showing the turns of the sheet (a pale
 * ring round a darker spiral and the hole down its core), the sheet's loose edge along its side, a ribbon tied round
 * its middle.
 */
function rolledParchment(g: Node, D: ReturnType<typeof deskMats>, at: P3, yaw: number): void {
  const roll = new Node();
  roll.position.set(...at);
  roll.rotation.y = yaw;
  g.add(roll);
  put(roll, shapes.cylinder(ROLL.r, ROLL.r, ROLL.long, 18, 1, true).rotateZ(Math.PI / 2), D.parchment, [0, 0, 0]);
  for (const sx of [-1, 1]) {
    const end = sx * ROLL.long / 2;
    // (the end: the outer turns, then the inner ones a little in, then the core's hole)
    put(roll, shapes.ring(ROLL.r * 0.55, ROLL.r, 18).rotateY(sx * Math.PI / 2), D.parchment, [end, 0, 0]);
    put(roll, shapes.ring(ROLL.r * 0.2, ROLL.r * 0.55, 16).rotateY(sx * Math.PI / 2), D.rolled,
      [end - sx * 0.002, 0, 0]);
    put(roll, shapes.circle(ROLL.r * 0.2, 10).rotateY(sx * Math.PI / 2), D.ink, [end - sx * 0.006, 0, 0]);
  }
  // (the sheet's loose edge, a strip lying on the roll's side, and the ribbon round its middle)
  put(roll, shapes.box(ROLL.long * 0.96, 0.0012, 0.012), D.parchment, [0, ROLL.r * 0.72, ROLL.r * 0.7],
    [Math.PI / 4, 0, 0]);
  put(roll, shapes.torus(ROLL.r + 0.001, 0.0016, 6, 20).rotateY(Math.PI / 2), D.ribbon, [0.02, 0, 0]);
}

/** The pile of parchments: two side by side on the top, touching, and one lying in the groove between them, its
 *  middle where it meets both (`PILE`), each along the desk. */
function parchments(g: Node, D: ReturnType<typeof deskMats>, desk: DeskTop): void {
  const x = desk.x + PILE.across, z = desk.z + PILE.along, y = desk.top + ROLL.r;
  const along = Math.PI / 2;
  rolledParchment(g, D, [x - ROLL.r, y, z], along);
  rolledParchment(g, D, [x + ROLL.r, y, z], along);
  // (in the groove: its middle over the two's, two radii from each, so 2r * sin 60 over them)
  rolledParchment(g, D, [x, y + ROLL.r * 2 * Math.sin(Math.PI / 3), z - 0.025], along);
}

/** An open ledger lying flat for the reader west of the desk: its spine along x, its pages left and right of it along
 *  z, each inked, its cover under them. */
function ledger(g: Node, M: Mats, D: ReturnType<typeof deskMats>, at: P3): void {
  const [x, y, z] = at;
  put(g, shapes.box(0.25, 0.008, 0.37), M.leather, [x, y + 0.004, z]);
  for (const side of [-1, 1]) {
    put(g, shapes.box(0.235, 0.018, 0.172), D.parchment, [x, y + 0.008 + 0.009, z + side * 0.088]);
    const page = writing(M, 256, 192, 0.17, 0.225);
    // (laid face up on its stack, its top toward the wall: the reader sits west of the desk)
    page.mesh.rotation.order = 'YXZ';
    page.mesh.rotation.set(-Math.PI / 2, -Math.PI / 2, 0);
    page.mesh.position.set(x, y + 0.0265, z + side * 0.088);
    page.write((cx, w, h) => inkedPage(cx, w, h, side < 0, side < 0 ? 51 : 53));
    g.add(page.mesh);
  }
}

/** An inkwell of dark glass with a brass collar, a quill standing in it leaning back. */
function inkwell(g: Node, M: Mats, D: ReturnType<typeof deskMats>, at: P3): void {
  const [x, y, z] = at;
  const pot = shapes.lathe([[0, 0], [0.033, 0], [0.036, 0.008], [0.034, 0.04], [0.02, 0.05], [0.014, 0.052],
    [0.014, 0.06], [0, 0.06]].map(([r, h]) => new Vec2(r, h)), 20);
  put(g, pot, D.ink, [x, y, z]);
  drum(g, 0.0165, 0.0165, 0.008, x, y + 0.054, z, M.brass, 14);
  // (the quill: its shaft from the ink up and back, its vane down the upper part of it)
  const lean = new Euler(0.3, 0, -0.45);
  const quill = new Node();
  quill.position.set(x, y + 0.02, z);
  quill.rotation.copy(lean);
  g.add(quill);
  put(quill, shapes.cylinder(0.0018, 0.0012, 0.27, 6), D.feather, [0, 0.135, 0]);
  const vane = shapes.sphere(1, 12, 6).scale(0.014, 0.09, 0.0015);
  put(quill, vane, D.feather, [0.008, 0.18, 0]);
}

/** A brass seal standing on its face on a walnut handle, a stick of red sealing wax lying by it, and a folded letter
 *  sealed with the wax. */
function sealAndLetter(g: Node, M: Mats, D: ReturnType<typeof deskMats>, seal: P3, letter: P3): void {
  const [sx, sy, sz] = seal;
  drum(g, 0.017, 0.017, 0.012, sx, sy, sz, M.brass, 16);
  const handle = shapes.lathe([[0.008, 0], [0.012, 0.01], [0.007, 0.03], [0.011, 0.05], [0.013, 0.06],
    [0, 0.068]].map(([r, h]) => new Vec2(r, h)), 14);
  put(g, handle, M.timber, [sx, sy + 0.012, sz]);
  put(g, shapes.cylinder(0.006, 0.006, 0.09, 8).rotateZ(Math.PI / 2), D.wax, [sx - 0.06, sy + 0.006, sz + 0.035],
    [0, 0.5, 0]);
  const [lx, ly, lz] = letter;
  put(g, shapes.box(0.11, 0.004, 0.075), D.parchment, [lx, ly + 0.002, lz], [0, 0.25, 0]);
  put(g, shapes.cylinder(0.011, 0.012, 0.003, 14), D.wax, [lx, ly + 0.0055, lz]);
}

/** A candle in a brass holder: a dish with a rim and a ring to carry it by, a socket, the candle in it and its light
 *  (the desk's, one of the room's ten). */
function candleHolder(g: Node, M: Mats, at: P3): void {
  const [x, y, z] = at;
  const dish = shapes.lathe([[0, 0], [0.05, 0], [0.055, 0.008], [0.052, 0.012], [0.046, 0.006], [0.014, 0.006],
    [0.014, 0.03], [0, 0.03]].map(([r, h]) => new Vec2(r, h)), 20);
  put(g, dish, M.brass, [x, y, z]);
  put(g, shapes.torus(0.016, 0.003, 6, 14), M.brass, [x - 0.06, y + 0.012, z]);
  candle(g, M, x, y + 0.03, z, 0.14, CANDLE);
}

/** What stands on the reading desk's top (`desk`), each resting on it or on what's under it. */
export function dressDesk(g: Node, M: Mats, desk: DeskTop): void {
  const D = deskMats();
  const y = desk.top;
  // (the desk runs along z from 1.65 to 2.75 by the door: its end by the hearth, z under 2.0, is the curio's spot)
  ledger(g, M, D, [desk.x - 0.09, y, desk.z + 0.05]);
  inkwell(g, M, D, [desk.x + 0.2, y, desk.z + 0.14]);
  sealAndLetter(g, M, D, [desk.x + 0.22, y, desk.z - 0.12], [desk.x - 0.2, y, desk.z + 0.42]);
  parchments(g, D, desk);
  candleHolder(g, M, [desk.x + 0.23, y, desk.z - 0.42]);
}
