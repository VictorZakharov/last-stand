// The sunken stair behind the hall of heroes (data/trials.ts `CRACK`, `STAIR`; built by world/places/ruins.ts): the way
// down to the stone chamber, from Kenneth's round 14 ("move entry, redo it, make entry wiser as well"), in place of the
// crack in a boulder that was lost against the hall's back wall. A broad stair of worn stone, 3.6 m wide, going down
// 3 m between walls of the village's free ashlar laid in courses, sunk in a hole cut in the village's ground
// (world/groundDisk.ts), to a landing before an arched door into the hill, dark beyond; a broken parapet round its
// top, two gate pillars at its head, the one whole carrying the springing of a fallen arch, a lantern on each (the
// village's own lantern glass, which glows by night: no light of its own, the frame's 32 are the lamps'), carved
// glyphs round the door and up the pillars glowing faintly by night (cold, as the chamber's stone below), a breath of
// that light coming up the stair, and fallen stone choking its foot until Hollis's quest is begun.
// Built in the stair's own frame: x across it, y up from the ground, -z down the stair from its top step's edge.
import {
  AdditiveBlending, BackSide, Color, floats, Mesh, Node, UnlitMaterial, type Geometry, type Material,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { CHAMBER, STAIR } from '../../data/trials';
import { nearGlow } from '../../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { boxWithUV } from '../props';
import { outcropStone } from './crack';
import { wornBox } from './worn';
import { mulberry, TAU } from '../../util';

/** the stair's parts, as the stair's frame has them: the landing's height (m), how long the steps run, where the back
 *  wall's inner face stands (z) and how deep the walls go under the landing */
export const STAIR_FOOT = -STAIR.steps * STAIR.rise;
export const STAIR_RUN = STAIR.steps * STAIR.tread;
export const STAIR_BACK = -(STAIR_RUN + STAIR.landing);
const DEEP = STAIR_FOOT - 0.35;
/** the door into the hill: its half width, how high its jambs stand over the landing, and its arch's ring (m) */
const DOOR = { half: 0.95, jamb: 1.55, ring: 0.42 };
/** an ashlar course's height and a block's length (m: as the village's free stone, world/places/ruins.ts) */
const COURSE = 0.42, BLOCK = 0.8;
/** the gate pillars: how far out from the stair's middle (m), how far up the court from its top step, their side,
 *  and each one's height (the west whole, the east broken off) */
const PILLAR = { out: STAIR.half + STAIR.wall + 0.42, up: 0.5, side: 0.7, tall: [3.1, 1.85] as const };

/** What the stair's builder gives the place: its node, what it hides and shows as the quest is begun, its glows. */
export interface Stair {
  node: Node;
  /** the fallen stone choking its foot, shown while the way is shut */
  rubble: Node;
  /** the glyphs' glow and the light up the stair (their opacity a share of their own most) */
  glyphs: UnlitMaterial;
  breath: UnlitMaterial;
  /** where each lantern hangs (the stair's frame), for its circles */
  pillars: readonly (readonly [number, number])[];
}

/** The stone a stair is built of: the village's ashlar and coping, its field stones. */
export interface StairStone { ashlar: Material; coping: Material; field: Material; lantern: Material; iron: Material }

/** each block's own seed, in the order they're laid (worn.ts) */
let blockSeed = 1;
/** A block `w` by `h` by `d` in `m` at (x, y, z), turned `turn` about y, casting and taking shadow, into `parent`:
 *  old stone, worn, chipped and dented (`wornBox`), but the thinnest, which stay plain. */
function block(parent: Node, m: Material, w: number, h: number, d: number, x: number, y: number, z: number,
  turn = 0): Mesh {
  const mesh = new Mesh(Math.min(w, h, d) >= 0.1 ? wornBox(w, h, d, blockSeed++) : boxWithUV(w, h, d, 0.5), m);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A wall in courses of blocks from `x0` to `x1` along x (or z, `alongZ`), its face at `at`, from `y0` up to `y1`,
 *  `thick` deep; `skip(u, y)` leaves out a block whose middle is at (u along, y). Each block a little off its
 *  neighbours, the courses broken joint over joint. */
function coursed(parent: Node, m: Material, rng: () => number, from: number, to: number, at: number, y0: number,
  y1: number, thick: number, alongZ: boolean, skip: (u: number, y: number) => boolean = () => false): void {
  const courses = Math.round((y1 - y0) / COURSE), high = (y1 - y0) / courses;
  for (let k = 0; k < courses; k++) {
    const y = y0 + (k + 0.5) * high;
    let u = from - (k % 2 ? BLOCK / 2 : 0);
    while (u < to - 0.01) {
      const a = Math.max(u, from), b = Math.min(u + BLOCK * (0.85 + rng() * 0.3), to);
      u += b - a > 0 ? b - u : BLOCK;
      if (b - a < 0.12) continue;
      const mid = (a + b) / 2;
      if (skip(mid, y)) continue;
      const w = b - a - 0.02, h = high - 0.02, d = thick - rng() * 0.05;
      const out = (rng() - 0.5) * 0.025;
      if (alongZ) block(parent, m, d, h, w, at + out, y, mid, (rng() - 0.5) * 0.02);
      else block(parent, m, w, h, d, mid, y, at + out, (rng() - 0.5) * 0.02);
    }
  }
}

/** `g` coloured by `share(x, y, z)` (0 dark to 1 its whole light) in its vertices, for a glow laid on additively. */
function shaded(g: Geometry, share: (x: number, y: number, z: number) => number): Geometry {
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colour.fill(Math.max(0, Math.min(1, share(p.getX(i), p.getY(i), p.getZ(i)))), i * 3, i * 3 + 3);
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** A glyph's strokes in a cell `w` by `h` (seeded), each its middle (across, up), its turn in the face (rad: 0
 *  upright) and its length: an upright stem and two or three bars across it, slanting, as a carver's. */
export function glyph(rng: () => number, w: number, h: number): [number, number, number, number][] {
  const strokes: [number, number, number, number][] = [[(rng() - 0.5) * w * 0.4, 0, 0, h * (0.8 + rng() * 0.2)]];
  for (let s = 0; s < 2 + Math.floor(rng() * 2); s++) {
    strokes.push([(rng() - 0.5) * w * 0.3, (rng() - 0.5) * h * 0.7, Math.PI / 2 + (rng() - 0.5), w * (0.5 + rng() * 0.4)]);
  }
  return strokes;
}

/** the runes' picture: cells across and down, each cell's pixels, a stroke's width (px) */
const RUNES = { cells: 4, px: 128, stroke: 9 } as const;

/** The runes' picture: sixteen runes as a carver cuts them, each a stem with branches, a ring or a bowl, bars and a
 *  dot or two, white on black (laid on additively), each cell edged either side by a fine line, so a column of them
 *  reads as one carved band (Kenneth's round 16: "letters on collumn dont look finished"; they were loose bars). */
function runePicture(): ReturnType<typeof textureFromCanvas> {
  const { cells, px, stroke } = RUNES, c = canvasOf(cells * px), cx = ctx2d(c), rng = mulberry(2207);
  cx.fillStyle = '#000';
  cx.fillRect(0, 0, cells * px, cells * px);
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.lineCap = cx.lineJoin = 'round';
  for (let k = 0; k < cells * cells; k++) {
    const ox = (k % cells) * px, oy = Math.floor(k / cells) * px, at = (u: number, v: number): [number, number] =>
      [ox + px * u, oy + px * v];
    const line = (u0: number, v0: number, u1: number, v1: number, wide: number = stroke): void => {
      cx.lineWidth = wide;
      cx.beginPath();
      cx.moveTo(...at(u0, v0));
      cx.lineTo(...at(u1, v1));
      cx.stroke();
    };
    // (the band's edges, fine and faint)
    cx.globalAlpha = 0.45;
    line(0.06, 0, 0.06, 1, 3);
    line(0.94, 0, 0.94, 1, 3);
    cx.globalAlpha = 1;
    // (the stem, off its middle a little, and its branches up or down off it)
    const stem = 0.42 + rng() * 0.16;
    line(stem, 0.16, stem, 0.84);
    for (let b = 1 + Math.floor(rng() * 2); b > 0; b--) {
      const from = 0.22 + rng() * 0.5, side = rng() < 0.5 ? -1 : 1, up = rng() < 0.5 ? -1 : 1;
      line(stem, from, stem + side * (0.18 + rng() * 0.12), from + up * (0.14 + rng() * 0.12));
    }
    // (a ring, a bowl or a bar across)
    const mark = rng();
    cx.lineWidth = stroke;
    if (mark < 0.35) {
      cx.beginPath();
      cx.arc(...at(stem + (rng() < 0.5 ? -0.17 : 0.17), 0.3 + rng() * 0.4), px * 0.1, 0, Math.PI * 2);
      cx.stroke();
    } else if (mark < 0.7) {
      const turn = rng() * Math.PI * 2;
      cx.beginPath();
      cx.arc(...at(stem, 0.35 + rng() * 0.3), px * (0.16 + rng() * 0.06), turn, turn + Math.PI * (0.9 + rng() * 0.5));
      cx.stroke();
    } else {
      const v = 0.3 + rng() * 0.4;
      line(stem - 0.2, v, stem + 0.2, v);
    }
    // (a dot or two beside it)
    for (let d = Math.floor(rng() * 3); d > 0; d--) {
      cx.beginPath();
      cx.arc(...at(rng() < 0.5 ? 0.2 : 0.8, 0.2 + rng() * 0.6), stroke * 0.7, 0, Math.PI * 2);
      cx.fill();
    }
  }
  return textureFromCanvas(c);
}

/** A column of runes `n` high from `y0`, on a face at (x, z) facing `turn` (rad about y: 0 faces +z), into
 *  `parent`: one mesh of `n` cells, each a rune of the picture's, a hair off the face. */
function glyphColumn(parent: Node, m: Material, rng: () => number, x: number, y0: number, z: number, turn: number,
  n: number): void {
  const cell = 0.24, wide = 0.2, cells: Geometry[] = [];
  for (let k = 0; k < n; k++) {
    const g = shapes.plane(wide, cell).translate(0, y0 + (k + 0.5) * cell, 0);
    const pick = Math.floor(rng() * RUNES.cells * RUNES.cells), cu = (pick % RUNES.cells) / RUNES.cells;
    const cv = Math.floor(pick / RUNES.cells) / RUNES.cells, uv = g.attributes.uv;
    // (the plane's corners onto its cell: v down the picture as the canvas is drawn)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, cu + uv.getX(i) / RUNES.cells, 1 - cv - (1 - uv.getY(i)) / RUNES.cells);
    cells.push(g);
  }
  const mesh = new Mesh(mergeGeometries(cells), m);
  mesh.rotation.y = turn;
  mesh.position.set(x, 0, z);
  mesh.userData.noBake = mesh.userData.noMerge = true;
  parent.add(mesh);
}

/** A lantern hung on an iron bracket from a pillar's face at (x, y, z), the bracket reaching out along `turn`. */
/** A lantern on its iron arm, hung at (x, y, z) in `parent`, its arm out along +z turned by `turn`. */
export function lantern(parent: Node, stone: StairStone, x: number, y: number, z: number, turn: number): void {
  const hang = new Node();
  hang.position.set(x, y, z);
  hang.rotation.y = turn;
  parent.add(hang);
  const iron = (w: number, h: number, d: number, px: number, py: number, pz: number): Mesh => {
    const mesh = new Mesh(shapes.box(w, h, d), stone.iron);
    mesh.position.set(px, py, pz);
    hang.add(mesh);
    return mesh;
  };
  // (the arm out from the stone, its brace under it, the hook)
  iron(0.04, 0.04, 0.42, 0, 0, 0.21);
  iron(0.03, 0.03, 0.36, 0, -0.12, 0.14).rotation.x = 0.62;
  iron(0.025, 0.12, 0.025, 0, -0.06, 0.4);
  // (the lantern: a cap, the glass in a frame, a foot)
  const cap = new Mesh(shapes.cone(0.16, 0.14, 4).rotateY(Math.PI / 4), stone.iron);
  cap.position.set(0, -0.19, 0.4);
  hang.add(cap);
  const glass = new Mesh(shapes.box(0.17, 0.24, 0.17), stone.lantern);
  glass.position.set(0, -0.38, 0.4);
  hang.add(glass);
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) iron(0.025, 0.26, 0.025, px * 0.09, -0.38, 0.4 + pz * 0.09);
  iron(0.21, 0.03, 0.21, 0, -0.515, 0.4);
}

/** The sunken stair, built in its own frame. */
export function buildStair(stone: StairStone): Stair {
  const rng = mulberry(1407);
  const node = new Node();
  node.name = 'sunken stair';
  const { half, wall, steps, rise, tread } = STAIR;
  // --- the steps: each of three or four stones across, worn a little, a hair off each other ---
  for (let k = 0; k < steps; k++) {
    const top = -(k + 1) * rise, z = -(k + 0.5) * tread;
    let x = -half;
    while (x < half - 0.05) {
      const w = Math.min(half - x, 0.8 + rng() * 0.7);
      const wear = rng() * 0.015;
      block(node, stone.coping, w - 0.015, top - wear - DEEP, tread - 0.012, x + w / 2, (top - wear + DEEP) / 2, z);
      x += w;
    }
  }
  // (the landing, flagged)
  for (let x = -half; x < half - 0.05; x += 0.9) {
    for (let z = -STAIR_RUN; z > STAIR_BACK + 0.05; z -= 0.65) {
      const w = Math.min(0.9, half - x), d = Math.min(0.65, z - STAIR_BACK);
      block(node, stone.coping, w - 0.02, STAIR_FOOT - DEEP - rng() * 0.012, d - 0.02, x + w / 2,
        (STAIR_FOOT + DEEP) / 2, z - d / 2);
    }
  }
  // --- its walls, down from the ground to under the landing, the back one with the door into the hill ---
  for (const side of [-1, 1]) coursed(node, stone.ashlar, rng, STAIR_BACK, 0, side * (half + wall / 2), DEEP, 0, wall, true);
  const arch = (u: number, y: number): boolean => {
    const over = y - (STAIR_FOOT + DOOR.jamb);
    if (Math.abs(u) < DOOR.half + 0.05 && y < STAIR_FOOT + DOOR.jamb) return true;
    return over > -0.05 && Math.hypot(u, Math.max(0, over)) < DOOR.half + DOOR.ring + 0.1;
  };
  coursed(node, stone.ashlar, rng, -half - wall, half + wall, STAIR_BACK - wall / 2, DEEP, 0, wall, false, arch);
  // (the door's arch: its stones round it, a keystone at its head)
  const voussoirs = 9;
  for (let v = 0; v < voussoirs; v++) {
    const a = (v + 0.5) / voussoirs * Math.PI, r = DOOR.half + DOOR.ring / 2;
    // (each as wide as its share of the ring at its middle: at 0.33 the gaps between them let the light through)
    const mesh = block(node, stone.coping, (Math.PI * r) / voussoirs - 0.012, DOOR.ring - 0.03, wall + 0.04, Math.cos(a) * r,
      STAIR_FOOT + DOOR.jamb + Math.sin(a) * r, STAIR_BACK - wall / 2);
    mesh.rotation.z = a - Math.PI / 2;
    if (v === (voussoirs - 1) / 2) mesh.scale.set(1.25, 1.2, 1.1);
  }
  // (the jambs, coping stones laid up either side of it)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      block(node, stone.coping, 0.3, DOOR.jamb / 4 - 0.02, wall + 0.04, side * (DOOR.half + 0.15),
        STAIR_FOOT + (k + 0.5) * (DOOR.jamb / 4), STAIR_BACK - wall / 2);
    }
  }
  // (the dark beyond the door: a passage going on under the hill)
  const dark = new UnlitMaterial({ color: 0x030405 });
  const beyond = new Mesh(shapes.box(DOOR.half * 2 + 0.6, DOOR.jamb + DOOR.half + 0.8, 0.2), dark);
  beyond.position.set(0, STAIR_FOOT + (DOOR.jamb + DOOR.half + 0.8) / 2, STAIR_BACK - wall - 1.4);
  node.add(beyond);
  for (const side of [-1, 1]) {
    const cheek = new Mesh(shapes.box(0.2, DOOR.jamb + DOOR.half + 0.8, 1.45), dark);
    cheek.position.set(side * (DOOR.half + 0.1), beyond.position.y, STAIR_BACK - wall - 0.7);
    node.add(cheek);
  }
  const roof = new Mesh(shapes.box(DOOR.half * 2 + 0.4, 0.2, 1.45), dark);
  roof.position.set(0, STAIR_FOOT + DOOR.jamb + DOOR.half + 0.5, STAIR_BACK - wall - 0.7);
  node.add(roof);
  const passage = new Mesh(shapes.box(DOOR.half * 2, 0.1, 1.5), dark);
  passage.position.set(0, STAIR_FOOT - 0.05, STAIR_BACK - wall - 0.7);
  node.add(passage);
  // (the hill behind the back wall, dark inside: its faces seen from within alone, so whatever shows between the
  // wall's stones, round the arch and under the door's sill is its dark, never the sky under the village's ground
  // (Kenneth's round 16, 17: white slivers round the door))
  const hillDeep = 3.2, hillHigh = -0.04 - (DEEP - 0.5), hillWide = (half + wall) * 2 + 0.8;
  const hill = new Mesh(shapes.box(hillWide, hillHigh, hillDeep), new UnlitMaterial({ color: 0x030405, side: BackSide }));
  hill.position.set(0, DEEP - 0.5 + hillHigh / 2, STAIR_BACK + 0.02 - hillDeep / 2);
  hill.userData.noBake = true;
  node.add(hill);
  // --- the parapet round its top: courses broken off at ragged heights, gaps where its stones fell ---
  const parapet = (from: number, to: number, at: number, alongZ: boolean, tallest: number): void => {
    for (let u = from; u < to - 0.1; u += BLOCK) {
      const b = Math.min(u + BLOCK, to), share = (u - from) / Math.max(0.1, to - from);
      const courses = Math.round(Math.max(0, tallest * (0.35 + 0.65 * Math.abs(Math.sin(share * 3.1 + at))) + rng() * 1.4 - 0.9));
      for (let k = 0; k < courses; k++) {
        const w = b - u - 0.03, y = (k + 0.5) * COURSE;
        const d = wall - 0.04 - rng() * 0.05, mid = (u + b) / 2 + (k % 2 ? 0.04 : -0.03);
        if (alongZ) block(node, stone.coping, d, COURSE - 0.02, w, at, y, mid, (rng() - 0.5) * 0.08);
        else block(node, stone.coping, w, COURSE - 0.02, d, mid, y, at, (rng() - 0.5) * 0.08);
      }
    }
  };
  for (const side of [-1, 1]) parapet(STAIR_BACK - wall, -0.1, side * (half + wall / 2), true, side < 0 ? 2.2 : 1.6);
  parapet(-half - wall, half + wall, STAIR_BACK - wall / 2, false, 2.6);
  // (the threshold at its head, one long worn stone across it)
  block(node, stone.coping, half * 2 + wall * 2, 0.08, 0.32, 0, 0.0, 0.15);
  // --- the gate pillars at its head: the west whole, carrying a fallen arch's springing; the east broken off ---
  const pillars: [number, number][] = [];
  for (const [i, side] of [[0, -1], [1, 1]] as const) {
    const x = side * PILLAR.out, z = PILLAR.up, tall = PILLAR.tall[i];
    pillars.push([x, z]);
    block(node, stone.ashlar, PILLAR.side + 0.28, 0.32, PILLAR.side + 0.28, x, 0.16, z);
    const drums = Math.round(tall / 0.62);
    for (let k = 0; k < drums; k++) {
      const h = tall / drums;
      block(node, stone.coping, PILLAR.side - rng() * 0.03, h - 0.02, PILLAR.side - rng() * 0.03, x, 0.32 + (k + 0.5) * h, z,
        (rng() - 0.5) * 0.05);
    }
    if (i === 0) {
      block(node, stone.ashlar, PILLAR.side + 0.22, 0.24, PILLAR.side + 0.22, x, 0.32 + tall + 0.12, z);
      // (the arch's first stones springing toward the other pillar, the rest of it fallen)
      // (on a flattened arch from pillar to pillar, its middle over the stair's: x = R cos a, y over the springing)
      const spring = 0.32 + tall + 0.24;
      for (let v = 0; v < 3; v++) {
        const a = Math.PI - (v + 0.5) * 0.22;
        const mesh = block(node, stone.coping, 0.5, 0.42, PILLAR.side - 0.06, Math.cos(a) * PILLAR.out,
          spring + 0.21 + Math.sin(a) * PILLAR.out * 0.55, z);
        mesh.rotation.z = a - Math.PI / 2;
      }
    }
    // (glyphs up its face toward the court, and its lantern on the side toward the stair)
    glyphColumn(node, glyphsMaterial(), rng, x, 0.55, z + PILLAR.side / 2 + 0.012, 0, i === 0 ? 7 : 4);
    lantern(node, stone, x - side * PILLAR.side / 2, Math.min(tall + 0.1, 2.2), z, -side * Math.PI / 2);
  }
  // (the east pillar's fallen stones on the court beside it, the arch's in the grass by the west)
  for (const [x, z, turn, tilt] of [[PILLAR.out + 1.0, 1.4, 0.5, 0.2], [PILLAR.out + 0.5, 2.2, 1.9, -0.1],
    [-0.6, 2.6, 0.9, 0.15]] as const) {
    block(node, stone.coping, PILLAR.side - 0.04, 0.55, PILLAR.side - 0.04, x, 0.26, z, turn).rotation.z = tilt;
  }
  // (glyphs round the door: up each jamb's face and over its keystone)
  for (const side of [-1, 1]) {
    glyphColumn(node, glyphsMaterial(), rng, side * (DOOR.half + 0.15), STAIR_FOOT + 0.1, STAIR_BACK + 0.03, 0, 6);
  }
  // --- the light coming up from the depths: on the door's dark, and a pool on the landing ---
  const breath = nearGlow(new UnlitMaterial({
    color: new Color(CHAMBER.vein), vertexColors: true, transparent: true, opacity: 0.5, blending: AdditiveBlending,
    depthWrite: false,
  }));
  const doorHigh = DOOR.jamb + DOOR.half;
  const veil = new Mesh(shaded(shapes.plane(DOOR.half * 2, doorHigh, 1, 8).translate(0, doorHigh / 2, 0),
    (_x, y) => 1 - y / doorHigh), breath);
  veil.position.set(0, STAIR_FOOT, STAIR_BACK - wall - 0.3);
  veil.userData.noBake = true;
  node.add(veil);
  const pool = new Mesh(shaded(shapes.circle(1.6, 24).rotateX(-Math.PI / 2), (x, _y, z) => 1 - Math.hypot(x, z) / 1.6),
    breath);
  pool.scale.set(1, 1, 1.4);
  pool.position.set(0, STAIR_FOOT + 0.02, STAIR_BACK + 0.6);
  pool.userData.noBake = true;
  node.add(pool);
  // --- fallen stone choking the stair's foot and the door, until the way is open ---
  const rubble = new Node();
  rubble.name = 'stair rubble';
  for (let k = 0; k < 14; k++) {
    const round = 0.22 + rng() * 0.3, x = (rng() - 0.5) * (half * 2 - 0.6);
    const z = STAIR_BACK + 0.3 + rng() * (STAIR.landing + 1.0);
    const along = Math.min(steps - 1, Math.max(0, Math.floor(-z / tread)));
    const floor = z < -STAIR_RUN ? STAIR_FOOT : -(along + 1) * rise;
    const stoneMesh = new Mesh(outcropStone(90 + k, round, k), stone.field);
    stoneMesh.position.set(x, floor + round * 0.45, z);
    stoneMesh.rotation.set(rng(), rng() * TAU, rng() * 0.5);
    stoneMesh.castShadow = stoneMesh.receiveShadow = true;
    stoneMesh.userData.noBake = stoneMesh.userData.noMerge = true;
    rubble.add(stoneMesh);
  }
  for (let k = 0; k < 4; k++) {
    const slab = block(rubble, stone.ashlar, 0.7, COURSE - 0.02, 0.45, (rng() - 0.5) * 2, STAIR_FOOT + 0.35 + k * 0.08,
      STAIR_BACK + 0.5 + rng() * 0.8, rng() * TAU);
    slab.rotation.z = (rng() - 0.5) * 0.7;
    slab.userData.noBake = slab.userData.noMerge = true;
  }
  node.add(rubble);
  return { node, rubble, glyphs: glyphsMaterial(), breath, pillars };
}

/** The glyphs' one glow (cold, as the chamber's stone), made once. */
let glyphGlow: UnlitMaterial | null = null;
function glyphsMaterial(): UnlitMaterial {
  glyphGlow ??= nearGlow(new UnlitMaterial({
    map: runePicture(), color: new Color(CHAMBER.vein), transparent: true, opacity: 0.5, blending: AdditiveBlending,
    depthWrite: false,
  }));
  return glyphGlow;
}
