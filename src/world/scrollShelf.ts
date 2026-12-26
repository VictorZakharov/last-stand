// The library's study corner (#964; game/study.ts, ui/screens/study): the cabinet of pigeonholes on the west wall by the
// front where a foe is picked to study, dressed so it reads as the place for it (from Kenneth's play: "plain octagonal
// tubes stuck in the cubbies"). Rolled scrolls, each a roll of paper with rounded ends, its rolled layers spiralling
// in at each end and its loose edge a lip along it, some on wooden or brass rods with knobs, some tied with a ribbon
// and sealed in wax, a few with a tag hanging off the front: each part one geometry shared by every scroll and drawn
// as one instanced mesh, every scroll lying on its cubby's floor or in the groove of two below it. Over the cabinet a
// carved board, "Of the Foes"; over that a framed bestiary plate of the foe studied (`foePlate.ts`, `plateShown.ts`); beside it a lectern with an open bestiary and an
// unlit candle, and a candle stand by the cabinet's other side, all standing on the floor or the cabinet. No light of
// its own: the room keeps its ten. Until a hero has used it once, its scrolls glow (`shelf.glow`, game/study.ts).
import {
  CatmullRom3, Geometry, InstancedMesh, LitMaterial, Mat4, Material, Node, Quat, Vec2, Vec3, mergeGeometries,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { box, candle, drum, framed, piece, writing, keepApart, DISPLAY, BODY, type Mats } from './rooms';
import { standing } from './solids';
import type { Texture } from '../engine/api/index.ts';
import type { Obstacle } from '../types';

/** the bestiary plate's canvas (px, world/plateShown.ts writes it): its page's own size, so its lines are drawn a
 *  pixel to a pixel */
export const PLATE_SIZE = { w: 896, h: 1040 };
/** the plate's mesh's name: hung by the room's builder, taken up by the page (`hangPlate`, plateShown.ts) */
export const PLATE_NAME = 'foe plate';

/** the cabinet: its width, height and depth (m), its pigeonholes across and up, and its boards' thickness */
const CABINET = { wide: 1.0, high: 1.2, deep: 0.36, cols: 5, rows: 5, board: 0.025 };
/** a scroll: its radius's least and most (m), its length inside a cubby (m: a centimetre out past its front), the gap
 *  between two side by side, and how far a rod's knob stands past the paper (m) */
const SCROLL = { least: 0.03, most: 0.04, length: 0.34, gap: 0.003, knob: 0.018 };

/** What game/study.ts lights while the shelf is still to be found: its scrolls' paper (their glow), and where its
 *  marker stands (the room's frame, m). */
export const shelf: { glow: LitMaterial | null; at: Vec3 } = { glow: null, at: new Vec3() };

/** A unit scroll along +z from -0.5 to 0.5, radius 1: a roll of paper with rounded ends and its loose edge a lip, and
 *  its ends' rolled layers, a spiral just out from each end (apart: drawn darker). */
export function scrollGeometries(): { roll: Geometry; spiral: Geometry } {
  const profile = [[0, -0.485], [0.55, -0.49], [0.9, -0.497], [0.985, -0.48], [1, -0.455], [1, 0.455], [0.985, 0.48],
    [0.9, 0.497], [0.55, 0.49], [0, 0.485]].map(([r, y]) => new Vec2(r, y));
  const tube = shapes.lathe(profile, 14).rotateX(Math.PI / 2);
  // (the loose edge: a thin flap lying along the roll at one side, a step proud of it)
  const lip = shapes.box(0.42, 0.07, 0.92).translate(0.62, 0.84, 0).rotateZ(0.12);
  const roll = mergeGeometries([tube.toNonIndexed(), lip.toNonIndexed()])!;
  const turns = 3.2, points: Vec3[] = [];
  for (let k = 0; k <= 64; k++) {
    const t = k / 64, a = t * turns * Math.PI * 2, r = 0.18 + t * 0.76;
    points.push(new Vec3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const line = shapes.tube(new CatmullRom3(points), 64, 0.035, 4, false);
  const spiral = mergeGeometries([line.clone().translate(0, 0, 0.5), line.clone().rotateY(Math.PI).translate(0, 0, -0.5)])!;
  return { roll, spiral };
}

/** One scroll's place in a cubby: its middle (the wall's frame), radius, length, turn about its length, and what it
 *  wears: a rod with knobs (`rod`: wood or brass), a ribbon and seal, a tag. */
interface Scroll { at: Vec3; r: number; long: number; spin: number; rod: 'wood' | 'brass' | null; ribbon: boolean; seal: boolean; tag: boolean }

/** Every cubby's scrolls, lying on its floor (one, two side by side, or three: two and one in their groove). */
function scrollsIn(x: number, rng: () => number): Scroll[] {
  const { wide, high, deep, cols, rows, board } = CABINET, out: Scroll[] = [];
  for (let c = 0; c < cols; c++) {
    for (let row = 0; row < rows; row++) {
      const roll = rng(), n = roll < 0.12 ? 0 : roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3;
      const r = SCROLL.least + rng() * (SCROLL.most - SCROLL.least), floor = (row * high) / rows + board;
      const mid = x - wide / 2 + ((c + 0.5) * wide) / cols;
      const rodded = rng() < 0.3 ? (rng() < 0.5 ? 'wood' : 'brass') : null;
      const long = SCROLL.length - (rodded ? 2 * SCROLL.knob : 0);
      // (side by side, touching; a third in the groove the two leave, touching both)
      const places: [number, number][] = n === 1 ? [[0, r]] : n >= 2 ? [[-(r + SCROLL.gap / 2), r], [r + SCROLL.gap / 2, r]] : [];
      if (n === 3) places.push([0, r + Math.sqrt((2 * r + SCROLL.gap) ** 2 - (r + SCROLL.gap / 2) ** 2)]);
      places.forEach(([dx, dy], k) => {
        const ribbon = rng() < 0.3;
        out.push({ at: new Vec3(mid + dx, floor + dy, deep / 2 + 0.01 + (k === 2 ? 0.01 : 0)), r, long,
          spin: rng() * Math.PI * 2, rod: rodded, ribbon, seal: ribbon && rng() < 0.6, tag: !ribbon && rng() < 0.15 });
      });
    }
  }
  return out;
}

/** An instanced mesh of `geometry` in `material`, one for each matrix, kept apart from the room's merge. */
function instanced(frame: Node, geometry: Geometry, material: Material, matrices: Mat4[]): InstancedMesh | null {
  if (!matrices.length) return null;
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = mesh.receiveShadow = true;
  frame.add(mesh);
  keepApart(mesh);
  return mesh;
}

const _q = new Quat(), _s = new Vec3(), _p = new Vec3(), Z = new Vec3(0, 0, 1);
const place = (at: Vec3, spin: number, sx: number, sy: number, sz: number): Mat4 =>
  new Mat4().compose(at, _q.setFromAxisAngle(Z, spin), _s.set(sx, sy, sz));

/** The scrolls in their cubbies: the rolls, their ends' spirals, the rods' knobs, ribbons, seals and tags. */
function scrolls(frame: Node, M: Mats, x: number, rng: () => number): LitMaterial {
  const { roll, spiral } = scrollGeometries();
  const paper = M.paper.clone();
  paper.name = 'study scroll paper';
  const edge = new LitMaterial({ color: 0x8a6a40, roughness: 0.9, name: 'study scroll edge' });
  const ribbonMat = new LitMaterial({ color: 0x7a1814, roughness: 0.6, name: 'study scroll ribbon' });
  const sealMat = new LitMaterial({ color: 0x8a1010, roughness: 0.35, name: 'study scroll seal' });
  const knob = shapes.sphere(1, 10, 6).scale(1, 1, 0.75);
  const band = shapes.cylinder(1.04, 1.04, 1, 14, 1, true).rotateX(Math.PI / 2);
  const blob = shapes.sphere(1, 10, 6).scale(1, 0.45, 1);
  const card = shapes.box(1, 1.4, 0.06);
  const string = shapes.cylinder(0.06, 0.06, 1, 4);
  const at = scrollsIn(x, rng), parts = { roll: [], end: [], wood: [], brass: [], ribbon: [], seal: [], tag: [], string: [] } as Record<string, Mat4[]>;
  for (const s of at) {
    parts.roll.push(place(s.at, s.spin, s.r, s.r, s.long));
    parts.end.push(place(s.at, s.spin, s.r, s.r, s.long));
    if (s.rod) {
      for (const sz of [-1, 1]) {
        const k = s.at.clone().add(_p.set(0, 0, sz * (s.long / 2 + SCROLL.knob * 0.55)));
        parts[s.rod].push(place(k, 0, s.r * 0.42, s.r * 0.42, SCROLL.knob * 0.8));
      }
    }
    // (a ribbon near the front, where it's seen; its seal on the side toward the room's eye, up)
    const tie = s.at.clone().add(_p.set(0, 0, s.long * 0.32));
    if (s.ribbon) parts.ribbon.push(place(tie, 0, s.r, s.r, 0.02));
    if (s.seal) parts.seal.push(place(tie.clone().add(_p.set(0, s.r * 1.02, 0)), 0, s.r * 0.42, s.r * 0.42, s.r * 0.42));
    // (a tag on a string off the front end, hanging down against the scroll's face, its card clear of the cubby's floor)
    if (s.tag) {
      const front = s.at.clone().add(_p.set(s.r * 0.3, 0, s.long / 2 + 0.004));
      const drop = s.r * 0.9;
      parts.string.push(place(front.clone().add(_p.set(0, -drop / 2, 0)), 0, 0.02, drop, 0.02));
      parts.tag.push(place(front.clone().add(_p.set(0, -drop - 0.012, 0.002)), 0.15, 0.018, 0.018, 0.018));
    }
  }
  instanced(frame, roll, paper, parts.roll);
  instanced(frame, spiral, edge, parts.end);
  instanced(frame, knob, M.timber, parts.wood);
  instanced(frame, knob, M.brass, parts.brass);
  instanced(frame, band, ribbonMat, parts.ribbon);
  instanced(frame, blob, sealMat, parts.seal);
  instanced(frame, card, M.paper, parts.tag);
  instanced(frame, string, edge, parts.string);
  return paper;
}

/** The cabinet of pigeonholes against the wall (its frame) at x: its back, uprights and shelves. */
function cabinet(wall: Node, M: Mats, x: number): Node {
  const { wide, high, deep, cols, rows, board } = CABINET;
  // (its parts under a node of its own, named, so a check finds them: `lab insights`' `lecternStands`)
  const frame = new Node();
  frame.name = 'scroll cabinet';
  wall.add(frame);
  box(frame, wide, high, 0.02, x, 0, 0.01, M.timber);
  for (let c = 0; c <= cols; c++) box(frame, board, high, deep, x - wide / 2 + (c * wide) / cols, 0, deep / 2, M.panel);
  // (its shelves let in a hair behind its uprights' edges: flush, the two woods flickered where they cross)
  for (let r = 0; r <= rows; r++) box(frame, wide, board, deep - 0.003, x, (r * high) / rows - (r === rows ? board + 0.002 : 0), deep / 2 - 0.0015, M.panel);
  // (a cornice along its top, so it reads as a piece of furniture, not a crate)
  box(frame, wide + 0.06, 0.05, deep + 0.04, x, high, deep / 2 + 0.01, M.timber);
  return frame;
}

/** The carved board over the cabinet: "Of the Foes" in gold on dark wood, "Bestiary" under it. */
function header(frame: Node, M: Mats, x: number, y: number): void {
  const board = writing(M, 640, 150, 0.9, 0.21);
  board.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3e2616'); wood.addColorStop(1, '#22140a');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(9, 9, w - 18, h - 18);
    cx.fillStyle = '#ecc472'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.4)}px ${DISPLAY}`;
    cx.fillText('OF THE FOES', w / 2, h * 0.42, w - 50);
    cx.font = `italic 500 ${Math.round(h * 0.2)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    cx.fillText('Bestiary · study here', w / 2, h * 0.78, w - 50);
  });
  framed(frame, M, board, x, y, 0.9, 0.21);
}

/** the plate's size on the wall (m: its page's shape, world/plateShown.ts' PLATE_SIZE): a fifth larger than the
 *  hand-drawn plate's 0.5 by 0.58, so its parts' names read from where one stands at the shelf */
export const PLATE_HUNG = { w: 0.6, h: 0.696 };
/** the plate's anisotropic filtering: read at a slant from beside the shelf, its words kept sharp along it */
const PLATE_ANISOTROPY = 8;

/** The framed bestiary plate over the board (world/foePlate.ts draws it, world/plateShown.ts picks its foe), hung flat
 *  on the wall. */
function plate(frame: Node, M: Mats, x: number, y: number): void {
  const page = writing(M, PLATE_SIZE.w, PLATE_SIZE.h, PLATE_HUNG.w, PLATE_HUNG.h);
  (page.mesh.material as unknown as { map: Texture }).map.anisotropy = PLATE_ANISOTROPY;
  framed(frame, M, page, x, y, PLATE_HUNG.w, PLATE_HUNG.h);
  page.mesh.name = PLATE_NAME;
}

/** where the lectern stands in the wall's frame from the cabinet's middle `x` along it: along it toward the front
 *  wall, out from it, and turned (rad about y, 0: its book faces straight out). Its foot 42 cm off the front wall, 67
 *  off its own, 31 cm clear of the cabinet's front, and clear of where he stands to use the shelf; its book faces
 *  the room's middle (`lab insights` holds it: `lecternStands`) */
export const LECTERN = { along: 0.36, out: 0.98, turn: 0.64 };

/** A lectern at (x, z) in the wall's frame, turned `turn`: a post on a foot, a slanted top with a lip, a bestiary
 *  open on it (`open`), an unlit candle on its corner. */
function lectern(frame: Node, M: Mats, x: number, z: number, turn: number, open: (g: Node) => void): Node {
  const l = new Node();
  l.name = 'bestiary lectern';
  l.position.set(x, 0, z);
  l.rotation.y = turn;
  frame.add(l);
  box(l, 0.36, 0.05, 0.3, 0, 0, 0, M.timber);
  box(l, 0.08, 1.0, 0.08, 0, 0.05, 0, M.panel);
  const top = new Node();
  top.position.set(0, 1.08, 0);
  top.rotation.x = 0.32;
  top.name = 'bestiary lectern top';
  l.add(top);
  box(top, 0.4, 0.04, 0.32, 0, -0.04, 0, M.oak);
  box(top, 0.404, 0.04, 0.02, 0, -0.02, 0.16, M.timber);
  open(top);
  // (the candle's ledge at its back on the side away from the cabinet)
  candle(l, M, -0.15, 1.02, -0.2, 0.12);
  box(l, 0.1, 0.02, 0.1, -0.15, 1.0, -0.2, M.brass);
  box(l, 0.02, 0.1, 0.02, -0.06, 0.9, -0.16, M.panel);
  return l;
}

/** The study corner on a side wall (its frame `frame`, the room's group its parent), the cabinet at x along it: the
 *  cabinet and its scrolls, the board and the plate over it, the lectern toward the front wall, a candle stand on its
 *  other side; each stood round as drawn, their circles into `obstacles` (the room's frame). `front`: which way along
 *  the wall the front wall is (1 on the east wall, -1 on the west). `open(g)` lays an open book on a lectern's top. */
export function buildScrollShelf(frame: Node, M: Mats, x: number, front: 1 | -1, rng: () => number, obstacles: Obstacle[],
  open: (g: Node) => void): void {
  const room = frame.parent!;
  standing(cabinet(frame, M, x), room, obstacles);
  shelf.glow = scrolls(frame, M, x, rng);
  header(frame, M, x, CABINET.high + 0.27);
  plate(frame, M, x, CABINET.high + 1.03);
  // (the lectern before the cabinet's end toward the front wall, out of the corner, its book turned to the room's
  // middle; a candle stand by the cabinet's other side. From Kenneth's play: jammed into the corner, its book to the
  // wall and its candle's ledge against the cabinet, "position of the stand in the corner needs to be fixed")
  standing(lectern(frame, M, x + front * LECTERN.along, LECTERN.out, -front * LECTERN.turn, open), room, obstacles, { one: true });
  const standAt = x - front * 0.68, standOut = 0.17;
  const stand = piece(frame, 'candle stand');
  drum(stand, 0.13, 0.16, 0.04, standAt, 0, standOut, M.iron);
  drum(stand, 0.02, 0.025, 1.0, standAt, 0.04, standOut, M.iron);
  drum(stand, 0.06, 0.04, 0.03, standAt, 1.04, standOut, M.brass);
  candle(stand, M, standAt, 1.07, standOut, 0.2);
  standing(stand, room, obstacles, { one: true });
  room.updateMatrixWorld(true);
  shelf.at.copy(room.worldToLocal(frame.localToWorld(new Vec3(x, CABINET.high + 0.62, CABINET.deep / 2))));
}
