// A meadow's dense grass (after threejs-nanites' grass, its WebGL path): blades drawn round where the camera looks, in
// rings over grids of world cells that follow it (snapped to whole cells, so a blade stays where it is as the
// view moves). The second ring draws the first's very blades in fewer segments, so nothing shows where they meet; past
// it a ring's cells are twice the size of the one inside it and its blades wider, and they hand over across the outer
// part of the inner ring by chance (`HAND_OVER`), so the ground stays as covered. Each cell's blade comes from a hash of the
// cell: where it roots, how tall, which way it leans and bends; the keep test runs in the vertex shader (a dropped
// blade is drawn as nothing at its root), against the ring's band and the meadow's mask (`MeadowMask`: where grass
// grows, painted at build: none on a lane, round a house or under a tree). Each ring's grid is split into tiles, and
// only the tiles in view and in its band are drawn (on the CPU, as the mesh is about to be drawn by a camera). Blades
// gather in tufts and patches, bend along an arc, turn a little to the camera seen edge on and sway in the wind.
// Nothing here changes a program as the camera moves: the tiles, the grids' origins and the count are uniforms.
import { RUST } from '../engine';
import { rustLook } from '../engine/custom';
import { bladeLook, swardLook } from '../engine/looks/meadow';
import type { LanternPools } from '../engine/looks/lanternPools';
import { ONE_GRASS, oneBand } from './meadowOne';
import { MeadowWalls, type GrassOccluder } from './meadowWalls';
import {
  Box3, Camera, DoubleSide, floats, Frustum,
  InstancedGeometry, LitMaterial, Mat4, Mesh, Node, Texture, Vec2, Vec3, Vec4,
} from '../engine/api/index.ts';
import { MeadowMask } from './meadowMask';
export { MeadowMask, type PrebuiltMask } from './meadowMask';
import { asGrass, type Updater } from './props';
import { hiddenByDoorway } from './doorways';
import { registerCull } from './culls';
import { wholeView } from '../core/wholeView';
import { sceneSize } from '../core/renderer';
import { G } from '../state';
import { BLADE_ROOM } from './meadowSolids';

/** The rings: each cell's size (m), how far out it's drawn (m) and the segments along each blade. */
const RINGS = [
  { cell: 0.075, radius: 9, segs: 4 },
  // (the same blades: the grass's first thinning, at 7 to 9 m, came and went in the middle of the view, "grass needs
  // fixing")
  { cell: 0.075, radius: 20, segs: 2 },
  { cell: 0.15, radius: 36, segs: 2 },
  { cell: 0.3, radius: 58, segs: 2 },
  { cell: 0.6, radius: 85, segs: 1 },
];
/** The one ring drawn from above, over all the view: there every blade is about as far from the camera, and rings round
 *  the middle of the view put their hand-overs in the frame, circles of blades coming and going as he walked (from play,
 *  "in top down, grass is visibly redrawing as I'm moving around"). Its blades stay where they are as it follows. */
const ABOVE_RING = { cell: 0.15, radius: 70, segs: 2 };
/** The ring from above with the camera near the ground, on the levels that don't spread the grass: the first ring's own
 *  blades, whole, out to `radius` m, while the camera stands under `under` m (the lobby's zoom is 9 m up, a run's 26).
 *  As many cells a side as the far one's, so its tiles are the same. From play, on High at the lobby's zoom: "top down
 *  doesn't even look like grass", "this is high, looks terrible": a sheet two blades wide cut into four strands, all
 *  leaning one way from one root, read as a fern's frond. */
const ABOVE_NEAR = { cell: RINGS[0].cell, radius: ABOVE_RING.radius * (RINGS[0].cell / ABOVE_RING.cell), under: 30 };
/** the thin blades of a tuft, on High: one card an instance, two triangles, its blades cut from it as it's shaded,
 *  each fanning out from the crown, bending its own way, its own height (after solstice's grass, MIT: tufts of thin
 *  blades folded along the midrib; from play, of ours on High, "looks terrible", and of its meadow, "this is really
 *  good"). As geometry, three blades a tuft, High's frame over the shoulder was 3.6M triangles ("that's broken",
 *  "we need below 1M tris on high"); cut as parallel strands of one sheet, hairs combed one way. */
const TUFT = 14;
/** how far apart the tufts' cards stand against the blades' cells, each as many tufts wide: at a card a cell, the
 *  cards lay many deep over every pixel, each pixel of each cut as it's shaded, and High's scene pass took 8.2 ms of a
 *  4070 Ti's frame over the shoulder where main's took 5.4, with two thirds of main's triangles */
const TUFT_SPREAD = 2;

/** the tallest a blade stands over the ground (m), for a tile's box */
const BLADES_TOP = 1.3;
/** how far from its cell a blade's root may stand (m): pulled to its tuft's middle through the warp. A tile is tried
 *  against the ring's band and the view with that to spare: tried by its cells alone, tiles half a metre wide at a
 *  band's edge were left out with blades of theirs inside it, a strip of thin grass round the view that moved with it
 *  (`lab village --only grassRingsGentle`: 13.2% of a band's light in a stride, at most 10%) */
const ROOT_STRAYS = 1;
/** the segments along each of its blades when they're spread (`setGrassSpread`): from above every blade is about as far
 *  off, seen from over it, and its bend hardly shows */
const ABOVE_SPREAD_SEGS = 1;
/** tiles a side over each ring's grid: many and small. At 8 a side the far rings' tiles were 9 to 21 m wide, and every
 *  blade of a tile that touched the view or the ring's band was sent to be dropped in the vertex shader (from play,
 *  1.5M triangles facing a cottage's wall; with tufts 3.6M: "that's broken"). */
// (the Rust engine reads them from its frame's rows, any number: `RustLook.list`)
const TILES = 32;
/** the tiles a side of the blocks they're first tried by (a block out of the view or the ring skips its tiles) */
const TILE_BLOCK = 4;
/** how wide a blade is at its root, in its ring's cells, in the first ring; each ring out its blades wider again by its
 *  cells' size against the first's, so every ring covers as much of the ground: a ring of cells twice as wide has a
 *  quarter of the blades, and with blades only twice as wide it covered half the ground, the first ring a denser disc
 *  following the view (from play, "there is like a circle of different grass that moves when I move") */
const WIDTH_IN_CELLS = 0.7;
/** how much shorter than its blade a strand may be cut (a share of its height) */
const STRAND_CUT = 0.35;
/** how much of a ring its blades hand over to the next ring's across (a share of its radius), and how much of the
 *  band's rise a blade takes to grow or shrink: over a fifth of the ring a line of blades came and went round the view
 *  as he walked (from play, "the circle of grass that keeps expanding/redrawing as I move"); a blade grown more slowly
 *  stood at half its height through the band, thinner than the grass either side */
const HAND_OVER = 0.4;
const BLADE_GROWS = 0.15;
/** the width of an edge between rings of the same cells (m) */
const AT_ONCE = 0.001;
/** how far up the band's rise the last of a sheet's strands starts to rise */
const STRANDS_RISE = 0.55;
/** the hand-over as it was, for a harness (`meadowHandOver`) */
const SHARP_HAND_OVER = 0.2;
/** how far before it the camera's sight is followed onto the ground for the rings' middle (m, at most), and the least
 *  steepness of the sight it's followed by (the sine of its pitch down): followed onto the ground as far as it went,
 *  a sight near level moved it from 2 m to 24 m and back as the head bobbed through the eyes, the dense ring with it,
 *  from play "grass a near circle that keeps updating in front of me" */
const FOCUS_MOST = 24;
const FOCUS_STEEP = 0.35;
/** the grid of where any grass grows, read from the mask once: its cells (m), and how far round each it reaches (m) */
const GRASS_GRID = { cell: 0.5, margin: 1.6 };

/** The mask's uniforms in a shader that reads it (the grass, the ground under it). */
export interface MaskUniforms {
  uMeadow: { value: Texture };
  uMeadowHalf: { value: number };
}

/** `blades` blades an instance, a tuft's: (t along it 0..1, side -1..1, which blade) at each point, each a strip as
 *  indexed triangles. */
function bladeGeometry(segs: number, blades = 1): InstancedGeometry {
  const geo = new InstancedGeometry();
  const bv: number[] = [], index: number[] = [];
  for (let blade = 0; blade < blades; blade++) {
    const first = bv.length / 3;
    for (let s = 0; s < segs; s++) bv.push(s / segs, -1, blade, s / segs, 1, blade);
    bv.push(1, 0, blade);
    for (let s = 0; s < segs; s++) {
      const a = first + s * 2;
      index.push(a, a + 1, a + 2);
      if (s < segs - 1) index.push(a + 1, a + 3, a + 2);
    }
  }
  geo.setAttribute('bv', floats(bv, 3));
  // (three draws as many points as `position` has)
  geo.setAttribute('position', floats(new Float32Array(bv.length), 3));
  geo.setIndex(index);
  // (set as each ring is drawn: none until then)
  geo.instanceCount = 0;
  return geo;
}

/** A tuft's card: a quad from the root (t 0) to the top (t 1), two triangles; its blades are cut from it as it's
 *  shaded. */
function cardGeometry(): InstancedGeometry {
  const geo = new InstancedGeometry();
  // (three columns: the card is bent along its middle, a V from above, so a tuft has some depth and isn't a flat fan)
  const bv = [0, -1, 0, 0, 0, 0, 0, 1, 0, 1, -1, 0, 1, 0, 0, 1, 1, 0];
  geo.setAttribute('bv', floats(bv, 3));
  geo.setAttribute('position', floats(new Float32Array(bv.length), 3));
  geo.setIndex([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]);
  geo.instanceCount = 0;
  return geo;
}

/** A ring's uniforms, set as it's drawn. */
interface RingUniforms extends MaskUniforms {
  /** the lowest solid over each cell of the meadow (meadowSolids.ts) */
  uSolid: { value: Texture };
  /** the least room a blade needs under a solid (m: `BLADE_ROOM`, every ring's the same; a harness's canary lowers it) */
  uRoom: { value: number };
  uOrigin: { value: Vec2 };
  uCell: { value: number };
  uWider: { value: number };
  uCombed: { value: number };
  uS: { value: number };
  /** the first cell of each tile drawn, two floats from the grid's origin */
  tiles: Float32Array;
  uFocus: { value: Vec2 };
  uEye: { value: Vec2 };
  uBand: { value: Vec4 };
  uByStrand: { value: number };
  /** a sheet's strands times as many as its width says (a cut ring's at a spread: each strand as wide as High's) */
  uStrandsBy: { value: number };
  /** the thin blades each blade is drawn as, fanning from its root (1: the blade whole) */
  uTuft: { value: number };
  uTime: { value: number };
}

/** Ring `k`'s band: from the ring inside to its own radius, across `share` of each edge between rings of other cells,
 *  and at once between rings of the same cells, whose blades are the same. */
function bandOf(band: Vec4, k: number, share: number): void {
  const ring = RINGS[k], inside = RINGS[k - 1], outside = RINGS[k + 1];
  const from = !inside ? -2 : inside.cell === ring.cell ? inside.radius - AT_ONCE : inside.radius * (1 - share);
  band.set(from, inside ? inside.radius : -1, outside?.cell === ring.cell ? ring.radius - AT_ONCE : ring.radius * (1 - share), ring.radius);
}

/** every ring's uniforms, as built, and how far a harness has moved their middle off where the view puts it (m) */
const rings: RingUniforms[] = [];
/** every ring's meshes, and the geometries of the one from above (a second of fewer segments, when spread) */
const ringMeshes: Mesh[] = [];
const aboveGeometries: Partial<Record<'full' | 'spread' | 'tufts', InstancedGeometry>> = {};
/** how far apart the blades stand against the rings' own cells, each as many times wider (a quality's `grassSpread`) */
let spread = 1;

type Ring = { cell: number; radius: number; segs: number };

/** How far apart a ring's blades stand at the spread, the one from above too, its sheets cut into as many more
 *  strands (`strandsBy`) and its blades of one segment. (By the square root alone from above, Low's grass there was
 *  still 6.8 ms of an S25 Edge's 33 ms frame, and from play, "ok but I want 60 fps": Low may look plainer than High.) */
const spreadOf = (_ring: Ring): number => spread * (tuftOf() > 1 ? TUFT_SPREAD : 1);

/** The thin blades a blade is drawn as at the spread: a tuft's where the grass isn't spread, else the blade whole. */
// (the Rust engine's, in every ring: `engine/looks/meadow.ts`)
const tuftOf = (): number => (tufts && spread === 1 ? TUFT : 1);

/** whether the level draws the grass as tufts (a quality's `grassTufts`) */
let tufts = true;

/** The first rings' blades (and the ring's from above, near the ground) drawn as tufts of `TUFT` blades or whole, as
 *  they were: three times their vertices (over the shoulder on High, 2.1M triangles a frame to 3.6M, 1.6 ms more of
 *  a desktop's GPU). Counts, uniforms and a geometry: a level switches it live. */
export function setGrassTufts(on: boolean): void {
  tufts = on;
  setGrassSpread(spread);
}

/** A ring's cells a side a tile, at the spread: its square across in whole tiles (each as wide in metres at any
 *  spread: grown with the cells, the tiles listed past the view's edge shaded 67% of High's vertices from above). */
function cellsATile(ring: Ring): number {
  return Math.ceil((Math.ceil((ring.radius * 2) / (ring.cell * spreadOf(ring))) + 1) / TILES);
}

/** A ring's strands a sheet against its width's, at the spread: a cut ring's sheets, as many times wider, cut into as
 *  many more (left as many, each strand was twice as wide, and from above a sheet's dark root a comb: `grassOnLow`'s
 *  pictures); the first rings' blades are never cut, and stay whole. */
function strandsBy(ring: Ring): number {
  return ring.cell > RINGS[0].cell || tuftOf() > 1 ? spreadOf(ring) ** 2 : 1;
}

/** The blades `by` times as far apart, each as many times wider, so they cover the ground as before with a square of
 *  `by` fewer (from above by its square root, each of one segment): uniforms, counts and a geometry alone, so a quality
 *  switches it live (each ring's cells, and its tiles with them). */
export function setGrassSpread(by: number): void {
  spread = by;
  [...RINGS, ABOVE_RING].forEach((ring, k) => {
    if (!rings[k]) return;
    rings[k].uCell.value = ring.cell * spreadOf(ring);
    rings[k].uS.value = cellsATile(ring);
    rings[k].uStrandsBy.value = strandsBy(ring);
    rings[k].uTuft.value = tuftOf();
  });
  const above = ringMeshes[RINGS.length];
  if (above) above.geometry = (spread > 1 ? aboveGeometries.spread : aboveGeometries.full)!;
}
const focusMoved = new Vec2();

/** For a harness (tools/lab): the rings' middle moved (x, z) m off where the view puts it, the view as it is: what of
 *  the grass changes as the rings follow the hero, nothing else changed. */
export function moveMeadowFocus(x: number, z: number): void {
  focusMoved.set(x, z);
}

/** whether a harness has the blades turn to the camera from above too, as they did (`--only grassStillFromAbove`'s canary) */
let eyeFollowsAbove = false;

/** For a harness (tools/lab): the blades turned to the camera where it stands from above too, as they were. */
export function holdEyeFollowsAbove(follows: boolean): void {
  eyeFollowsAbove = follows;
}

/** how far off along the view a blade turns to, from above (m) */
const EYE_FAR = 10000;
const _sight = new Vec3();

/** What a blade seen edge on turns to, into `out`: the camera, close to; from above, a point as far off as the sun, along
 *  the view: turned to where the camera stands, every blade in the frame moved with its every step, the whole meadow
 *  crawling as he walked (from play, "grass appearing/rerendering when I walk in top down view"). */
function eyeOf(camera: Camera, above: boolean, out: Vec2): void {
  if (above && !eyeFollowsAbove) {
    camera.getWorldDirection(_sight);
    const flat = Math.hypot(_sight.x, _sight.z) || 1;
    out.set((-_sight.x / flat) * EYE_FAR, (-_sight.z / flat) * EYE_FAR);
    return;
  }
  _sight.setFromMatrixPosition(camera.matrixWorld);
  out.set(_sight.x, _sight.z);
  if (eyeFollowsAbove) out.add(focusMoved);
}

/** whether the view is from above */
let fromAbove = false;

/** Each frame: whether the view is from above, so the one ring (`ABOVE_RING`) is drawn in the rings' place, and
 *  where the hero stands, the rings' middle in the close views (none: the sight's end on the ground). */
export function meadowFromAbove(on: boolean, him?: { x: number; z: number }): void {
  fromAbove = on;
  roundHim = him ? (roundHim ?? new Vec2()).set(him.x, him.z) : null;
}
let roundHim: Vec2 | null = null;

/** For a harness (tools/lab): the rings drawn as from above or not, whatever the view. Nothing now: the grass is one
 *  for every view (`meadowOne.ts`), the ring from above never drawn in the rings' place. */
export function holdMeadowFromAbove(_on: boolean | null): void {}

/** the camera's height over the ground and the level's reach, as a ring was last drawn (the engine's look reads
 *  them: `OneNow`) */
const oneNow = { high: 0, reach: ONE_GRASS.reach, least: ONE_GRASS.least, tuft: 1, pixel: 0, wind: 1 };
const _eye3 = new Vec3();
/** a reach past any distance: all the grass kept (m) */
const WHOLE_KEPT = 1e5;

/** the meadow's half side (m), and how far the last ring reaches in a whole view (m): from anywhere on the meadow to
 *  its far corner, so all of it is drawn wherever the rings' middle is */
let meadowHalf = 0;
const wholeReach = (): number => Math.hypot(meadowHalf * 2, meadowHalf * 2) + ROOT_STRAYS;

/** whether a harness has the ring from above drawn as from far up whatever the camera's height, as it was */
let aboveFarHeld = false;

/** For a harness (tools/lab): the ring from above as from far up, its sheets of strands, at any height. */
export function holdAboveFar(held: boolean): void {
  aboveFarHeld = held;
}

/** For a harness (tools/lab): the far rings' blades cut into strands (or drawn whole, each a wide blade, as they were). */
export function meadowCombed(on: boolean): void {
  for (const u of rings) u.uCombed.value = on ? 1 : 0;
}

/** For a harness (tools/lab): the rings handing over as they do, or across a fifth, each sheet grown whole, as they did. */
export function meadowHandOver(wide: boolean): void {
  rings.forEach((u, k) => {
    if (!RINGS[k]) return;
    bandOf(u.uBand.value, k, wide ? HAND_OVER : SHARP_HAND_OVER);
    u.uByStrand.value = wide ? 1 : 0;
  });
}

/** A ring's material: the standard one, its points placed as its blades, coloured as grass;
 *  `combed`, its blades cut into strands, a program of its own (a discard in it would hold the depth test back to
 *  after the shading for the first ring's dense blades too, which never cut). */
function bladeMaterial(u: RingUniforms, combed: boolean, ring: string, blended = false): LitMaterial {
  // (combed grass cuts fine blades out of cards: in top-down view (`blended`), analytical 2D blade coverage is
  // hardware alpha-blended for smooth 256-level anti-aliasing on both 1x MSAA / 2x DPR and 4x MSAA displays; in
  // close views, `alphaTest: 1.5` opts into Bulwark's analytical 4x MSAA sample-mask coverage (`cut_mask`) with
  // full depth writes and early-Z so overlapping horizon cards never flicker in draw order)
  const m = new LitMaterial({
    roughness: 0.85,
    side: DoubleSide,
    transparent: blended,
    depthWrite: !blended,
    alphaTest: combed && !blended ? 1.5 : 0,
  });
  // (a material of its own: sharing the first's, a ring drew with that ring's uniforms, its tiles listed for that
  // ring's view, whole tiles of the lawn bare)
  m.name = `meadow blades ${ring}`;
  rustLook(m, bladeLook(u, combed, {
    widthInCells: WIDTH_IN_CELLS, grows: BLADE_GROWS, strandCut: STRAND_CUT, strandsRise: STRANDS_RISE,
  }, () => !tufts, oneNow));
  return m;
}

export type { GrassOccluder } from './meadowWalls';
const walls = new MeadowWalls();
/** whether a harness has every tile drawn whatever hides it, as it was */
let occlusionHeld = false;

/** The boxes no grass is drawn behind (from play, facing a cottage's wall: "we definitely should not render grass
 *  behind cottages"): a tile wholly hidden by one from the camera is never listed. */
export function setMeadowOccluders(list: readonly GrassOccluder[]): void {
  walls.set(list);
}

/** For a harness (tools/lab): the tiles behind an occluder drawn all the same. */
export function holdMeadowOcclusion(held: boolean): void {
  occlusionHeld = held;
}
registerCull('the grass behind walls', holdMeadowOcclusion);

/** how many times as hard the wind pushed a tuft before it was eased (`holdGrassWindWild`, canary alone) */
const WIND_WAS = 10;

/** the height of what's drawn into (px), every ring's, set as a ring is drawn */
const viewHigh = { value: 1080 };
/** 1 while a harness has a far tuft's blades left out by each pixel's own width, as they were */
const dropByPixel = { value: 0 };

/** For a harness (tools/lab): a far tuft's blades left out by each pixel's own measure, as they were. */
export function holdGrassDropByPixel(held: boolean): void {
  dropByPixel.value = held ? 1 : 0;
}

/** 1 while a harness disables tuft subpixel anti-aliasing to verify walking shimmer detection */
const subpixelHeld = { value: 0 };

/** For a harness (tools/lab): draw tuft blades at raw physical width without pixel-width AA or pre-filtering. */
export function holdGrassSubpixel(held: boolean): void {
  subpixelHeld.value = held ? 1 : 0;
}

/** how many times as hard the wind pushes the grass while a harness has it as it was (1 as it is); every ring's */
const windWild = { value: 1 };

/** For a harness (tools/lab): the wind pushing the grass as hard as it did, a tuft's blades over by a third of
 *  their height in a gust. */
export function holdGrassWindWild(held: boolean): void {
  windWild.value = held ? WIND_WAS : 1;
}

/** whether a harness has an occluder hide what's past it from an eye within it too, as it did */
let eyeWithinHeld = false;

/** For a harness (tools/lab): the grass hidden from an eye within an occluder, as it was. */
export function holdEyeWithinOccluders(held: boolean): void {
  eyeWithinHeld = held;
}

const _forward = new Vec3(), _frustum = new Frustum(), _viewProj = new Mat4();
const _box = new Box3();
/** the scene's size, as the engine draws it (a pixel's width for the tufts) */
const scratchSize = new Vec2();

/** Where the camera looks on the ground: along its sight onto the floor, at most `FOCUS_MOST` m before it, and from
 *  a sight near level as far as one `FOCUS_STEEP` down would meet it (the camera's height over that). */
export function focusOf(camera: Camera, out: Vec2): Vec2 {
  // (in the close views, the hero: by the sight's end on the ground, the rings went round him with the camera, and
  // the grass changed where they hand over, from play "grass visibly changes when I rotate the camera around the
  // character")
  const whole = wholeView();
  if (roundHim && !whole) return out.copy(roundHim);
  camera.getWorldDirection(_forward);
  const p = camera.position;
  // (in a whole view the sight's end itself, however far, kept on the meadow: the fine rings where the camera looks
  // from near the ground, and the last one, reaching all of it from there, `wholeReach`)
  if (whole) {
    const along = Math.max(p.y, 0) / Math.max(-_forward.y, FOCUS_STEEP);
    const onMeadow = (v: number): number => Math.max(-meadowHalf, Math.min(meadowHalf, v));
    return out.set(onMeadow(p.x + _forward.x * along), onMeadow(p.z + _forward.z * along));
  }
  const along = Math.min(FOCUS_MOST, Math.max(p.y, 0) / Math.max(-_forward.y, FOCUS_STEEP));
  return out.set(p.x + _forward.x * along, p.z + _forward.z * along);
}

/** Ring `k`'s band on the ground round the camera's foot for the one grass (`oneBand`), the camera's place left
 *  in `_eye3` and what the look reads in `oneNow`. */
function oneBandNow(camera: Camera, k: number): { from: number; to: number } {
  _eye3.setFromMatrixPosition(camera.matrixWorld);
  oneNow.high = Math.max(0, _eye3.y);
  // (a level that spreads the grass keeps all of it less far: the same blades, fewer of them sooner)
  // (by the root of its spread: at the spread itself Very low kept all of it within 4 m alone and one blade in 64
  // far off, clumps on bare ground, from play "why I see different grass on very low? didn't we agree about same
  // grass but not so dense"; Very low thins as Low did, 8 m and one in 16, Low 11 m and one in 8)
  const thinned = Math.sqrt(spread);
  oneNow.reach = ONE_GRASS.reach / thinned;
  // (on WebGL2 there is no `cs_place` compute pass to cull blades before vertex shading: with `leastTufts` above 0.25,
  // `fromLevel(1)` returns Infinity and stretches Ring 1's 0.15 m grid all the way to 85 m — 260k raw instances /
  // 1.05M unculled triangles running vertex hooks at every corner. Capping `leastTufts` to 0.25 on WebGL2 keeps every
  // blade within 32 m identical while handing far grass over to coarser rings, cutting ~650k triangles / ~0.6 ms GPU)
  const leastTufts = RUST.backend === 'webgl2' ? Math.min(ONE_GRASS.leastTufts, 0.25) : ONE_GRASS.leastTufts;
  oneNow.least = (tuftOf() > 1 ? leastTufts : ONE_GRASS.least) / (thinned * thinned);
  return oneBand(k, oneNow.high, oneNow.reach, oneNow.least);
}

/** The meadow's grass over `mask`'s square, swaying on the game's clock (an updater keeps the time). */
export function buildMeadow(mask: MeadowMask, maskTexture: Texture, updaters: Updater[], solids: Texture): Node {
  const group = new Node();
  group.name = 'meadow';
  // (where it grows, for the lab and the village's map)
  group.userData.mask = mask;
  meadowHalf = mask.half;
  group.userData.maskTexture = maskTexture;
  group.userData.solids = solids;
  const room = { value: BLADE_ROOM };
  group.userData.room = room;
  const time = { value: 0 };
  updaters.push((_dt, t) => { time.value = t; });
  // (a tile with no grass in it is never drawn: over the square, the roads and what's built, every blade of it was
  // drawn as nothing, its vertices shaded all the same)
  const grown = mask.grassCells(GRASS_GRID.cell, GRASS_GRID.margin);
  const anyGrass = (x0: number, z0: number, x1: number, z1: number): boolean => {
    const at = (v: number): number => Math.max(0, Math.min(grown.n - 1, Math.floor((v + mask.half) / grown.cell)));
    for (let cz = at(z0); cz <= at(z1); cz++) {
      for (let cx = at(x0); cx <= at(x1); cx++) if (grown.has[cz * grown.n + cx]) return true;
    }
    return false;
  };
  [...RINGS, ABOVE_RING].forEach((ring, k) => {
    const above = ring === ABOVE_RING;
    const map = new Float32Array(TILES * TILES * 2);
    const u: RingUniforms = {
      uOrigin: { value: new Vec2() },
      uCell: { value: ring.cell * spreadOf(ring) },
      uWider: { value: ring.cell / RINGS[0].cell },
      uCombed: { value: 1 },
      uS: { value: cellsATile(ring) },
      tiles: map,
      uFocus: { value: new Vec2() },
      uEye: { value: new Vec2() },
      // (handed over from the ring inside; the first's inner edge never reached)
      uBand: { value: new Vec4() },
      uByStrand: { value: 1 },
      uStrandsBy: { value: strandsBy(ring) },
      uTuft: { value: tuftOf() },
      uTime: time,
      uMeadow: { value: maskTexture },
      uMeadowHalf: { value: mask.half },
      uSolid: { value: solids },
      uRoom: room,
    };
    if (above) u.uBand.value.set(-2, -1, ring.radius - AT_ONCE, ring.radius);
    else bandOf(u.uBand.value, k, HAND_OVER);
    rings.push(u);
    // (one grass: every ring's blades are the first's, whole)
    // (and past the first rings of one segment: 20 m off and more, a blade's bend hardly shows)
    const segs = ring.cell > RINGS[0].cell ? 1 : ring.segs;
    const full = bladeGeometry(segs);
    if (above) {
      aboveGeometries.full = full;
      aboveGeometries.spread = bladeGeometry(ABOVE_SPREAD_SEGS);
      aboveGeometries.tufts = cardGeometry();
    }
    // (the first rings' blades in two meshes, one drawn: whole in a program with no discard where the grass is spread,
    // which holds the depth test back to after the shading, and as tufts in the strands' where it isn't; neither
    // hidden, as a hidden mesh compiles nothing, and a level's switch must compile none)
    const near = !above && ring.cell === RINGS[0].cell;
    const last = k === RINGS.length - 1;
    /** the last ring's own outer band, kept while a whole view has it reach all the meadow */
    let ownBand: { fades: number; ends: number } | null = null;
    const tileDist = new Float32Array(TILES * TILES);
    const meshOf = (
      geometry: InstancedGeometry, combed: boolean, tufted: boolean | null, blended: boolean | null = null,
    ): Mesh => {
    const isBlended = blended === true;
    const mesh = new Mesh(
      geometry,
      bladeMaterial(u, combed, `${k}${combed ? '-combed' : ''}${isBlended ? '-blend' : ''}`, isBlended),
    );
    mesh.name = `meadow grass ${k + 1}${tufted ? (isBlended ? ' tufts top' : ' tufts') : ''}`;
    asGrass(mesh);
    // (the tiles are its culling: three's sphere would be round no points)
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    // (run by the engine before the frame's camera draws it: its look asks, `before`)
    mesh.onBeforeRender = () => {
      const camera = G.camera;
      viewHigh.value = sceneSize(scratchSize).y;
      const geo = mesh.geometry as InstancedGeometry;
      // (none listed rather than hidden: a hidden mesh compiles nothing)
      // (from above, near the ground: the first ring's blades in the far ring's tiles; uniforms alone)
      const near = above && spread === 1 && !aboveFarHeld && camera.position.y < ABOVE_NEAR.under;
      // (a mesh for the tufts and one for the rest, as a geometry swapped here is too late for this draw: three has
      // taken the mesh's geometry by now, and the tiles listed for the new one were drawn by the old one's count)
      const asTufts = tuftOf() > 1 && (!above || near);
      _eye3.setFromMatrixPosition(camera.matrixWorld);
      const topBlended = !wholeView() && _eye3.y >= 7.0;
      if (above || (tufted !== null && tufted !== asTufts) || (blended !== null && blended !== topBlended)) {
        geo.instanceCount = 0;
        return;
      }
      // (one grass: the rings round the camera's foot, each the band of its distances from the camera)
      const one = !wholeView() ? oneBandNow(camera, k) : null;
      // (in a whole view the rings reach as they did, round the sight's end, every blade of each kept)
      if (!one) oneNow.reach = WHOLE_KEPT;
      if (one && one.to <= one.from) {
        geo.instanceCount = 0;
        return;
      }
      const focus = one
        ? u.uFocus.value.set(_eye3.x, _eye3.z).add(focusMoved)
        : focusOf(camera, u.uFocus.value).add(focusMoved);
      eyeOf(camera, above || fromAbove, u.uEye.value);
      // (the last ring out to all the meadow in a whole view, whole to its end: uniforms and a count alone, its own
      // put back as the view is let go)
      const whole = last && wholeView();
      if (whole && !ownBand) ownBand = { fades: u.uBand.value.z, ends: u.uBand.value.w };
      if (whole) {
        u.uBand.value.z = wholeReach() - AT_ONCE;
        u.uBand.value.w = wholeReach();
        u.uS.value = Math.ceil((Math.ceil((wholeReach() * 2) / u.uCell.value) + 1) / TILES);
      } else if (ownBand) {
        u.uBand.value.z = ownBand.fades;
        u.uBand.value.w = ownBand.ends;
        u.uS.value = cellsATile(ring);
        ownBand = null;
      }
      // (a tuft's card every other cell each way, as the first rings' on WebGL: its blades are cut from it)
      u.uCell.value = ring.cell * (tufted ? TUFT_SPREAD : 1);
      u.uStrandsBy.value = 1;
      oneNow.tuft = tuftOf();
      // (a pixel's width a metre off the camera: signed negative only while a harness canary disables AA)
      const px = 2 / (camera.projectionMatrix.elements[5] * viewHigh.value);
      oneNow.pixel = subpixelHeld.value > 0.5 ? -px : px;
      oneNow.wind = windWild.value;
      if (one) {
        u.uBand.value.set(one.from, one.from, one.to, one.to);
        u.uS.value = Math.ceil((Math.ceil((one.to * 2) / u.uCell.value) + 1) / TILES);
      }
      const reach = whole ? wholeReach() : one ? one.to : near ? ABOVE_NEAR.radius : ring.radius;
      if (above) {
        const ringCell = near ? ABOVE_NEAR.cell : ring.cell;
        // (near the ground a card a cell, one tuft each: at the rings' spread the ground showed between them, from
        // play "not dense enough")
        const dense = false;
        u.uCell.value = ringCell * (dense ? spread : spreadOf(ring));
        u.uStrandsBy.value = dense ? 1 : strandsBy(ring);
        u.uS.value = Math.ceil((Math.ceil((reach * 2) / u.uCell.value) + 1) / TILES);
        u.uWider.value = ringCell / RINGS[0].cell;
        u.uBand.value.set(-2, -1, reach - AT_ONCE, reach);
      }
      const cell = u.uCell.value;
      const S = u.uS.value;
      const N = S * TILES;
      // (for alpha-blended top-down tufts, snap the tile grid to whole world tiles so cards never split across
      // tile boundaries as focus moves, then sort visible tiles back-to-front from the camera for stable overlap)
      const ox = isBlended
        ? (Math.floor(focus.x / (cell * S)) - (TILES >> 1)) * S
        : Math.floor(focus.x / cell) - (N >> 1);
      const oz = isBlended
        ? (Math.floor(focus.y / (cell * S)) - (TILES >> 1)) * S
        : Math.floor(focus.y / cell) - (N >> 1);
      u.uOrigin.value.set(ox, oz);
      _viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_viewProj, camera.coordinateSystem);
      const w = S * cell;
      const byWalls = !above && !fromAbove && !occlusionHeld;
      if (byWalls) walls.from(camera.position, eyeWithinHeld);
      let listed = 0;
      // whether a square of `tiles` tiles a side from tile (tx, ty) may show grass: in the ring's band and the view
      // (its box left in `_box`)
      const mayShow = (tx: number, ty: number, tiles: number): boolean => {
        const side = w * tiles;
        const x0 = (ox + tx * S) * cell, z0 = (oz + ty * S) * cell;
        const nearest = Math.hypot(Math.max(x0 - focus.x, 0, focus.x - x0 - side), Math.max(z0 - focus.y, 0, focus.y - z0 - side));
        if (nearest - ROOT_STRAYS >= reach) return false;
        const far = Math.hypot(Math.max(focus.x - x0, x0 + side - focus.x), Math.max(focus.y - z0, z0 + side - focus.y));
        if (far + ROOT_STRAYS <= u.uBand.value.x) return false;
        // (and leans and bends up to half a metre past its root)
        const spare = ROOT_STRAYS + 0.5;
        _box.min.set(x0 - spare, -0.1, z0 - spare);
        _box.max.set(x0 + side + spare, BLADES_TOP, z0 + side + spare);
        return _frustum.intersectsBox(_box);
      };
      const block = TILES > TILE_BLOCK * 2 ? TILE_BLOCK : 1;
      for (let by = 0; by < TILES; by += block) {
        for (let bx = 0; bx < TILES; bx += block) {
          if (!mayShow(bx, by, block)) continue;
          const behind = byWalls && walls.block(_box, camera.position);
          for (let ty = by; ty < by + block; ty++) {
            for (let tx = bx; tx < bx + block; tx++) {
              if (block > 1 && !mayShow(tx, ty, 1)) continue;
              // (from inside the hall of heroes, only what its doorway shows)
              if (hiddenByDoorway(_box)) continue;
              // (nor behind a cottage: over the shoulder and through the eyes, where what's built never thins)
              if (behind && walls.hiddenBehind(_box, camera.position)) continue;
              const x0 = (ox + tx * S) * cell, z0 = (oz + ty * S) * cell;
              if (!anyGrass(x0, z0, x0 + w, z0 + w)) continue;
              map[listed * 2] = tx * S;
              map[listed * 2 + 1] = ty * S;
              if (isBlended) {
                const dx = x0 + w * 0.5 - _eye3.x;
                const dz = z0 + w * 0.5 - _eye3.z;
                tileDist[listed] = dx * dx + dz * dz;
              }
              listed++;
            }
          }
        }
      }
      if (isBlended && listed > 1) {
        for (let i = 1; i < listed; i++) {
          const d = tileDist[i], mx = map[i * 2], my = map[i * 2 + 1];
          let j = i - 1;
          while (j >= 0 && tileDist[j] < d) {
            tileDist[j + 1] = tileDist[j];
            map[(j + 1) * 2] = map[j * 2];
            map[(j + 1) * 2 + 1] = map[j * 2 + 1];
            j--;
          }
          tileDist[j + 1] = d;
          map[(j + 1) * 2] = mx;
          map[(j + 1) * 2 + 1] = my;
        }
      }
      // Only this prefix is indexed by the draw. The engine pads the last row to eight pairs.
      if (u.tiles.length !== listed * 2) u.tiles = map.subarray(0, listed * 2);
      geo.instanceCount = listed * S * S;
    };
    group.add(mesh);
    return mesh;
    };
    // (one grass: every ring has its blades whole and as tufts, the level's drawn; tufts have an opaque
    // depth-writing pass for close views and an alpha-blended pass for shimmer-free fine blades in top-down view)
    if (near || !above) {
      ringMeshes.push(meshOf(full, false, false));
      meshOf(cardGeometry(), true, true, false);
      meshOf(cardGeometry(), true, true, true);
    } else if (above) {
      ringMeshes.push(meshOf(spread > 1 ? aboveGeometries.spread! : full, true, false));
      meshOf(aboveGeometries.tufts!, true, true, false);
    } else {
      ringMeshes.push(meshOf(full, true, null));
    }
  });
  return group;
}

/** The ground under a meadow: its own colour (bare earth) where the mask has none, a sward's dark green where it has
 *  grass (seen between the blades), in broad patches. */
export function meadowGround<M extends LitMaterial>(m: M, mask: MaskUniforms, pools: LanternPools): M {
  return rustLook(m, swardLook(mask.uMeadow.value, mask.uMeadowHalf.value, pools));
}
