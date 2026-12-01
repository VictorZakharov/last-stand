// The library's study corner (#964; game/study.ts, ui/screens/study): the cabinet of pigeonholes on the west wall by the
// front where a foe is picked to study, dressed so it reads as the place for it (from Kenneth's play: "plain octagonal
// tubes stuck in the cubbies"). Rolled scrolls, each a roll of paper with rounded ends, its rolled layers spiralling
// in at each end and its loose edge a lip along it, some on wooden or brass rods with knobs, some tied with a ribbon
// and sealed in wax, a few with a tag hanging off the front: each part one geometry shared by every scroll and drawn
// as one instanced mesh, every scroll lying on its cubby's floor or in the groove of two below it. Over the cabinet a
// carved board, "Of the Foes"; over that a framed sketch of a beast; beside it a lectern with an open bestiary and an
// unlit candle, and a candle stand by the cabinet's other side, all standing on the floor or the cabinet. No light of
// its own: the room keeps its ten. Until a hero has used it once, its scrolls glow (`shelf.glow`, game/study.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, candle, drum, framed, parchment, writing, keepApart, DISPLAY, BODY, type Mats } from './rooms';
import type { Obstacle } from '../types';

/** the cabinet: its width, height and depth (m), its pigeonholes across and up, and its boards' thickness */
const CABINET = { wide: 1.0, high: 1.2, deep: 0.36, cols: 5, rows: 5, board: 0.025 };
/** a scroll: its radius's least and most (m), its length inside a cubby (m: a centimetre out past its front), the gap
 *  between two side by side, and how far a rod's knob stands past the paper (m) */
const SCROLL = { least: 0.03, most: 0.04, length: 0.34, gap: 0.003, knob: 0.018 };

/** What game/study.ts lights while the shelf is still to be found: its scrolls' paper (their glow), and where its
 *  marker stands (the room's frame, m). */
export const shelf: { glow: THREE.MeshStandardMaterial | null; at: THREE.Vector3 } = { glow: null, at: new THREE.Vector3() };

/** A unit scroll along +z from -0.5 to 0.5, radius 1: a roll of paper with rounded ends and its loose edge a lip, and
 *  its ends' rolled layers, a spiral just out from each end (apart: drawn darker). */
function scrollGeometries(): { roll: THREE.BufferGeometry; spiral: THREE.BufferGeometry } {
  const profile = [[0, -0.485], [0.55, -0.49], [0.9, -0.497], [0.985, -0.48], [1, -0.455], [1, 0.455], [0.985, 0.48],
    [0.9, 0.497], [0.55, 0.49], [0, 0.485]].map(([r, y]) => new THREE.Vector2(r, y));
  const tube = new THREE.LatheGeometry(profile, 14).rotateX(Math.PI / 2);
  // (the loose edge: a thin flap lying along the roll at one side, a step proud of it)
  const lip = new THREE.BoxGeometry(0.42, 0.07, 0.92).translate(0.62, 0.84, 0).rotateZ(0.12);
  const roll = mergeGeometries([tube.toNonIndexed(), lip.toNonIndexed()])!;
  const turns = 3.2, points: THREE.Vector3[] = [];
  for (let k = 0; k <= 64; k++) {
    const t = k / 64, a = t * turns * Math.PI * 2, r = 0.18 + t * 0.76;
    points.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, 0.035, 4, false);
  const spiral = mergeGeometries([line.clone().translate(0, 0, 0.5), line.clone().rotateY(Math.PI).translate(0, 0, -0.5)])!;
  return { roll, spiral };
}

/** One scroll's place in a cubby: its middle (the wall's frame), radius, length, turn about its length, and what it
 *  wears: a rod with knobs (`rod`: wood or brass), a ribbon and seal, a tag. */
interface Scroll { at: THREE.Vector3; r: number; long: number; spin: number; rod: 'wood' | 'brass' | null; ribbon: boolean; seal: boolean; tag: boolean }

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
        out.push({ at: new THREE.Vector3(mid + dx, floor + dy, deep / 2 + 0.01 + (k === 2 ? 0.01 : 0)), r, long,
          spin: rng() * Math.PI * 2, rod: rodded, ribbon, seal: ribbon && rng() < 0.6, tag: !ribbon && rng() < 0.15 });
      });
    }
  }
  return out;
}

/** An instanced mesh of `geometry` in `material`, one for each matrix, kept apart from the room's merge. */
function instanced(frame: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]): THREE.InstancedMesh | null {
  if (!matrices.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = mesh.receiveShadow = true;
  frame.add(mesh);
  keepApart(mesh);
  return mesh;
}

const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const place = (at: THREE.Vector3, spin: number, sx: number, sy: number, sz: number): THREE.Matrix4 =>
  new THREE.Matrix4().compose(at, _q.setFromAxisAngle(Z, spin), _s.set(sx, sy, sz));

/** The scrolls in their cubbies: the rolls, their ends' spirals, the rods' knobs, ribbons, seals and tags. */
function scrolls(frame: THREE.Object3D, M: Mats, x: number, rng: () => number): THREE.MeshStandardMaterial {
  const { roll, spiral } = scrollGeometries();
  const paper = M.paper.clone();
  paper.name = 'study scroll paper';
  const edge = new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.9, name: 'study scroll edge' });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x7a1814, roughness: 0.6, name: 'study scroll ribbon' });
  const sealMat = new THREE.MeshStandardMaterial({ color: 0x8a1010, roughness: 0.35, name: 'study scroll seal' });
  const knob = new THREE.SphereGeometry(1, 10, 6).scale(1, 1, 0.75);
  const band = new THREE.CylinderGeometry(1.04, 1.04, 1, 14, 1, true).rotateX(Math.PI / 2);
  const blob = new THREE.SphereGeometry(1, 10, 6).scale(1, 0.45, 1);
  const card = new THREE.BoxGeometry(1, 1.4, 0.06);
  const string = new THREE.CylinderGeometry(0.06, 0.06, 1, 4);
  const at = scrollsIn(x, rng), parts = { roll: [], end: [], wood: [], brass: [], ribbon: [], seal: [], tag: [], string: [] } as Record<string, THREE.Matrix4[]>;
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
function cabinet(frame: THREE.Object3D, M: Mats, x: number): void {
  const { wide, high, deep, cols, rows, board } = CABINET;
  box(frame, wide, high, 0.02, x, 0, 0.01, M.timber);
  for (let c = 0; c <= cols; c++) box(frame, board, high, deep, x - wide / 2 + (c * wide) / cols, 0, deep / 2, M.panel);
  for (let r = 0; r <= rows; r++) box(frame, wide, board, deep, x, (r * high) / rows - (r === rows ? board : 0), deep / 2, M.panel);
  // (a cornice along its top, so it reads as a piece of furniture, not a crate)
  box(frame, wide + 0.06, 0.05, deep + 0.04, x, high, deep / 2 + 0.01, M.timber);
}

/** The carved board over the cabinet: "Of the Foes" in gold on dark wood, "Bestiary" under it. */
function header(frame: THREE.Object3D, M: Mats, x: number, y: number): void {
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

/** A framed sketch of a beast on parchment over the board: a hunched, horned thing in ink, its notes round it. */
function sketch(frame: THREE.Object3D, M: Mats, x: number, y: number): void {
  const page = writing(M, 300, 340, 0.5, 0.56);
  page.write((cx, w, h) => {
    parchment(cx, w, h, 91);
    cx.strokeStyle = '#3a2410'; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.lineCap = 'round';
    // (a horned beast in side view, as a naturalist draws one: its body a heavy barrel washed in sepia, its head low
    // with two swept horns, four legs planted, a tail; ink over the wash, then hatching along its belly)
    const ink = '#3a2410';
    cx.fillStyle = 'rgba(110,70,30,0.28)';
    cx.beginPath(); cx.ellipse(140, 190, 82, 48, -0.08, 0, Math.PI * 2); cx.fill();
    cx.beginPath(); cx.ellipse(232, 196, 26, 22, 0.3, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = ink; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.lineCap = 'round';
    cx.beginPath(); cx.ellipse(140, 190, 82, 48, -0.08, 0, Math.PI * 2); cx.stroke();
    cx.beginPath(); cx.ellipse(232, 196, 26, 22, 0.3, 0, Math.PI * 2); cx.stroke();
    cx.beginPath();
    // (its horns, swept back over its head)
    cx.moveTo(222, 178); cx.quadraticCurveTo(212, 140, 182, 128);
    cx.moveTo(238, 176); cx.quadraticCurveTo(240, 138, 214, 120);
    // (its legs, each with a hoof)
    for (const [x0, x1] of [[88, 82], [116, 116], [168, 172], [196, 204]]) {
      cx.moveTo(x0, 220); cx.lineTo(x1, 286); cx.moveTo(x1 - 8, 286); cx.lineTo(x1 + 8, 286);
    }
    // (its tail)
    cx.moveTo(60, 176); cx.quadraticCurveTo(30, 170, 34, 214);
    cx.stroke();
    cx.beginPath(); cx.arc(242, 192, 3.5, 0, Math.PI * 2); cx.fillStyle = ink; cx.fill();
    cx.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) { cx.beginPath(); cx.moveTo(84 + k * 14, 226); cx.lineTo(96 + k * 14, 212); cx.stroke(); }
    // (notes in a hand along its top)
    cx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { cx.beginPath(); cx.moveTo(24, 40 + k * 12); cx.lineTo(150 - k * 14, 40 + k * 12); cx.stroke(); }
    cx.beginPath(); cx.moveTo(160, 52); cx.lineTo(205, 120); cx.stroke();
    cx.font = `700 22px ${DISPLAY}`; cx.fillStyle = '#3a2410'; cx.textAlign = 'center';
    cx.fillText('Know thy foe', w / 2, h - 18, w - 30);
  });
  framed(frame, M, page, x, y, 0.5, 0.56);
}

/** A lectern at (x, z) in the wall's frame, turned `turn`: a post on a foot, a slanted top with a lip, a bestiary
 *  open on it (`open`), an unlit candle on its corner. */
function lectern(frame: THREE.Object3D, M: Mats, x: number, z: number, turn: number, open: (g: THREE.Object3D) => void): void {
  const l = new THREE.Group();
  l.position.set(x, 0, z);
  l.rotation.y = turn;
  frame.add(l);
  box(l, 0.36, 0.05, 0.3, 0, 0, 0, M.timber);
  box(l, 0.08, 1.0, 0.08, 0, 0.05, 0, M.panel);
  const top = new THREE.Group();
  top.position.set(0, 1.08, 0);
  top.rotation.x = 0.32;
  l.add(top);
  box(top, 0.4, 0.04, 0.32, 0, -0.04, 0, M.oak);
  box(top, 0.4, 0.04, 0.02, 0, -0.02, 0.16, M.timber);
  open(top);
  candle(l, M, 0.15, 1.02, -0.2, 0.12);
  box(l, 0.1, 0.02, 0.1, 0.15, 1.0, -0.2, M.brass);
  box(l, 0.02, 0.1, 0.02, 0.06, 0.9, -0.16, M.panel);
}

/** The study corner on the west wall (its frame `frame`, the room's group `g`), the cabinet at x along it: the cabinet
 *  and its scrolls, the board and the sketch over it, the lectern toward the front wall, a candle stand on its other
 *  side; their circles into `obstacles` (the room's frame). `open(g)` lays an open book on a lectern's top. */
export function buildScrollShelf(frame: THREE.Object3D, M: Mats, x: number, rng: () => number, obstacles: Obstacle[],
  toRoom: (along: number, out: number) => [number, number], open: (g: THREE.Object3D) => void): void {
  cabinet(frame, M, x);
  shelf.glow = scrolls(frame, M, x, rng);
  header(frame, M, x, CABINET.high + 0.27);
  sketch(frame, M, x, CABINET.high + 0.95);
  // (the lectern in the corner toward the front wall, turned to the room; a candle stand by the cabinet's other side)
  const lecternAt = x - 0.76, lecternOut = 0.45;
  lectern(frame, M, lecternAt, lecternOut, -0.55, open);
  const [lx, lz] = toRoom(lecternAt, lecternOut);
  obstacles.push({ x: lx, z: lz, r: 0.26, h: 1.2 });
  const standAt = x + 0.68, standOut = 0.17;
  drum(frame, 0.13, 0.16, 0.04, standAt, 0, standOut, M.iron);
  drum(frame, 0.02, 0.025, 1.0, standAt, 0.04, standOut, M.iron);
  drum(frame, 0.06, 0.04, 0.03, standAt, 1.04, standOut, M.brass);
  candle(frame, M, standAt, 1.07, standOut, 0.2);
  const [sx, sz] = toRoom(standAt, standOut);
  obstacles.push({ x: sx, z: sz, r: 0.17, h: 1.3 });
  const [mx, mz] = toRoom(x, CABINET.deep / 2);
  shelf.at.set(mx, CABINET.high + 0.62, mz);
}
