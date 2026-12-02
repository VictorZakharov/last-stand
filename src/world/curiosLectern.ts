// The house of records' curios lectern (from play, Kenneth's: like the chronicle's lectern, "just have it look slightly
// different, more obvious for what it does"): where the curios' placement menu is opened (`arrangeObject` in
// data/decor.ts, ui/screens/curios). It stands at the west wall by the door, where the room's save-slot pedestal stood
// (Kenneth's: "swap with save slot pedestal, we already got one near hall of heroes"). A smaller stand than the
// chronicle's: a round foot, a turned column with a brass plate reading CURIOS, a slanted desk holding the library's
// open book (world/openBook.ts) drawn with the curios and their spots, a ledge at its side with a ring on a velvet
// cushion and one with a candle, the light of the room's ten the pedestal's candle held.
import { LitMaterial, Mesh, Node, Vec2, Vec3, type Texture } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ARRANGE_AT } from '../data/decor';
import { fineMats, setStone } from './decorKit';
import { box, BODY, CANDLE, candle, DISPLAY, drum, parchment, writing, type Mats, type Room } from './rooms';
import { COVER, openBook } from './openBook';

/** the desk's height at its middle, its tilt toward the reader (rad), its size; the book's open size */
const DESK = { y: 0.98, tilt: 0.36, w: 0.52, d: 0.38 };
const BOOK = { size: 0.48 };

/** A little sketch of a curio in ink at (x, y), `s` its size: a ring, a goblet, a dagger, an owl or a candlestick. */
function sketch(cx: CanvasRenderingContext2D, kind: number, x: number, y: number, s: number): void {
  cx.save();
  cx.translate(x, y);
  cx.strokeStyle = '#3a2410';
  cx.fillStyle = '#7a1a14';
  cx.lineWidth = Math.max(1.5, s * 0.06);
  cx.beginPath();
  if (kind === 0) {
    // (a ring, its stone on top)
    cx.arc(0, s * 0.1, s * 0.32, 0, Math.PI * 2);
    cx.stroke();
    cx.beginPath();
    cx.arc(0, -s * 0.26, s * 0.1, 0, Math.PI * 2);
    cx.fill();
  } else if (kind === 1) {
    // (a goblet: its bowl, stem and foot)
    cx.moveTo(-s * 0.3, -s * 0.4);
    cx.quadraticCurveTo(-s * 0.3, 0, 0, s * 0.05);
    cx.quadraticCurveTo(s * 0.3, 0, s * 0.3, -s * 0.4);
    cx.moveTo(0, s * 0.05);
    cx.lineTo(0, s * 0.35);
    cx.moveTo(-s * 0.2, s * 0.4);
    cx.lineTo(s * 0.2, s * 0.4);
    cx.stroke();
  } else if (kind === 2) {
    // (a dagger, point up: blade, guard, grip, pommel)
    cx.moveTo(0, -s * 0.45);
    cx.lineTo(s * 0.07, s * 0.05);
    cx.lineTo(-s * 0.07, s * 0.05);
    cx.closePath();
    cx.moveTo(-s * 0.2, s * 0.08);
    cx.lineTo(s * 0.2, s * 0.08);
    cx.moveTo(0, s * 0.08);
    cx.lineTo(0, s * 0.34);
    cx.stroke();
    cx.beginPath();
    cx.arc(0, s * 0.4, s * 0.06, 0, Math.PI * 2);
    cx.fill();
  } else if (kind === 3) {
    // (an owl: its body, head, ears and eyes)
    cx.ellipse(0, s * 0.12, s * 0.2, s * 0.28, 0, 0, Math.PI * 2);
    cx.moveTo(s * 0.17, -s * 0.22);
    cx.arc(0, -s * 0.22, s * 0.17, 0, Math.PI * 2);
    cx.moveTo(-s * 0.15, -s * 0.32);
    cx.lineTo(-s * 0.2, -s * 0.46);
    cx.moveTo(s * 0.15, -s * 0.32);
    cx.lineTo(s * 0.2, -s * 0.46);
    cx.stroke();
    for (const ex of [-0.07, 0.07]) {
      cx.beginPath();
      cx.arc(s * ex, -s * 0.23, s * 0.045, 0, Math.PI * 2);
      cx.fill();
    }
  } else {
    // (a candlestick: its taper, knopped stem and foot)
    cx.rect(-s * 0.05, -s * 0.45, s * 0.1, s * 0.3);
    cx.moveTo(-s * 0.12, -s * 0.15);
    cx.lineTo(s * 0.12, -s * 0.15);
    cx.moveTo(0, -s * 0.15);
    cx.lineTo(0, s * 0.35);
    cx.moveTo(-s * 0.2, s * 0.4);
    cx.lineTo(s * 0.2, s * 0.4);
    cx.stroke();
  }
  cx.restore();
}

/** A page of the register: its heading, and rows of a sketched curio beside lines of entry, in ink on parchment. */
function registerPage(cx: CanvasRenderingContext2D, w: number, h: number, left: boolean): void {
  parchment(cx, w, h, left ? 61 : 67);
  cx.fillStyle = '#3a200c';
  cx.textAlign = 'center';
  cx.textBaseline = 'top';
  cx.font = `700 ${Math.round(w * 0.085)}px ${DISPLAY}`;
  cx.fillText(left ? 'Register of' : 'Curios', w / 2, h * 0.05, w * 0.9);
  cx.fillStyle = '#7a4a1a';
  cx.fillRect(w * 0.1, h * 0.05 + w * 0.12, w * 0.8, 2);
  const rows = 3;
  for (let k = 0; k < rows; k++) {
    const y = h * (0.3 + k * 0.23);
    sketch(cx, (left ? 0 : 3) + k, w * 0.22, y, w * 0.26);
    cx.fillStyle = 'rgba(46,26,10,0.75)';
    for (let line = 0; line < 4; line++) {
      cx.fillRect(w * 0.42, y - h * 0.06 + line * h * 0.035, w * (0.44 - (line % 3) * 0.07), 2);
    }
    cx.font = `500 ${Math.round(w * 0.05)}px ${BODY}`;
    cx.textAlign = 'left';
    cx.fillText(['Mantel', 'Bookcase', 'Desk'][k], w * 0.42, y + h * 0.075, w * 0.5);
    cx.textAlign = 'center';
  }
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
  const pages = [true, false].map((left) => {
    const page = writing(M, 256, 340, 0.2, 0.27);
    page.write((cx, w, h) => registerPage(cx, w, h, left));
    return (page.mesh.material as LitMaterial).map!;
  }) as [Texture, Texture];
  openBook(desk, M, 0, -0.015 + COVER / 2, 0, 0, BOOK.size, 0, { pages, cover: 0x1e3a2a, ribbon: true });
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
  room.obstacles.push({ x, z, r: 0.3, h: 1.2 });
}
