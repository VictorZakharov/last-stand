// The sunken stair behind the hall of heroes (data/trials.ts `CRACK`, `STAIR`; built by world/places/ruins.ts): the way
// down to the stone chamber, from Kenneth's round 14 ("move entry, redo it, make entry wiser as well"), in place of the
// crack in a boulder that was lost against the hall's back wall. A broad stair of worn stone, 3.6 m wide, going down
// 3 m between walls of the village's free ashlar laid in courses, sunk in a hole cut in the village's ground
// (world/groundDisk.ts), to a landing before an arched door into the hill, dark beyond; a broken parapet round its
// top, two gate pillars at its head, the one whole carrying the springing of a fallen arch, a lantern on each (the
// village's own lantern glass, which glows by night: no light of its own, the frame's 32 are the lamps'), carved
// runes round the door and up the pillars glowing faintly by night (cold, as the chamber's stone below), one on each
// stone's face dressed flat for it, a mist of that light drifting in the door's dark and rimming its stones, and
// fallen stone choking its foot until Hollis's quest is begun.
// Built in the stair's own frame: x across it, y up from the ground, -z down the stair from its top step's edge.
import {
  AdditiveBlending, BackSide, boundsOf, Color, floats, Geometry, Mesh, Node, UnlitMaterial, type Material,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { CHAMBER, STAIR } from '../../data/sunkenTrials';
import { nearGlow } from '../../core/effectGlow';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { valueNoise3 } from '../../core/patterns';
import { boxWithUV } from '../propKit';
import { outcropStone } from './crack';
import { wornBox, type WornOptions } from './worn';
import { mulberry, TAU } from '../../util';
import {
  aged, BASE_SUNK, baseLines, capitalLines, copingLines, emblem, joinStone, type Moulding, moulded,
} from './orderStone';
import { ruinWall } from './ruinWall';
import { BREACHES, corners, earthBank, heapSpots, knocked, roots, standsTo } from './broken';
import { ivyOnPier } from './centuries';
import { brokenWarden, pedestal, PEDESTAL_STONE, standingWarden } from './wardenStand';
import { buildWake, type StairWake } from './stairWake';
import { buildDoorWall, DOOR, JAMB_WIDE } from './stairDoor';
import { bracket, lantern as ironLantern } from './lantern';
import { layAside, type RubblePiece } from './stairRubble';
import { isSolid, settleOnto, settleOntoSteps } from './settle';

/** the stair's parts, as the stair's frame has them: the landing's height (m), how long the steps run, where the back
 *  wall's inner face stands (z) and how deep the walls go under the landing */
export const STAIR_FOOT = -STAIR.steps * STAIR.rise;
export const STAIR_RUN = STAIR.steps * STAIR.tread;
export const STAIR_BACK = -(STAIR_RUN + STAIR.landing);
/** the stair's bed, under its landing: its steps and walls go down to it (m) */
export const STAIR_BED = STAIR_FOOT - 0.35;
const DEEP = STAIR_BED;
/** the door's sill's wear's seed, its own (worn.ts) */
const SILL_SEED = 9001;
/** an ashlar course's height and a block's length (m: as the village's free stone, world/places/ruins.ts) */
const COURSE = 0.42, BLOCK = 0.8;
/** the gate pillars: how far out from the stair's middle (m), how far up the court from its top step, their side,
 *  and each one's height (the west whole, the east broken off) */
const PILLAR = { out: STAIR.half + STAIR.wall + 0.42, up: 0.5, side: 0.7, tall: [3.1, 1.85] as const };

/** What the stair's builder gives the place: its node, what it hides and shows as the quest is begun, its glows. */
export interface Stair {
  node: Node;
  /** the fallen stone choking its foot while the way is shut, and each piece of it with where it hangs aside once
   *  the way opens (`stairRubble.ts`) */
  rubble: Node;
  rubbleAside: RubblePiece[];
  /** what lies loose on the ground beside the stair, for its circles */
  loose: Mesh[];
  /** the glyphs' glow and the light up the stair (their opacity a share of their own most) */
  glyphs: UnlitMaterial;
  breath: UnlitMaterial;
  /** the mist's veils in the door's dark, drifting (`driftMist`) */
  mist: Node[];
  /** where each pillar stands (x, z in the stair's frame) and how high it's built (m), for its circles */
  pillars: readonly (readonly [number, number, number])[];
  /** the pillars' lanterns' glass, dark while the ruins sleep (round 20) */
  glass: Mesh[];
  /** the runes as one mesh, merged in the order they light as the ruins wake (its draw range the share lit), and how
   *  many indices each rune is */
  runes: { mesh: Mesh; per: number; count: number };
  /** what wakes as the Sunken Key turns: the gate's lost stones, the door, the portal, the storm, the key */
  wake: StairWake;
}

/** The stone a stair is built of: the ruins' limestone (`Mats.ruinStone`, weathered in its vertices), its field stones. */
export interface StairStone { stone: Material; field: Material; lantern: Material; iron: Material }

/** the mortar behind the arch's and the jambs' joints: dark */
const MORTAR: WornOptions = { tone: 0.45, moss: 0 };
/** the mortar in the side walls: how far its bed stands back from the wall's face (m: as deep as a joint shows) and its
 *  tone */
const MORTAR_BED = { back: 0.024, tone: 0.72 } as const;
/** The Wardens over the stair: how far out either side of its middle and how far behind its back wall's inner face they
 *  stand (m), their carving's scale (some 2.5 m to the hood); and the gable between them: its width, its eaves' and
 *  its peak's heights (m), and where along it its east slope has come down, to what height (m), and
 *  how much of its west slope's coping is still on it. */
export const WARDENS = { out: 1.93, behind: 0.42, scale: 0.083 } as const;
const GABLE = { wide: 2.62, eaves: 1.0, peak: 1.72, coping: 0.15, broken: 1.95, stub: 0.8, coped: 0.66 } as const;
/** the stone that stood at the gable's peak, in the grass now (places/ruins.ts) */
export const FINIAL: Moulding = [[0, 0, 0.7], [0.03, 0.05], [0.03, 0.2, 1.05], [-0.05, 0.3, 1.1], [-0.13, 0.42, 1.1]];
/** the parapet's sections: each its length (m) and how much of its height still stands (1 whole, with its coping) */
const PARAPET = { high: 0.76, west: [[1.1, 1], [2.9, 0], [1.15, 1], [1.05, 0.4]],
  east: [[0.85, 0.5], [1.75, 0], [1.45, 1], [1.2, 0], [0.95, 0.55]] } as const;
/** what the weather's done to what stands at the stair's head: a gate pillar's drums crept round on each other (rad)
 *  and slid out of line (m, side to side), their wear, their edges' rounding (m) and how much of their panels' borders is gone; the parapet's lean (rad) and
 *  its arrises' wear */
const OLD = { drum: { turn: 0.2, slid: 0.1, wear: 1.1, round: 0.055, lost: 0.62 }, parapet: { lean: 0.09, wear: 2 },
  /** the side walls' stones: how far one is pushed out into the stair at the most (m), how often, and how far one by a
   *  breach is turned (rad) */
  wall: { pushed: 0.09, often: 0.16, tipped: 0.2 } } as const;
/** the east Warden's break, over his feet (m), and where the rest of him lies (the stair's frame) */
const SNAPPED = { at: 1.42, lies: [2.72, -5.5] } as const;
const PARAPET_LINES: Moulding = [[0.05, -0.05, 0.6], [0.05, 0.1, 0.95], [0.03, 0.14, 1.05], [0, 0.17, 0.55], [0, 0.24, 1], [0, 0.42, 1],
  [0, 0.53, 0.9], [0.02, 0.56, 0.5], [0.07, 0.6, 0.85], [0.075, 0.67, 1.05], [0.05, 0.71, 1.05], [0.0, 0.76, 1.1]];
/** each block's own seed, in the order they're laid (worn.ts) */
let blockSeed = 1;
/** A block `w` by `h` by `d` in `m` at (x, y, z), turned `turn` about y, casting and taking shadow, into `parent`:
 *  old stone, worn, chipped and dented (`wornBox`), but the thinnest, which stay plain. */
function block(parent: Node, m: Material, w: number, h: number, d: number, x: number, y: number, z: number,
  turn = 0, worn: WornOptions = {}): Mesh {
  const mesh = new Mesh(Math.min(w, h, d) >= 0.1 ? wornBox(w, h, d, blockSeed++, 0.5, worn)
    : aged(boxWithUV(w, h, d, 0.5).toNonIndexed(), { seed: 17, tone: worn.tone, foot: 0.01 }), m);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** a step's lowest stone kept (m), what it stands on the hill by (`lab trialrocks` reads it) */
const FOOT_KEPT = 0.03;
/** `mesh`'s stone without its triangles that lie whole where nothing sees them (`hidden(x, y, z)` at all three corners,
 *  about the block's own middle): the backs of stones in the hill, a step's foot under the steps before it. */
function bared(mesh: Mesh, hidden: (x: number, y: number, z: number) => boolean): void {
  const g = mesh.geometry, p = g.attributes.position, keep: number[] = [];
  for (let i = 0; i + 2 < p.count; i += 3) {
    if ([i, i + 1, i + 2].some((k) => !hidden(p.getX(k), p.getY(k), p.getZ(k)))) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === p.count) return;
  const out = new Geometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], size = a.itemSize, data = new Float32Array(keep.length * size);
    keep.forEach((from, to) => { for (let c = 0; c < size; c++) data[to * size + c] = a.array[from * size + c]; });
    out.setAttribute(name, floats(data, size));
  }
  mesh.geometry = out;
}

/** A gate pillar's capital, about its middle. */
const gateCapital = (seed: number): Geometry =>
  moulded(PILLAR.side - 0.02, PILLAR.side - 0.02, capitalLines(0.24, 0.12), { seed, moss: 0.7, foot: 0.01 }).translate(0, -0.12, 0);

/** A wall in courses of blocks from `x0` to `x1` along x (or z, `alongZ`), its face at `at`, from `y0` up to `y1`,
 *  `thick` deep; `skip(u, y)` leaves out a block whose middle is at (u along, y), and `laid(u, y)` one laid by other
 *  masonry there, its numbers still drawn (so nothing built after it moves); `fallen(u, y)` one that has come out of
 *  the wall, what's left round it broken and tipped. Each block a little off its
 *  neighbours, the courses broken joint over joint. */
function coursed(parent: Node, m: Material, rng: () => number, from: number, to: number, at: number, y0: number,
  y1: number, thick: number, alongZ: boolean, skip: (u: number, y: number) => boolean = () => false,
  laid: (u: number, y: number) => boolean = () => false, fallen: (u: number, y: number) => boolean = () => false): void {
  const courses = Math.round((y1 - y0) / COURSE), high = (y1 - y0) / courses;
  // (what's broken rolls numbers of its own, so the walls' courses lie as they did)
  const damage = mulberry(977 + Math.round(at * 10));
  for (let k = 0; k < courses; k++) {
    const y = y0 + (k + 0.5) * high;
    let u = from - (k % 2 ? BLOCK / 2 : 0);
    while (u < to - 0.01) {
      const a = Math.max(u, from), b = Math.min(u + BLOCK * (0.85 + rng() * 0.3), to);
      u += b - a > 0 ? b - u : BLOCK;
      if (b - a < 0.12) continue;
      const mid = (a + b) / 2;
      if (skip(mid, y)) continue;
      if (laid(mid, y)) {
        rng();
        rng();
        blockSeed++;
        continue;
      }
      // (a wall along the stair is seen down its length, where the end of each stone standing past its neighbour shows
      // as a dark slot: its stones laid tight and near flush)
      const w = b - a - (alongZ ? 0.006 : 0.02), h = high - (alongZ ? 0.012 : 0.02), d = thick - rng() * (alongZ ? 0.016 : 0.05);
      const out = (rng() - 0.5) * (alongZ ? 0.008 : 0.025);
      if (alongZ) {
        const turn = (rng() - 0.5) * 0.006, inside = -Math.sign(at);
        if (fallen(mid, y)) {
          blockSeed++;
          continue;
        }
        const edge = fallen(mid, y + high) || fallen(mid - BLOCK * 0.9, y) || fallen(mid + BLOCK * 0.9, y);
        // (one here and there pushed out of the wall by the earth behind it; one by a breach out, tipped and broken)
        const pushed = edge ? damage() * OLD.wall.pushed : damage() < OLD.wall.often ? damage() * OLD.wall.pushed * 0.7 : 0;
        const mesh = block(parent, m, d, h, w, at + out + inside * pushed, y, mid, turn + (edge ? (damage() - 0.5) * OLD.wall.tipped : pushed * 0.4 * (damage() - 0.5)),
          { wear: edge ? 1 : 0.7, tone: 0.94, whole: true, round: 0.03 });
        if (edge) mesh.rotation.x = (damage() - 0.5) * OLD.wall.tipped * 0.8;
        const chance = damage();
        if (edge || chance < 0.3) {
          knocked(mesh.geometry, corners(damage, d, h, w, edge ? 3 : 1, edge ? 0.05 : 0.03, edge ? 0.17 : 0.09), blockSeed);
        }
        if (edge || pushed) continue;
        // (what's behind the mortar's bed is in the hill: left there, a third of the ruins' triangles were its)
        const inward = -Math.sign(at);
        if (k > 0 && k < courses - 1) bared(mesh, (x) => x * inward < d / 2 - MORTAR_BED.back - 0.03);
      } else block(parent, m, w, h, d, mid, y, at + out, (rng() - 0.5) * 0.02);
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

/** the runes' picture: cells across and down, each cell's pixels, a stroke's width (px) */
const RUNES = { cells: 4, px: 128, stroke: 9 } as const;

/** The runes' picture: sixteen runes as a carver cuts them, each a stem with branches, a ring or a bowl, bars and a
 *  dot or two, white on black (laid on additively; Kenneth's round 16: "letters on collumn dont look finished", they
 *  were loose bars). Round 17 ("Some simbols are floating thought the crack"): each is one stone's alone, so the fine
 *  lines that edged each cell into one band up a column, which ran across the joints, are gone. */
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

/** a rune's size on each stone that carries one (m, tall; a cell of the picture is as wide as tall, the rune drawn
 *  narrower in it) and how far proud of its dressed face it lies */
const RUNE_ON = { drum: 0.27, jamb: 0.2, key: 0.2, proud: 0.002 } as const;

/** The dressed panel a rune `tall` needs on a block's +z face (`WornOptions.panel`). */
const panelFor = (tall: number): WornOptions => ({ panel: { w: tall * 0.86, h: tall }, wear: 0.5 });

/** A rune `tall` m centred on `stone`'s +z face (its dressed panel, `panelFor`) `deep` m from its middle, laid in
 *  the stone's own frame and placed as it stands in its parent: a cell of the picture chosen by `rng`. */
function runeOn(stone: Mesh, deep: number, tall: number, rng: () => number): Geometry {
  const g = shapes.plane(tall * 0.86, tall).translate(0, 0, deep / 2 + RUNE_ON.proud);
  const pick = Math.floor(rng() * RUNES.cells * RUNES.cells), cu = (pick % RUNES.cells) / RUNES.cells;
  const cv = Math.floor(pick / RUNES.cells) / RUNES.cells, uv = g.attributes.uv;
  // (the plane's corners onto its cell, its sides in a little as the rune is narrower than its cell: v down the
  // picture as the canvas is drawn)
  for (let i = 0; i < uv.count; i++) {
    const u = 0.07 + uv.getX(i) * 0.86;
    uv.setXY(i, cu + u / RUNES.cells, 1 - cv - (1 - uv.getY(i)) / RUNES.cells);
  }
  stone.updateMatrix();
  return g.applyMatrix4(stone.matrix);
}

/** the mist in the door's dark: its veils, the first's depth behind the back wall and the step between them (m), each
 *  one's share of the light (dimmest at the threshold, falling away into the dark at the back), how far its sides,
 *  foot and head fade (m), and its drift (m, s; none with reduced motion) */
const MIST = {
  veils: [0.34, 0.5, 0.62, 0.5, 0.3], first: 0.12, step: 0.26, side: 0.5, foot: 0.32, head: [0.9, 1.25, 1.6, 2.0, 2.4],
  drift: { across: 0.07, up: 0.03, every: [9, 13] as const },
} as const;
/** the rim's glow along the door's inner stones: how far off them (m), its share of the light at the back of the
 *  passage and how far its front fades (m) */
const RIM = { off: 0.006, most: 0.55, front: 0.42 } as const;

/** One veil of mist across the door's dark, `wide` by `high`, its light `share`, reaching `head` m up: wisps
 *  drawn out sideways, thickest low, fading to none at its sides, its foot and its head, so no edge of it shows from
 *  anywhere (the veils in front hug the floor, those behind stand taller: layered, the dark between them). */
function mistVeil(wide: number, high: number, share: number, head: number, seed: number): Geometry {
  const ease = (t: number): number => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };
  return shaded(shapes.plane(wide, high, 24, 20).translate(0, high / 2, 0), (x, y) => {
    const side = ease((wide / 2 - Math.abs(x)) / MIST.side), foot = ease(y / MIST.foot);
    const top = Math.max(0, 1 - y / head) ** 1.5;
    // (wisps: noise stretched sideways, its thin parts let go, a softer lump under it)
    const wisp = ease((valueNoise3(x * 1.1 + seed, y * 4.2, seed * 0.37, seed) - 0.35) / 0.4);
    const lump = 0.5 + 0.5 * valueNoise3(x * 2.4 - seed, y * 2.0, seed * 0.61, seed + 9);
    return share * side * foot * top * (0.2 + 0.8 * wisp) * lump;
  });
}

/** The glow along the door's inner stones (its jambs' inner faces and its arch's underside), a strip of the passage's
 *  depth facing the opening: bright at the back where the light comes up, none at its front edge or its feet. */
function rimGlow(front: number, back: number, jambHigh: number, halfWide: number, arch: number): Geometry {
  // (the strip's line round the opening: up the west jamb, over the arch, down the east, with its height along it)
  const line: [number, number][] = [[-halfWide, 0], [-halfWide, jambHigh]];
  for (let k = 1; k < 16; k++) {
    const a = Math.PI - (k / 16) * Math.PI;
    line.push([Math.cos(a) * arch, jambHigh + Math.sin(a) * arch]);
  }
  line.push([halfWide, jambHigh], [halfWide, 0]);
  const pos: number[] = [], colour: number[] = [], depths = 6;
  const shareAt = (y: number, z: number): number => {
    const deep = Math.max(0, Math.min(1, (front - z) / RIM.front));
    const feet = Math.min(1, y / 0.12);
    return RIM.most * deep * deep * feet * (0.55 + 0.45 * Math.max(0, 1 - y / 2.6));
  };
  const at = (k: number, j: number): number[] => {
    const [x, y] = line[k], z = front + (back - front) * (j / depths);
    // (off the stone toward the opening's middle)
    const n = Math.hypot(x, y - jambHigh) > 0 && y > jambHigh ? [x, y - jambHigh] : [x, 0];
    const len = Math.hypot(n[0], n[1]) || 1;
    return [x - (n[0] / len) * RIM.off, y - (n[1] / len) * RIM.off, z];
  };
  for (let k = 0; k + 1 < line.length; k++) {
    for (let j = 0; j < depths; j++) {
      const a = at(k, j), b = at(k + 1, j), c = at(k + 1, j + 1), d = at(k, j + 1);
      // (both windings: the glow is seen from the opening, and its back lies against the stone)
      for (const p of [a, b, c, a, c, d, a, c, b, a, d, c]) {
        pos.push(p[0], p[1], p[2]);
        const share = shareAt(p[1], p[2]);
        colour.push(share, share, share);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return g;
}

/** The mist's veils drifting at `t` (s), each on its own slow round; still with reduced motion. */
export function driftMist(mist: readonly Node[], t: number): void {
  if (reducedMotion()) return;
  mist.forEach((veil, k) => {
    const every = MIST.drift.every[0] + (MIST.drift.every[1] - MIST.drift.every[0]) * (k / Math.max(1, mist.length - 1));
    const phase = k * 1.9;
    veil.position.x = Math.sin((t / every) * Math.PI * 2 + phase) * MIST.drift.across;
    veil.position.y = veil.userData.footY + Math.sin((t / (every * 1.4)) * Math.PI * 2 + phase * 0.7) * MIST.drift.up;
  });
}

/** Whether the player asked for less motion (the mist then stands still). */
const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** the lantern hung over the ground: how far its arm reaches out (m), and its size against the chamber's own */
const HUNG = { reach: 0.4, size: 0.95 } as const;

/** A lantern on its iron arm, hung at (x, y, z) in `parent`, its arm out along +z turned by `turn`: the one the
 *  keepers hung in the tunnel and on the island's rim (`lantern.ts`); its panes, for its light. */
export function lantern(parent: Node, stone: StairStone, x: number, y: number, z: number, turn: number): Mesh {
  const hang = new Node();
  hang.position.set(x, y, z);
  hang.rotation.y = turn;
  parent.add(hang);
  const { iron, panes } = ironLantern();
  hang.add(new Mesh(bracket(HUNG.reach), stone.iron));
  const drop = (g: Geometry): Geometry => g.scale(HUNG.size, HUNG.size, HUNG.size).translate(0, -0.02, HUNG.reach - 0.01);
  hang.add(new Mesh(drop(iron), stone.iron));
  const glass = new Mesh(drop(panes), stone.lantern);
  hang.add(glass);
  return glass;
}

/** The sunken stair, built in its own frame. */
/** The sunken stair, built in slices so the loading screen stays responsive. */
export function* buildStairSteps(stone: StairStone): Generator<void, Stair, undefined> {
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
      const high = top - wear - DEEP;
      bared(block(node, stone.stone, w - 0.015, high, tread - 0.012, x + w / 2, (top - wear + DEEP) / 2, z),
        (_x, y) => y < high / 2 - rise - 0.1 && y > FOOT_KEPT - high / 2);
      x += w;
    }
  }
  // (the landing, flagged)
  yield;
  for (let x = -half; x < half - 0.05; x += 0.9) {
    for (let z = -STAIR_RUN; z > STAIR_BACK + 0.05; z -= 0.65) {
      const w = Math.min(0.9, half - x), d = Math.min(0.65, z - STAIR_BACK);
      const high = STAIR_FOOT - DEEP - rng() * 0.012;
      bared(block(node, stone.stone, w - 0.02, high, d - 0.02, x + w / 2, (STAIR_FOOT + DEEP) / 2, z - d / 2),
        (_x, y) => y < high / 2 - 0.12 && y > FOOT_KEPT - high / 2);
    }
  }
  // --- its walls, down from the ground to under the landing, the back one with the door into the hill ---
  for (const side of [-1, 1]) {
    yield;
    coursed(node, stone.stone, rng, STAIR_BACK, 0, side * (half + wall / 2), DEEP, 0, wall, true, undefined, undefined,
      (u, y) => y > standsTo(side, -u) + 0.04 && standsTo(side, -u) < -0.05);
    // (mortar behind their joints, as the door's wall has: the hill's dark showed through them as black slots; in
    // strips, each as high as the wall still stands there)
    const strip = 0.12, beds: Geometry[] = [], long = -STAIR_BACK - 0.06;
    for (let u = 0.03; u < long; u += strip) {
      const to = Math.min(long, u + strip), top = Math.min(-0.06, standsTo(side, u) - 0.24, standsTo(side, to) - 0.24);
      const whole = standsTo(side, u) === 0 && standsTo(side, to) === 0 ? -0.06 : top;
      beds.push(shapes.box(wall - MORTAR_BED.back * 2, whole - DEEP, to - u + 0.01).translate(0, (whole + DEEP) / 2, -(u + to) / 2).toNonIndexed());
    }
    const bed = new Mesh(aged(mergeGeometries(beds), { seed: 19, tone: MORTAR_BED.tone, moss: 0.2, foot: 0.01 }), stone.stone);
    bed.position.set(side * (half + wall / 2), 0, 0);
    bed.receiveShadow = true;
    node.add(bed);
  }
  yield;
  const arch = (u: number, y: number): boolean => {
    const over = y - (STAIR_FOOT + DOOR.jamb);
    if (Math.abs(u) < DOOR.half + 0.05 && y < STAIR_FOOT + DOOR.jamb) return true;
    return over > -0.05 && Math.hypot(u, Math.max(0, over)) < DOOR.half + DOOR.ring + 0.1;
  };
  // (over the landing, the wall round the door is laid as masonry, `stairDoor.ts`: coursed
  // so, whole blocks were left out wherever one's middle fell in the door's frame, and holes ran down beside the
  // jambs and at the ring's foot, round 25; its courses here are the rest, under the landing)
  const laidAsDoor = (_u: number, y: number): boolean => y > STAIR_FOOT;
  coursed(node, stone.stone, rng, -half - wall, half + wall, STAIR_BACK - wall / 2, DEEP, 0, wall, false, arch,
    laidAsDoor);
  yield;
  node.add(buildDoorWall(stone.stone, { face: STAIR_BACK, foot: STAIR_FOOT, ends: half + wall }));
  yield;
  // (the door's arch: its stones round it, a keystone at its head, a rune on the keystone and on each jamb stone)
  const runes: Geometry[] = [], order: number[] = [], runeRng = mulberry(2311);
  const voussoirs = 9, r = DOOR.half + DOOR.ring / 2, springing = STAIR_FOOT + DOOR.jamb, archZ = STAIR_BACK - wall / 2;
  for (let v = 0; v < voussoirs; v++) {
    const a = (v + 0.5) / voussoirs * Math.PI, key = v === (voussoirs - 1) / 2;
    // (each a wedge, as wide as its share of the ring at every radius less a tight joint: as boxes, the wedges of
    // open joint between them showed the dark through, Kenneth's round 17)
    const taper: WornOptions = { lay: (p) => p.setX(p.x * (r + p.y) / r), ...(key ? panelFor(RUNE_ON.key) : {}) };
    const mesh = block(node, stone.stone, (Math.PI * r) / voussoirs - 0.004, DOOR.ring - 0.03, wall + 0.04,
      Math.cos(a) * r, springing + Math.sin(a) * r, archZ, 0, taper);
    mesh.rotation.z = a - Math.PI / 2;
    if (key) {
      mesh.scale.set(1.25, 1.2, 1.1);
      order.push(8);
      runes.push(runeOn(mesh, wall + 0.04, RUNE_ON.key, runeRng));
    }
  }
  // (mortar in the arch's joints and over the jambs, set back from the face: what shows between two worn edges is
  // the joint's mortar, never the dark behind the wall)
  for (let j = 1; j < voussoirs; j++) {
    const a = (j / voussoirs) * Math.PI;
    block(node, stone.stone, 0.05, DOOR.ring - 0.08, wall * 0.7, Math.cos(a) * r, springing + Math.sin(a) * r, archZ,
      0, MORTAR)
      .rotation.z = a - Math.PI / 2;
  }
  // (the jambs, coping stones laid up either side of it, each with its rune, and mortar behind their joints)
  yield;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const stoneMesh = block(node, stone.stone, JAMB_WIDE, DOOR.jamb / 4 - 0.02, wall + 0.04,
        side * (DOOR.half + JAMB_WIDE / 2),
        STAIR_FOOT + (k + 0.5) * (DOOR.jamb / 4), archZ, 0, panelFor(RUNE_ON.jamb));
      order.push(k * 2 + (side > 0 ? 1 : 0));
      runes.push(runeOn(stoneMesh, wall + 0.04, RUNE_ON.jamb, runeRng));
    }
    block(node, stone.stone, 0.24, DOOR.jamb + 0.04, wall * 0.7, side * (DOOR.half + 0.15), STAIR_FOOT + DOOR.jamb / 2,
      archZ, 0, MORTAR);
  }
  // (the dark beyond the door: a passage going on under the hill)
  const dark = new UnlitMaterial({ color: 0x030405 });
  const beyond = new Mesh(shapes.box(DOOR.half * 2 + 0.6, DOOR.jamb + DOOR.half + 0.8, 0.2), dark);
  beyond.position.set(0, STAIR_FOOT + (DOOR.jamb + DOOR.half + 0.8) / 2, STAIR_BACK - wall - 1.4);
  // (a backdrop deep in the hill, under no stone: nothing settles on it, and it's no piece that lies anywhere)
  beyond.userData.noSettle = true;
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
  hill.userData.noBake = hill.userData.noSettle = true;
  node.add(hill);
  // (and the same dark behind each side wall, from the stair's head back to the hill: under the village's ground there
  // is nothing, and the sky showed white through the side walls' joints and chipped corners, round 17)
  const sideOut = 0.5, sideLong = -STAIR_BACK + 0.2;
  for (const side of [-1, 1]) {
    const earth = new Mesh(shapes.box(sideOut, hillHigh, sideLong), hill.material);
    earth.position.set(side * (half + wall - 0.02 + sideOut / 2), hill.position.y, 0.1 - sideLong / 2);
    earth.userData.noBake = earth.userData.noSettle = true;
    node.add(earth);
  }
  // (and before its head, under the court: a look down between the top step and the ground's edge went on under the
  // court to the sky, a white line across the stair's head from above)
  const headDeep = 1.6;
  const head = new Mesh(shapes.box((half + wall + sideOut) * 2, hillHigh, headDeep), hill.material);
  head.position.set(0, hill.position.y, -0.02 + headDeep / 2);
  head.userData.noBake = head.userData.noSettle = true;
  node.add(head);
  // (and under the whole of it, so a look down past a step's end, between it and the wall, meets the dark too)
  const underWide = (half + wall + sideOut) * 2;
  const under = new Mesh(shapes.box(underWide, 0.1, sideLong).translate(0, -0.05, 0), dark);
  under.position.set(0, DEEP - 0.5, 0.1 - sideLong / 2);
  under.userData.noBake = under.userData.noSettle = true;
  node.add(under);
  // --- the parapet round its top: sections of a low moulded wall with a coping, some broken off, one gone ---
  const build = (g: Geometry, x: number, y: number, z: number, turn = 0): Mesh => {
    const mesh = new Mesh(g, stone.stone);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    node.add(mesh);
    return mesh;
  };
  yield;
  const damage = mulberry(3319);
  for (const [side, sections] of [[-1, PARAPET.west], [1, PARAPET.east]] as const) {
    let z = -0.08;
    for (const [k, [long, stands]] of sections.entries()) {
      const mid = z - long / 2, at = side * (half + wall / 2), seedAt = 610 + k * 7 + side;
      z -= long;
      if (stands === 1) {
        build(knocked(moulded(wall - 0.08, long - 0.015, PARAPET_LINES, { seed: seedAt, moss: 0.75, foot: 0.12 }, OLD.parapet.wear),
          corners(damage, wall, PARAPET.high, long, 4, 0.08, 0.27, PARAPET.high / 2), seedAt), at, 0, mid)
          .rotation.z = side * OLD.parapet.lean * (((k * 5) % 3) - 1);
      } else if (stands) {
        // (broken off: its foot, and what's left of its die in worn stones)
        build(moulded(wall - 0.08, long - 0.015, PARAPET_LINES.slice(0, 5), { seed: seedAt, moss: 1, foot: 0.12 }, OLD.parapet.wear), at, 0, mid);
        const high = PARAPET.high * stands - 0.1;
        if (high > 0.1) {
          const left = block(node, stone.stone, wall - 0.1, high, long * 0.55, at, 0.24 + high / 2 - 0.01, mid + long * 0.2, (damage() - 0.5) * 0.24, { whole: true });
          knocked(left.geometry, corners(damage, wall - 0.1, high, long * 0.55, 3, 0.05, 0.16), seedAt);
        }
      }
    }
  }
  yield;
  // --- over the door, on the back wall: a gable with the order's mark, a Warden either side of it (from Kenneth:
  // "I want you to rework the Trials area, with the ruins"): the giants of the chamber's far wall told above ground ---
  const over = STAIR_BACK - wall / 2 - 0.02, slope = (GABLE.peak - GABLE.eaves) / (GABLE.wide / 2);
  const rake = Math.hypot(GABLE.wide / 2, GABLE.peak - GABLE.eaves) + 0.1;
  // (one piece: its rakes and its finial rest on its wall, and nothing else does; its base laid on the door's wall, not
  // 4 cm down over its face, as a base goes into the ground, `lab masonry`)
  build(joinStone([
    ruinWall({ long: GABLE.wide, thick: wall - 0.04, seed: 41, tone: 1.02, ivy: 5, ivyFront: true,
      top: (u) => (u < GABLE.broken ? GABLE.peak : GABLE.stub),
      cutTo: (u) => GABLE.peak + 0.05 - Math.abs(u - GABLE.wide / 2) * slope }).translate(-GABLE.wide / 2, 0, 0),
    moulded(rake * GABLE.coped, wall + 0.06, copingLines(GABLE.coping, 0.05), { seed: 46, moss: 0.9, foot: 0.01 }, OLD.parapet.wear)
      .translate((rake * GABLE.coped) / 2 - 0.08, 0, 0).rotateZ(Math.atan(slope)).translate(-GABLE.wide / 2, GABLE.eaves + 0.04, 0),
    emblem(0.27).translate(0, 0.98, wall / 2 - 0.022),
  ]), 0, BASE_SUNK, over);
  yield;
  const eyes: Geometry[] = [], loose: Mesh[] = [];
  for (const [k, side] of [[0, -1], [1, 1]] as const) {
    const x = side * WARDENS.out, z = STAIR_BACK - WARDENS.behind;
    build(pedestal(70 + k * 5), x, 0, z);
    if (k === 0) {
      const warden = standingWarden(k, WARDENS.scale, 81 + k, 1.04);
      build(warden.stone, x, PEDESTAL_STONE.high - 0.01, z);
      eyes.push(warden.eyes.translate(x, PEDESTAL_STONE.high - 0.01, z));
    } else {
      // (snapped at the chest, the rest of him on his back beside his pedestal, his eyes still in his hood)
      const half = brokenWarden(WARDENS.scale, SNAPPED.at, 81 + k, 1.04, k), [lx, lz] = SNAPPED.lies;
      build(half.feet, x, PEDESTAL_STONE.high - 0.01, z);
      loose.push(build(half.fallen.rotateY(-Math.PI / 2 + 0.12), lx, 0, lz));
      eyes.push(half.eyes.rotateY(-Math.PI / 2 + 0.12).translate(lx, 0, lz));
    }
    yield;
  }
  // (the threshold at its head, one long worn stone across it)
  block(node, stone.stone, half * 2 + wall * 2, 0.08, 0.32, 0, 0.0, 0.15);
  // --- the gate pillars at its head: the west whole, carrying a fallen arch's springing; the east broken off ---
  // (each rune's place in `order`, the order the runes light as the ruins wake: the jambs from their foot up, side
  // by side, the keystone, then the pillars' drums from their foot up, side by side)
  const pillars: [number, number, number][] = [], glass: Mesh[] = [];
  for (const [i, side] of [[0, -1], [1, 1]] as const) {
    const x = side * PILLAR.out, z = PILLAR.up, tall = PILLAR.tall[i];
    let top = 0.32 + tall;
    // (ivy rooted at its foot: up the west one's side by the stair, behind its lantern, and the east one's outer edge)
    const pier = { wide: PILLAR.side, face: PILLAR.side / 2, base: { high: 0.34, out: 0.14 }, high: 0.32 + tall };
    build(joinStone([
      moulded(PILLAR.side - 0.02, PILLAR.side - 0.02, baseLines(0.32, 0.14), { seed: 90 + i, moss: 0.9 }, OLD.parapet.wear),
      ...(i === 0 ? [ivyOnPier(301, pier, 0.06, 0.29, 7).rotateY(Math.PI / 2), ivyOnPier(302, pier, -0.29, -0.21, 4)]
        : [ivyOnPier(303, pier, 0.2, 0.29, 5), ivyOnPier(304, pier, -0.28, 0.2, 6).rotateY(Math.PI / 2)]),
    ]), x, 0, z);
    const drums = Math.round(tall / 0.62), slid: [number, number][] = [];
    for (let k = 0; k < drums; k++) {
      // (each drum with a rune centred on its face toward the court, dressed flat for it)
      const h = tall / drums, wide = PILLAR.side - rng() * 0.03, deep = PILLAR.side - rng() * 0.03;
      // (each slid a little off the one under it; a corner or two of it gone, never as far in as its rune)
      slid.push(k ? [(damage() - 0.5) * OLD.drum.slid, (damage() - 0.5) * OLD.drum.slid] : [0, 0]);
      const drum = block(node, stone.stone, wide, h - 0.02, deep, x + slid[k][0], 0.32 + (k + 0.5) * h, z + slid[k][1], (rng() - 0.5) * OLD.drum.turn,
        { ...panelFor(RUNE_ON.drum), wear: OLD.drum.wear, round: OLD.drum.round, lost: OLD.drum.lost });
      knocked(drum.geometry, corners(damage, wide, h - 0.02, deep, 1 + Math.round(damage() * 1.6), 0.07, 0.125), 300 + k * 2 + i);
      order.push(10 + k * 2 + i);
      runes.push(runeOn(drum, deep, RUNE_ON.drum, runeRng));
    }
    if (i === 0) {
      const capital = build(gateCapital(95), x, 0.32 + tall + 0.12, z);
      // (the arch's first stones springing toward the other pillar, the rest of it fallen)
      // (on a flattened arch from pillar to pillar, its middle over the stair's: x = R cos a, y over the springing)
      const spring = 0.32 + tall + 0.24;
      // (two stones: a third, as built, stood out past the second with nothing under it, round 26's "loose block
      // hanging"; it's among the stones that fly home as the ruins wake, `buildWake`. Its seed is still drawn, so no block
      // laid after it wears otherwise)
      const springing: Mesh[] = [];
      for (let v = 0; v < 3; v++) {
        if (v === 2) {
          blockSeed++;
          continue;
        }
        const a = Math.PI - (v + 0.5) * 0.22;
        const mesh = block(node, stone.stone, 0.5, 0.42, PILLAR.side - 0.06, Math.cos(a) * PILLAR.out,
          spring + 0.21 + Math.sin(a) * PILLAR.out * 0.55, z, 0, { whole: true, wear: 1, round: 0.045 });
        mesh.rotation.z = a - Math.PI / 2;
        springing.push(mesh);
      }
      // (set down on the capital and on each other: laid on the arch's curve, the first stood 12 cm over the capital,
      // round 26)
      node.updateMatrixWorld(true);
      settleOnto(springing, [capital]);
      // (read from the arch's stones as they lie: counted, a stone short, the camera's line to him went over it and the
      // pillar stood solid over him from a step further out, #1670)
      top = springing.reduce((high, stone) => Math.max(high, boundsOf(stone).max.y), top);
    }
    pillars.push([x, z, top]);
    // (its lantern on the side toward the stair)
    // (its glass swapped dark while the ruins sleep, so kept out of the village's merge)
    const hung = Math.min(tall + 0.1, 2.2), [sx, sz] = slid[Math.min(drums - 1, Math.floor((hung - 0.32) / (tall / drums)))];
    const lit = lantern(node, stone, x + sx - side * PILLAR.side / 2, hung, z + sz, -side * Math.PI / 2);
    lit.userData.noBake = lit.userData.noMerge = true;
    glass.push(lit);
  }
  // (the east pillar's fallen stones and the arch's lie in the court and the grass as `buildWake` lays them, lifted
  // home as the ruins wake)
  // (the runes, one mesh: each on its own stone's dressed face, following the stone's turn and depth, in the order
  // they light)
  const ranked = runes.map((g, k) => [g, order[k]] as const).sort((a, b) => a[1] - b[1]).map(([g]) => g);
  const glyphs = new Mesh(mergeGeometries(ranked), glyphsMaterial());
  glyphs.name = 'stair glyphs';
  glyphs.userData.noBake = glyphs.userData.noMerge = true;
  glyphs.userData.runesOnStone = true;
  node.add(glyphs);
  // --- the light coming up from the depths: on the door's dark, and a pool on the landing ---
  const breath = nearGlow(new UnlitMaterial({
    color: new Color(CHAMBER.vein), vertexColors: true, transparent: true, opacity: 0.5, blending: AdditiveBlending,
    depthWrite: false,
  }));
  // (veils of mist in the door's dark one behind another, low, lumpy and drifting, no edge of them seen; a glow along
  // the door's inner stones. The flat glowing plane they replace stood in the door with a hard line at its foot,
  // Kenneth's round 17: "Need better effect for entry")
  const mist: Node[] = [];
  MIST.veils.forEach((share, k) => {
    const veil = new Mesh(mistVeil(DOOR.half * 2, DOOR.jamb + DOOR.half + 0.1, share, MIST.head[k], 31 + k * 7), breath);
    veil.position.set(0, STAIR_FOOT, STAIR_BACK - wall - MIST.first - k * MIST.step);
    veil.userData.noBake = veil.userData.noMerge = true;
    veil.userData.footY = STAIR_FOOT;
    node.add(veil);
    mist.push(veil);
  });
  const rim = new Mesh(rimGlow(STAIR_BACK + 0.02, STAIR_BACK - wall - 0.02, DOOR.jamb, DOOR.half, DOOR.half + 0.005), breath);
  rim.position.y = STAIR_FOOT;
  rim.userData.noBake = rim.userData.noMerge = true;
  node.add(rim);
  // (the Wardens' eyes, lit as the runes are)
  const watching = new Mesh(mergeGeometries(eyes), breath);
  watching.name = 'wardens\' eyes';
  watching.userData.noBake = watching.userData.noMerge = true;
  node.add(watching);
  const pool = new Mesh(shaded(shapes.circle(1.6, 24).rotateX(-Math.PI / 2), (x, _y, z) => 1 - Math.hypot(x, z) / 1.6),
    breath);
  pool.scale.set(1, 1, 1.4);
  pool.position.set(0, STAIR_FOOT + 0.02, STAIR_BACK + 0.6);
  pool.userData.noBake = true;
  node.add(pool);
  // (the door's sill, under its leaves from the landing's end through the back wall: they stood over nothing,
  // round 26; worn by a seed of its own, so every block laid before keeps its wear)
  const sill = new Mesh(wornBox(DOOR.half * 2 + 0.2, STAIR_FOOT - STAIR_BED, wall, SILL_SEED, 0.5), stone.stone);
  sill.position.set(0, (STAIR_FOOT + STAIR_BED) / 2, STAIR_BACK - wall / 2);
  sill.castShadow = sill.receiveShadow = true;
  node.add(sill);
  // --- the side walls' breaches: the earth slid out of them, its roots, and their stones lying on the steps ---
  yield;
  for (const [n, b] of BREACHES.entries()) {
    const earth = build(joinStone([earthBank(b), roots(b, Math.round(4 + b.wide * 5), 21 + n)]), 0, 0, 0);
    earth.name = 'stair breach';
    const under = [...node.children] as Mesh[];
    const heap = heapSpots(b, Math.round(b.deep * b.wide * 4) + 1, 31 + n).map(({ at, size: [w, h, d], turn }, k) => {
      const mesh = new Mesh(knocked(wornBox(w, h, d, 9100 + n * 20 + k, 0.5, { whole: true, wear: 1.3, tone: 0.94 }),
        corners(damage, w, h, d, 3, 0.03, 0.12), k), stone.stone);
      mesh.position.copy(at);
      mesh.rotation.set(turn.x, turn.y, turn.z);
      mesh.castShadow = mesh.receiveShadow = true;
      node.add(mesh);
      return mesh;
    });
    node.updateMatrixWorld(true);
    yield* settleOntoSteps(heap, under.filter((mesh) => isSolid(mesh)));
  }
  // --- fallen stone choking the stair's foot and the door, until the way is open ---
  yield;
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
    const slab = block(rubble, stone.stone, 0.7, COURSE - 0.02, 0.45, (rng() - 0.5) * 2, STAIR_FOOT + 0.35 + k * 0.08,
      STAIR_BACK + 0.5 + rng() * 0.8, rng() * TAU);
    slab.rotation.z = (rng() - 0.5) * 0.7;
    slab.userData.noBake = slab.userData.noMerge = true;
  }
  node.add(rubble);
  yield;
  const wake = buildWake(node, {
    stone: stone.stone, cap: () => gateCapital(96),
    block: (parent, m, w, h, d, x, y, z, worn) => block(parent, m, w, h, d, x, y, z, 0, worn),
  }, { door: DOOR, pillar: PILLAR, foot: STAIR_FOOT, back: STAIR_BACK });
  const per = (glyphs.geometry.index?.count ?? glyphs.geometry.attributes.position.count) / ranked.length;
  return {
    node, rubble, glyphs: glyphsMaterial(), breath, mist, pillars, glass, runes: { mesh: glyphs, per, count: ranked.length },
    wake, rubbleAside: layAside(rubble, STAIR_BACK), loose,
  };
}

export function buildStair(stone: StairStone): Stair {
  const gen = buildStairSteps(stone);
  for (;;) {
    const step = gen.next();
    if (step.done) return step.value;
  }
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
