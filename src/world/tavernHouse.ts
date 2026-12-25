// The Ember & Oak from outside, told from every other house at a glance and from above (from Kenneth: "have Tavern look
// a bit different from other village homes, maybe add some props outside"): a ground floor of squared stone in courses, a storey of
// ochre plaster close-framed in oak jettied out over it, a roof of russet clay tiles where the others are slate, a gable
// of its own over the door, a great stone chimney up the end that faces the square, windows lit at every hour, and a
// painted sign hung out from its corner. Its footprint, its door and its roof's slopes are the cottage's
// (`buildCottage`), so its room, its path, its sight and what thins it are what they were. What stands before it on the
// ground is `tavernYard.ts`.
import { CanvasTexture, Material, Mesh, Node, SRGBColorSpace, Vec3, type Texture } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { ALE, BITTER, CIDER } from '../data/tavern';
import { COTTAGE } from './villagePlan';
import { Blocks, casement, doorLanterns, footLedge, layTiles, ridgeTiles, shaded, type HouseMats, type Outside, type OutsideMats, type Slope, type Tiling } from './houseKit';
import { gableEnds, outlineOf, roofFace, tiledRoof } from './houseRoof';
import { BUFF, layBlock, QUOIN, type Opening, type Side } from './stonework';

/** What it takes of the village's past every such house's: its chimney's top and soot, and a painted board's face. */
export interface TavernMats extends OutsideMats {
  chimneyCap: Material; chimneySoot: Material;
  propFace(map: Texture): Material;
}

/** the jetty: where its floor's beam stands (m up) and how far out past the wall under it the storey over the door
 *  reaches (short of the eave, 0.45 out) */
const JETTY = { y: 2.82, beam: 0.2, out: 0.24 };
/** the gable over the door: half its wall, its roof's half span and rise, and how far its verge stands out */
const DORMER = { half: 1.12, span: 1.42, rise: 1.5, over: 0.3 };
/** the chimney on its end: how far front to back, its breast's width and depth, where it shoulders in, the stack's width
 *  and depth, and how far it stands over the ridge */
const CHIMNEY = { z: -COTTAGE.d / 4, wide: 1.35, deep: 0.62, shoulder: 2.7, stack: 0.74, stackDeep: 0.6, over: 0.75 };
/** the hanging sign: where along the front, its board's side, how far out from the jetty its middle hangs */
const SIGN = { x: 2.45, side: 0.86, out: 0.72, y: 2.62 };

const OCHRE = 0xdca35a, SHUTTER = 0x3d5c46;
const ALL_ROUND: Side[] = ['front', 'back', 'left', 'right'];
/** the ground floor's courses, from the footing to the jetty (m) */
const COURSES = Array.from({ length: 7 }, () => (JETTY.y - 0.5) / 7);
const CLAY = [0xb4553a, 0xa34a33, 0xc0633f, 0x96442f, 0xb95f45, 0x8a4334];
const TILING: Tiling = { wide: 0.33, course: 0.29, thick: 0.05, tones: CLAY };
const BOARD = 0x7e5232, UNDER = 0x4a2a20;

/** The tavern built into `g`; its door is its caller's. Returns what bodies and the camera meet, and where it smokes. */
export function tavernHouse(g: Node, M: TavernMats, h: number, rise: number): Outside {
  const b = new Blocks(g), H = M.house, { w, d, eave } = COTTAGE;
  const run = d / 2 + eave, atWall = rise * eave / run, front = d / 2 + JETTY.out;
  /** the roof's height over the plate at z out from the ridge */
  const roofAt = (z: number): number => rise * (1 - Math.abs(z) / run);

  // the stone: a footing of the biggest, the ground floor laid on it in courses, and quoins up its corners
  layBlock(b, { w: w + 0.2, d: d + 0.2, x: 0, y: 0, z: 0, courses: [0.5], least: 0.62, most: 1.15, sides: ALL_ROUND, quoins: 1.3, splash: 0.6 }, H.render, 311);
  footLedge(b, H, { w, d }, 0.485, 0x9c8f7c);
  const ground = layBlock(b, {
    w, d, x: 0, y: 0.5, z: 0, courses: COURSES, least: 0.26, most: 0.68, sides: ALL_ROUND, quoins: 1, splash: 0.5,
    openings: groundOpenings(),
  }, H.render, 321);
  // the storey over it: plaster on the walls' line, and the jetty's own box out over the door
  const upper = b.box(w - 0.02, h - JETTY.y + atWall, d - 0.02, 0, JETTY.y, 0, H.render, shaded(OCHRE, -0.9, 0.2, 0.3));
  const jetty = b.box(w - 0.02, h - JETTY.y + roofAt(front) - 0.04, 0.4, 0, JETTY.y + 0.001, front - 0.2, H.render, shaded(OCHRE, -0.8, 0, 0.18));
  // (its floor's beam along the front, the joists' ends under it but over the door, and a knee at each corner)
  b.trim(w + 0.1, JETTY.beam, 0.16, 0, JETTY.y - 0.03, front, H.oak);
  for (let k = 0; k < 11; k++) {
    const x = (k / 10 * 2 - 1) * (w / 2 - 0.14);
    if (Math.abs(x) > 0.85) b.trim(0.12, 0.13, JETTY.out + 0.12, x, JETTY.y - 0.162, d / 2 + JETTY.out / 2 + 0.04, H.oak);
  }
  frame(b, H, h, front);
  windows(b, H, h, front);

  const roof = tavernRoof(b, H, h, rise, front);
  const { breast, stack, smoke } = chimney(b, M, h + rise + CHIMNEY.over);
  hangingSign(b, M, front);
  doorLanterns(b, M, d / 2);
  return { walls: [ground, upper, jetty, breast], roof: [...roof, stack], smoke, sign: { y: JETTY.y + 0.02, out: JETTY.out + 0.02 }, steps: BUFF };
}

/** What's open in the ground floor's stone, each side from its foot: the door, and each window with its long stone over it. */
function groundOpenings(): Partial<Record<Side, Opening[]>> {
  const { w, d } = COTTAGE, course = COURSES[0];
  const window = (middle: number, half: number): Opening[] => [
    { x0: middle - half, x1: middle + half, y0: course * 2 + 0.14, y1: course * 5 },
    { x0: middle - half - 0.16, x1: middle + half + 0.16, y0: course * 5, y1: course * 6 },
  ];
  const door: Opening = { x0: w / 2 - 0.62, x1: w / 2 + 0.62, y0: 0, y1: course * 6 };
  return {
    front: [door, ...window(w / 2 - 1.96, 0.56), ...window(w / 2 + 1.96, 0.56)],
    back: [...window(w / 2 - 1.5, 0.5), ...window(w / 2 + 1.5, 0.5)],
    left: window(d / 2, 0.56),
  };
}

/** The upper storey's oak: a post at each corner, a plate, close studs between, a rail under the windows, round it. */
function frame(b: Blocks, H: HouseMats, h: number, front: number): void {
  const { w, d } = COTTAGE, low = JETTY.y + JETTY.beam - 0.04, tall = h - low;
  const faces = [
    { wall: b.at(0, 0, front), half: w / 2, gaps: [[-2.45, -1.3], [1.3, 2.45], [-1.02, 1.02]] },
    { wall: b.at(0, 0, -d / 2, Math.PI), half: w / 2, gaps: [[-2.0, -1.0], [1.0, 2.0]] },
    { wall: b.at(w / 2, 0, 0, Math.PI / 2), half: d / 2, gaps: [[-1.35, -0.25], [CHIMNEY.wide * -0.5 + d / 4, CHIMNEY.wide * 0.5 + d / 4]] },
    { wall: b.at(-w / 2, 0, 0, -Math.PI / 2), half: d / 2, gaps: [[-0.55, 0.55]] },
  ];
  for (const { wall, half, gaps } of faces) {
    for (const s of [-1, 1]) wall.trim(0.2, tall - 0.06, 0.09, s * (half - 0.08), low, 0.02, H.oak);
    wall.trim(half * 2 - 0.02, 0.17, 0.115, 0, h - 0.17, 0.02, H.oak);
    // (the floor's beam runs round the back and the ends as it does the front)
    if (wall !== faces[0].wall) wall.trim(half * 2 + 0.04, JETTY.beam, 0.13, 0, JETTY.y - 0.03, 0.02, H.oak);
    const n = Math.round((half * 2 - 0.4) / 0.46);
    for (let k = 1; k < n; k++) {
      const x = -half + 0.2 + (k / n) * (half * 2 - 0.4);
      if (!gaps.some(([from, to]) => x > from && x < to)) wall.trim(0.11, tall - 0.1, 0.07, x, low, 0.02, H.oak);
    }
  }
}

/** Its windows: broad and shuttered in the stone, smaller over them with flowers under, lit at every hour. */
function windows(b: Blocks, H: HouseMats, h: number, front: number): void {
  const { w, d } = COTTAGE, up = JETTY.y + 0.42;
  const face = b.at(0, 0, d / 2), over = b.at(0, 0, front), back = b.at(0, 0, -d / 2, Math.PI);
  for (const s of [-1, 1]) {
    casement(face, H, { x: s * 1.96, y: 1.32, lights: 2, wide: 0.48, high: 0.86, shutters: SHUTTER });
    casement(over, H, { x: s * 1.88, y: up, lights: 2, wide: 0.4, high: 0.64, flowers: 5 + s });
    casement(back, H, { x: s * 1.5, y: up, lights: 2, wide: 0.36, high: 0.6 });
    casement(back, H, { x: s * 1.5, y: 1.4, lights: 2, wide: 0.42, high: 0.72 });
  }
  // (in the gable over the door, whose wall stands on the plate)
  // (its head under the plate, whose beam ran across its panes)
  casement(over, H, { x: 0, y: up + 0.04, lights: 3, wide: 0.42, high: 0.6 });
  casement(b.at(w / 2, 0, 0, Math.PI / 2), H, { x: -0.8, y: up, lights: 2, wide: 0.4, high: 0.64, flowers: 9 });
  casement(b.at(-w / 2, 0, 0, -Math.PI / 2), H, { x: 0, y: up, lights: 2, wide: 0.4, high: 0.64 });
  casement(b.at(-w / 2, 0, 0, -Math.PI / 2), H, { x: 0, y: 1.32, lights: 2, wide: 0.48, high: 0.86, shutters: SHUTTER });
}

/** The roof: the house's slopes (`tiledRoof`) and the gable's two over the door, and its gables' walls. Its slabs returned. */
function tavernRoof(b: Blocks, H: HouseMats, h: number, rise: number, front: number): Mesh[] {
  const run = COTTAGE.d / 2 + COTTAGE.eave, main = roofFace(h, rise);
  const { span, rise: up, over } = DORMER, base = h + 0.08, end = front + over, pitch = Math.atan2(up, span);
  const slope = Math.hypot(span, up), lift = 0.05 / Math.cos(pitch);
  /** how high the gable's roof is at x across it */
  const small = (x: number): number => base + up * (1 - Math.abs(x) / span) + lift;
  // (where the gable's ridge runs into the main slope)
  const meets = run * (1 - (base + up - h) / rise), long = end - meets + 0.3;
  const slabs = tiledRoof(b, H, h, rise, {
    tiling: TILING, board: BOARD, under: UNDER, seed: 71,
    keep: (at) => Math.abs(at.x) > span || main(at.z) > small(at.x) - 0.12,
  });
  for (const s of [-1, 1]) {
    const slab = b.box(slope, 0.1, long, 0, 0, 0, H.tiles, UNDER);
    slab.position.set(s * span / 2, base + up / 2 - (s > 0 ? 0.002 : 0), end - long / 2);
    slab.rotation.z = -s * pitch;
    slabs.push(slab);
    const tiles: Slope = {
      corner: new Vec3(s * span, base, s > 0 ? end : end - long).add(new Vec3(s * Math.sin(pitch), Math.cos(pitch), 0).multiplyScalar(0.05)),
      along: new Vec3(0, 0, -s), up: new Vec3(-s * Math.cos(pitch), Math.sin(pitch), 0), long, deep: slope,
    };
    b.mesh(layTiles(tiles, { ...TILING, wide: 0.29, course: 0.27, keep: (at) => small(at.x) > main(at.z) - 0.05 }, 81 + s), H.tiles).castShadow = false;
    const barge = b.trim(slope + 0.1, 0.2, 0.06, 0, 0, 0, H.tiles, BOARD);
    barge.position.set(s * span / 2, base + up / 2 - 0.03, end + 0.02 + s * 0.002);
    barge.rotation.z = -s * pitch;
  }
  ridgeTiles(b, new Vec3(0, base + up + lift, meets - 0.05), new Vec3(0, base + up + lift, end + 0.02), H.tiles, CLAY, 92);
  gables(b, H, h, rise, front, base);
  return slabs;
}

/** The two ends' plaster under the slopes and the one over the door, each framed with a post, a collar and two struts. */
function gables(b: Blocks, H: HouseMats, h: number, rise: number, front: number, base: number): void {
  const framed = (on: Blocks, half: number, tall: number, foot: number): void => {
    on.trim(0.14, tall - 0.2, 0.07, 0, foot, 0.02, H.gable, BOARD);
    on.trim(half * 1.04, 0.13, 0.085, 0, foot + tall * 0.42, 0.02, H.gable, BOARD);
    for (const s of [-1, 1]) {
      const strut = on.trim(0.11, tall * 0.42, 0.06, s * half * 0.42, foot + 0.02, 0.02, H.gable, BOARD);
      strut.rotation.z = s * 0.45;
    }
  };
  gableEnds(b, H, h, rise, OCHRE, (end) => framed(end, COTTAGE.d / 2, rise - 0.1, h));
  const { half, span, rise: up } = DORMER, foot = up * (1 - half / span);
  const small = outlineOf([[-half, 0], [half, 0], [half, foot], [0, up], [-half, foot], [-half, 0]]);
  const mesh = b.mesh(shapes.extrude(small, { depth: 0.3, bevelEnabled: false }), H.gable, OCHRE);
  mesh.position.set(0, base - 0.02, front - 0.28);
  // (the slopes over it cast for it)
  mesh.castShadow = false;
  framed(b.at(0, 0, front + 0.02), half, up - 0.1, base);
}

/** The chimney up its end: a broad breast of coursed stone from the ground, shouldered in to a stack past the ridge, its
 *  top oversailed in coping stone round a sooty flue. */
function chimney(b: Blocks, M: TavernMats, top: number): { breast: Mesh; stack: Mesh; smoke: Vec3 } {
  const C = CHIMNEY, H = M.house, wall = COTTAGE.w / 2 - 0.05, shoulder = 0.55;
  const sides: Side[] = ['front', 'back', 'right'], middle = wall + C.deep / 2;
  layBlock(b, { w: C.deep + 0.12, d: C.wide + 0.14, x: middle + 0.01, y: 0, z: C.z, courses: [0.42], least: 0.4, most: 0.75, sides, quoins: 0.9, splash: 0.6 }, H.render, 341);
  const laid = (from: number, to: number): number[] => {
    const n = Math.round((to - from) / 0.3);
    return Array.from({ length: n }, () => (to - from) / n);
  };
  const breast = layBlock(b, { w: C.deep, d: C.wide, x: middle, y: 0.42, z: C.z, courses: laid(0.42, C.shoulder), least: 0.24, most: 0.56, sides, quoins: 0.6, splash: 0.5 }, H.render, 351);
  // (the shoulders: stepped in a course at a time, each step under a sloped slab that throws the rain off)
  const steps = 3, foot = C.shoulder + shoulder;
  for (let k = 0; k < steps; k++) {
    const share = (k + 0.5) / steps, wide = C.wide + (C.stack - C.wide) * share, high = shoulder / steps;
    layBlock(b, { w: C.deep, d: wide, x: middle, y: C.shoulder + k * high, z: C.z, courses: [high], least: 0.22, most: 0.44, sides }, H.render, 361 + k * 4);
    const under = k ? C.wide + (C.stack - C.wide) * (k - 0.5) / steps : C.wide;
    for (const s of [-1, 1]) {
      const slab = b.trim(C.deep + 0.05, 0.04, (under - wide) / 2 + 0.07, middle + 0.01, 0, 0, H.render, QUOIN);
      slab.position.set(middle + 0.01, C.shoulder + k * high + 0.025, C.z + s * (under + wide) / 4);
      slab.rotation.x = s * 0.3;
    }
  }
  const x = wall + C.stackDeep / 2;
  const stack = layBlock(b, { w: C.stackDeep, d: C.stack, x, y: foot, z: C.z, courses: laid(foot, top), least: 0.2, most: 0.42, sides: ALL_ROUND, quoins: 0.42 }, H.tiles, 381);
  let y = top;
  for (const [side, high] of [[0.13, 0.09], [0.02, 0.15], [0.2, 0.08]]) {
    b.trim(C.stackDeep + side, high, C.stack + side, x, y, C.z, M.chimneyCap, undefined, 1);
    y += high;
  }
  const flue = new Mesh(shapes.plane(0.3, 0.36).rotateX(-Math.PI / 2), M.chimneySoot);
  flue.position.set(x, y + 0.004, C.z);
  b.g.add(flue);
  return { breast, stack, smoke: new Vec3(x, y + 0.1, C.z) };
}

// --- its painted boards ---------------------------------------------------------------------------------------------

/** the picture both its boards are painted in: the sign's square at its left, the day's board at its right */
const PICTURE = { w: 768, h: 512, sign: 512 };
let boards: Material | null = null;

/** The boards' material, made once: the hanging sign's acorn over embers, and the slate by the path. */
export function tavernBoards(M: Pick<TavernMats, 'propFace'>): Material {
  if (boards) return boards;
  const canvas = canvasOf(PICTURE.w, PICTURE.h), c = ctx2d(canvas);
  paintSign(c, PICTURE.sign);
  paintSlate(c, PICTURE.sign, PICTURE.w - PICTURE.sign, PICTURE.h, [ALE.name, CIDER.name, BITTER.name]);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  boards = M.propFace(map);
  return boards;
}

/** A plane `w` by `h` showing the sign's part of the boards' picture, or the slate's. */
export function boardFace(which: 'sign' | 'slate', w: number, h: number): Mesh['geometry'] {
  const g = shapes.plane(w, h), uv = g.attributes.uv, split = PICTURE.sign / PICTURE.w;
  for (let i = 0; i < uv.count; i++) uv.setX(i, which === 'sign' ? uv.getX(i) * split : split + uv.getX(i) * (1 - split));
  return g;
}

/** An acorn on `c`, its middle at (x, y) and `s` px tall: its nut, its scaled cup and its stalk. */
function acorn(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.lineWidth = s * 0.022;
  c.strokeStyle = '#5a3a10';
  c.fillStyle = '#eec25a';
  c.beginPath();
  c.moveTo(x - 0.27 * s, y - 0.1 * s);
  c.bezierCurveTo(x - 0.3 * s, y + 0.22 * s, x - 0.1 * s, y + 0.36 * s, x, y + 0.48 * s);
  c.bezierCurveTo(x + 0.1 * s, y + 0.36 * s, x + 0.3 * s, y + 0.22 * s, x + 0.27 * s, y - 0.1 * s);
  c.closePath();
  c.fill();
  c.stroke();
  // (a shine down the nut's side)
  c.fillStyle = '#ffe6a0';
  c.beginPath();
  c.ellipse(x - 0.13 * s, y + 0.09 * s, 0.035 * s, 0.13 * s, 0.12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#a06a2c';
  c.beginPath();
  c.moveTo(x - 0.35 * s, y - 0.06 * s);
  c.bezierCurveTo(x - 0.36 * s, y - 0.4 * s, x + 0.36 * s, y - 0.4 * s, x + 0.35 * s, y - 0.06 * s);
  c.quadraticCurveTo(x, y + 0.04 * s, x - 0.35 * s, y - 0.06 * s);
  c.closePath();
  c.fill();
  c.stroke();
  c.save();
  c.clip();
  for (let k = -6; k <= 6; k++) for (const lean of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + (k * 0.1 - lean * 0.2) * s, y - 0.4 * s);
    c.lineTo(x + (k * 0.1 + lean * 0.2) * s, y + 0.04 * s);
    c.stroke();
  }
  c.restore();
  c.lineWidth = s * 0.06;
  c.beginPath();
  c.moveTo(x, y - 0.32 * s);
  c.quadraticCurveTo(x, y - 0.42 * s, x + 0.08 * s, y - 0.48 * s);
  c.stroke();
}

function paintSign(c: CanvasRenderingContext2D, S: number): void {
  c.fillStyle = '#1d3328';
  c.fillRect(0, 0, S, S);
  c.strokeStyle = '#c99a3e';
  c.lineWidth = S * 0.035;
  c.strokeRect(S * 0.05, S * 0.05, S * 0.9, S * 0.9);
  // the embers: tongues of flame round the leaf's foot, dark to bright
  for (const [colour, k] of [['#a8321c', 1], ['#e0692a', 0.74], ['#f7bf52', 0.46]] as [string, number][]) {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(S * (0.5 - 0.31 * k), S * 0.86);
    const tips: [number, number][] = [[-0.27, 0.5], [-0.13, 0.62], [-0.06, 0.44], [0.07, 0.6], [0.15, 0.42], [0.28, 0.54]];
    for (const [tx, ty] of tips) {
      c.quadraticCurveTo(S * (0.5 + (tx - 0.05) * k), S * (0.86 - (0.86 - ty) * k * 0.4), S * (0.5 + tx * k), S * (0.86 - (0.86 - ty) * k));
      c.quadraticCurveTo(S * (0.5 + (tx + 0.02) * k), S * (0.86 - 0.12 * k), S * (0.5 + (tx + 0.05) * k), S * (0.86 - 0.14 * k));
    }
    c.quadraticCurveTo(S * (0.5 + 0.33 * k), S * 0.8, S * (0.5 + 0.31 * k), S * 0.86);
    c.closePath();
    c.fill();
  }
  acorn(c, S * 0.5, S * 0.44, S * 0.66);
}

function paintSlate(c: CanvasRenderingContext2D, x: number, w: number, h: number, brews: readonly string[]): void {
  c.fillStyle = '#23282a';
  c.fillRect(x, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#e9e4d4';
  const line = (text: string, y: number, size: number): void => {
    c.font = `700 ${size}px 'Alegreya Sans', 'Trebuchet MS', sans-serif`;
    c.fillText(text, x + w / 2, y, w - 24);
  };
  line('ON TAP', 62, 58);
  c.fillRect(x + 36, 100, w - 72, 4);
  brews.forEach((brew, k) => {
    const [first, ...rest] = brew.split(' ');
    c.fillStyle = ['#f0c060', '#a9d877', '#d39be6'][k % 3];
    line(first, 150 + k * 112, 46);
    c.fillStyle = '#e9e4d4';
    line(rest.join(' '), 192 + k * 112, 34);
  });
}

/** The sign hung out from the corner nearest the square on a scrolled iron arm, painted on both sides. */
function hangingSign(b: Blocks, M: TavernMats, front: number): void {
  const z = front + SIGN.out, top = SIGN.y + SIGN.side;
  b.trim(0.045, 0.045, SIGN.out + 0.5, SIGN.x, top + 0.13, front + (SIGN.out + 0.5) / 2, M.doorIron);
  const brace = b.trim(0.035, 0.035, 0.72, SIGN.x, 0, 0, M.doorIron);
  brace.position.set(SIGN.x, top + 0.38, front + 0.27);
  brace.rotation.x = 0.8;
  for (const s of [-1, 1]) b.trim(0.02, 0.14, 0.02, SIGN.x, top - 0.005, z + s * 0.3, M.doorIron);
  const board = b.box(0.06, SIGN.side, SIGN.side, SIGN.x, SIGN.y, z, M.house.dressed, 0x4a2e1c);
  board.castShadow = true;
  const face = tavernBoards(M);
  for (const s of [-1, 1]) {
    const mesh = new Mesh(boardFace('sign', SIGN.side - 0.04, SIGN.side - 0.04), face);
    mesh.position.set(SIGN.x + s * 0.033, SIGN.y + SIGN.side / 2, z);
    mesh.rotation.y = s * Math.PI / 2;
    mesh.receiveShadow = true;
    b.g.add(mesh);
  }
}
