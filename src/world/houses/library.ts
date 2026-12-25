// The village's library (data/houses/library.ts, its room found by world/houses.ts with every other house's in this folder): tall cases of
// books down every wall, their spines painted on canvases (each book an instance of one of a few spines, its colour its
// own), some leaning, some stacked flat, a few lying open; a rolling ladder; the Codex of Wardenhollow open on its
// lectern before the back wall between two candle stands (used, it opens the in-game guide); reading desks with candles,
// open books, scrolls and a quill; a globe; a hearth with an armchair before it; rugs; the front windows lit warm from
// outside and dust drifting by them. As every room: 10 point lights, two casting (the hearth and the chandelier).
import { gamesTable } from '../chessFurniture';
import {
  Box3, Color, DoubleSide, LitMaterial, Mat4, Material, Mesh, Node, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { tableProp } from '../../data/joinery';
import { HOUSES, type RoomId } from '../../data/houses';
import type { Obstacle } from '../../types';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import type { ScholarBook } from '../../entities/models/scholar';
import { COVER, openAsOf, openBook } from '../openBook';
import { BOOK_COLOURS, SPINES, bookModel, lieBook, shelfOfBooks, shelve, shelvingOf, spineMaterial, type Shelving } from '../books';
import { dressGallery, dressRoom } from '../libraryDressing';
import { Cloths } from '../tavernCloth';
import { LIBRARY_GALLERY, SCHOLAR_DESK, SCHOLAR_DOES } from '../../data/houses/library';
import { buildLibraryGallery } from '../libraryTower';
import { buildRoomParchment } from '../parchments';
import { buildCirclet } from '../trophies/circlet';
import { hearthKey, type HearthKey } from '../trials/hearthKey';
import { placeLedger } from '../hollisVault';
import { buildLedger, type Ledger } from '../vaultLedger';
import { buildHeldMedallion } from '../trophies/medallion';
import { buildStudy } from '../studyBooks';
import { buildScrollShelf } from '../scrollShelf';
import { hangKnownLands } from '../knownLands';
import { chairSeat } from '../seatKit';
import { SOLID_BAND, standing } from '../solids';
import { joinParts, seatWoods } from '../stool';
import {
  BODY, CANDLE, CROSS_UNDER, DISPLAY, LANTERN, ROOM_LOOK, againstWall, begin, box, candle, chandelier, drum, framed, hearth, inkedPage, lantern, onWall,
  parchment, piece, rug, stool, table, writing, keepApart, built, type Build, type Built, type Furniture, type Mats,
} from '../rooms';

/** the library's light: as every room's, its sky's share fuller, for the books down every wall to read
 *  (at the rooms' own, the cases stood as dark walls) */
const libraryLook = (): typeof ROOM_LOOK =>
  ({ ...ROOM_LOOK, hemi: { sky: 0xada9a4, ground: 0x644732, intensity: 1.35 }, envIntensity: 0.26 });
// (made as the room is built, never as this module loads: world/rooms.ts imports it, and its `ROOM_LOOK` isn't made yet
// then)

/** A tall bookcase against a wall (its frame, facing +z) at x, `w` wide and `high`: a plinth, a carved crown, its
 *  carcass and back, shelves every 36 cm, filled. */
function bookcase(g: Node, M: Mats, shelving: Shelving, frame: Node, x: number, w: number, high: number,
  rng: () => number, obstacles: Obstacle[], cases: Obstacle[], aloft?: boolean): void {
  // (shallower up on the gallery, to leave its walk clear)
  const D = aloft ? 0.32 : 0.4;
  const carcass = piece(frame, 'bookcase');
  // (its plinth's top a hair over the skirting's behind it, each shelf's lip round the shelf's edge, and the crown of a
  // case along a side wall a hair over the one it meets in the corner: each lay in one plane with the other and
  // flickered, #1795)
  const lift = Math.abs(Math.sin(frame.rotation.y)) > 0.5 ? 0.004 : 0;
  box(carcass, w + 0.06, 0.127, D + 0.04, x, 0, D / 2, M.timber);
  for (const sx of [-1, 1]) box(carcass, 0.06, high, D, x + sx * (w / 2 - 0.03), 0, D / 2, M.panel);
  box(carcass, w - 0.08, high, 0.02, x, 0, 0.012, M.timber);
  box(carcass, w + 0.14, 0.08, D + 0.1, x, high + lift, D / 2 + 0.02, M.timber);
  box(carcass, w + 0.08, 0.06, D + 0.06, x, high - 0.06 + lift, D / 2 + 0.01, M.panel);
  const shelves = Math.floor((high - 0.2) / 0.36);
  for (let k = 0; k < shelves; k++) {
    const y = 0.12 + k * ((high - 0.18) / shelves);
    box(carcass, w - 0.1, 0.03, D - 0.02, x, y, D / 2, M.panel);
    // (the shelf's lip, a hair proud)
    box(carcass, w - 0.098, 0.037, 0.02, x, y - 0.002, D - 0.005, M.timber);
    shelfOfBooks(g, M, shelving, frame, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.03, (high - 0.18) / shelves - 0.04, rng);
  }
  // (stood round as drawn, where it stands in the room: a body is kept off the shelves, the wall behind them being the
  // room's own; a row of circles along its front left its plinth's and crown's ends walked through, `lab solids`)
  const round = standing(carcass, g, obstacles, { floor: aloft ? LIBRARY_GALLERY.top : 0 });
  if (aloft !== undefined) for (const o of round) o.aloft = aloft;
  cases.push(...round);
}

/** A rolling ladder leaning on a case (the case's frame), its foot `out` from the wall: two rails and rungs, a rail
 *  along the case's top it hangs from. Its footprint on the floor, from the case out to its foot, as wide as its rails,
 *  is among the room's obstacles: the hero and Brother Hollis walk round it, and he takes no book
 *  from where it leans (from play: "should not go through the ladder when standing/walking": he stood reading in it).
 *  Returns where its foot stands (the room's frame). Its rails' and rungs' boxes are kept on the case's frame's parent
 *  (`userData.ladderParts`: each a box in its own frame, and that frame in the parent's), as the room's merge takes the
 *  meshes away: a harness checks Brother Hollis against them. */
function ladder(frame: Node, M: Mats, x: number, high: number, out: number, obstacles: Obstacle[]): Vec3 {
  const l = new Node();
  l.name = 'library ladder';
  l.position.set(x, 0, out);
  const lean = Math.atan2(out - 0.42, high);
  l.rotation.x = -lean;
  frame.add(l);
  const length = Math.hypot(high, out - 0.42);
  for (const sx of [-1, 1]) box(l, 0.05, length, 0.06, sx * 0.22, 0, 0, M.oak);
  for (let y = 0.3; y < length - 0.1; y += 0.32) box(l, 0.4, 0.035, 0.04, 0, y, 0, M.oak);
  const rail = new Mesh(shapes.cylinder(0.018, 0.018, 3.2, 8).rotateZ(Math.PI / 2), M.brass);
  rail.position.set(x, high - 0.15, 0.46);
  frame.add(rail);
  frame.updateMatrix();
  l.updateMatrix();
  const parts: LadderPart[] = [];
  for (const m of l.children as Mesh[]) {
    m.updateMatrix();
    m.geometry.computeBoundingBox();
    parts.push({ matrix: frame.matrix.clone().multiply(l.matrix).multiply(m.matrix), box: m.geometry.boundingBox!.clone() });
  }
  frame.parent!.userData.ladderParts = parts;
  // (stood round as drawn from a shin's height up: its circles typed to stop at a hip's, Brother Hollis read standing
  // beside its lean, his book 14 cm into its rails, and walked back past its foot; `lab scholar`)
  standing(l, frame.parent!, obstacles, { h: high });
  return new Vec3(x, 0, out).applyMatrix4(frame.matrix);
}
/** how far the ladder's foot stands out from the case's wall (m). With its foot at 1.15 and a circle round the foot,
 *  1.45 out, the way between it and Brother Hollis's chair was 0.73 m, where a hero needs 1.06 and a cell of the
 *  room's walk grid more (from Kenneth: "The hero can't walk between Hollis's table and the ladder") */
const LADDER_OUT = 1.0;
/** a rail or rung of the ladder: its box in its own frame, and that frame in the room's */
export interface LadderPart { matrix: Mat4; box: Box3 }

/** A globe on a turned wooden stand at (x, z): its sphere a map of seas and lands drawn on a canvas, a brass
 *  meridian round it, tilted. */
function globe(g: Node, M: Mats, x: number, z: number): Mesh {
  const c = canvasOf(512, 256), cx = ctx2d(c), rng = mulberry(77);
  cx.fillStyle = '#2a4a5a'; cx.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 2200; k++) { cx.fillStyle = `rgba(255,255,255,${rng() * 0.04})`; cx.fillRect(rng() * 512, rng() * 256, 2, 2); }
  // (lands: blobs of overlapping rings, parchment brown, inked round)
  for (let land = 0; land < 7; land++) {
    const lx = rng() * 512, ly = 50 + rng() * 156;
    for (let k = 0; k < 14; k++) {
      cx.fillStyle = '#c8a870';
      cx.beginPath(); cx.arc(lx + (rng() - 0.5) * 80, ly + (rng() - 0.5) * 40, 8 + rng() * 22, 0, Math.PI * 2); cx.fill();
    }
  }
  cx.strokeStyle = 'rgba(240,220,170,0.35)'; cx.lineWidth = 1;
  for (let y = 32; y < 256; y += 32) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke(); }
  for (let xx = 0; xx < 512; xx += 43) { cx.beginPath(); cx.moveTo(xx, 0); cx.lineTo(xx, 256); cx.stroke(); }
  const ball = new Mesh(shapes.sphere(0.28, 32, 20), new LitMaterial({ map: textureFromCanvas(c), roughness: 0.45 }));
  ball.position.set(x, 1.05, z);
  ball.rotation.set(0.41, 0.8, 0);
  ball.name = 'library globe';
  ball.castShadow = true;
  g.add(ball);
  const ring = new Mesh(shapes.torus(0.31, 0.012, 6, 32), M.brass);
  ring.position.copy(ball.position);
  ring.rotation.set(0, 0.8, 0.41);
  g.add(ring);
  const profile = [[0, 0], [0.2, 0], [0.2, 0.04], [0.08, 0.08], [0.05, 0.2], [0.07, 0.4], [0.04, 0.6], [0.06, 0.7], [0.05, 0.75], [0, 0.75]];
  const stand = new Mesh(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 14), M.oak);
  stand.position.set(x, 0, z);
  stand.castShadow = true;
  g.add(stand);
  return ball;
}

/** the open book he reads standing as it's built (m across): it's scaled to the book he took (`openAs`) */
export const OPEN_HELD = 0.26;
/** A reading desk at (x, z), turned `turn`: its top, legs and a drawer front; an open book, a stack, a quill in its
 *  inkwell, scrolls, and a candle (its light one of the room's ten); a stool at it. */
function readingDesk(g: Node, M: Mats, b: Build, loose: Shelving, x: number, z: number, turn: number, seed: number): void {
  const d = new Node();
  d.position.set(x, 0, z);
  d.rotation.y = turn;
  g.add(d);
  table(d, { ...M }, tableProp(1.4, 0.8, 0.78), 0, 0, []);
  box(d, 0.5, 0.12, 0.02, 0, 0.6, 0.41, M.timber);
  drum(d, 0.015, 0.015, 0.02, 0, 0.66, 0.43, M.brass, 6);
  openBook(d, M, -0.15, 0.78, 0.02, 0.1, 0.42, seed);
  const rng = mulberry(seed * 7 + 40);
  for (let k = 0; k < 4; k++) lieBook(loose, d, 0.5, 0.78 + k * 0.05, -0.18, 0.05, 0.26 - k * 0.01, 0.19, k % 2 ? 0.2 : -0.1, rng);
  drum(d, 0.03, 0.035, 0.05, 0.35, 0.78, 0.22, M.dark, 10);
  const quill = new Mesh(shapes.cone(0.012, 0.24, 6), new LitMaterial({ color: 0xf0ece0, roughness: 0.8 }));
  quill.position.set(0.32, 0.92, 0.2);
  quill.rotation.set(0.3, 0, 0.35);
  d.add(quill);
  for (const [dx, r] of [[-0.55, 0.03], [-0.5, 0.035]]) {
    const scroll = new Mesh(shapes.cylinder(r, r, 0.4, 10).rotateX(Math.PI / 2), M.paper);
    scroll.position.set(dx, 0.78 + r, -0.12 + dx * 0.1);
    scroll.rotation.y = 0.3;
    d.add(scroll);
  }
  drum(d, 0.05, 0.06, 0.02, -0.5, 0.78, 0.22, M.brass, 10);
  candle(d, M, -0.5, 0.8, 0.22, 0.2, CANDLE);
  // (stood round as drawn, the table and what lies on it, then its stool: as one piece, the stool standing out of its
  // side, a body was kept off the bare boards either side of the stool, an unseen wall, #1794)
  standing(d, g, b.obstacles);
  const seat = stool(d, M, 0, 0.75, 0.5);
  standing(seat.group, g, b.obstacles, { one: true });
}

/** a book lying in a stack on the floor: how thick, long and deep (m) */
const STACKED = { thick: 0.055, long: 0.32, deep: 0.24 };

/** an armchair's width (m): wide enough for a hero sat in it to rest a weapon or a shield beside his thigh within its
 *  arms (at 0.8 m, from review, every one he set down went through an arm) */
const CHAIR_WIDE = 1.0;
/** how high its frame stands off the floor (m): at 18 cm the cushion's top was 52 cm up, and a hero's feet dangled 5 cm
 *  short of the floor */
const CHAIR_LEGS = 0.12;

/** An armchair at (x, z) turned `turn`: a deep seat, a high back, rolled arms, all in red cloth on dark legs. */
function armchair(g: Node, M: Mats, x: number, z: number, turn: number): Furniture {
  const a = new Node();
  a.position.set(x, 0, z);
  a.rotation.y = turn;
  g.add(a);
  const cloth = new LitMaterial({ color: 0x6a1a14, roughness: 0.9 });
  const half = CHAIR_WIDE / 2, arm = half - 0.04;
  // (its frame and arms end 6 cm behind the cushion's front: flush with it, the foot of a longbow or a staff brushed
  // them as he stood before it to sit)
  for (const sx of [-1, 1]) for (const z of [-0.3, 0.24]) box(a, 0.06, CHAIR_LEGS, 0.06, sx * (half - 0.06), 0, z, M.timber);
  box(a, CHAIR_WIDE, 0.22, 0.66, 0, CHAIR_LEGS, -0.03, cloth);
  const top = box(a, CHAIR_WIDE - 0.16, 0.12, 0.6, 0, CHAIR_LEGS + 0.22, 0.04, cloth);
  box(a, CHAIR_WIDE, 0.75, 0.16, 0, CHAIR_LEGS + 0.22, -0.32, cloth);
  for (const sx of [-1, 1]) {
    box(a, 0.14, 0.26, 0.64, sx * arm, CHAIR_LEGS + 0.22, -0.03, cloth);
    const roll = new Mesh(shapes.cylinder(0.08, 0.08, 0.652, 12).rotateX(Math.PI / 2), cloth);
    // (its ends a hair past the arm's: in one plane, the two flickered)
    roll.position.set(sx * arm, CHAIR_LEGS + 0.5, -0.03);
    roll.castShadow = true;
    a.add(roll);
  }
  return { group: a, top };
}

/** the armchair's turn, and where on it a body sits: his hips behind its middle, back on the cushion (m: 8 cm ahead
 *  of it, from review, he sat perched on its front edge, his back well off its back), how near its circle (round
 *  its arms and back) he comes to sit (m: at `SEAT.near` his feet stood 0.7 m out, and at
 *  -0.04 past his legs' reach: they swung as over a ledge, brushing the floor), and how far from that circle he
 *  may stand for "E Sit" to show (m, to his middle: his body's radius and a step, so right beside it; from Kenneth,
 *  it showed with him on the rug 1.5 to 2 m off, `SIT.reach` lets any seat be pointed at from 12 m) */
const CHAIR_TURN = -Math.PI / 2 - 0.5;
const CHAIR = { sit: -0.06, near: -0.2, reach: 0.8 };

/** The library's sign over the back wall's alcove: its name in gold on dark boards. */
function nameBoard(frame: Node, M: Mats, y: number): void {
  const board = writing(M, 768, 160, 2.0, 0.42);
  board.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(1, '#22140a');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#e8c070'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.42)}px ${DISPLAY}`;
    cx.fillText('THE LIBRARY', w / 2, h * 0.44, w - 60);
    cx.font = `italic 500 ${Math.round(h * 0.17)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    cx.fillText('All that is known of foes, heroes and the ways of war', w / 2, h * 0.78, w - 60);
  });
  framed(frame, M, board, 0, y, 2.0, 0.42);
}

/** The Codex of Wardenhollow: a great book open on a carved lectern on a dais of two steps, brass clasps on its
 *  boards, its pages inked; a tall candle stand either side (each light one of the room's ten). Its circles. */
function codex(g: Node, M: Mats, b: Build, x: number, z: number): void {
  const c = new Node();
  c.position.set(x, 0, z);
  g.add(c);
  drum(c, 0.85, 0.9, 0.06, 0, 0, 0, M.hearthStone, 24);
  const profile = [[0, 0], [0.22, 0], [0.22, 0.05], [0.12, 0.1], [0.09, 0.3], [0.11, 0.5], [0.08, 0.7], [0.12, 0.85], [0.16, 0.92], [0, 0.92]];
  const column = new Mesh(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 16), M.panel);
  column.position.y = 0.06;
  column.castShadow = true;
  c.add(column);
  for (const sx of [-1, 1]) box(c, 0.05, 0.2, 0.3, sx * 0.2, 0.86, 0, M.timber).rotation.z = sx * 0.4;
  const desk = new Node();
  desk.position.y = 1.05;
  desk.rotation.x = 0.3;
  c.add(desk);
  box(desk, 0.95, 0.04, 0.62, 0, -0.04, 0, M.timber);
  // (its lip a little prouder than the board all round: in one plane with its ends and its underside, it flickered)
  box(desk, 0.96, 0.076, 0.04, 0, -0.046, 0.31, M.panel);
  const boards = new LitMaterial({ color: 0x3a1410, roughness: 0.55 });
  box(desk, 0.86, 0.02, 0.56, 0, 0, 0, boards);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(desk, 0.06, 0.024, 0.06, sx * 0.41, 0.002, sz * 0.26, M.brass).castShadow = false;
  for (const sx of [-1, 1]) {
    const stack = box(desk, 0.4, 0.07, 0.52, sx * 0.205, 0.015, 0, M.paper);
    stack.rotation.z = -sx * 0.08;
    const page = writing(M, 256, 340, 0.39, 0.51);
    page.mesh.rotation.set(-Math.PI / 2, 0, 0);
    page.mesh.rotation.y = -sx * 0.08;
    page.mesh.position.set(sx * 0.205, 0.088 + 0.012, 0);
    page.write((cx, w, h) => inkedPage(cx, w, h, sx < 0, sx < 0 ? 91 : 93));
    desk.add(page.mesh);
  }
  const ribbon = new Mesh(shapes.plane(0.025, 0.28), new LitMaterial({ color: 0x9a1a1a, side: DoubleSide }));
  ribbon.position.set(0.02, 0.04, 0.33);
  ribbon.rotation.set(-0.6, 0, 0);
  desk.add(ribbon);
  for (const sx of [-1, 1]) {
    drum(c, 0.14, 0.17, 0.05, sx * 0.85, 0.06, 0.2, M.brass, 12);
    drum(c, 0.022, 0.026, 1.35, sx * 0.85, 0.11, 0.2, M.brass, 8);
    drum(c, 0.08, 0.04, 0.04, sx * 0.85, 1.46, 0.2, M.brass, 12);
    candle(c, M, sx * 0.85, 1.5, 0.2, 0.22, CANDLE);
  }
  standing(c, g, b.obstacles);
}

/** Whether Brother Hollis is talked to now (main.ts sets it as his dialogue opens and closes, ui/talk.ts): he looks up
 *  and holds the hero's eye; how many of his lines have shown (each a nod as he says it); whether he holds his gift
 *  out to the hero (the circlet only, the medallion has its own scene). */
export const scholarTalk = { talking: false, lines: 0, offer: false, atFire: false };
/** the Marshal's Medallion in his hand over a curio's size: a hand's width across, so it reads held up */
const HELD_MEDALLION_SCALE = 1.5;
export const libraryHearths = new WeakMap<Node, HearthKey>();

/** Brother Hollis's reading table (data/houses.ts `SCHOLAR_DESK`, turned to face the room): a chair with a high back
 *  where he sits, the table before it, his book open on it facing him, a candle (its light one of the room's ten, the
 *  reading desk's he took the place of), a stack of books, his inkwell and quill, a scroll. He himself is seated later
 *  (`seat`): his head and hands are the heroes', made in workers as the game loads, after the rooms are built. */
function scholarDesk(g: Node, M: Mats, b: Build): {
  scholarAt: ScholarBook; desk: Node; sat: Vec3; stack: Mesh[]; chair: Node; chairAt: number; book: Node;
} {
  const { x, z, turn } = SCHOLAR_DESK;
  const d = new Node();
  d.position.set(x, 0, z);
  d.rotation.y = turn;
  g.add(d);
  // (its things are read by name, `lab scholar`, and he sits in it)
  keepApart(d);
  const temp: typeof b.obstacles = [];
  /** his table (in the desk's frame: its middle ahead of the chair, its size, its top's height), and where he sits */
  const TABLE = { z: 0.62, w: 1.2, d: 0.72, top: 0.76 }, SAT = -0.03;
  table(d, { ...M }, tableProp(TABLE.w, TABLE.d, TABLE.top), 0, TABLE.z, temp);
  // (his chair: a seat, legs, a high back of slats under a carved rail; a group of its own, which he draws out and in
  // as he sits down and gets up, its z how far out from the table it is, from play: "he needs to pull the chair, sit and
  // then fix the chair position")
  const chair = new Node();
  chair.name = 'scholar chair';
  d.add(chair);
  // (built as a joiner builds one, from play, "they will break on first day of service": its back legs run on up as
  // the back's posts in one piece, an apron under the seat on three sides, stretchers low between the legs; in the
  // seats' woods, `seatWoods` in stool.ts)
  const { seat: seatWood, frame } = seatWoods(M);
  box(chair, 0.48, 0.05, 0.46, 0, 0.41, -0.04, seatWood).name = 'scholar chair seat';
  for (const sx of [-1, 1]) box(chair, 0.05, 0.41, 0.05, sx * 0.2, 0, 0.15, frame).name = 'scholar chair leg';
  for (const sx of [-1, 1]) box(chair, 0.05, 1.12, 0.05, sx * 0.2, 0, -0.23, frame).name = 'scholar chair leg';
  for (const sx of [-1, 1]) {
    box(chair, 0.025, 0.07, 0.33, sx * 0.2, 0.33, -0.04, frame);
    box(chair, 0.03, 0.035, 0.33, sx * 0.2, 0.12, -0.04, frame);
  }
  box(chair, 0.35, 0.07, 0.025, 0, 0.33, 0.15, frame);
  box(chair, 0.35, 0.035, 0.03, 0, 0.18, 0.15, frame);
  box(chair, 0.35, 0.035, 0.03, 0, 0.18, -0.23, frame);
  for (let k = -2; k <= 2; k++) box(chair, 0.04, 0.6, 0.02, k * 0.07, 0.46, -0.235, M.panel);
  box(chair, 0.5, 0.08, 0.06, 0, 1.06, -0.23, seatWood).name = 'scholar chair rail';
  // (its parts but its seat one mesh a wood, its frame named as its legs were: `lab scholar` reads their feet)
  const seatMesh = chair.getObjectByName('scholar chair seat')!;
  joinParts(chair, [seatMesh], new Map<Material, string>([[frame, 'scholar chair leg'], [seatWood, 'scholar chair rail']]));
  // (his book, open towards him: turned half round, its first page on his left; out on the table a forearm's length
  // from its edge, where his elbows rest)
  const SIZE = 0.44, BOOK = { y: 0.76, z: 0.62 };
  const book = openBook(d, M, 0, BOOK.y, BOOK.z, Math.PI, SIZE, 5);
  // (beside it, his things: a stack of books, the candle on its dish, the inkwell and quill, a scroll)
  // (the stack he keeps books on and shelves them from: each book's size kept)
  const stack: Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const w = 0.26 - k * 0.015, cover = spineMaterial((k * 2 + 1) % SPINES).clone();
    cover.color.set(BOOK_COLOURS[(k * 3 + 1) % BOOK_COLOURS.length]).multiplyScalar(0.9);
    const stacked = new Mesh(bookModel().lying, [cover, M.paper]);
    stacked.scale.set(w, 0.05, 0.19);
    stacked.position.set(0.42, 0.76 + k * 0.05 + 0.025, 0.72);
    stacked.castShadow = stacked.receiveShadow = true;
    d.add(stacked);
    stacked.rotation.y = (k % 2 ? 0.25 : -0.1);
    stacked.name = 'scholar desk books';
    stacked.userData.size = new Vec3(w, 0.05, 0.19);
    stack.push(stacked);
  }
  drum(d, 0.05, 0.06, 0.02, -0.4, 0.76, 0.78, M.brass, 10).name = 'scholar desk candle dish';
  candle(d, M, -0.4, 0.78, 0.78, 0.18, CANDLE);
  // (his inkwell and its quill in the table's far corner on his left, past his books, the quill leant away from him: by
  // his book, under where his left forearm rests and his hand goes as he turns a page, the quill stood up through his
  // sleeve, from play: "fix weird spike sticking through his arm")
  drum(d, 0.028, 0.032, 0.045, 0.48, 0.76, 0.9, M.dark, 10).name = 'scholar desk inkwell';
  const quill = new Mesh(shapes.cone(0.011, 0.24, 6), new LitMaterial({ color: 0xf0ece0, roughness: 0.8 }));
  quill.position.set(0.51, 0.9, 0.94);
  quill.rotation.set(0.35, 0, -0.3);
  quill.name = 'scholar desk quill';
  d.add(quill);
  const scroll = new Mesh(shapes.cylinder(0.03, 0.03, 0.36, 10).rotateZ(Math.PI / 2), M.paper);
  scroll.position.set(-0.12, 0.79, 0.86);
  scroll.rotation.y = 0.2;
  scroll.name = 'scholar desk scroll';
  d.add(scroll);
  // (its circles where they stand in the room, and his chair's)
  d.updateMatrix();
  for (const o of temp) {
    const at = new Vec3(o.x, 0, o.z).applyMatrix4(d.matrix);
    b.obstacles.push({ x: at.x, z: at.z, r: o.r, h: o.h });
  }
  // (his chair's circle goes with it as he draws it out: scholarRounds.ts)
  const chairAt = b.obstacles.length;
  standing(chair, g, b.obstacles, { one: true });
  // (where he's seated, by his life on the page, world/roomLives/library.ts)
  const deskTop = { x0: -TABLE.w / 2, x1: TABLE.w / 2, z0: TABLE.z - TABLE.d / 2 - SAT, z1: TABLE.z + TABLE.d / 2 - SAT, top: TABLE.top };
  // (the page he turns turns about the spine's foot in the gutter, the top page of the half on his right: its blocks
  // in their frames, the book's shape)
  const shape = book.shape, spine = new Vec3(0, BOOK.y + COVER + shape.gutter, BOOK.z - SAT);
  const scholarAt: ScholarBook = { spine, shape, table: deskTop, blocks: book.blocks, prints: book.prints,
    printTop: BOOK.y + COVER + shape.edge + shape.printed };
  return { scholarAt, desk: d, book: book.blocks[0].parent!, sat: new Vec3(0, 0, SAT), stack, chair, chairAt };
}

/** his dusting cloth: a rag in the paper's material, crumpled */
function dustingCloth(M: Mats): Mesh {
  const rag = shapes.icosahedron(1, 2), rp = rag.attributes.position, rr = mulberry(31);
  for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * 0.06 * (0.8 + rr() * 0.4), rp.getY(i) * 0.022 * (0.7 + rr() * 0.6), rp.getZ(i) * 0.05 * (0.8 + rr() * 0.4));
  rag.computeVertexNormals();
  const cloth = new Mesh(rag, M.paper);
  cloth.castShadow = true;
  return cloth;
}

/** how far into the room the chimney breast's face over the mantel stands (m: `hearth` in rooms.ts) */
const BREAST = 0.634;
/** how far into the room the gallery's cases stand (m), their crowns with them */
const CASE_DEEP = 0.5;

/** What the library's life is made from (world/roomLives/library.ts): Hollis's desk and what he handles, the study's
 *  shelves, the vault's ledger, the mantel's key, and where its updaters stood among the room's. */
export interface LibraryBuilt {
  scholarAt: ScholarBook; desk: Node; sat: Vec3; stack: Mesh[]; chair: Node; book: Node;
  /** his chair's circle, by its place among the room's obstacles (as `caseAt`) */
  chairAt: number;
  shelfMeshes: ReturnType<typeof shelve>; held: Mesh; openHeld: Node; cloth: Node; gift: Node; giftMedallion: Node;
  globe: Node; ladder: Vec3; ledger: Ledger; mantel: HearthKey; updatersAt: number;
  /** the bookcases' circles, by their place among the room's obstacles (it crosses from a worker: `Built`) */
  caseAt: number[];
}

export function* build(group: Node): Generator<void, Built<LibraryBuilt>, undefined> {
  const id: RoomId = 'library', b = begin(id, group, 2718), { g, M, rng } = b;
  /** the bookcases' circles: Brother Hollis comes nearer them than other things, to take a book */
  const cases: Obstacle[] = [];
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // (its windows lit warm from outside, as an evening's sun)
  M.glass.color.setHex(0x2a1a0a);
  M.glass.emissive.setHex(0xffb060);
  M.glass.emissiveIntensity = 0.55;
  // (a wall's books shelved apart from the others', so they go with their wall as the camera cuts it away)
  const shelves = { back: shelvingOf(), west: shelvingOf(), east: shelvingOf() };
  // (under the gallery, world/libraryTower.ts)
  const caseHigh = 2.5;
  // --- the back wall: cases either side of an alcove with the Codex before it, its name over it, sconces ---
  const back = onWall(g, id, 'back');
  // (between the pointed windows, which stand where the house has them outside)
  for (const [x, w] of [[-4.82, 1.3], [-2.44, 1.2], [2.44, 1.2], [4.82, 1.3]] as const) bookcase(g, M, shelves.back, back, x, w, caseHigh, rng, b.obstacles, cases);
  // (its name board and banner hung as one, clear of the wainscot rail below and the ceiling's beams above: the
  // banner's foot stood 25 cm behind the rail, #990)
  const boards = new Node();
  boards.name = 'library-boards';
  keepApart(boards, true);
  back.add(boards);
  const banner = writing(M, 256, 384, 1.1, 1.6);
  banner.write((cx, w, h) => {
    parchment(cx, w, h, 61);
    cx.strokeStyle = '#5a3a1a'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#3a200c'; cx.textAlign = 'center'; cx.textBaseline = 'top';
    cx.font = `700 28px ${DISPLAY}`;
    cx.fillText('Of the Foes', w / 2, 30, w - 30);
    cx.fillText('and the Heroes', w / 2, 62, w - 30);
    cx.fillStyle = '#8a1a14';
    cx.beginPath(); cx.arc(w / 2, 170, 46, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#e8c070';
    cx.font = `700 54px ${DISPLAY}`;
    cx.textBaseline = 'middle';
    cx.fillText('W', w / 2, 172);
    cx.fillStyle = '#3a200c';
    cx.font = `500 18px ${BODY}`;
    cx.textBaseline = 'top';
    ['Read here what the village', 'has learnt of every foe,', 'every boss and every hero.'].forEach((l, i) => cx.fillText(l, w / 2, 240 + i * 26, w - 30));
  });
  framed(boards, M, banner, 0, 1.95, 0.91, 1.32);
  for (const sx of [-1, 1]) lantern(back, M, sx * 2.44, 4.75, 0, 0, 1, { ...LANTERN, intensity: 7, reach: 7 });
  // --- the west wall: a case either side of its window, the ladder on the long one; past them the tower ---
  const west = onWall(g, id, 'west');
  bookcase(g, M, shelves.west, west, 0.05, 2.5, caseHigh, rng, b.obstacles, cases);
  bookcase(g, M, shelves.west, west, 3.15, 1.1, caseHigh, rng, b.obstacles, cases);
  const ladderFoot = ladder(west, M, -0.75, caseHigh, LADDER_OUT, b.obstacles);
  // --- the east wall: the hearth between its two windows, a case by the back, the study corner by the front ---
  const fireAt = new Vec3(hx, 0, 0);
  hearth(g, M, fireAt, -Math.PI / 2, high, b.updaters, b.obstacles, 0.06, { from: LIBRARY_GALLERY.top - 0.02, deep: 0.24,
    cut: (over) => {
      // (over the mantel the framed chart of the Known Lands, Kenneth's own map, world/knownLands.ts: by the door it hung
      // crammed between the door's frame and the window's curtain, #1796; it goes with the breast it hangs on)
      const hung = new Node();
      hung.name = 'library chart';
      hung.position.set(0, 0, BREAST);
      over.add(hung);
      hangKnownLands(hung, M, 0, 2.14);
      b.sides.push({ group: over, gone: true, outside: { axis: 'x', way: 1, beyond: hx - 0.7 } });
    } });
  const mantel = hearthKey(g, fireAt, M);
  const east = onWall(g, id, 'east');
  bookcase(g, M, shelves.east, east, -2.95, 1.5, caseHigh, rng, b.obstacles, cases);
  // (the study corner, #964: the scroll shelf a foe is studied from, dressed as the place for it: world/scrollShelf.ts;
  // on the west wall by the front until the tower stood there)
  buildScrollShelf(east, M, 3.1, 1, mulberry(964), b.obstacles,
    (top) => { openBook(top, M, 0, 0, 0, 0, 0.36, 7); });
  lantern(east, M, 2.75, 4.75, 0, 0, 1, { ...LANTERN, intensity: 8, reach: 8 });
  const chair = armchair(g, M, hx - 2.15, 1.05, CHAIR_TURN);
  const [chairAt] = standing(chair.group, g, b.obstacles, { one: true });
  b.seats.push(chairSeat(chairAt, CHAIR_TURN, CHAIR.sit, CHAIR.near, [chair.top], [{ root: chair.group }], CHAIR.reach));
  // --- the floor: rugs, the Codex, two reading desks, the globe, stacks of books, the chandelier ---
  rug(g, M, 0, -1.6, 3.2, 2.0, ['#4a1414', '#c09a50', '#1e2a40'], 41);
  rug(g, M, 0, 1.6, 3.4, 2.4, ['#1e2a3a', '#b08a40', '#5a1a14'], 43);
  codex(g, M, b, 0, -hz + 2.2);
  gamesTable(b, 'library');
  const seat = scholarDesk(g, M, b);
  // (the books lying about the room: the reading desk's stack, those on the floor; the shelves' model and spines, from
  // play "These models are not same as books on shelves fix": they were plain leather boxes)
  const loose = shelvingOf();
  // Leave a full walking lane past the stool to both chess chairs.
  readingDesk(g, M, b, loose, 2.3, 0.12, 0.12, 2);
  const theGlobe = globe(g, M, -1.4, 3.6);
  // (he sets it turning: out of the room's merge)
  keepApart(theGlobe);
  standing(theGlobe, g, b.obstacles, { one: true });
  const floor = new Node();
  for (const [x, z, n] of [[-5.32, -1.95, 6], [4.68, 1.64, 4], [-4.6, -0.2, 3]] as const) {
    for (let k = 0; k < n; k++) {
      const at = [x + (rng() - 0.5) * 0.04, z + (rng() - 0.5) * 0.04];
      lieBook(loose, floor, at[0], k * STACKED.thick, at[1], STACKED.thick, STACKED.long - k * 0.012, STACKED.deep,
        (rng() - 0.5) * 0.7, rng);
    }
    // (a stack a body doesn't step over is stood round: its books are drawn with the room's, so its circle is from its
    // own sizes, its bottom book's corners however it's turned, and the 2 cm each is laid off its middle)
    const high = n * STACKED.thick;
    if (high >= SOLID_BAND.low) b.obstacles.push({ x, z, r: Math.hypot(STACKED.long, STACKED.deep) / 2 + 0.02, h: high });
  }
  shelve(g, loose, M.paper);
  // (over the middle rug, short of the Codex: over it, from above it hid the book; under the cross beam there (x 0.1),
  // hung from it, its candles 0.18 under it: a hair west of it and 0.4 higher, the beam ran through its candles and
  // chains, from play "light fixture, it goes through a beam")
  // (hung low on long chains, or a room this tall is lit from its roof)
  chandelier(g, M, 0.1, 4.3, 1.3, high - CROSS_UNDER).intensity *= 1.8;
  // (dust drifting in the warm light by the front windows)
  const shelfMeshes = (['back', 'west', 'east'] as const).flatMap((side) => {
    const books = new Node();
    againstWall(books, side);
    g.add(books);
    return shelve(books, shelves[side], M.paper);
  });
  // (the dust by the windows and Brother Hollis: the life's, world/roomLives/library.ts, its updaters here)
  const updatersAt = b.updaters.length;
  // (a book for his hands, its look a shelf's (its map and colour set to the book he takes), and an open one to read
  // standing: both shown in the room's warm-up, so their programs are made with the room's)
  const heldMat = (shelfMeshes[0].mesh.material as LitMaterial).clone();
  const held = new Mesh(bookModel().whole, [heldMat, M.paper]);
  held.name = 'library held book';
  held.castShadow = held.receiveShadow = true;
  held.position.set(seat.desk.position.x, 0.9, seat.desk.position.z);
  held.scale.set(0.05, 0.24, 0.17);
  held.visible = false;
  g.add(held);
  const openHeld = new Node();
  openHeld.name = 'library open held book';
  openHeld.position.copy(held.position);
  const opened = openBook(openHeld, M, 0, -0.02, 0, 0, OPEN_HELD, 4);
  // (its ribbon: down the gutter from its head, over its foot and hanging past it)
  const ribbonMat = M.leather.clone();
  ribbonMat.name = 'library ribbon';
  ribbonMat.color.set(0x8a1a14);
  const ribbon = new Mesh(shapes.box(0.007, 0.0012, opened.shape.depth + 0.05), ribbonMat);
  ribbon.position.set(0.006, -0.02 + COVER + opened.shape.gutter + 0.002, -0.025);
  ribbon.name = 'library open held book ribbon';
  openHeld.add(ribbon);
  // (the book he took, opened: its cover a material of its own, its colour the book's: `openAsOf`)
  const openCover = (openHeld.children[0] as Node).children.find((m): m is Mesh => (m as Mesh).isMesh)!;
  (openCover.material as LitMaterial) = (openCover.material as LitMaterial).clone();
  openHeld.visible = false;
  g.add(openHeld);
  // (both moved by his rounds, and shown and hidden: out of the room's merge)
  keepApart(held);
  keepApart(openHeld);
  // (his dusting cloth, built only while he dusts, `SCHOLAR_DOES`: off, a place of nothing in its stead, as his rounds
  // move it)
  const cloth = SCHOLAR_DOES.dust ? dustingCloth(M) : new Node();
  cloth.name = 'library dusting cloth';
  cloth.visible = false;
  g.add(cloth);
  keepApart(cloth);
  // (one lost page among the shelves while the hunt shows it: world/parchments.ts)
  buildRoomParchment(g, 'library', 3.4, -2.2);
  // (his circlet, held out in his hand as he gives it, the hunt's hand-in: shown only then, by his rounds)
  const gift = buildCirclet();
  gift.name = 'library circlet';
  gift.visible = false;
  g.add(gift);
  // The Marshal's Medallion and its salver move as one from the vault into his hands.
  const giftMedallion = buildHeldMedallion();
  giftMedallion.name = 'library medallion';
  giftMedallion.scale.setScalar(HELD_MEDALLION_SCALE);
  giftMedallion.visible = false;
  seat.desk.add(giftMedallion);
  const ledger = buildLedger(seat.desk, giftMedallion);
  placeLedger(ledger);
  // (the library's study, #964: its reading tables and the books a hero studies a foe from, lit one at a time, and
  // the open ones in his hands: world/studyBooks.ts, game/study.ts; the room's own book models, so the shelves' programs)
  buildStudy(g, M, b.obstacles, {
    // (a shelf's book as a hero takes it: the shelves' own model, its spine's map and its colour set to the book's)
    closed: () => {
      const book = new Mesh(bookModel().whole, [heldMat.clone(), M.paper]);
      book.castShadow = book.receiveShadow = true;
      keepApart(book);
      return book;
    },
    open: (seed) => {
      const group = new Node();
      openBook(group, M, 0, -0.02, 0, 0, OPEN_HELD, seed);
      const cover = (group.children[0] as Node).children.find((m): m is Mesh => (m as Mesh).isMesh)!;
      (cover.material as LitMaterial) = (cover.material as LitMaterial).clone();
      keepApart(group);
      // (opened as Hollis's opens: as wide across as twice its depth, as deep as it's tall, its cover its colour, its
      // pages the very book's)
      openAsOf(group, OPEN_HELD)(new Vec3(0.05, 0.24, 0.17), new Color(0x5a1814), seed);
      return group;
    },
    openWidth: OPEN_HELD,
  });
  // --- the gallery over the cases and the tower to it, books round its walls, the room's name on its rail ---
  const cloths = new Cloths(M);
  dressRoom(b, cloths);
  const { relief, camera } = buildLibraryGallery(b, high, (loft) => {
    dressGallery(b, loft, cloths);
    const filled = mulberry(3030);
    // (each wall's cases gone with their wall, as the eye is past it: their black backs stood before him)
    for (const [side, cases] of [['back', [[-4.3, 2.2], [-1.25, 1.7], [1.25, 1.7], [4.3, 2.2]]], ['west', [[2.3, 1.7]]],
      ['east', [[-2.3, 1.7], [1.7, 1.2]]]] as const) {
      const stood = new Node(), upper = shelvingOf();
      stood.name = `library gallery cases, ${side}`;
      loft.add(stood);
      const frame = onWall(stood, id, side);
      frame.position.y = LIBRARY_GALLERY.top;
      for (const [x, w] of cases) bookcase(stood, M, upper, frame, x, w, 2.1, filled, b.obstacles, [], true);
      shelve(stood, upper, M.paper);
      // (from where the eye comes level with their fronts, not past the wall: between the two their backs filled the view)
      const wallAt = side === 'back' ? hz : hx;
      b.sides.push({ group: stood, gone: true, outside: { axis: side === 'back' ? 'z' : 'x', way: side === 'east' ? 1 : -1, beyond: wallAt - CASE_DEEP } });
    }
    const name = new Node();
    name.position.set(0, 0, LIBRARY_GALLERY.back + 0.1);
    loft.add(name);
    nameBoard(name, M, LIBRARY_GALLERY.top - 0.18);
  });
  return built(id, b, { look: libraryLook(), relief, camera }, {
    ...seat, shelfMeshes, held, openHeld, cloth, gift, giftMedallion, globe: theGlobe, ladder: ladderFoot, ledger, mantel,
    caseAt: cases.map((o) => b.obstacles.indexOf(o)),
    updatersAt,
  });
}
