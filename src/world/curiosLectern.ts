// The house of records' curios lectern (from play, Kenneth's: like the chronicle's lectern, "just have it look slightly
// different, more obvious for what it does"): where the curios' placement menu is opened (`arrangeObject` in
// data/decor.ts, ui/screens/curios). It stands at the west wall by the door, where the room's save-slot pedestal stood
// (Kenneth's: "swap with save slot pedestal, we already got one near hall of heroes"). A smaller stand than the
// chronicle's: a round foot, a turned column with a brass plate reading CURIOS, a slanted desk holding the library's
// open book (world/openBook.ts), its pages the Register of Curios: what stands out, each curio's own sketch
// (world/registerSketches.ts) by its name and the spot it stands on, written again as the arrangement changes
// (`writeRegister`), no ribbon down its gutter (from play: "no red line down the spine"); a ledge at its side with a ring
// on a velvet cushion and one with a candle, the light of the room's ten the pedestal's candle held.
import { LitMaterial, Mesh, Node, Vec2, Vec3, type Texture } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ARRANGE_AT, DECOR, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId } from '../data/decor';
import { sketchOf } from './registerSketches';
import { fineMats, setStone } from './decorKit';
import { box, BODY, CANDLE, candle, DISPLAY, drum, parchment, writing, type Mats, type Room, type Writing } from './rooms';
import { COVER, openBook } from './openBook';
import { standing } from './solids';

/** the desk's height at its middle, its tilt toward the reader (rad), its size; the book's open size */
const DESK = { y: 0.98, tilt: 0.36, w: 0.52, d: 0.38 };
const BOOK = { size: 0.48 };

/** the register's rows a page, and its two pages as built (written again as the room's arrangement changes) */
const ROWS = 4;
let register: [Writing, Writing] | null = null;
/** what the register lists as it was last written, or null before its first write */
let registerListed: string | null = null;

/** One page of the register on parchment: the left one headed with the whole title, the right with how many stand out;
 *  then a row for each curio on display, its own sketch beside its name and the spot it stands on, in the room's words. */
function registerPage(cx: CanvasRenderingContext2D, w: number, h: number, left: boolean,
  rows: readonly (readonly [DecorId, SpotId])[], shown: number): void {
  parchment(cx, w, h, left ? 61 : 67);
  cx.fillStyle = '#3a200c';
  cx.textAlign = 'center';
  cx.textBaseline = 'top';
  cx.font = `700 ${Math.round(w * 0.075)}px ${DISPLAY}`;
  cx.fillText(left ? 'Register of Curios' : `On display: ${shown} of ${DISPLAY_MOST}`, w / 2, h * 0.05, w * 0.86);
  cx.fillStyle = '#7a4a1a';
  cx.fillRect(w * 0.1, h * 0.05 + w * 0.11, w * 0.8, 2);
  const top = h * 0.2, step = (h * 0.76) / ROWS;
  if (!rows.length) {
    cx.fillStyle = 'rgba(46,26,10,0.8)';
    cx.font = `italic 500 ${Math.round(w * 0.05)}px ${BODY}`;
    cx.fillText(left ? 'No curio stands out yet.' : 'Odo sells them in his shop.', w / 2, top + step, w * 0.84);
  }
  rows.forEach(([id, spot], k) => {
    const y = top + step * (k + 0.5);
    sketchOf(cx, id, w * 0.17, y, step * 0.7);
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    cx.fillStyle = '#2e1a0a';
    cx.font = `700 ${Math.round(w * 0.052)}px ${BODY}`;
    cx.fillText(DECOR[id].name, w * 0.33, y - step * 0.14, w * 0.62);
    cx.fillStyle = 'rgba(46,26,10,0.8)';
    cx.font = `italic 500 ${Math.round(w * 0.045)}px ${BODY}`;
    cx.fillText(DISPLAY_SPOTS[spot].name, w * 0.33, y + step * 0.16, w * 0.62);
    cx.fillStyle = 'rgba(90,50,20,0.35)';
    cx.fillRect(w * 0.08, y + step * 0.46, w * 0.84, 1);
  });
  const more = shown - ROWS * 2;
  if (!left && more > 0) {
    cx.textAlign = 'right';
    cx.textBaseline = 'bottom';
    cx.fillStyle = 'rgba(46,26,10,0.8)';
    cx.font = `italic 500 ${Math.round(w * 0.042)}px ${BODY}`;
    cx.fillText(`and ${more} more`, w * 0.92, h * 0.985, w * 0.6);
  }
}

/** The register written for the room's arrangement (world/homeDecor.ts `showHomeDecor`): the curios on display in
 *  the menu's order of their spots, the first `ROWS` on the left page and the next on the right. */
export function writeRegister(shown: ReadonlyMap<SpotId, DecorId>): void {
  const steps = writeRegisterSteps(shown);
  while (!steps.next().done);
}

/** `writeRegister` a page a step (each 4 to 5 ms: a room's finish as its door is held, #1506). */
export function* writeRegisterSteps(shown: ReadonlyMap<SpotId, DecorId>): Generator<void, void, undefined> {
  if (!register) return;
  const rows = SPOT_IDS.flatMap((spot): (readonly [DecorId, SpotId])[] => {
    const id = shown.get(spot);
    return id ? [[id, spot]] : [];
  });
  // (written only as what it lists changes: each write is its pages' pictures sent to the GPU again, some 35 ms of
  // the frame a display spot's card closed on with nothing moved; the owner's review of #1321)
  // (the fonts' state in it too: written before they came, it's written again once they have)
  const listed = `${document.fonts?.status} ${rows.map(([id, spot]) => `${spot}=${id}`).join(' ')}`;
  if (listed === registerListed) return;
  registerListed = listed;
  const [left, right] = register;
  left.write((cx, w, h) => registerPage(cx, w, h, true, rows.slice(0, ROWS), rows.length));
  yield;
  right.write((cx, w, h) => registerPage(cx, w, h, false, rows.slice(ROWS, ROWS * 2), rows.length));
}

/** The curios lectern built into the house of records (`room.group`, its circle into its obstacles), facing its reader
 *  at `ARRANGE_AT.stand`. */
export function curiosLectern(room: Room, M: Mats): void {
  const F = fineMats();
  const [x, z] = ARRANGE_AT.at;
  const [sx, sz] = ARRANGE_AT.stand;
  const g = new Node();
  g.name = 'curios lectern';
  g.position.set(x, 0, z);
  // (its reader at its +z: turned to where he stands)
  g.rotation.y = Math.atan2(sx - x, sz - z);
  room.group.add(g);
  // (its foot: a round step and a brass band; its column, turned, thinner than the chronicle's)
  drum(g, 0.22, 0.24, 0.05, 0, 0, 0, M.timber, 20);
  drum(g, 0.17, 0.19, 0.04, 0, 0.05, 0, M.oak, 20);
  drum(g, 0.172, 0.172, 0.01, 0, 0.088, 0, M.brass, 20).castShadow = false;
  const profile = [[0, 0], [0.08, 0], [0.08, 0.03], [0.055, 0.07], [0.05, 0.2], [0.065, 0.32], [0.045, 0.45],
    [0.05, 0.6], [0.06, 0.66], [0.045, 0.7], [0.045, 0.78], [0, 0.78]];
  const column = new Mesh(shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), 16), M.oak);
  column.position.y = 0.098;
  column.castShadow = column.receiveShadow = true;
  g.add(column);
  // (its brass plate on the column's front: CURIOS)
  const plate = writing(M, 256, 80, 0.12, 0.038);
  const brass = plate.mesh.material as LitMaterial;
  brass.metalness = 0.6;
  brass.roughness = 0.4;
  plate.write((cx, w, h) => {
    cx.fillStyle = '#c89a4a'; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#6a4a14'; cx.lineWidth = 5; cx.strokeRect(4, 4, w - 8, h - 8);
    cx.fillStyle = '#3a2408'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 40px ${DISPLAY}`;
    cx.fillText('CURIOS', w / 2, h / 2 + 2, w - 20);
  });
  plate.mesh.position.set(0, 0.42, 0.058);
  g.add(plate.mesh);
  // (the capital and the slanted desk, a lip along its foot)
  box(g, 0.26, 0.04, 0.2, 0, 0.87, 0, M.timber);
  const desk = new Node();
  desk.position.y = DESK.y;
  desk.rotation.x = DESK.tilt;
  g.add(desk);
  box(desk, DESK.w, 0.03, DESK.d, 0, -0.03, 0, M.oak);
  box(desk, DESK.w, 0.045, 0.025, 0, -0.03, DESK.d / 2, M.timber);
  box(g, 0.05, DESK.y - 0.89, 0.05, 0, 0.89, -0.02, M.timber);
  // (the register: the library's open book, models/book.ts, its two full pages drawn; flat page planes on tilted stacks
  // of pages had their inner halves under the stacks' raised edges, from play: "can't see the pages, only half")
  register = [writing(M, 384, 512, 0.2, 0.27), writing(M, 384, 512, 0.2, 0.27)];
  registerListed = null;
  const pages = register.map((page) => (page.mesh.material as LitMaterial).map!) as [Texture, Texture];
  // (its pages written empty by the room's dressing, a piece of their own: world/homeDecor.ts)
  openBook(desk, M, 0, -0.015 + COVER / 2, 0, 0, BOOK.size, 0, { pages, cover: 0x1e3a2a });
  // (a ledge on an arm out of the column under the desk's side, a velvet cushion on it and a gold ring with a ruby
  // lying on the cushion: held by a bracket that stopped short of the column, it stood in the air)
  const LEDGE = { x: 0.3, y: 0.78 };
  box(g, 0.25, 0.02, 0.04, 0.165, LEDGE.y - 0.02, 0, M.timber);
  box(g, 0.13, 0.02, 0.13, LEDGE.x, LEDGE.y - 0.02, 0, M.timber);
  const cushion = new Mesh(shapes.sphere(1, 16, 10).scale(0.05, 0.016, 0.05), F.velvetRed);
  cushion.position.set(LEDGE.x, LEDGE.y + 0.014, 0);
  cushion.castShadow = cushion.receiveShadow = true;
  g.add(cushion);
  const ring = new Mesh(shapes.torus(0.012, 0.0025, 8, 24).rotateX(Math.PI / 2), F.gold);
  ring.position.set(LEDGE.x, LEDGE.y + 0.03, 0);
  g.add(ring);
  setStone(g, 0.005, new Vec3(LEDGE.x, LEDGE.y + 0.032, 0.013), new Vec3(0, 0.4, 1), F.ruby, F.gold);
  // (and a candle in a brass dish on a ledge at the other side, its light the one of the room's ten the save-slot
  // pedestal's candle held: the room keeps its ten, and the register's pages are lit for reading)
  box(g, 0.25, 0.02, 0.04, -0.165, LEDGE.y - 0.02, 0, M.timber);
  box(g, 0.13, 0.02, 0.13, -LEDGE.x, LEDGE.y - 0.02, 0, M.timber);
  drum(g, 0.045, 0.03, 0.02, -LEDGE.x, LEDGE.y, 0, M.brass, 12);
  candle(g, M, -LEDGE.x, LEDGE.y + 0.02, 0, 0.14, CANDLE);
  // (stood round as drawn, its ledges and book with its foot: its foot's round step alone left the ledges walked
  // through, 13 cm; between it and the stair's foot a body still walks with the walk planner's margin, Victor's review)
  standing(g, room.group, room.obstacles, { one: true });
}
