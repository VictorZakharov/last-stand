// The minimap's village (ui/hud.ts draws the rest, as in a run): the plan of the village in the run's minimap's own
// marks, its boundary and what stands inside it pale on the dark, its two portals the colours of their biomes' gates,
// so a player meets the minimap in the village as the fights show it. The village stands still: drawn once, and turned
// with the camera each time the minimap is drawn; the marks of the houses walked into are drawn over it each time,
// upright on the screen.
//
// Zoomed in past the plan's pixels, a close-up round the hero is drawn in its place, finer, the plan's detail on it
// (`villageMinimapDetail.ts`: stones, mottled grass, roofs' courses, the fountain's rim), drawn again only once he has
// walked half a view from its middle.
//
// Its paving and what's built are each drawn whole in one colour on a layer of their own, and the layer laid on at its
// share: each road, the square and the terrace laid on at their share one over another, every place two met was darker
// than either, rings round the square and seams down the roads (from play, "fix minimap topology, make it proper").
import { FARM_WAYS, WOOD_WAYS } from '../data/littleWood';
import { HOUSES, ROOM_IDS } from '../data/houses';
import { BIOME_IDS, BIOMES } from '../data/biomes';
import {
  CAMPFIRE, CAMPFIRE_LOGS, COTTAGES, ENTRANCES, GAP_HALF, HALL, TERRACE, VILLAGE_OBJECTS, YARD, YARD_DUMMIES,
  YARD_DUMMY_FACING, portalPlace, type Spot,
} from '../data/village';
import { YARD_DRESSING, type YardPiece } from '../data/yardDressing';
import { FIRE_RING, FOUNTAIN } from '../world/squareSizes';
import {
  COTTAGE, PODIUM, SQUARE_EDGE, TOMB, footpathOf, fromGap, palisadePolygon, roadLines,
} from '../world/villagePlan';
import { canvasOf, readCtx2d } from '../core/textures';
import { villageTrees } from '../world/villageTreesSeen';
import { crown, PROP_LOOK } from './minimapProps';
import { atMostPixels, GATE_MOUTH, gateMark, MOST_PX, sharpPixels, sharpWanted, stepped } from './minimapSharp';
import { DETAIL_FROM, fountainDetail, mottleGround, paveInStones, roofCourses } from './villageMinimapDetail';
import { drawHallColumnsByNight, drawHallInside } from './villageMinimapHall';
import { dimForNight, lightTheNight, minimapNight } from './villageMinimapNight';
import { drawFarm, drawLand } from './villageMinimapLand';
import { drawStreetLamps, lampsKey, type StreetLamps } from './villageMinimapLamps';
import { drawRuins } from './villageMinimapRuins';
import { looseStamp, MINIMAP_STAMPS } from './minimapStamps';
import { mulberry } from '../util';
import { G } from '../state';
import { CLASS_IDS } from '../data/classes';

/** the hall of heroes' roof as a plan draws it (world/village.ts builds it): how far past the back wall's face it
 *  reaches, its front's z and half its width with the eaves' overhang (m) */
const HALL_ROOF = { back: 1.2, front: -12.3, half: HALL.half + 0.6 };
/** the minimap's width its plan's sizes in px are given for (`REF_W` in minimapBackdrop.ts) */
const PLAN_REF = 200;
/** the ground outside the palisade and within it: a dark wood, a meadow */
const WOODS = '#22301b', LAND = '#3f5530';
/** the palisade: its dark line and its stakes, in two browns */
const FENCE = { line: '#2a1c10', stakes: '#8a6840' };
// (what's built stays under the hero's arrow: the roofs not much brighter than the paving, the hall's slate darker)
const WATER = '#6f9fc4', STONE = PROP_LOOK.stone, USED = '#e8c878';
/** the paving's colour and the share it's laid on at */
const ROAD = { ink: 'rgb(198,176,128)', share: 0.62 };
/** the roofs: the cottages' thatch-brown tiles, the hall's slate, the tomb's stone, each with its dark eave line */
const ROOF = { cottage: '#8c5236', tomb: '#85817a', eave: 'rgba(20,12,6,.85)' };
/** the training yard: its trodden earth and the scuffs in it, its fence's rails and posts, the straw of its dummies
 *  and bales and the dummies' arms (from play: "yard is a different texture than other places.. but not on minimap",
 *  "also training dummies missing on minimap") */
const YARD_LOOK = {
  earth: '#80673f', scuff: 'rgba(58,40,22,.32)', rail: '#3a2716', post: '#73512c', straw: '#cfb067', arms: '#a57c48',
  paint: '#8c2a20', water: '#3c5a66',
};
/** a dummy as drawn: its straw body's radius and its arms' half reach (m) */
const DUMMY = { body: 0.3, arms: 0.75, post: 0.09 };
/** the campfire (from play: "where is campfire and logs ?"): its ash, its glow's reach (m), its colours, its logs'
 *  bark and cut ends */
const FIRE_LOOK = { ash: '#2c2420', glow: 1.9, flame: '#ff8a2a', heart: '#ffe09a', bark: '#5e3c22', end: '#b98d5a' };
/** the village's portals, a stone arch either side of the arena's gate's glowing mouth (from play: "portals need to be
 *  fancier than just dots"): how far out its pillars stand and how wide they are (px of the minimap's 200, at its
 *  least), and the portal's mouth (m), which the mark grows to as the minimap zooms in past it */
const PORTAL_ARCH = { out: 6.4, side: 2.8, mouth: 1.5 };
/** how far the village's farthest place stays in from the round minimap's edge (px of its 200) */
const MARGIN = 6;
/** how wide a way out's road is drawn (m), and the dots of what's used (px) */
const WAY_WIDTH = 3, USED_DOT = 2;
/** how wide a house walked into is marked (px) */
export const HOUSE_MARK = 9;
/** how wide a cottage's footpath is drawn (m) */
const FOOTPATH_WIDTH = 1.2;
/** the fountain's rim round its water (px of the minimap's 200) */
const RIM_WIDTH = 1.2;
/** the pixels a metre each tree's picture is kept at, the least that's enough laid scaled: past the last the minimap
 *  itself shows fewer (10 a metre at 24 m across) */
const TREE_STAMPS = [8, 16];
/** how far a crown reaches past its radius (its share), and its soft shadow and outline past that (px) */
const TREE_REACH = 1.12;
const TREE_SPILL = 7;
/** how many times larger than wanted a kept plan is still laid: past it, it would shimmer as the minimap turns */
const PLAN_LARGER = 2;
/** the pixels across the plan without its detail is kept at */
const PLAN_SMALL = 512;
/** the close-up: how many views across it is, the share of a view its middle steps by, and the most pixels across
 *  it's drawn at (16 MB on the CPU while zoomed in) */
const CLOSE = { views: 3, step: 0.5, most: 2048 };

/** How the village is drawn: `s` px a metre, its detail or not, the trees within `near` alone (m), and by night
 *  or by day (`villageMinimapNight.ts`). */
interface Drawing {
  s: number;
  detail: boolean;
  near: { x: number; z: number; r: number } | null;
  night: boolean;
  /** the wood's crowns given form as the groves' are (the M map's, drawn large: on the minimap they're flat, as
   *  small and close their outlines and shadows went black) */
  formedWood?: boolean;
  /** its street lamps, where they aren't the game's to ask for (the large map's worker) */
  lamps?: StreetLamps;
}

/** A picture of the village kept as drawn, and what it was drawn for. */
interface Kept {
  canvas: HTMLCanvasElement | null;
  key: string;
}

const fence = palisadePolygon(120);
/** how far from the middle the hero can walk (m): its palisade and its portals (the tomb behind the crypt's runs under
 *  the round's edge: counted, the village took 40% of the minimap's width) */
const reach = Math.max(
  ...fence.map(([x, z]) => Math.hypot(x, z)),
  ...BIOME_IDS.map((id) => Math.hypot(portalPlace(id).x, portalPlace(id).z)),
);

/** the village as drawn by day and by night, each with what it was drawn for (its trees: the plan may be drawn
 *  before the village is built): with its detail, and small, without */
const plans = {
  detailed: { day: { canvas: null, key: '' } as Kept, night: { canvas: null, key: '' } as Kept },
  small: { day: { canvas: null, key: '' } as Kept, night: { canvas: null, key: '' } as Kept },
};
/** the close-up drawn round the hero by day and by night */
const closes = { day: { canvas: null, key: '' } as Kept, night: { canvas: null, key: '' } as Kept };
/** the layer the paving's drawn on, kept for its size */
let paving: CanvasRenderingContext2D | null = null;

/** A place on a way out, `o` m along it from its gap. */
function alongWay(id: keyof typeof ENTRANCES, o: number): [number, number] {
  const { gap, out } = ENTRANCES[id];
  return [gap[0] + out[0] * o, gap[1] + out[1] * o];
}

/** The minimap's pixels a metre in the village, on a minimap `width` px across: the whole village inside its round. */
export function villageMinimapScale(width: number): number {
  return (width / 2 - MARGIN) / reach;
}

/** A box round (x, z), half sides hx and hz, turned `turn` about y, filled in `fill`. */
function box(c: CanvasRenderingContext2D, s: number, [x, z]: readonly [number, number], hx: number, hz: number,
  turn: number, fill: string): void {
  c.save();
  c.translate(x * s, z * s);
  c.rotate(-turn);
  c.fillStyle = fill;
  c.fillRect(-hx * s, -hz * s, hx * 2 * s, hz * 2 * s);
  c.restore();
}

/** A roof over a box round (x, z), half sides hx and hz, turned `turn` about y: its tiles, a dark eave round them
 *  and a lighter ridge along its longer side. */
function roof(c: CanvasRenderingContext2D, s: number, [x, z]: readonly [number, number], hx: number, hz: number,
  turn: number, fill: string, detail: boolean): void {
  c.save();
  c.translate(x * s, z * s);
  c.rotate(-turn);
  c.fillStyle = ROOF.eave;
  c.fillRect(-hx * s - 0.8, -hz * s - 0.8, hx * 2 * s + 1.6, hz * 2 * s + 1.6);
  c.fillStyle = fill;
  c.fillRect(-hx * s, -hz * s, hx * 2 * s, hz * 2 * s);
  if (detail) roofCourses(c, s, hx, hz);
  c.strokeStyle = 'rgba(255,236,200,.35)';
  c.lineWidth = 0.8;
  c.beginPath();
  if (hx >= hz) {
    c.moveTo(-hx * s, 0);
    c.lineTo(hx * s, 0);
  } else {
    c.moveTo(0, -hz * s);
    c.lineTo(0, hz * s);
  }
  c.stroke();
  c.restore();
}

/** A dot at (x, z) of `radius` px. */
function dot(c: CanvasRenderingContext2D, s: number, x: number, z: number, radius: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x * s, z * s, radius, 0, Math.PI * 2);
  c.fill();
}

/** A line through `points`, `width` px wide. */
function stroked(c: CanvasRenderingContext2D, s: number, points: readonly (readonly [number, number])[], width: number,
  ink: string): void {
  c.beginPath();
  points.forEach(([x, z], i) => (i ? c.lineTo(x * s, z * s) : c.moveTo(x * s, z * s)));
  c.lineWidth = width;
  c.strokeStyle = ink;
  c.stroke();
}

/** `draw` on a layer of `c`'s size and turn, in one colour whole, then laid on `c` at `share`: where its shapes meet,
 *  one shape's colour, not two laid one over the other. */
function layered(c: CanvasRenderingContext2D, share: number, draw: (layer: CanvasRenderingContext2D) => void): void {
  if (!paving || paving.canvas.width !== c.canvas.width || paving.canvas.height !== c.canvas.height) {
    paving = readCtx2d(canvasOf(c.canvas.width, c.canvas.height));
  }
  const layer = paving;
  layer.resetTransform();
  layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
  layer.setTransform(c.getTransform());
  layer.lineJoin = layer.lineCap = 'round';
  draw(layer);
  c.save();
  c.resetTransform();
  c.globalAlpha = share;
  c.drawImage(layer.canvas, 0, 0);
  c.restore();
}

/** The paving: the roads, the cottages' footpaths, the square, the terrace and its stair, the ways out
 *  (the crypt's court, the grove's path). */
function drawPaving(c: CanvasRenderingContext2D, s: number): void {
  const ink = ROAD.ink;
  for (const road of roadLines) stroked(c, s, road.line, Math.max(1.5, road.width * s), ink);
  for (const cottage of COTTAGES) {
    const path = footpathOf(cottage);
    if (path) stroked(c, s, path, Math.max(1, FOOTPATH_WIDTH * s), ink);
  }
  for (const way of [...WOOD_WAYS, ...FARM_WAYS]) stroked(c, s, way, Math.max(1, FOOTPATH_WIDTH * s), ink);
  dot(c, s, 0, 0, SQUARE_EDGE * s, ink);
  box(c, s, [TERRACE.x, (TERRACE.front + TERRACE.back) / 2], TERRACE.half, (TERRACE.front - TERRACE.back) / 2, 0, ink);
  const stairRun = TERRACE.front - TERRACE.stairFoot;
  box(c, s, [TERRACE.x, (TERRACE.stairFoot + TERRACE.front) / 2], TERRACE.stairHalf, stairRun / 2, 0, ink);
  for (const id of BIOME_IDS) {
    const portal = portalPlace(id);
    stroked(c, s, [ENTRANCES[id].gap, [portal.x, portal.z]], WAY_WIDTH * s, ink);
  }
  const { out } = ENTRANCES.crypt;
  box(c, s, alongWay('crypt', PODIUM.front / 2), GAP_HALF - 0.3, PODIUM.front / 2, Math.atan2(-out[0], -out[1]), ink);
}

/** What's built, each its roof: the hall on its terrace, the cottages, the tomb on its podium. */
function drawBuilt(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  drawPortico(c, s);
  drawHallInside(c, s, detail);
  for (const cottage of COTTAGES) {
    const hx = (COTTAGE.w / 2 + COTTAGE.eave) * cottage.size, hz = (COTTAGE.d / 2 + COTTAGE.eave) * cottage.size;
    roof(c, s, [cottage.x, cottage.z], hx, hz, cottage.facing, ROOF.cottage, detail);
  }
  const { out } = ENTRANCES.crypt;
  const tombTurn = Math.atan2(-out[0], -out[1]);
  const tombMiddle = alongWay('crypt', (PODIUM.front + TOMB.back + 0.7) / 2);
  roof(c, s, tombMiddle, TOMB.w / 2 + 0.7, (TOMB.back + 0.7 - PODIUM.front) / 2, tombTurn, ROOF.tomb, detail);
}

/** The hall's portico, open as a plan draws one: the faint shade of its roof alone (its columns are drawn with the
 *  hall's), so the chest and the chronicle's lectern under it stand outside the hall (from play: "there is a dot but
 *  its inside the hall of heroes, but lectern is outside"; its roof drawn over it hid them in the hall). Its roof's
 *  edge was a dashed line, which nothing on the ground shows (from the owner: "remove them"). */
function drawPortico(c: CanvasRenderingContext2D, s: number): void {
  const deep = HALL_ROOF.front - HALL.door;
  c.save();
  c.translate(TERRACE.x * s, (HALL.door + deep / 2) * s);
  c.fillStyle = 'rgba(86,96,106,.22)';
  c.fillRect(-HALL_ROOF.half * s, -deep / 2 * s, HALL_ROOF.half * 2 * s, deep * s);
  // (no outline of its roof, which nothing on the ground shows, nor a dark door: the hall is drawn open, its doorway
  // its floor; its columns are drawn with the hall's, villageMinimapHall.ts)
  c.restore();
}

/** The training yard's ground, in its own frame (`yardToWorld`'s): trodden earth, scuffed where it's seen close. */
function drawYardGround(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  c.save();
  c.translate(YARD.x * s, YARD.z * s);
  c.rotate(-YARD.turn);
  c.fillStyle = YARD_LOOK.earth;
  c.fillRect(-YARD.halfX * s, -YARD.halfZ * s, YARD.halfX * 2 * s, YARD.halfZ * 2 * s);
  if (detail) {
    const rng = mulberry(9157);
    c.fillStyle = YARD_LOOK.scuff;
    for (let k = 0; k < 70; k++) {
      const x = (rng() * 2 - 1) * (YARD.halfX - 0.6), z = (rng() * 2 - 1) * (YARD.halfZ - 0.6);
      c.beginPath();
      c.ellipse(x * s, z * s, (0.3 + rng() * 0.9) * s, (0.15 + rng() * 0.4) * s, rng() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/** The training yard's fence (open at its gate between two taller posts), its bales and its dummies. */
function drawYard(c: CanvasRenderingContext2D, s: number): void {
  const { halfX, halfZ, gate, gateAt } = YARD;
  c.save();
  c.translate(YARD.x * s, YARD.z * s);
  c.rotate(-YARD.turn);
  for (const round of [[[gateAt + gate, -halfZ], [halfX, -halfZ], [halfX, halfZ], [YARD.backGate + gate, halfZ]],
    [[YARD.backGate - gate, halfZ], [-halfX, halfZ], [-halfX, -halfZ],
    [gateAt - gate, -halfZ]]] as const) {
  stroked(c, s, round, Math.max(0.8, 0.14 * s), YARD_LOOK.rail);
  const post = Math.max(0.9, 0.2 * s);
  c.fillStyle = YARD_LOOK.post;
  for (let k = 0; k + 1 < round.length; k++) {
    const [x0, z0] = round[k];
    const [x1, z1] = round[k + 1];
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      c.fillRect(x * s - post / 2, z * s - post / 2, post, post);
    }
  }
  }
  const gatePost = Math.max(1.6, 0.34 * s);
  for (const side of [-1, 1]) {
    c.fillStyle = YARD_LOOK.rail;
    c.fillRect((YARD.backGate + side * gate) * s - gatePost / 2, halfZ * s - gatePost / 2, gatePost, gatePost);
    c.fillRect((gateAt + side * gate) * s - gatePost / 2, -halfZ * s - gatePost / 2, gatePost, gatePost);
  }
  drawYardDressing(c, s);
  c.restore();
  for (const [x, z] of YARD_DUMMIES) drawDummy(c, s, x, z);
}

/** What the yard is dressed with, in its own frame (data/yardDressing.ts): the targets, the posts, the table, the
 *  barrels and the bales. */
function drawYardDressing(c: CanvasRenderingContext2D, s: number): void {
  const { butts, quintain, pell, table, tally, water, wasters, bales } = YARD_DRESSING;
  const slab = ({ at, facing }: YardPiece, w: number, d: number, fill: string): void => {
    c.save();
    c.translate(at[0] * s, at[1] * s);
    c.rotate(-facing);
    c.fillStyle = YARD_LOOK.rail;
    c.fillRect((-w / 2 - 0.05) * s, (-d / 2 - 0.05) * s, (w + 0.1) * s, (d + 0.1) * s);
    c.fillStyle = fill;
    c.fillRect(-w / 2 * s, -d / 2 * s, w * s, d * s);
    c.restore();
  };
  const round = ([x, z]: Spot, r: number, fill: string): void => {
    dot(c, s, x, z, (r + 0.05) * s, YARD_LOOK.rail);
    dot(c, s, x, z, r * s, fill);
  };
  for (const butt of butts) {
    slab(butt, 1.2, 0.3, YARD_LOOK.straw);
    slab(butt, 0.4, 0.3, YARD_LOOK.paint);
  }
  slab(quintain, 2.2, 0.14, YARD_LOOK.post);
  round(pell.at, 0.18, YARD_LOOK.arms);
  slab(table, 1.7, 0.6, YARD_LOOK.arms);
  slab(tally, 1.4, 0.2, YARD_LOOK.post);
  round(water, 0.33, YARD_LOOK.water);
  round(wasters, 0.31, YARD_LOOK.arms);
  for (const bale of bales) slab(bale, 1.08, 0.56, YARD_LOOK.straw);
}

/** A training dummy from above: its arms across the way it faces, its straw body ringed dark over them. */
function drawDummy(c: CanvasRenderingContext2D, s: number, x: number, z: number): void {
  c.save();
  c.translate(x * s, z * s);
  c.rotate(-YARD_DUMMY_FACING);
  const reach = Math.max(1.6, DUMMY.arms * s);
  c.lineCap = 'round';
  c.strokeStyle = ROOF.eave;
  c.lineWidth = Math.max(1.2, 0.26 * s);
  c.beginPath();
  c.moveTo(-reach, 0);
  c.lineTo(reach, 0);
  c.stroke();
  c.strokeStyle = YARD_LOOK.arms;
  c.lineWidth = Math.max(0.7, 0.16 * s);
  c.stroke();
  const body = Math.max(1.1, DUMMY.body * s);
  c.fillStyle = ROOF.eave;
  c.beginPath();
  c.arc(0, 0, body + Math.max(0.4, 0.06 * s), 0, Math.PI * 2);
  c.fill();
  c.fillStyle = YARD_LOOK.straw;
  c.beginPath();
  c.arc(0, 0, body, 0, Math.PI * 2);
  c.fill();
  // (its post through its middle, the head's top over it)
  c.fillStyle = YARD_LOOK.rail;
  c.beginPath();
  c.arc(0, 0, Math.max(0.5, DUMMY.post * 2 * s), 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** The campfire from above: its glow on the ground, its ring of stones round the ash, the fire's crossed logs and its
 *  bright heart, and the three logs round it the party sits on. */
function drawCampfire(c: CanvasRenderingContext2D, s: number): void {
  const [cx, cz] = CAMPFIRE;
  const x = cx * s, z = cz * s;
  const glow = c.createRadialGradient(x, z, 0, x, z, FIRE_LOOK.glow * s);
  glow.addColorStop(0, 'rgba(255,150,60,.55)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = glow;
  c.fillRect(x - FIRE_LOOK.glow * s, z - FIRE_LOOK.glow * s, FIRE_LOOK.glow * 2 * s, FIRE_LOOK.glow * 2 * s);
  dot(c, s, cx, cz, (FIRE_RING.radius + 0.05) * s, FIRE_LOOK.ash);
  const stone = Math.max(0.7, 0.17 * s);
  for (let k = 0; k < FIRE_RING.count; k++) {
    const turn = (k / FIRE_RING.count) * Math.PI * 2;
    const sx = cx + Math.cos(turn) * FIRE_RING.radius, sz = cz + Math.sin(turn) * FIRE_RING.radius;
    dot(c, s, sx, sz, stone + Math.max(0.3, 0.04 * s), ROOF.eave);
    dot(c, s, sx, sz, stone, STONE);
  }
  for (const turn of [0.6, -0.6]) {
    const dx = Math.cos(turn) * 0.5, dz = Math.sin(turn) * 0.5;
    stroked(c, s, [[cx - dx, cz - dz], [cx + dx, cz + dz]], Math.max(0.8, 0.16 * s), FIRE_LOOK.bark);
  }
  dot(c, s, cx, cz, Math.max(1, 0.34 * s), FIRE_LOOK.flame);
  dot(c, s, cx, cz, Math.max(0.6, 0.16 * s), FIRE_LOOK.heart);
  for (const at of CAMPFIRE_LOGS.at) drawSeatLog(c, s, at);
}

/** A seat log round the campfire, `at` rad round it: its bark from above, its cut ends pale. */
function drawSeatLog(c: CanvasRenderingContext2D, s: number, at: number): void {
  const [cx, cz] = CAMPFIRE;
  const half = CAMPFIRE_LOGS.long / 2, thick = CAMPFIRE_LOGS.r[1];
  c.save();
  c.translate((cx + Math.cos(at) * CAMPFIRE_LOGS.out) * s, (cz + Math.sin(at) * CAMPFIRE_LOGS.out) * s);
  c.rotate(at + Math.PI / 2);
  const edge = Math.max(0.4, 0.05 * s);
  c.fillStyle = ROOF.eave;
  c.fillRect(-half * s - edge, -thick * s - edge, half * 2 * s + edge * 2, thick * 2 * s + edge * 2);
  c.fillStyle = FIRE_LOOK.bark;
  c.fillRect(-half * s, -thick * s, half * 2 * s, thick * 2 * s);
  c.fillStyle = FIRE_LOOK.end;
  for (const end of [-1, 1]) {
    c.beginPath();
    c.ellipse(end * half * s, 0, Math.max(0.4, 0.08 * s), thick * s, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** The palisade's outline traced on `c`, `s` px a metre. */
function traceFence(c: CanvasRenderingContext2D, s: number): void {
  c.beginPath();
  fence.forEach(([x, z], i) => (i ? c.lineTo(x * s, z * s) : c.moveTo(x * s, z * s)));
  c.closePath();
}

/** The palisade's runs of logs between its ways out, as the world builds them (`fromGap`): traced closed, its logs
 *  crossed each way's road on the map zoomed in (from the owner: "shouldn't be blocking the path, right?"). */
export function fenceRuns(): Spot[][] {
  const runs: Spot[][] = [];
  let run: Spot[] | null = null;
  fence.forEach(([x, z], i) => {
    const [nx, nz] = fence[(i + 1) % fence.length];
    if (fromGap(x, z) < GAP_HALF || fromGap(nx, nz) < GAP_HALF) {
      run = null;
      return;
    }
    if (!run) {
      run = [[x, z]];
      runs.push(run);
    }
    run.push([nx, nz]);
  });
  return runs;
}
const runsOfFence = fenceRuns();

/** The palisade's runs traced on `c`, `s` px a metre. */
function traceFenceOpen(c: CanvasRenderingContext2D, s: number): void {
  c.beginPath();
  for (const run of runsOfFence) run.forEach(([x, z], i) => (i ? c.lineTo(x * s, z * s) : c.moveTo(x * s, z * s)));
}

/** The village on `c`, its middle at the origin. When night falls, the matching day
 *  picture already contains everything below the moonlight, columns and lamps. */
function drawVillage(c: CanvasRenderingContext2D, drawing: Drawing, day?: HTMLCanvasElement | null): void {
  const { s } = drawing;
  // (far enough round the middle to cover any view of it, m)
  const cover = reach * 3;
  c.lineJoin = c.lineCap = 'round';
  if (drawing.night && day) {
    c.save();
    c.resetTransform();
    c.drawImage(day, 0, 0);
    c.restore();
  } else drawDay(c, drawing, cover);
  if (!drawing.night) return;
  dimForNight(c, s, cover);
  drawHallColumnsByNight(c, s);
  lightTheNight(c, s);
}

function drawDay(c: CanvasRenderingContext2D, drawing: Drawing, cover: number): void {
  const { s, detail, lamps } = drawing;
  if (detail) {
    mottleGround(c, s, cover, () => traceFence(c, s));
  } else {
    c.fillStyle = WOODS;
    c.fillRect(-cover * s, -cover * s, cover * 2 * s, cover * 2 * s);
    traceFence(c, s);
    c.fillStyle = LAND;
    c.fill();
  }
  drawLand(c, s);
  drawYardGround(c, s, detail);
  layered(c, ROAD.share, (layer) => {
    drawPaving(layer, s);
    if (detail) paveInStones(layer, s, cover);
  });
  drawFarm(c, s);
  traceFenceOpen(c, s);
  c.lineWidth = 3;
  c.strokeStyle = FENCE.line;
  c.stroke();
  c.setLineDash([1.2, 1.4]);
  c.lineWidth = 1.8;
  c.strokeStyle = FENCE.stakes;
  c.stroke();
  c.setLineDash([]);
  drawYard(c, s);
  drawCampfire(c, s);
  drawRuins(c, s);
  drawTrees(c, drawing);
  drawBuilt(c, s, detail);
  drawStreetLamps(c, s, lamps);
  dot(c, s, 0, 0, FOUNTAIN.r * s + RIM_WIDTH, STONE);
  dot(c, s, 0, 0, FOUNTAIN.r * s, WATER);
  if (detail) fountainDetail(c, s, FOUNTAIN.r, RIM_WIDTH);
}

/**
 * The village by day in full detail on `c`, its middle at the origin, `metre` px a metre: the M map's picture
 * (villageMapArt.ts), drawn as the minimap's close-up is, at the minimap's own scale with `c` scaled up, so every
 * size given in px in its drawing grows with it and the two read alike; each portal its real size. The paving's
 * layer is as large as `c`'s canvas, so the minimap's own is put back after: kept, a 4K sheet's was 42 MB.
 */
export function drawVillagePlan(c: CanvasRenderingContext2D, metre: number, lamps?: StreetLamps): void {
  const s = villageMinimapScale(PLAN_REF);
  const larger = metre / s;
  const kept = paving;
  paving = null;
  c.save();
  c.scale(larger, larger);
  drawVillage(c, { s, detail: true, near: null, night: false, formedWood: true, lamps });
  for (const id of BIOME_IDS) drawPortal(c, s, larger, id);
  c.restore();
  paving = kept;
}

/** One minimap mark per plinth. Both renderers omit the class the player is walking. */
export const plinthMarks = HALL.plinths.map((x, i) => ({
  id: CLASS_IDS[i], x: TERRACE.x + x, z: HALL.plinthZ, radius: USED_DOT, fill: USED,
}));

/** What's used and the portals, each a dot its own size however much closer than the whole village `zoom` draws it
 *  (in the kept picture, zoomed in they grew with it). The hall's dais is a dot on each plinth a hero stands on, not
 *  one at its middle, and none on the empty one (from the owner: "can we show dots for where each hero stands, on
 *  minimap ? instead of 1 dot in the center", "dots should only show for actual heroes, empty spot should not be a
 *  dot"). */
function drawDots(c: CanvasRenderingContext2D, s: number, zoom: number, plinths: boolean): void {
  for (const object of VILLAGE_OBJECTS) {
    if (object.biome || object.unmapped) continue;
    if (object.use === 'heroes') {
      if (plinths) for (const mark of plinthMarks) {
        if (mark.id !== G.profile.classId) dot(c, s, mark.x, mark.z, mark.radius / zoom, mark.fill);
      }
      continue;
    }
    dot(c, s, object.at[0], object.at[1], USED_DOT / zoom, USED);
  }
  for (const id of BIOME_IDS) drawPortal(c, s, zoom, id);
}

/** A portal as the minimap draws it: the fights' gate (its glow, its dark mouth ringed in its biome's colour, a bright
 *  core) between the two stone pillars of its arch, across its way, its own size till `zoom` draws the portal larger. */
function drawPortal(c: CanvasRenderingContext2D, s: number, zoom: number, id: (typeof BIOME_IDS)[number]): void {
  const portal = portalPlace(id);
  c.save();
  c.translate(portal.x * s, portal.z * s);
  // (its own size at the whole place, the portal's as it zooms in past that)
  const grown = Math.max(1, (PORTAL_ARCH.mouth * s * zoom) / GATE_MOUTH);
  c.scale(grown / zoom, grown / zoom);
  c.rotate(-portal.facing);
  gateMark(c, 0, 0, BIOMES[id].minimap.portal);
  const { out, side } = PORTAL_ARCH;
  for (const across of [-1, 1]) {
    c.fillStyle = ROOF.eave;
    c.fillRect(across * out - side / 2 - 0.6, -side / 2 - 0.6, side + 1.2, side + 1.2);
    c.fillStyle = STONE;
    c.fillRect(across * out - side / 2, -side / 2, side, side);
  }
  c.restore();
}

/** The trees' crowns as the minimap's props draw them (minimapProps.ts): the wood's darker than the groves'. Each
 *  tree's own seed, so a close-up drawing some of them draws each as the whole plan does. On the minimap each is laid
 *  from the picture kept of it. */
function drawTrees(c: CanvasRenderingContext2D, { s, near, formedWood }: Drawing): void {
  const { a, b } = c.getTransform();
  const density = Math.hypot(a, b) * s;
  const stamped = TREE_STAMPS.find((each) => each >= density) ?? TREE_STAMPS[TREE_STAMPS.length - 1];
  for (const [index, tree] of villageTrees.entries()) {
    if (near && Math.hypot(tree.x - near.x, tree.z - near.z) > near.r + tree.crown) continue;
    if (formedWood || MINIMAP_STAMPS.off) {
      c.save();
      c.translate(tree.x * s, tree.z * s);
      c.scale(s, s);
      paintTree(c, index, s, !!formedWood);
      c.restore();
      continue;
    }
    const half = tree.crown * TREE_REACH + TREE_SPILL / stamped;
    const picture = treeStamp(index, s, stamped);
    c.drawImage(picture, (tree.x - half) * s, (tree.z - half) * s, half * 2 * s, half * 2 * s);
  }
}

/** The crown of the village's tree `index` round the origin, in metres, its lines for `s` px a metre. */
function paintTree(c: CanvasRenderingContext2D, index: number, s: number, formedWood: boolean): void {
  const tree = villageTrees[index];
  const inside = fenceHolds(tree.x, tree.z);
  // (a hex colour: the crown takes its tones from it)
  crown(c, tree.crown, 1 / s, mulberry(6113 + index * 7919), inside ? PROP_LOOK.leaf : PROP_LOOK.woodLeaf,
    !inside && !formedWood);
}

/** The picture kept of tree `index`'s crown at `density` px a metre. */
function treeStamp(index: number, s: number, density: number): HTMLCanvasElement {
  const tree = villageTrees[index];
  return looseStamp(tree, density, tree.crown * TREE_REACH + TREE_SPILL / density,
    (own) => paintTree(own, index, s, false));
}

/** Whether (x, z) lies inside the palisade (an even-odd count across its outline). */
function fenceHolds(x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = fence.length - 1; i < fence.length; j = i++) {
    const [xi, zi] = fence[i];
    const [xj, zj] = fence[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Each house walked into, a little house on its roof, upright on the screen however the minimap is turned (they're
 *  drawn each time, not in the plan: turned with it, each stood at the camera's angle, from play "lets always orient
 *  icons north"). */
function drawHouses(c: CanvasRenderingContext2D, s: number, zoom: number): void {
  const turned = c.getTransform();
  const scale = Math.hypot(turned.a, turned.b) / zoom;
  // (a room within another's is drawn as that one's house)
  for (const id of ROOM_IDS.filter((room) => !HOUSES[room].within)) {
    // (a room under no cottage, the stone chamber, has no house to mark)
    if (HOUSES[id].cottage === undefined) continue;
    const cottage = COTTAGES[HOUSES[id].cottage];
    const at = turned.transformPoint({ x: cottage.x * s, y: cottage.z * s });
    c.setTransform(scale, 0, 0, scale, at.x, at.y);
    paintHouseMark(c, HOUSE_MARK);
  }
  c.setTransform(turned);
}

/** A little house round the origin, `size` px across: a gable on a block, a dark door in it. */
export function paintHouseMark(c: CanvasRenderingContext2D, size: number): void {
  const fill = USED;
  const h = size / 2, cx = 0, cy = 0;
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(cx - h, cy);
  c.lineTo(cx, cy - h);
  c.lineTo(cx + h, cy);
  c.lineTo(cx + h * 0.75, cy);
  c.lineTo(cx + h * 0.75, cy + h);
  c.lineTo(cx - h * 0.75, cy + h);
  c.lineTo(cx - h * 0.75, cy);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(40,28,16,.85)';
  c.fillRect(cx - h * 0.2, cy + h * 0.3, h * 0.4, h * 0.7);
}

/** `kept` drawn again by `draw` on a canvas `px` across where it was drawn for another `key`: its canvas. */
function keptAs(kept: Kept, key: string, px: number, draw: (own: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  if (kept.key !== key || !kept.canvas) {
    kept.key = key;
    kept.canvas = canvasOf(px, px);
    draw(readCtx2d(kept.canvas));
  }
  return kept.canvas;
}

/** `day` and `night` drawn on `c` at (x, z) px, `side` px across, the night's laid over the day's at `night`'s share
 *  (each made by its own function only where it's shown). */
function laidByHour(c: CanvasRenderingContext2D, night: number, day: () => HTMLCanvasElement,
  dark: () => HTMLCanvasElement, x: number, z: number, side: number): void {
  if (night < 1) c.drawImage(day(), x, z, side, side);
  if (night <= 0) return;
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * night;
  c.drawImage(dark(), x, z, side, side);
  c.globalAlpha = alpha;
}

/** The close-up round `middle` (m) drawn on `c` in the plan's place: the plan `width` px across at `s` px a metre,
 *  `zoom` times closer than the whole, `wanted` px across were it drawn whole, `night`'s share of it by night. */
function drawClose(c: CanvasRenderingContext2D, width: number, s: number, zoom: number, middle: Middle,
  wanted: number, night: number): void {
  const view = width / (s * zoom);
  const step = view * CLOSE.step;
  const x = Math.round(middle.x / step) * step;
  const z = Math.round(middle.z / step) * step;
  const side = view * CLOSE.views;
  const px = Math.min(CLOSE.most, stepped((wanted * s * side) / width));
  const key = `${x}|${z}|${side}|${px}|${villageTrees.length}|${lampsKey()}`;
  const drawnAs = (kept: Kept, dark: boolean) => (): HTMLCanvasElement =>
    keptAs(kept, dark ? `${key}|night` : key, px, (own) => {
      const k = px / (side * s);
      own.scale(k, k);
      own.translate((side / 2 - x) * s, (side / 2 - z) * s);
      drawVillage(own, { s, detail: px / side >= DETAIL_FROM, near: { x, z, r: side * 0.75 }, night: dark },
        closes.day.key === key ? closes.day.canvas : null);
    });
  const at = (x - side / 2) * s;
  laidByHour(c, night, drawnAs(closes.day, false), drawnAs(closes.night, true), at, (z - side / 2) * s, side * s);
}

/** Whether the whole village's plan is drawn with its detail at `px` across, `width` units wide. */
const planDetailed = (width: number, px: number): boolean => (px * villageMinimapScale(width)) / width >= DETAIL_FROM;

/** The whole village's plan by night (`dark`) or by day for a minimap `width` units wide wanting it `px` across: the
 *  one kept as detailed where it's of this village and up to twice as large, else drawn at `px`. */
function planFor(width: number, px: number, dark: boolean): HTMLCanvasElement {
  const detail = planDetailed(width, px);
  const pair = plans[detail ? 'detailed' : 'small'];
  const kept = pair[dark ? 'night' : 'day'];
  const { canvas } = kept;
  const place = `${villageTrees.length}|${lampsKey()}|${width}|`;
  if (canvas && kept.key.startsWith(place) && canvas.width >= px && canvas.width <= px * PLAN_LARGER
    && !MINIMAP_STAMPS.off) return canvas;
  // Detailed plans always have `px >= 810` (`DETAIL_FROM`), so `MOST_PX` (1536) is within `PLAN_LARGER` (2x)
  // and satisfies both the first panel paint (`warmPanelsBoot`) and `readyVillagePlan` in one draw instead of two.
  const builtPx = detail && !MINIMAP_STAMPS.off && MOST_PX <= px * PLAN_LARGER ? Math.max(px, MOST_PX) : px;
  const key = `${place}${builtPx}`;
  return keptAs(kept, key, builtPx, (own) => {
    own.scale(builtPx / width, builtPx / width);
    own.translate(width / 2, width / 2);
    const s = villageMinimapScale(width);
    drawVillage(own, { s, detail, near: null, night: dark }, pair.day.key === key ? pair.day.canvas : null);
  });
}

/** Draws the whole village's plans at their largest for the hour it is, under the loading bar: every step of the zoom
 *  that shows the plan then lays this one, where each drew the village again (a frame of up to 137 ms). */
export function readyVillagePlan(width: number): void {
  for (const _ of readyVillagePlanSteps(width)) { /* synchronous */ }
}

/** Yielding version of `readyVillagePlan` so boot doesn't stall 300+ ms in one task. */
export function* readyVillagePlanSteps(width: number): Generator<void, void, undefined> {
  const s = villageMinimapScale(width);
  for (const density of TREE_STAMPS) {
    for (let index = 0; index < villageTrees.length; index++) {
      treeStamp(index, s, density);
      if ((index & 31) === 31) yield;
    }
    yield;
  }
  const night = minimapNight();
  for (const px of [PLAN_SMALL, MOST_PX]) {
    if (night < 1) { planFor(width, px, false); yield; }
    if (night > 0) { planFor(width, px, true); yield; }
  }
}

/** Where a close-up is drawn round (m). */
interface Middle { x: number; z: number }

/** The village drawn on a minimap `width` px across, turned as the caller has turned `c` round its middle, `zoom`
 *  times closer than the whole of it (its marks their own size), round `middle` (m). */
export function drawVillageOnMinimap(c: CanvasRenderingContext2D, width: number, zoom = 1,
  middle: Middle = { x: 0, z: 0 }, night = minimapNight(), marks = true): void {
  const s = villageMinimapScale(width);
  const wanted = sharpWanted(c, width);
  if (atMostPixels(wanted)) {
    drawClose(c, width, s, zoom, middle, wanted, night);
  } else {
    const px = sharpPixels(c, width);
    laidByHour(c, night, () => planFor(width, px, false), () => planFor(width, px, true),
      -width / 2, -width / 2, width);
  }
  drawDots(c, s, zoom, marks);
  if (marks) drawHouses(c, s, zoom);
}
