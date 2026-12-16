// The house of records' room (data/houses/records.ts: its cottage, its size, what's used in it, its trophies' places): a
// records hall, its trophies for the bosses beaten on carved shields down its side walls and in a trophy cabinet against
// the east wall (each boss's model its own, world/trophies/; an empty shield or stand where its boss still stands), the great ledger and the boards of bests and feats it writes
// (game/rooms.ts `writeRecords`), the Chronicle's lectern. Built of the rooms' kit (world/rooms.ts) and found by
// world/houses.ts with every other house's room in this folder.
import { DoubleSide, Geometry, LitMaterial, Mesh, Node, Outline, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, TROPHIES, TROPHY_AT, type RoomId, type TrophyDef, type TrophyKind, type TrophyPlace } from '../../data/houses';
import { LEDGER, TROPHY_PLACES, WAR_TABLE_AT } from '../../data/houses/records';
import { glowOf, part, type TrophyModel } from '../trophyKit';
import { trophyCardOf, watchTrophies } from '../../ui/trophyCard';
import { artifactCardOf, medallionCardOf } from '../../ui/artifactCard';
import { buildRoomParchment } from '../parchments';
import { movable } from '../furniture';
import { deskFrame, stoolTrim } from '../homeCarving';
import { deliveryCases } from '../deliveryCases';
import { buildWarTable } from '../warTable';
import { recordsDesk } from '../recordsDesk';
import { circletPlaced, placeCirclet, showCircletForWarmUp } from '../trophies/circlet';
import { medallionPlaced, placeMedallion, showMedallionForWarmUp } from '../trophies/medallion';
import { COVER, openBook } from '../openBook';
import { lieBook, shelveAsOne, shelvingOf } from '../books';
import type { EnemyId } from '../../data/enemies';
import type { Updater } from '../props';
import {
  banner, begin, keepApart, type Board, BODY, bookcase, box, CANDLE, candle, chandelier, CHANDELIER_DROP, DISPLAY, drum, finish,
  framed, inkedPage, lantern, LANTERN, type Mats, onWall, parchment, type RecordsShown, type Room, rug,
  shelveOnWall, stool, stoolSeatOf, table, type TrophyPlaceShown, writing,
} from '../rooms';

/** The Chronicle's lectern, in its frame (its reader at +z): a stepped octagonal base, a turned column with a brass
 *  name plate, carved brackets under a slanted desk with a lip and cheeks, a thick book open on it (its pages inked, a
 *  red initial, a ribbon, brass corners), an inkwell and a quill on a ledge, and a candle on a brass arm (its light one
 *  of the room's ten). */
function chronicleStand(g: Node, M: Mats): void {
  // (the base: two octagonal steps, a brass band between)
  drum(g, 0.3, 0.33, 0.07, 0, 0, 0, M.timber, 8);
  drum(g, 0.23, 0.26, 0.06, 0, 0.07, 0, M.panel, 8);
  drum(g, 0.235, 0.235, 0.012, 0, 0.13, 0, M.brass, 8).castShadow = false;
  // (the column, turned: a foot, a long belly, rings, a neck under the capital)
  const profile = [[0.0, 0.0], [0.12, 0.0], [0.12, 0.03], [0.085, 0.06], [0.07, 0.12], [0.08, 0.2], [0.09, 0.3], [0.075, 0.42],
    [0.055, 0.5], [0.07, 0.53], [0.07, 0.56], [0.05, 0.6], [0.05, 0.7], [0.075, 0.73], [0.075, 0.76], [0.05, 0.79], [0.0, 0.79]];
  const column = new Mesh(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 16), M.panel);
  column.position.y = 0.142;
  column.castShadow = column.receiveShadow = true;
  g.add(column);
  for (const y of [0.142 + 0.545, 0.142 + 0.745]) {
    const ring = new Mesh(shapes.torus(0.072, 0.008, 6, 20).rotateX(Math.PI / 2), M.brass);
    ring.position.y = y;
    g.add(ring);
  }
  // (a brass plate on its front, the Chronicle's name)
  const plate = writing(M, 256, 96, 0.13, 0.05);
  const brass = plate.mesh.material as LitMaterial;
  brass.metalness = 0.6;
  brass.roughness = 0.4;
  plate.write((cx, w, h) => {
    cx.fillStyle = '#c89a4a'; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#6a4a14'; cx.lineWidth = 6; cx.strokeRect(5, 5, w - 10, h - 10);
    cx.fillStyle = '#3a2408'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 40px ${DISPLAY}`;
    cx.fillText('CHRONICLE', w / 2, h / 2 + 2, w - 24);
  });
  plate.mesh.position.set(0, 0.48, 0.093);
  g.add(plate.mesh);
  // (the capital and two carved brackets under the desk)
  box(g, 0.34, 0.05, 0.26, 0, 0.93, 0, M.timber);
  for (const sx of [-1, 1]) {
    const bracket = box(g, 0.04, 0.16, 0.18, sx * 0.13, 0.86, 0, M.timber);
    bracket.rotation.z = sx * 0.35;
  }
  // (the desk, slanted to its reader: a board, a lip along its foot, cheeks either side)
  const desk = new Node();
  desk.position.y = 1.03;
  desk.rotation.x = 0.33;
  g.add(desk);
  box(desk, 0.66, 0.035, 0.48, 0, -0.035, 0, M.panel);
  box(desk, 0.66, 0.06, 0.035, 0, -0.035, 0.24, M.timber);
  for (const sx of [-1, 1]) box(desk, 0.03, 0.05, 0.48, sx * 0.345, -0.035, 0, M.timber);
  // (the book: its cover, two thick stacks of pages bowed to the spine, its pages inked)
  const cover = new LitMaterial({ color: 0x5a1814, roughness: 0.6 });
  box(desk, 0.6, 0.014, 0.4, 0, 0, 0, cover);
  for (const [sx, cx] of [[-1, -0.3], [1, 0.3]] as const) {
    for (const cz of [-0.2, 0.2]) box(desk, 0.035, 0.016, 0.035, cx - sx * 0.015, 0.004, cz - Math.sign(cz) * 0.015, M.brass).castShadow = false;
  }
  const pageTint = new LitMaterial({ color: 0xe6d6b0, roughness: 0.9 });
  for (const sx of [-1, 1]) {
    const stack = box(desk, 0.27, 0.04, 0.36, sx * 0.142, 0.012, 0, pageTint);
    stack.rotation.z = -sx * 0.07;
    const page = writing(M, 256, 340, 0.265, 0.355);
    page.mesh.rotation.set(-Math.PI / 2, 0, 0);
    page.mesh.rotation.y = -sx * 0.07;
    page.mesh.position.set(sx * 0.142, 0.054 + 0.004, 0);
    page.write((cx, w, h) => inkedPage(cx, w, h, sx < 0, sx < 0 ? 41 : 43));
    desk.add(page.mesh);
  }
  // (the spine's hollow, and a red ribbon from it down over the lip)
  box(desk, 0.02, 0.03, 0.36, 0, 0.012, 0, cover);
  const ribbon = new LitMaterial({ color: 0x9a1a1a, roughness: 0.7, side: DoubleSide });
  const tail = new Mesh(shapes.plane(0.018, 0.2), ribbon);
  tail.position.set(0.02, 0.02, 0.24);
  tail.rotation.set(-0.5, 0, 0.05);
  desk.add(tail);
  // (a ledge on its left with an inkwell and a quill)
  box(g, 0.14, 0.025, 0.14, -0.48, 0.98, -0.02, M.timber);
  box(g, 0.03, 0.08, 0.03, -0.44, 0.9, -0.02, M.timber).rotation.z = 0.6;
  drum(g, 0.03, 0.035, 0.05, -0.48, 1.005, -0.02, M.dark, 10);
  drum(g, 0.012, 0.012, 0.012, -0.48, 1.055, -0.02, M.brass, 8);
  const quill = new Mesh(shapes.cone(0.012, 0.24, 6), new LitMaterial({ color: 0xf0ece0, roughness: 0.8 }));
  quill.position.set(-0.51, 1.16, -0.04);
  quill.rotation.set(0.25, 0, 0.35);
  quill.castShadow = true;
  g.add(quill);
  // (the candle on a brass arm out of the column's right, out past the desk's cheek so its flame stands clear of the
  // book (under the desk's edge it stood through the pages), wax run down it)
  const ARM = { x: 0.5, y: 0.8, up: 0.2 };
  const bar = new Mesh(shapes.cylinder(0.01, 0.01, ARM.x - 0.05, 8).rotateZ(Math.PI / 2), M.brass);
  bar.position.set((ARM.x + 0.05) / 2, ARM.y, 0);
  g.add(bar);
  drum(g, 0.012, 0.012, ARM.up, ARM.x, ARM.y, 0, M.brass, 8);
  const scroll = new Mesh(shapes.torus(0.05, 0.008, 6, 12, Math.PI), M.brass);
  scroll.position.set(ARM.x - 0.05, ARM.y, 0);
  scroll.rotation.z = Math.PI;
  g.add(scroll);
  const dish = ARM.y + ARM.up;
  drum(g, 0.055, 0.03, 0.025, ARM.x, dish, 0, M.brass, 12);
  candle(g, M, ARM.x, dish + 0.025, 0, 0.17, CANDLE);
  for (const [dx, dz, len] of [[0.02, 0.01, 0.06], [-0.018, 0.012, 0.04], [0.004, -0.022, 0.08]]) {
    drum(g, 0.006, 0.008, len, ARM.x + dx, dish + 0.025 + 0.17 - len - 0.01, dz, M.wax, 6).castShadow = false;
  }
}

/** A board's rows written on parchment: its title, a rule, each row's words left and figure right over a dotted
 *  leader, shrunk to fit. */
function writeBoard(cx: CanvasRenderingContext2D, w: number, h: number, b: Board, seed: number, edge = true): void {
  parchment(cx, w, h, seed);
  if (edge) { cx.strokeStyle = '#5a3a1a'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20); }
  const pad = w * 0.08;
  cx.fillStyle = '#3a200c';
  cx.textAlign = 'center';
  cx.textBaseline = 'top';
  cx.font = `700 ${Math.round(w * 0.075)}px ${DISPLAY}`;
  cx.fillText(b.title, w / 2, h * 0.05, w - pad * 2);
  const top = h * 0.05 + w * 0.1;
  cx.fillStyle = '#7a4a1a';
  cx.fillRect(pad, top, w - pad * 2, 3);
  const rows = Math.max(1, b.rows.length);
  const step = Math.min((h - top - h * 0.05) / rows, w * 0.085);
  const size = Math.round(step * 0.62);
  b.rows.forEach(([words, figure], i) => {
    const y = top + step * (i + 0.6);
    cx.textBaseline = 'middle';
    cx.font = `500 ${size}px ${BODY}`;
    cx.fillStyle = '#2e1a0a';
    cx.textAlign = 'left';
    cx.fillText(words, pad, y, w * 0.62);
    cx.font = `700 ${size}px ${DISPLAY}`;
    cx.textAlign = 'right';
    cx.fillStyle = '#5a1a0a';
    cx.fillText(figure, w - pad, y, w * 0.3);
    const left = pad + Math.min(cx.measureText(words).width, w * 0.62) + 8;
    const right = w - pad - Math.min(cx.measureText(figure).width, w * 0.3) - 8;
    cx.fillStyle = 'rgba(90,50,20,0.45)';
    for (let x = left; x < right; x += 9) cx.fillRect(x, y + size * 0.25, 2, 2);
  });
}


/** each trophy's model, by its boss's id (world/trophies/<boss id>.ts, its `model`): a boss with none is shown by its
 *  kind's plain one (`PLAIN`) */
const MODELS = import.meta.glob<TrophyModel>('../trophies/*.ts', { eager: true, import: 'model' });

/** A wall trophy for a boss with no model of its own: a heater shield in its colours, its bend in its second. */
function plainCrest(g: Node, def: TrophyDef, M: Mats): void {
  const s = new Outline();
  s.moveTo(-0.24, 0.26); s.lineTo(0.24, 0.26); s.lineTo(0.24, 0.02); s.quadraticCurveTo(0.22, -0.2, 0, -0.34);
  s.quadraticCurveTo(-0.22, -0.2, -0.24, 0.02); s.lineTo(-0.24, 0.26);
  const field = new LitMaterial({ color: def.colour, roughness: 0.6, metalness: 0.2 });
  const shield = shapes.extrude(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  part(g, shield, field);
  const charge = new LitMaterial({ color: 0x1a1410, emissive: def.trim, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.4 });
  for (const a of [0.7, -0.7]) part(g, shapes.box(0.05, 0.48, 0.025), charge, [0, -0.02, 0.07], [0, 0, a]);
  part(g, shapes.sphere(0.05, 12, 8), M.brass, [0, -0.02, 0.08]);
}

/** A cabinet trophy for a boss with no model of its own: a small casket in its colours, a seal in its second. */
function plainRelic(g: Node, def: TrophyDef, M: Mats): void {
  const body = new LitMaterial({ color: def.colour, roughness: 0.55, metalness: 0.3 });
  part(g, shapes.box(0.3, 0.14, 0.18).translate(0, 0.07, 0), body);
  part(g, shapes.cylinder(0.09, 0.09, 0.3, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.14, 0), body);
  for (const x of [-0.11, 0.11]) part(g, shapes.box(0.025, 0.24, 0.19).translate(x, 0.11, 0), M.brass);
  part(g, shapes.cylinder(0.03, 0.03, 0.01, 12).rotateX(Math.PI / 2), glowOf(def.trim, 1.1), [0, 0.1, 0.095]);
}

const PLAIN: Record<TrophyKind, TrophyModel> = { wall: plainCrest, cabinet: plainRelic };

/** the wall shields' walls and middles along them (x, in the wall's frame: the west's runs to the back, the east's to
 *  the front), their height, and their plates' (m): two down each side wall's back half, where the room opens to the
 *  living room behind it (the back wall they hung on taken out, from Kenneth's review of #1076: "should be just 1
 *  room"), two facing two, each pair opposite the other (Kenneth's pick), the cabinet in the east wall's front corner: in its
 *  middle it stood between the inner shield and the eye from the door */
const WALL_AT: Record<(typeof TROPHY_PLACES)['wall'][number], { side: 'west' | 'east'; x: number }> = {
  'wall-inner-left': { side: 'west', x: 1.45 }, 'wall-outer-left': { side: 'west', x: 2.75 },
  'wall-inner-right': { side: 'east', x: -1.45 }, 'wall-outer-right': { side: 'east', x: -2.75 },
};
const WALL_Y = 1.8;
/** a wall plaque's height, and how far out from the wall its backing board's back and the plaque stand: on the
 *  wainscot's face (its stiles stand 7 cm out), under its rail (1.05 m up). At 1 m and 3 cm out, plaque and board
 *  were inside the wainscot's panels, and no plaque was ever seen */
const WALL_PLATE_Y = 0.88;
const WALL_PLATE_OUT = { board: 0.07, plate: 0.102 };
/** how far out from the wall a wall trophy's back is set: on its shield's raised field */
const WALL_OUT = 0.125;
/** the trophy cabinet along the east wall: its middle (x in that wall's frame), width, depth and height, its shelves'
 *  tops (m), and each place's stand: its shelf, and which side of the middle. It stands `back` off the wall's face,
 *  clear of the wainscot and its skirting: against the face, its velvet back was hidden behind the panels */
const CABINET = { x: 2.5, w: 1.8, d: 0.46, high: 2.16, foot: 0.12, back: 0.1 };
const SHELVES = { low: 0.2, middle: 0.8, top: 1.4 } as const;
const CABINET_AT: Record<(typeof TROPHY_PLACES)['cabinet'][number], { shelf: keyof typeof SHELVES; side: number }> = {
  'shelf-middle-left': { shelf: 'middle', side: -1 }, 'shelf-middle-right': { shelf: 'middle', side: 1 },
  'shelf-top-left': { shelf: 'top', side: -1 }, 'shelf-top-right': { shelf: 'top', side: 1 },
  'shelf-low-left': { shelf: 'low', side: -1 }, 'shelf-low-right': { shelf: 'low', side: 1 },
};
/** a cabinet plaque's middle under its shelf's top, and how far in from the cabinet's front its face is (m): its
 *  shelf's front edge is 2 cm in, the brass strip on it 1.4 */
const CABINET_PLATE = { below: 0.04, in: 0.013 };
/** a stand's offset from the cabinet's middle (m), its height, and how far out from the wall its middle is */
const STAND = { apart: 0.42, high: 0.035, out: 0.24 };
/** the Marshal's Medallion's easel on the top shelf over a curio's size */
const MEDALLION_SCALE = 1.4;

/** A place where a trophy is shown, and what's there: its boss's trophy (hidden until it's slain), or none. */
interface Place {
  id: TrophyPlace; kind: TrophyKind; frame: Node; at: Vec3;
  boss?: EnemyId; def?: TrophyDef; trophy?: Node; slain: number;
  /** its brass plaque, shown under its trophy once its boss is beaten, and the words written on it then */
  plate: Mesh; label?: string;
}

/** a plaque's finish: a satin brass, its sheen the painted gradient's (polished, 0.6 metal, it had nothing bright
 *  in the dark room to throw back) */
const PLAQUE_FINISH = { metalness: 0.3, roughness: 0.5 };

/** A row of brass plates drawn on one canvas (each plate its cell of it, one material): each added to `frame` at its
 *  place, a mesh of its own kept out of the room's merge, as it's shown and hidden with its trophy, and the row written
 *  again all at once. */
interface Plates { add(frame: Node, x: number, y: number, z: number): Mesh; write(cells: Plate[]): void }
type Plate = { title: string; line: string } | null;
function plates(M: Mats, cells: number, cellW: number, cellH: number, pw: number, ph: number): Plates {
  const w = writing(M, cellW, cellH * cells, pw, ph);
  const brass = w.mesh.material as LitMaterial;
  brass.metalness = PLAQUE_FINISH.metalness;
  brass.roughness = PLAQUE_FINISH.roughness;
  let used = 0;
  return {
    add(frame, x, y, z) {
      const cell = used++;
      const geo = shapes.plane(pw, ph);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (cell + 1 - uv.getY(i)) / cells);
      const mesh = new Mesh(geo, brass);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      mesh.name = `trophy plaque ${cell}`;
      frame.add(mesh);
      // (merged within itself, as a trophy is: kept apart alone, the wall's own merge within itself took every plaque
      // into the wall's mesh, and one hidden or shown changed nothing drawn)
      keepApart(mesh, true);
      return mesh;
    },
    write(rows) {
      w.write((cx, cw, ch) => {
        const h = ch / cells;
        rows.forEach((row, i) => writePlate(cx, 0, i * h, cw, h, row));
      });
    },
  };
}

/** A plate's words in its cell: its boss's short name and how often it fell, or none (its plate hidden). */
function writePlate(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, row: Plate): void {
  const g = cx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#e6c070'); g.addColorStop(0.5, '#b88a3a'); g.addColorStop(1, '#8a6224');
  cx.fillStyle = g; cx.fillRect(x, y, w, h);
  cx.strokeStyle = '#5a3a10'; cx.lineWidth = Math.max(2, h * 0.04); cx.strokeRect(x + h * 0.05, y + h * 0.05, w - h * 0.1, h * 0.9);
  if (!row) return;
  cx.fillStyle = '#2a1806';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.font = `700 ${Math.round(h * 0.26)}px ${DISPLAY}`;
  cx.fillText(row.title, x + w / 2, y + h * 0.38, w * 0.9);
  cx.font = `600 ${Math.round(h * 0.22)}px ${BODY}`;
  cx.fillText(row.line, x + w / 2, y + h * 0.72, w * 0.9);
}

/** A carved shield on a wall (its frame) at `x`, `WALL_Y`, a trophy's mount: an arched heater of dark timber
 *  edged in brass, a raised field, brass studs round it and an iron ring it hangs by. */
function wallMount(wall: Node, M: Mats, x: number, field: Geometry, shield: Geometry,
  studs: Vec2[]): void {
  const mount = new Mesh(shield, M.timber);
  mount.position.set(x, WALL_Y, 0.02);
  mount.castShadow = mount.receiveShadow = true;
  wall.add(mount);
  const rim = new Mesh(shield, M.brass);
  rim.scale.set(1.05, 1.04, 0.4);
  rim.position.set(x, WALL_Y + 0.004, 0.006);
  wall.add(rim);
  const raised = new Mesh(field, M.oak);
  raised.position.set(x, WALL_Y, 0.095);
  raised.castShadow = raised.receiveShadow = true;
  wall.add(raised);
  for (const p of studs) {
    const stud = new Mesh(shapes.sphere(0.014, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), M.brass);
    stud.position.set(x + p.x, WALL_Y + p.y, 0.093);
    wall.add(stud);
  }
  const ring = new Mesh(shapes.torus(0.05, 0.009, 6, 16), M.iron);
  ring.position.set(x, WALL_Y + 0.66, 0.03);
  wall.add(ring);
  // (its plate's backing board under its point, on the wainscot's face)
  box(wall, 0.5, 0.15, 0.03, x, WALL_PLATE_Y - 0.075, WALL_PLATE_OUT.board + 0.015, M.timber);
}

/** A mount's outline: a heater shield, its top arched, `s` its scale. */
function mountShape(s: number): Outline {
  const shape = new Outline();
  shape.moveTo(-0.45 * s, 0.5 * s);
  shape.quadraticCurveTo(0, 0.62 * s, 0.45 * s, 0.5 * s);
  shape.lineTo(0.45 * s, 0.05 * s);
  shape.quadraticCurveTo(0.42 * s, -0.38 * s, 0, -0.6 * s);
  shape.quadraticCurveTo(-0.42 * s, -0.38 * s, -0.45 * s, 0.05 * s);
  shape.lineTo(-0.45 * s, 0.5 * s);
  return shape;
}

/** The trophy cabinet against the east wall (its frame): a plinth on carved feet, its sides and a back of deep red
 *  velvet, three shelves of oak with a stand at each place, a cornice over it with a brass roundel, and pilasters
 *  either side of its open front. */
function trophyCabinet(wall: Node, M: Mats): void {
  const { x, w, d, high, foot } = CABINET;
  const east = new Node();
  east.position.z = CABINET.back;
  wall.add(east);
  const velvet = new LitMaterial({ color: 0x501420, roughness: 0.95 });
  for (const sx of [-1, 1]) for (const sz of [0.06, d - 0.06]) box(east, 0.08, 0.05, 0.08, x + sx * (w / 2 - 0.06), 0, sz, M.timber);
  box(east, w, foot - 0.05, d, x, 0.05, d / 2, M.timber);
  for (const sx of [-1, 1]) box(east, 0.05, high - foot, d, x + sx * (w / 2 - 0.025), foot, d / 2, M.panel);
  box(east, w - 0.1, high - foot, 0.02, x, foot, 0.012, velvet);
  for (const y of Object.values(SHELVES)) {
    box(east, w - 0.1, 0.035, d - 0.04, x, y - 0.035, d / 2, M.oak);
    // (a brass strip along its front edge, the plates on it)
    box(east, w - 0.1, 0.006, 0.006, x, y - 0.006, d - 0.017, M.brass).castShadow = false;
  }
  box(east, w, 0.05, d, x, high, d / 2, M.timber);
  box(east, w + 0.1, 0.07, d + 0.05, x, high + 0.05, (d + 0.05) / 2, M.panel);
  box(east, w + 0.16, 0.03, d + 0.08, x, high + 0.12, (d + 0.08) / 2, M.timber);
  // (a carved crest over the cornice, a brass roundel on it)
  box(east, 0.6, 0.16, 0.05, x, high + 0.15, d - 0.02, M.panel);
  const roundel = new Mesh(shapes.cylinder(0.06, 0.06, 0.015, 18).rotateX(Math.PI / 2), M.brass);
  roundel.position.set(x, high + 0.23, d + 0.01);
  east.add(roundel);
  for (const sx of [-1, 1]) {
    const pilaster = box(east, 0.06, high - foot - 0.06, 0.04, x + sx * (w / 2 - 0.03), foot, d - 0.02, M.timber);
    pilaster.castShadow = false;
  }
}

/** Every trophy place built in the room, each place's mount or stand whether a trophy takes it or not, and the boss's
 *  trophy (`TROPHY_AT`) set on it, hidden until its boss is slain. The plates of each kind are a row of their own. */
function trophyPlaces(west: Node, east: Node, M: Mats): {
  places: Place[]; wall: Plates; cabinet: Plates; lives: Updater[];
} {
  const places: Place[] = [];
  const lives: Updater[] = [];
  const shield = shapes.extrude(mountShape(1), { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 });
  const field = shapes.extrude(mountShape(0.84), { depth: 0.012, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 1 });
  const studs = mountShape(0.93).getSpacedPoints(18).slice(0, 18);
  const wall = plates(M, TROPHY_PLACES.wall.length, 384, 112, 0.44, 0.128);
  const cabinet = plates(M, TROPHY_PLACES.cabinet.length, 256, 80, 0.22, 0.069);
  const bossAt = new Map(Object.entries(TROPHY_AT).map(([boss, place]) => [place, boss as EnemyId]));
  for (const id of TROPHY_PLACES.wall) {
    const { side, x } = WALL_AT[id], frame = side === 'west' ? west : east;
    wallMount(frame, M, x, field, shield, studs);
    const plate = wall.add(frame, x, WALL_PLATE_Y, WALL_PLATE_OUT.plate);
    places.push({ id, kind: 'wall', frame, at: new Vec3(x, WALL_Y, WALL_OUT), slain: -1, plate });
  }
  trophyCabinet(east, M);
  for (const id of TROPHY_PLACES.cabinet) {
    const { shelf, side } = CABINET_AT[id];
    const x = CABINET.x + side * STAND.apart, y = SHELVES[shelf];
    const out = CABINET.back + STAND.out;
    drum(east, 0.11, 0.12, STAND.high, x, y, out, M.timber, 18);
    const ring = drum(east, 0.112, 0.112, 0.008, x, y + STAND.high - 0.012, out, M.brass, 18);
    ring.castShadow = false;
    // (hung from the shelf's edge, in front of its brass strip: on the edge's middle, the strip crossed its words)
    const plate = cabinet.add(east, x, y - CABINET_PLATE.below, CABINET.back + CABINET.d - CABINET_PLATE.in);
    places.push({ id, kind: 'cabinet', frame: east, at: new Vec3(x, y + STAND.high, out), slain: -1, plate });
  }
  for (const place of places) {
    const boss = bossAt.get(place.id);
    if (!boss) continue;
    const def = TROPHIES[boss]!;
    const trophy = new Node();
    trophy.name = `trophy ${boss}`;
    trophy.position.copy(place.at);
    const life = (MODELS[`../trophies/${boss}.ts`] ?? PLAIN[def.kind])(trophy, def, M);
    // (what moves on it lives only while it's shown: its boss beaten, the room shown)
    if (life) lives.push((dt, t) => { if (trophy.visible) life(dt, t); });
    place.frame.add(trophy);
    keepApart(trophy, true);
    Object.assign(place, { boss, def, trophy });
  }
  return { places, wall, cabinet, lives };
}

/** A place's plaque: its boss's short name (`TrophyDef.plaque`) and how often it fell, once beaten; else none, its
 *  plate hidden with its trophy (from Kenneth: "a label for each beaten boss's trophy... an unbeaten place keeps its
 *  empty mount and has no label"). */
function plateOf(place: Place): Plate {
  if (!place.def || place.slain <= 0) return null;
  return { title: place.def.plaque, line: `Defeated ${place.slain} ${place.slain === 1 ? 'time' : 'times'}` };
}

/** the crest's hanging over the front door inside: its width and height (m, the picture's own shape) and its foot's
 *  height, over the door frame's head (2.35 m, world/rooms.ts `DOOR` and world/door.ts `FRAME`): hung over the doorway
 *  into the living room, it was made smaller to fit over that doorway's taller head, a door's size again over a door */
const CREST = { wide: 0.76, high: 0.52, foot: 2.45 };

/** The house of records: a records hall, open at its back to the living room behind it (one room: world/rooms.ts
 *  `joinRooms`). Its trophies on carved shields down the side walls' back halves and in a cabinet against the east
 *  wall; the great ledger open on its lectern on a rug; bookcases down the west wall round the board of bests, the
 *  Chronicle's lectern by the door; the board of feats on the east wall, a reading desk; over the front door inside,
 *  the village's crest between the house's banners. */
export function build(group: Node): Room {
  const id: RoomId = 'records', b = begin(id, group, 917), { g, M, obstacles, rng } = b;
  deliveryCases(b);
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // --- the side walls' back halves: trophies, a light between each side's two; the trophy cabinet on the east wall ---
  const west = onWall(g, id, 'west');
  const east = onWall(g, id, 'east');
  const front = onWall(g, id, 'front');
  const { places, wall: wallPlates, cabinet: cabinetPlates, lives } = trophyPlaces(west, east, M);
  b.updaters.push(...lives);
  // (Hollis's circlet, issue #929: lying on its cushion on a stand of its own on the cabinet's middle shelf, between
  // the trophies' stands, a brass ring round its top as theirs; its cushion's tassels hang clear of the stand's edge;
  // hidden until the hunt is done, refreshed from the game)
  drum(east, 0.115, 0.125, STAND.high, CABINET.x, SHELVES.middle, CABINET.back + STAND.out, M.timber, 18);
  drum(east, 0.117, 0.117, 0.008, CABINET.x, SHELVES.middle + STAND.high - 0.012, CABINET.back + STAND.out, M.brass, 18).castShadow = false;
  placeCirclet(east, CABINET.x, SHELVES.middle + STAND.high, CABINET.back + STAND.out);
  // (the Marshal's Medallion, the war table's challenges' reward from Hollis, game/challengeReward.ts: on its velvet
  // easel in the middle of the top shelf, between the trophies' stands, half as big again as the curio, so it reads
  // across the room; hidden until it's taken, refreshed from the game)
  placeMedallion(east, CABINET.x, SHELVES.top, CABINET.back + STAND.out - 0.02, MEDALLION_SCALE);
  // (one lost page among the ledgers while the hunt shows it: world/parchments.ts)
  buildRoomParchment(g, 'records', -2.6, 0.6);
  // (the house's banners on the front wall inside, out past its windows, as they hung at the back wall's ends)
  for (const sx of [-1, 1]) banner(front, M, sx * (hx - 0.75), high - 0.4, sx < 0 ? [0.42, 0.08, 0.06] : [0.08, 0.16, 0.36], rng, 0.72);
  // (between each side's two shields, lighting both)
  lantern(west, M, (WALL_AT['wall-inner-left'].x + WALL_AT['wall-outer-left'].x) / 2, 2.9, 0, 0, 1, { ...LANTERN, intensity: 7, reach: 5 });
  lantern(east, M, (WALL_AT['wall-inner-right'].x + WALL_AT['wall-outer-right'].x) / 2, 2.9, 0, 0, 1, { ...LANTERN, intensity: 7, reach: 5 });
  // (over the front door inside, a hanging of the village's crest, its fringe clear of the door frame's head: hung
  // lower, the head cut across its foot and the fringe showed under it, from Kenneth's review of #1076; it hung over
  // the door into the living room till the wall there was taken out)
  const tapestry = writing(M, 384, 264, CREST.wide, CREST.high);
  (tapestry.mesh.material as LitMaterial).color.setHex(0xffffff);
  tapestry.mesh.position.set(0, CREST.foot + CREST.high / 2, 0.04);
  front.add(tapestry.mesh);
  const rod = new Mesh(shapes.cylinder(0.02, 0.02, CREST.wide + 0.08, 8).rotateZ(Math.PI / 2), M.iron);
  rod.position.set(0, CREST.foot + CREST.high + 0.03, 0.06);
  front.add(rod);
  tapestry.write((cx, w, h) => drawCrest(cx, w, h));
  // --- the war table's rug across the opening into the living room; the great ledger on its lectern against the west wall, under the board of bests ---
  movable(b, id, 'red', node => rug(node, M, WAR_TABLE_AT.x, WAR_TABLE_AT.z, 3.2, 2.2, ['#5a1a16', '#c09a50', '#1e2a40'], 31));
  // (the war table on it, half in each room: where the trials are begun and battles set up, #995; from Kenneth's
  // review, "place war table at house -- Homestead, in middle somwhere")
  const glass = movable(b, id, 'war', node => buildWarTable(node, M, WAR_TABLE_AT.x, WAR_TABLE_AT.z, obstacles));
  b.updaters.push(glass.advance);
  // (its reader at +x, facing the wall: on the rug in the middle it stood in the way, from Kenneth's review of the one
  // room, "this should be stowed to the side, does not make sense to have in the middle")
  const lectern = new Node();
  lectern.position.set(LEDGER.x, 0, LEDGER.z);
  lectern.rotation.y = Math.PI / 2;
  g.add(lectern);
  box(lectern, 0.5, 0.06, 0.4, 0, 0, 0, M.timber);
  drum(lectern, 0.06, 0.08, 1.0, 0, 0.06, 0, M.panel, 8);
  const desk = new Node();
  desk.position.set(0, 1.1, 0);
  desk.rotation.x = 0.35;
  lectern.add(desk);
  box(desk, 0.8, 0.05, 0.55, 0, -0.03, 0, M.panel);
  box(desk, 0.8, 0.05, 0.03, 0, 0.02, 0.28, M.timber);
  box(desk, 0.76, 0.03, 0.5, 0, 0.01, 0, M.leather);
  // (the library's open book, openBook.ts: its two pages full, spine to edge, drawn by `left` and `right`; the flat
  // planes on a thick cover's slab it had were half under its top, from play: "can't see the pages, only half")
  const left = writing(M, 384, 512, 0.36, 0.46), right = writing(M, 384, 512, 0.36, 0.46);
  openBook(desk, M, 0, 0.025 + COVER / 2, 0, 0, 0.72, 0, {
    pages: [(left.mesh.material as LitMaterial).map!, (right.mesh.material as LitMaterial).map!],
    cover: 0x5a1814, ribbon: true,
  });
  // (a brass candlestand beside it, its candle at the book's height, on its front side: toward the back it stood
  // before the inner shield)
  const cx = LEDGER.x + 0.4, cz = LEDGER.z + 0.6;
  drum(g, 0.12, 0.15, 0.04, cx, 0, cz, M.brass, 12);
  drum(g, 0.018, 0.022, 1.12, cx, 0.04, cz, M.brass, 8);
  drum(g, 0.06, 0.03, 0.04, cx, 1.16, cz, M.brass, 10);
  candle(g, M, cx, 1.2, cz, 0.16, CANDLE);
  obstacles.push({ x: cx, z: cz, r: 0.16, h: 1.3 });
  obstacles.push({ x: LEDGER.x, z: LEDGER.z, r: 0.42, h: 1.2 });
  // (the camera kept off the lectern and its book as off a wall: let into it, the book's slab filled the frame over the
  // back wall and read as cut through the trophy shield beyond, from Kenneth's review of #1076; arrows meet it too,
  // bodies are kept off by its circle)
  b.wall.add(lectern, false, 'beyond');
  // --- the west wall: a bookcase and the board of bests; the Chronicle's lectern by the door ---
  const shelving = shelvingOf();
  bookcase(west, M, -1.9, 1.5, 2.6, rng, shelving);
  shelveOnWall(west, shelving);
  // (raised over the great ledger's book on its lectern before it)
  const bests = writing(M, 512, 640, 1.1, 1.38);
  framed(west, M, bests, -0.1, 1.95, 1.1, 1.38);
  lantern(west, M, -0.1, 2.95, 0, 0, 1, { ...LANTERN, intensity: 3.2 });
  obstacles.push({ x: -hx + 0.25, z: 1.9, r: 0.45, h: 2.6 });
  obstacles.push({ x: -hx + 0.3, z: 1.2, r: 0.35, h: 2.6 });
  const chron = new Node();
  chron.position.set(-hx + 0.9, 0, hz - 1.6);
  chron.rotation.y = Math.PI / 2;
  g.add(chron);
  chronicleStand(chron, M);
  obstacles.push({ x: -hx + 0.9, z: hz - 1.6, r: 0.32, h: 1.2 });
  // --- the east wall: the board of feats, a reading desk with scrolls (no hearth: the living room's, in the one room) ---
  for (const dz of [-0.6, 0, 0.6]) obstacles.push({ x: hx - 0.35, z: CABINET.x + dz, r: 0.33, h: CABINET.high });
  const DESK = 0;
  const feats = writing(M, 512, 640, 1.0, 1.25);
  framed(east, M, feats, DESK, 1.8, 1.0, 1.25);
  movable(b, id, 'writing', node => {
    table(node, M, hx - 0.65, DESK, 0.7, 1.1, obstacles, 0.76);
    recordsDesk(node, M, hx - 0.65, DESK);
    deskFrame(node, hx - .65, DESK, true);
  });
  movable(b, id, 'clerk', node => {
    const seat = stool(node, M, hx - 1.35, DESK, 0.5);
    stoolTrim(seat.group, hx - 1.35, DESK, true);
    b.seats.push(stoolSeatOf(seat, hx - 1.35, DESK));
  });
  // (the lights by the front: on the side walls by it, as the front wall is cut away from above and a lantern on it
  // would hang in the air)
  lantern(west, M, -(hz - 0.7), 2.3, 0, 0, 1);
  // (the east wall's by the trophy cabinet, between it and the board of feats: unlit, the cabinet stood dark)
  lantern(east, M, CABINET.x - CABINET.w / 2 - 0.12, 3.0, 0, 0, 1);
  // (off the middle: over the door's way it hung in the camera's from over the shoulder, over the ledger it hid it from above;
  // under the ridge beam, hung from it, its candles' tops clear of it: at the ceiling's height, the beam ran through its
  // wheel and candles, from play "light fixture, it goes through a beam")
  // (a second over the west half, the hearth's light in its place: every place has as many lights, two casting, and
  // a hearth in each half of the one room was one too many, from Kenneth's review of #1076, "should be just 1 room")
  // (hung from the planks: the room has no ridge beam, world/rooms.ts `shell`)
  for (const x of [1.6, -1.6]) chandelier(g, M, x, high - CHANDELIER_DROP, 0.1, high);
  // (stacks of ledgers on the floor by the bookcases: the library's book laid flat, world/books.ts, as the shelves', one
  // mesh for the eight)
  const ledgers = shelvingOf(), floor = new Node();
  for (const [x, z, n] of [[-hx + 0.55, 0.6, 5], [-hx + 0.6, -2.9, 3]] as const) {
    for (let k = 0; k < n; k++) {
      lieBook(ledgers, floor, x + (rng() - 0.5) * 0.05, k * 0.06, z + (rng() - 0.5) * 0.05, 0.06, 0.3 - k * 0.004, 0.22,
        (rng() - 0.5) * 0.6 + (k % 2 ? Math.PI : 0), rng);
    }
  }
  shelveAsOne(g, ledgers);
  const shown = (s: RecordsShown): void => {
    bests.write((cx, w, h) => writeBoard(cx, w, h, s.bests, 3));
    feats.write((cx, w, h) => writeBoard(cx, w, h, s.feats, 5));
    left.write((cx, w, h) => writeBoard(cx, w, h, s.left, 7, false));
    right.write((cx, w, h) => writeBoard(cx, w, h, s.right, 9, false));
    let changed = false;
    for (const place of places) {
      if (!place.trophy || !place.boss) continue;
      const slain = s.slain[place.boss] ?? 0;
      place.trophy.visible = slain > 0;
      if (slain !== place.slain) { place.slain = slain; changed = true; }
    }
    // (every time, as the trophies' own: a warm-up's `showAll` showed every plate)
    for (const place of places) {
      place.label = plateOf(place)?.title;
      place.plate.visible = place.label !== undefined;
    }
    if (!changed && written) return;
    written = true;
    wallPlates.write(places.filter((p) => p.kind === 'wall').map(plateOf));
    cabinetPlates.write(places.filter((p) => p.kind === 'cabinet').map(plateOf));
  };
  // (a beaten boss's trophy or Hollis's circlet pointed at, or tapped: a card of what it was, ui/trophyCard.ts)
  b.updaters.push(watchTrophies(() => {
    const circlet = circletPlaced(), medallion = medallionPlaced();
    return [
      ...places.flatMap((p) => {
        if (!p.boss || !p.trophy?.visible) return [];
        const boss = p.boss, trophy = p.trophy, slain = p.slain;
        return [{ id: boss, trophy, card: () => trophyCardOf(boss, slain) }];
      }),
      // (Hollis's circlet, issue #1188: pointed at, its card as a trophy's)
      ...(circlet ? [{ id: 'circlet', trophy: circlet, card: () => artifactCardOf() }] : []),
      // (the Marshal's Medallion, the same way)
      ...(medallion ? [{ id: 'medallion', trophy: medallion, card: () => medallionCardOf() }] : []),
    ];
  }));
  let written = false;
  const trophyPlacesShown = (): TrophyPlaceShown[] => places.map((p) => ({
    place: p.id, kind: p.kind, boss: p.boss, shown: p.trophy?.visible ?? false,
    at: p.frame.localToWorld(p.at.clone()), out: new Vec3(0, 0, 1).transformDirection(p.frame.matrixWorld),
    trophy: p.trophy, plate: p.plate, label: p.plate.visible ? p.label : undefined,
  }));
  const room = finish(id, b, { showRecords: shown, trophyPlaces: trophyPlacesShown });
  room.hourglass = glass;
  const showAll = room.showAll;
  room.showAll = () => {
    showAll();
    for (const p of places) {
      if (p.trophy) p.trophy.visible = true;
      p.plate.visible = true;
    }
    showCircletForWarmUp();
    showMedallionForWarmUp();
  };
  return room;
}

/** The house of records' tapestry: the village's crest woven on deep red, a tree over two crossed blades in a shield,
 *  a border of gold, a tasselled foot. */
function drawCrest(cx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = cx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5a1414'); g.addColorStop(1, '#3a0c0c');
  cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  // (its weave: fine rows lighter and darker)
  for (let y = 0; y < h; y += 3) { cx.fillStyle = y % 6 ? 'rgba(0,0,0,0.08)' : 'rgba(255,200,160,0.05)'; cx.fillRect(0, y, w, 1); }
  cx.strokeStyle = '#c99a48'; cx.lineWidth = 10; cx.strokeRect(14, 14, w - 28, h - 60);
  cx.lineWidth = 3; cx.strokeRect(30, 30, w - 60, h - 92);
  // (the name in a band under the inner border's top, its letters sized to the hanging's height as well as its width,
  // and the shield in what's left under it, clear of the name and the border's foot: on the hanging over the inner
  // door, wider than tall, the name sized by the width alone ran up into the border and the rod and down over the
  // shield's crown, from Kenneth's review of #1076, "Issue with text, does not look right")
  const inTop = 30, inFoot = h - 62, margin = 12;
  const font = Math.round(Math.min(w * 0.075, (inFoot - inTop) * 0.13));
  const nameY = inTop + margin + font / 2;
  const shieldTop = nameY + font / 2 + margin, shieldFoot = inFoot - margin;
  // (the shield from sw over its middle to 1.3 sw under it)
  const sw = Math.min(w * 0.3, (shieldFoot - shieldTop) / 2.3), sx = w / 2, sy = shieldTop + sw;
  cx.beginPath();
  cx.moveTo(sx - sw, sy - sw); cx.lineTo(sx + sw, sy - sw); cx.lineTo(sx + sw, sy);
  cx.quadraticCurveTo(sx + sw, sy + sw * 0.9, sx, sy + sw * 1.3); cx.quadraticCurveTo(sx - sw, sy + sw * 0.9, sx - sw, sy);
  cx.closePath();
  cx.fillStyle = '#1e2a40'; cx.fill();
  cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.stroke();
  // (two blades crossed)
  cx.strokeStyle = '#d8d0c0'; cx.lineWidth = 9; cx.lineCap = 'round';
  for (const d of [-1, 1]) { cx.beginPath(); cx.moveTo(sx - d * sw * 0.7, sy + sw * 0.75); cx.lineTo(sx + d * sw * 0.7, sy - sw * 0.7); cx.stroke(); }
  // (a tree over them: a trunk and a round crown)
  cx.fillStyle = '#c99a48';
  cx.fillRect(sx - 7, sy - sw * 0.1, 14, sw * 0.6);
  cx.beginPath(); cx.arc(sx, sy - sw * 0.25, sw * 0.42, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = '#e8c870';
  cx.font = `700 ${font}px ${DISPLAY}`;
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText('WARDENHOLLOW', sx, nameY, w - inTop * 2 - margin * 2);
  // (the tassels along its foot)
  for (let x = 24; x < w - 20; x += 18) { cx.fillStyle = '#c99a48'; cx.fillRect(x, h - 46, 6, 40); }
}
