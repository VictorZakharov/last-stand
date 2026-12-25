// The run's minimap's battleground, painted as a place rather than outlines (ui/minimapGpu.ts turns it with the camera):
// its floor in its biome's look (the crypt's flagstones, the Thornwood's moss), what stands on it as it looks from above
// (minimapProps.ts: a broken prop leaves the list, a rolled column moves), the dais and its rune, the wall as a rampart
// (the crypt's buttressed octagon, the thicket's ring of bushes) and the gates glowing in their colours. The floor is
// painted once a biome and size, the rest once a change to the props (`state.rev`), each into a canvas of its own: the
// backdrop, repainted up to 30 times a second while the camera turns, only draws the last one turned.
import { G } from '../state';
import { BIOMES, type BiomeId } from '../data/biomes';
import type { Obstacle } from '../types';
import { state as props } from '../world/destructible';
import { canvasOf, readCtx2d } from '../core/textures';
import { mulberry } from '../util';
import { drawProps, ragged, tone } from './minimapProps';

/** a cached canvas painted at this many pixels a pixel of the screen it's drawn on, as it's turned */
const SHARP = 1.5;
/** the most pixels across a cached canvas is painted at (9 MB), and the steps its size is taken in (a size a little
 *  off the warm-up's guess paints nothing again) */
const MOST_PX = 1536;
const PX_STEP = 256;
/** the wall's distance from the middle (m): the crypt's octagon to its corners, the thicket's ring */
const WALL_R = { octagon: 30, circle: 29 } as const;
/** the dais's half side (m) and its rune's radius */
const DAIS_HALF = 5.9;
const RUNE_R = 3.2;
/** the dais's stone, the same on every battleground */
const DAIS = '#77726a';
/** gold: the rune and the gates' rims */
const GOLD = 'rgba(232,192,112,.6)';
/** how far out a gate stands past its portal's place (the old minimap's dots) */
const GATE_OUT = 1.08;

/** The canvases painted: the floor, and the floor with all on it, each with the key it was painted for. */
const floor = { key: '', canvas: null as HTMLCanvasElement | null };
const arena = { key: '', canvas: null as HTMLCanvasElement | null };

/** A canvas `px` pixels across, its context in the minimap's own px (`width` of them across), its middle the origin.
 *  Kept on the CPU (`readCtx2d`) as it is drawn onto `AtlasRows`'s CPU canvas: a GPU-backed source forced a synchronous
 *  GPU-process readback stall (`167-363 ms`) on WebGL2 when entering a fight. */
function blank(px: number, width: number): CanvasRenderingContext2D {
  const c = readCtx2d(canvasOf(px, px));
  c.scale(px / width, px / width);
  c.translate(width / 2, width / 2);
  return c;
}

/** The wall's outline as a path, `s` px a metre, `out` m past it. */
function wallPath(c: CanvasRenderingContext2D, shape: 'octagon' | 'circle', s: number, out = 0): void {
  c.beginPath();
  if (shape === 'circle') {
    c.arc(0, 0, (WALL_R.circle + out) * s, 0, Math.PI * 2);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (WALL_R.octagon + out) * s;
    if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
}

/** The crypt's floor: rows of flagstones of their own lengths, each a shade of its own, grout between. */
function flagstones(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(7311);
  const reach = 33;
  const row = 2.3;
  const grout = 0.14;
  c.fillStyle = tone(colour, 0.55);
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  for (let z = -reach; z < reach; z += row) {
    for (let x = -reach - rng() * 2; x < reach;) {
      const long = 1.6 + rng() * 1.9;
      c.fillStyle = tone(colour, 0.82 + rng() * 0.32);
      c.fillRect((x + grout) * s, (z + grout) * s, (long - grout * 2) * s, (row - grout * 2) * s);
      x += long;
    }
  }
}

/** The Thornwood's floor: moss in patches of greens and bare earth, a lighter clearing round the dais. */
function moss(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(5203);
  const reach = 33;
  c.fillStyle = colour;
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  const clearing = c.createRadialGradient(0, 0, 0, 0, 0, 14 * s);
  clearing.addColorStop(0, 'rgba(128,110,72,.35)');
  clearing.addColorStop(1, 'rgba(128,110,72,0)');
  c.fillStyle = clearing;
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  // (ragged patches of moss and bare earth, each long one way, then a fine speckle and fallen leaves over them: round
  // blobs read as spots, not ground)
  const patches = [tone(colour, 0.72), tone(colour, 1.28), '#55652f', '#3d3424', '#2a3a20'];
  for (let i = 0; i < 260; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * reach;
    c.globalAlpha = 0.22 + rng() * 0.3;
    c.fillStyle = patches[Math.floor(rng() * patches.length)];
    c.save();
    c.translate(Math.cos(a) * d * s, Math.sin(a) * d * s);
    c.rotate(rng() * Math.PI);
    c.scale(1, 0.45 + rng() * 0.4);
    c.beginPath();
    ragged(c, (1 + rng() * 2.6) * s, 9, rng);
    c.fill();
    c.restore();
  }
  for (let i = 0; i < 2600; i++) {
    const x = (rng() * 2 - 1) * reach;
    const z = (rng() * 2 - 1) * reach;
    c.globalAlpha = 0.18 + rng() * 0.3;
    c.fillStyle = rng() < 0.5 ? tone(colour, 1.45) : tone(colour, 0.6);
    c.fillRect(x * s, z * s, 0.35 * s, 0.35 * s);
  }
  const litter = ['#7a5a2a', '#8a6a30', '#5d4424'];
  for (let i = 0; i < 380; i++) {
    c.globalAlpha = 0.5 + rng() * 0.3;
    c.fillStyle = litter[Math.floor(rng() * litter.length)];
    c.save();
    c.translate((rng() * 2 - 1) * reach * s, (rng() * 2 - 1) * reach * s);
    c.rotate(rng() * Math.PI);
    c.fillRect(-0.3 * s, -0.12 * s, 0.6 * s, 0.24 * s);
    c.restore();
  }
  c.globalAlpha = 1;
}

/** The Sunscour's floor: sand in long drifts lying one way, the wind's ripples across them in broken lines. */
function sand(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(6151);
  const reach = 33;
  c.fillStyle = colour;
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  for (let i = 0; i < 90; i++) {
    c.save();
    c.translate((rng() * 2 - 1) * reach * s, (rng() * 2 - 1) * reach * s);
    c.rotate(0.35 + (rng() - 0.5) * 0.3);
    c.scale(1, 0.3 + rng() * 0.2);
    c.globalAlpha = 0.14 + rng() * 0.18;
    c.fillStyle = tone(colour, rng() < 0.5 ? 0.8 : 1.22);
    c.beginPath();
    ragged(c, (2.5 + rng() * 4) * s, 10, rng);
    c.fill();
    c.restore();
  }
  c.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x = (rng() * 2 - 1) * reach, z = (rng() * 2 - 1) * reach, long = 1 + rng() * 2.2, bow = 0.25 + rng() * 0.3;
    c.globalAlpha = 0.16 + rng() * 0.2;
    c.strokeStyle = tone(colour, rng() < 0.6 ? 0.72 : 1.3);
    c.lineWidth = 0.16 * s;
    c.beginPath();
    c.moveTo((x - long) * s, (z - long * 0.35) * s);
    c.quadraticCurveTo(x * s, (z + bow) * s, (x + long) * s, (z + long * 0.35) * s);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** The floor of `biome`, `px` pixels across: outside the wall a darker ground, inside it the floor's own, darkening
 *  towards the wall. */
function paintFloor(biome: BiomeId, px: number, width: number, s: number): HTMLCanvasElement {
  const look = BIOMES[biome].minimap;
  const c = blank(px, width);
  c.fillStyle = tone(look.floor, 0.4);
  c.fillRect(-width / 2, -width / 2, width, width);
  c.save();
  wallPath(c, look.wall, s);
  c.clip();
  if (look.ground === 'flagstones') flagstones(c, look.floor, s);
  else if (look.ground === 'sand') sand(c, look.floor, s);
  else moss(c, look.floor, s);
  const r = WALL_R[look.wall] * s;
  const edge = c.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = edge;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
  return c.canvas;
}

/** The dais: a stone square, a border set in from its edge, a faint gold rune in its middle. */
function dais(c: CanvasRenderingContext2D, s: number): void {
  const half = DAIS_HALF * s;
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.fillRect(-half - 1, -half - 1, half * 2 + 2, half * 2 + 2);
  c.fillStyle = DAIS;
  c.fillRect(-half, -half, half * 2, half * 2);
  c.strokeStyle = tone(DAIS, 1.3);
  c.lineWidth = 0.8;
  c.strokeRect(-half + s, -half + s, half * 2 - 2 * s, half * 2 - 2 * s);
  c.strokeStyle = GOLD;
  c.lineWidth = 1;
  for (const r of [RUNE_R, RUNE_R * 0.66]) {
    c.beginPath();
    c.arc(0, 0, r * s, 0, Math.PI * 2);
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.moveTo(Math.cos(a) * RUNE_R * 0.66 * s, Math.sin(a) * RUNE_R * 0.66 * s);
    c.lineTo(Math.cos(a) * RUNE_R * s, Math.sin(a) * RUNE_R * s);
  }
  c.stroke();
}

/** The crypt's wall: a rampart along the octagon, a buttress at each corner. */
function rampart(c: CanvasRenderingContext2D, colour: string, s: number): void {
  c.lineJoin = 'miter';
  wallPath(c, 'octagon', s, 0.6);
  c.strokeStyle = 'rgba(0,0,0,.8)';
  c.lineWidth = 2.4 * s;
  c.stroke();
  c.strokeStyle = colour;
  c.lineWidth = 1.5 * s;
  c.stroke();
  wallPath(c, 'octagon', s, -0.1);
  c.strokeStyle = tone(colour, 1.35);
  c.lineWidth = 0.6;
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (WALL_R.octagon + 0.6) * s;
    c.save();
    c.translate(Math.cos(a) * r, Math.sin(a) * r);
    c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,.8)';
    c.fillRect(-1.6 * s, -1.6 * s, 3.2 * s, 3.2 * s);
    c.fillStyle = tone(colour, 0.9);
    c.fillRect(-1.3 * s, -1.3 * s, 2.6 * s, 2.6 * s);
    c.restore();
  }
}

/** The Thornwood's wall: a ring of bushes, dark round their edges. */
function thicket(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(9157);
  const bushes = Array.from({ length: 84 }, (_, i) => {
    const a = (i / 84) * Math.PI * 2 + rng() * 0.05;
    const d = WALL_R.circle + 0.6 + rng() * 2.6;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.3 + rng() * 1.3, k: 0.8 + rng() * 0.5 };
  });
  c.fillStyle = 'rgba(4,8,2,.85)';
  c.beginPath();
  for (const b of bushes) {
    c.moveTo((b.x + b.r) * s + 0.8, b.z * s);
    c.arc(b.x * s, b.z * s, b.r * s + 0.8, 0, Math.PI * 2);
  }
  c.fill();
  for (const b of bushes) {
    c.fillStyle = tone(colour, b.k);
    c.beginPath();
    c.arc(b.x * s, b.z * s, b.r * s, 0, Math.PI * 2);
    c.fill();
  }
}

/** The Sunscour's wall: a ring of sandstone blocks, each lit from the top left. */
function cliffs(c: CanvasRenderingContext2D, colour: string, s: number): void {
  const rng = mulberry(4447);
  for (const [n, out, size] of [[58, 2.9, 2.1], [66, 1.1, 1.5]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + rng() * 0.5) / n) * Math.PI * 2, d = WALL_R.circle + out + rng() * 0.8;
      const r = size * (0.8 + rng() * 0.45), k = 0.85 + rng() * 0.35;
      c.save();
      c.translate(Math.cos(a) * d * s, Math.sin(a) * d * s);
      for (const [shift, shade] of [[0, 0.35], [-0.12, 0.8], [-0.26, 1.15]]) {
        c.fillStyle = tone(colour, k * shade);
        c.beginPath();
        for (let j = 0; j < 7; j++) {
          const b = (j / 7) * Math.PI * 2 + i, reach = r * (1 + shift * 1.3) * (0.85 + 0.15 * Math.sin(j * 5 + i * 3));
          c.lineTo((Math.cos(b) * reach + shift) * s, (Math.sin(b) * reach + shift) * s);
        }
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }
}

/** the gate's dark mouth's radius (px of the minimap's 200) */
export const GATE_MOUTH = 4.6;

/** A gate: its portal's colour glowing round it, a dark mouth ringed in the colour, a bright core (the village's
 *  portals' too, `villageMinimap.ts`). */
export function gateMark(c: CanvasRenderingContext2D, x: number, z: number, colour: string): void {
  const glow = c.createRadialGradient(x, z, 0, x, z, 11);
  glow.addColorStop(0, tone(colour, 1, 0.55));
  glow.addColorStop(1, tone(colour, 1, 0));
  c.fillStyle = glow;
  c.fillRect(x - 11, z - 11, 22, 22);
  c.fillStyle = 'rgba(6,4,10,.9)';
  c.beginPath();
  c.arc(x, z, GATE_MOUTH, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = colour;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x, z, 3.6, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = tone(colour, 1.6);
  c.beginPath();
  c.arc(x, z, 1.5, 0, Math.PI * 2);
  c.fill();
}

/** The fight's battleground on a minimap `width` px across, painted at `px` pixels across, `s` px a metre: the floor
 *  (kept), what stands on it, the dais, the wall and the gates. */
function paintArena(biome: BiomeId, px: number, width: number, s: number, obstacles: readonly Obstacle[] = G.arena.obstacles): HTMLCanvasElement {
  const floorKey = `${biome}|${px}`;
  if (floor.key !== floorKey || !floor.canvas) {
    floor.canvas = paintFloor(biome, px, width, s);
    floor.key = floorKey;
  }
  const look = BIOMES[biome].minimap;
  const c = blank(px, width);
  c.drawImage(floor.canvas, -width / 2, -width / 2, width, width);
  dais(c, s);
  drawProps(c, obstacles, s);
  if (look.ground === 'sand') cliffs(c, look.rampart, s);
  else if (look.wall === 'circle') thicket(c, look.rampart, s);
  else rampart(c, look.rampart, s);
  return c.canvas;
}

/** The gates drawn on `c` over the battleground, `s` px a metre, each its own size however much closer than the
 *  whole arena `zoom` draws it (in the kept picture, zoomed in they grew with it). */
function drawGates(c: CanvasRenderingContext2D, s: number, zoom: number): void {
  const colour = BIOMES[G.arena.biome].minimap.portal;
  for (const portal of G.arena.portals) {
    c.save();
    c.translate(portal.pos.x * s * GATE_OUT, portal.pos.z * s * GATE_OUT);
    c.scale(1 / zoom, 1 / zoom);
    gateMark(c, 0, 0, colour);
    c.restore();
  }
}

/** How many pixels across a cache `width` units wide is painted at, to stay sharp drawn on `c` as it stands: the
 *  screen's pixels a unit there (its transform's scale) times `SHARP`, rounded up to a `PX_STEP`, at most `MOST_PX`.
 *  Painted at twice the minimap's units whatever the screen, a screen at twice the pixels stretched it 1.3 times
 *  and turned it, and the props blurred. */
export function sharpPixels(c: CanvasRenderingContext2D, width: number): number {
  return Math.min(MOST_PX, stepped(sharpWanted(c, width)));
}

/** How many pixels across a cache `width` units wide would be painted at on `c` as it stands, uncapped. */
export function sharpWanted(c: CanvasRenderingContext2D, width: number): number {
  const turned = c.getTransform();
  return width * Math.hypot(turned.a, turned.b) * SHARP;
}

/** `px` rounded up to a `PX_STEP`, one at least. */
export const stepped = (px: number): number => Math.max(PX_STEP, Math.ceil(px / PX_STEP) * PX_STEP);

/** Whether a cache `px` across is as large as one is painted (`MOST_PX`). */
export const atMostPixels = (px: number): boolean => px > MOST_PX;

/** Pre-paints biome `biome`'s floor canvas at `px` pixels across (under the biome's loading bar, `ui/hud.ts`
 *  `readyBiomeMinimap`) so the first frame of a run doesn't rasterize hundreds of stones or thousands of moss strokes. */
export function readyBiomeFloor(biome: BiomeId, px: number, width: number, s: number): void {
  const floorKey = `${biome}|${px}`;
  if (floor.key === floorKey && floor.canvas) return;
  floor.canvas = paintFloor(biome, px, width, s);
  floor.key = floorKey;
}

/** Pre-paints biome `biome`'s combined arena canvas at `px` pixels across for the current `props.rev` so the first
 *  frame of a run hits `arena.canvas` directly without a 1536 px `drawImage` + props rasterization. */
export function readyBiomeArena(biome: BiomeId, px: number, width: number, s: number, obstacles: readonly Obstacle[]): void {
  const key = `${biome}|${px}|${props.rev}`;
  if (arena.key === key && arena.canvas) return;
  arena.canvas = paintArena(biome, px, width, s, obstacles);
  arena.key = key;
}

/** The fight's battleground drawn on `c`, its middle at the origin and turned as the caller has turned it, on a minimap
 *  `width` px across, `s` px a metre, `zoom` times closer than the whole of it (its gates their own size): painted
 *  again only for another biome or size, or a change to the props. */
export function drawArenaOnMinimap(c: CanvasRenderingContext2D, width: number, s: number, zoom = 1): void {
  const biome = G.arena.biome;
  const px = sharpPixels(c, width);
  const key = `${biome}|${px}|${props.rev}`;
  if (arena.key !== key || !arena.canvas) {
    arena.canvas = paintArena(biome, px, width, s);
    arena.key = key;
  }
  c.drawImage(arena.canvas, -width / 2, -width / 2, width, width);
  drawGates(c, s, zoom);
}
