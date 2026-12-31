// `lab village --only wallsPastHimWhole,portalOverAll`: what blends from above and what stands past him.
// `wallsPastHimWhole` (from play: "not supposed to make walls transparent like this, because I'm front of the wall",
// "these pillars in hero hall are oddly cut", "we need to see this in top down view as well"): from above, stood before
// each wall and on the hall's floor, places on what stands past him are read drawn as the game thins and with nothing
// thinned; they must agree. `canary` has him see the ground past every wall, which the houses' rule then opens the wall
// over (`groundSeenPast`), and must be caught at every stand. `portalOverAll` (from play: "some kinda glitch at
// the portal, only under some angles"): round the crypt's portal, how much of its inner sheet the frame shows unchanged
// with the sheet hidden: what draws over it from past it, what stands before it set aside. `canary` stands a plate
// just before the sheet.
import { Attribute, Box3, Geometry, LitMaterial, Material, Mesh, Node, Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { COTTAGES, HALL, portalPlace, TERRACE } from '../../../src/data/village';
import { COTTAGE } from '../../../src/world/villagePlan';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import * as sight from '../../../src/core/sight';
import {
  HALL_WALL_KINDS,
  columnShaft,
  hideHallColumns,
  seeValue,
  holdColumnsUnderWalls,
} from '../../../src/core/seeThrough';
import { groundHeight } from '../../../src/world/ground';
import { drawFrame } from './light';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import { nothingThinned } from './nothingThinned';

/** the frames given to settle */
const SETTLE = 90;
/** how much a place's light may differ from what's drawn with nothing thinned, a share of it (its first 3% of full
 *  light forgiven, as a share of nothing means nothing), and the most places that may */
const MOST_DIFFERENT = 0.2;
const LIGHT_FORGIVEN = 0.03;
const MOST_PLACES_WRONG = 0;
/** how much of the sheet may show unchanged with it hidden (corners and what stands before it are out of the part
 *  read) */
const MOST_OVER_THE_SHEET = 0.06;
/** the part of the sheet read: its middle's half width and half height, as shares of its own */
const SHEET_READ = { across: 0.32, up: 0.34 };
/** how far apart the pixels read over it are, and how much a pixel must change to count as the sheet shown (of full
 *  light) */
const SHEET_STRIDE = 3;
const SHEET_CHANGE = 0.025;

/** A stand of his and what stands past him there; `noColumns`: the hall's columns are taken out of both frames, as they
 *  stand over the walls read; `inHall`: in the hall, what the house rule
 * opens there by design is too (`OPENED_IN_HALL`),
 *  so the walls across the room and what hangs on them are what's read. */
interface Stand {
  name: string;
  x: number;
  z: number;
  facing: number;
  past: Vec3[];
  noColumns?: boolean;
  inHall?: boolean;
  /** a side wall of the hall the camera looks over into the room: his room's wall before the room, which the house
   *  rule opens whole, taken out of both frames too */
  wallBefore?: 'hallEast' | 'hallWest';
}

/** The hero placed at (x, z) facing `facing`, the camera behind him, let settle. */
async function standAt(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  await lab.step(SETTLE);
}

/** the kinds the house rule opens inside the hall by design, taken out of both frames there: its roof (open whole over
 *  him, which nothing thinned lays over every place read from above), its front wall and door (his room's wall before
 *  the room, open whole) and its columns (each keeping a share of its own where it hides floor he sees) */
const OPENED_IN_HALL = ['hallRoof', 'hallFront', 'hallLeaves', 'hallColumn'] as const;

/** The places read past him at each stand: walls he's before, and the hall's back wall with its banners. */
function stands(): Stand[] {
  const x = TERRACE.x;
  const floor = TERRACE.high;
  const north = Math.PI;
  const backWall = HALL.plinths.map((across) => new Vec3(x + across, floor + 3.6, HALL.wall + 0.02));
  const frontWall = [-3, -2.2, 2.6, 4].flatMap((across) => [1.6, 3, 4.6].map((up) =>
    new Vec3(x + across, floor + up, HALL.door + 0.02)));
  const cottage = COTTAGES[0];
  const halfD = (COTTAGE.d / 2) * cottage.size;
  const cos = Math.cos(cottage.facing);
  const sin = Math.sin(cottage.facing);
  const inFront = (along: number, out: number): [number, number] =>
    [cottage.x + along * cos + out * sin, cottage.z - along * sin + out * cos];
  const [cottageX, cottageZ] = inFront(0, halfD + 1.2);
  const onTheWall = (along: number, up: number): Vec3 => {
    const [wx, wz] = inFront(along, halfD + 0.02);
    return new Vec3(wx, groundHeight(wx, wz) + up, wz);
  };
  const cottageWall = [-1.6, 1.6].map((along) => onTheWall(along, 1.5));
  return [
    // (on the dais, before the plinths: from the floor before it the back wall lay past the frame's top)
    {
      name: 'on the hall\'s dais before the plinths',
      x,
      z: HALL.daisZ - 1,
      facing: north,
      // (the back wall where its banners hang before it: from above inside, the three were gone)
      past: backWall,
      inHall: true,
    },
    // (well aside of the door: nearer it he sees into the room, and the wall over that floor thins whole for it,
    // the retired `hallWallsOneByOne`)
    { name: 'on the portico before the front wall', x: x + 4.6, z: HALL.door + 1.4, facing: north, past: frontWall },
    {
      name: 'before a cottage\'s front',
      x: cottageX,
      z: cottageZ,
      facing: cottage.facing + Math.PI,
      past: cottageWall,
    },
    // (from play, "why am I seeing through walls here?": on the floor with the camera each way, the walls beside him)
    {
      name: 'on the hall\'s floor, its near side walls beside him',
      x,
      z: HALL.door - 7,
      facing: north,
      noColumns: true,
      inHall: true,
      // (under the windows, whose panes go with the columns; clear of the front wall's ghost, which lies over the wall
      // nearer the door, no fault of the side wall's)
      past: [-1, 1].flatMap((side) => [HALL.door - 6.5, HALL.door - 9].flatMap((along) => [0.25, 0.45].map((up) =>
        new Vec3(x + side * (HALL.inHalf + 0.02), floor + up, along)))),
    },
    {
      name: 'on the hall\'s floor, turned to its back corner',
      x,
      z: HALL.daisZ + 3,
      facing: north + 0.9,
      past: [...backWall, new Vec3(x + HALL.plinths[0], floor + 1.5, HALL.wall + 0.02)],
      inHall: true,
      wallBefore: 'hallEast',
    },
    // (at a cottage's corner, from play "it shows green where it should not", retired: the house rule opens the
    // roof's corner over grass he sees there, the owner's rule, "he needs to see the ground, so we thin")
  ];
}

/** The meshes drawn in `kinds` taken out of the frame: each kind found by its one value on a material
 *  (`material.seeThrough`), read off the scene, as an A/B's other commit
 * has the same. Returns what shows them again. */
function kindsHidden(kinds: readonly string[]): () => void {
  const values = new Set<unknown>(kinds.map((kind) => seeValue(kind as Parameters<typeof seeValue>[0])));
  const hidden: Node[] = [];
  G.scene.traverse((object) => {
    const material = (object as Mesh).material as { seeThrough?: unknown } | undefined;
    if (!object.visible || !values.has(material?.seeThrough)) return;
    object.visible = false;
    hidden.push(object);
  });
  return () => {
    for (const object of hidden) object.visible = true;
  };
}

/** Each part a stand leaves out of both its frames taken out; returns what puts them back. */
function partsLeftOut(stand: Stand): () => void {
  if (stand.noColumns) hideHallColumns(true);
  const opened = stand.wallBefore ? [...OPENED_IN_HALL, stand.wallBefore] : OPENED_IN_HALL;
  const openedBack = stand.inHall ? kindsHidden(opened) : null;
  return () => {
    if (stand.noColumns) hideHallColumns(false);
    openedBack?.();
  };
}

/** The pixel `point` falls on, or null off the frame. */
export function pixelOf(point: Vec3, width: number, height: number): number | null {
  const place = point.clone().project(G.camera);
  const column = Math.floor(((place.x + 1) / 2) * width);
  const row = Math.floor(((place.y + 1) / 2) * height);
  if (column < 0 || column >= width || row < 0 || row >= height) return null;
  return (row * width + column) * 4;
}

/** How many of a stand's places differ thinned as the game thins from nothing thinned, and how many were in the
 *  frame. */
function readStand(lab: Lab, stand: Stand): { wrong: number; read: number; worst: number; places: string } {
  const putBack = partsLeftOut(stand);
  // (the sun's map drawn every frame, and a frame drawn first with the parts gone: kept between turns, the first
  // frame read the banners in the hall's roof's shade and the frame after it in the noon sun through its roof taken
  // out, 52% apart)
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  // (and what the houses' rule opens with none of its ghost left: at High, where the ghost is smooth, a cottage's wall
  // open past him differed by 14%, under `MOST_DIFFERENT`, and passed; 26 to 40% without it)
  const ghost = RUST.tune.houseLeft;
  RUST.tune.houseLeft = 0;
  drawFrame(lab);
  const canvas = drawFrame(lab);
  const thinned = canvas.pixels.slice();
  const giveBack = nothingThinned();
  const whole = drawFrame(lab).pixels;
  giveBack();
  putBack();
  RUST.tune.shadowTurns = turns;
  RUST.tune.houseLeft = ghost;
  let wrong = 0;
  let read = 0;
  let worst = 0;
  const places: string[] = [];
  for (const point of stand.past) {
    const pixel = pixelOf(point, canvas.width, canvas.height);
    if (pixel === null) continue;
    read++;
    let differs = 0;
    let light = 0;
    for (let part = 0; part < 3; part++) {
      differs += Math.abs(thinned[pixel + part] - whole[pixel + part]);
      light += whole[pixel + part];
    }
    const share = Math.max(0, differs / 3 - LIGHT_FORGIVEN) / Math.max(light / 3, LIGHT_FORGIVEN);
    worst = Math.max(worst, share);
    if (share > MOST_DIFFERENT) wrong++;
    places.push(`${point.x.toFixed(1)},${point.y.toFixed(1)},${point.z.toFixed(1)} ${(share * 100).toFixed(0)}%`);
  }
  return { wrong, read, worst, places: places.join('; ') };
}

/** The screen at a stand with nothing thinned, the frame its places are held to, pictured beside the game's where
 *  they disagree. */
async function wholeScreen(lab: Lab, stand: Stand): Promise<Pictured> {
  const putBack = partsLeftOut(stand);
  const giveBack = nothingThinned();
  try {
    return await lab.screen(`${stand.name}, nothing thinned`, []);
  } finally {
    giveBack();
    putBack();
  }
}

/** how far past the hall's walls its room is told to reach in the canary (m) */
const ROOM_REACHES = 12;

/**
 * The canary's fault, planted in what the houses' rule goes by (Bulwark's `cover_kept`: a wall opens where the ground
 * past it is ground he sees): no wall stops his sight, no roof is over what's in a cottage, and the hall's room, over
 * whose floor alone its walls open from inside, reaches past them. Every wall past him then opens. Returns what takes
 * it out. (The switches it was planted by before, the game's own shares from above, moved nothing under the rule: 0%
 * at every stand, #1678.)
 */
function groundSeenPast(): () => void {
  // (an A/B's older tree hasn't got the switch)
  const { holdSeenPastWalls } = sight as { holdSeenPastWalls?: (held: boolean) => void };
  if (!holdSeenPastWalls) throw new Error('lab: village: this tree can\'t have him see past walls (holdSeenPastWalls)');
  const rooms = HALL_WALL_KINDS.map((kind) => {
    const value = seeValue(kind);
    return { value, walls: value.walls };
  });
  holdSeenPastWalls(true);
  sight.holdRoofsAs([]);
  for (const { value, walls } of rooms) {
    if (!walls) continue;
    const [west, north, east, south] = walls;
    value.walls = [west - ROOM_REACHES, north - ROOM_REACHES, east + ROOM_REACHES, south + ROOM_REACHES];
  }
  return () => {
    holdSeenPastWalls(false);
    sight.holdRoofsAs(null);
    for (const { value, walls } of rooms) value.walls = walls;
  };
}

/** From above, what stands past him is drawn whole. */
export async function wallsPastHimWhole(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  holdHour(12);
  const takeOut = canary ? groundSeenPast() : null;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  /** the stands the canary's fault went unseen at */
  const blind: string[] = [];
  try {
    await viewBy(lab, 'top');
    for (const stand of stands()) {
      await standAt(lab, stand.x, stand.z, stand.facing);
      const { wrong, read, worst, places } = readStand(lab, stand);
      if (wrong <= MOST_PLACES_WRONG) blind.push(stand.name);
      const worstShare = (worst * 100).toFixed(0);
      lines.push(`${stand.name}: ${wrong} of ${read} places past him thinned, the worst by ${worstShare}%`);
      lines.push(`  ${places}`);
      if (read === 0) problems.push(`${stand.name}: no place past him in the frame`);
      if (wrong > MOST_PLACES_WRONG) problems.push(`${stand.name}: ${wrong} places past him thinned`);
      if (!canary) moments.push(await lab.screen(stand.name, []));
      if (!canary && wrong > MOST_PLACES_WRONG) moments.push(await wholeScreen(lab, stand));
    }
  } finally {
    takeOut?.();
    holdHour(null);
    faceCamera(0);
    await viewBy(lab, kept);
  }
  if (canary) {
    if (blind.length) lines.push(`the canary's fault went unseen: ${blind.join('; ')}`);
    return { lines, problems: [], caught: blind.length === 0, moments: [] };
  }
  return { lines, problems, caught: null, moments };
}

/** the hall's parts over the portico's columns from above, taken out of every frame a column's ghost is read in: drawn
 *  whole with nothing thinned, the portico's roof lay over the column and the ghost was held to the roof's sunlit top
 *  (0.80 of white against the shaded wall's 0.27), so it read 5% shown */
const OVER_THE_COLUMNS = ['hallRoof', 'hallBeam'] as const;

/** A frame drawn twice and the second read, the sun's map drawn each time: a map kept between turns read a column
 *  just hidden or put back as it was before. */
function settledFrame(lab: Lab): Float32Array {
  drawFrame(lab);
  return drawFrame(lab).pixels.slice();
}

/** The share of the way from the frame without the hall's columns to the frame with them whole that the ghost of the
 *  column before him takes, at `point` on its shaft, the roof over them taken out of all three (and the sun's shadows
 *  held off, as in `blendedOverlap.ts`: hiding the column in `none` also lifted its shadow off the wall behind it, so
 *  the smooth ghost over the shadowed wall read nearly equal to the unshadowed wall). */
function ghostShown(lab: Lab, point: Vec3): number {
  const putBack = kindsHidden(OVER_THE_COLUMNS);
  const turns = RUST.tune.shadowTurns;
  const shadows = RUST.tune.shadows;
  RUST.tune.shadowTurns = 0;
  RUST.tune.shadows = 0;
  try {
    const ghost = settledFrame(lab);
    hideHallColumns(true);
    const none = settledFrame(lab);
    hideHallColumns(false);
    const giveBack = nothingThinned();
    const whole = settledFrame(lab);
    giveBack();
    const canvas = drawFrame(lab);
    const pixel = pixelOf(point, canvas.width, canvas.height);
    if (pixel === null) throw new Error('lab: village: the portico\'s column is out of the frame');
    let shown = 0;
    let full = 0;
    for (let part = 0; part < 3; part++) {
      shown += Math.abs(ghost[pixel + part] - none[pixel + part]);
      full += Math.abs(whole[pixel + part] - none[pixel + part]);
    }
    if (full < 0.05) throw new Error('lab: village: the column read isn\'t at the place read');
    return shown / full;
  } finally {
    RUST.tune.shadows = shadows;
    RUST.tune.shadowTurns = turns;
    putBack();
  }
}

/** The fewest of a column's ghost that must show. */
const LEAST_GHOST = 0.2;
/** The portico's column read: how far aside of the door's middle and where along (m), how high on it over the terrace
 *  (m), and how far behind it he stands. */
const COLUMN_ACROSS = 3.3;
const COLUMN_Z = -13.4;
const COLUMN_READ_UP = 1;
/** The hall's column whose capital is read, and his stand and the view's way that put it at the edge of what thins
 *  round him: where its top is, how far out of its middle it's read, in how many steps a side; how far the frame may
 *  change on it (of 0..1: a level or so of the GPU's rounding). */
const CAPITAL_Z = -24.6;
/** Height of the column capital used for visibility checks. */
export const CAPITAL_TOP = 7.6;
const GRANITE_COLOUR = 0xc8c4c0;
const CAPITAL_STAND_Z = -21.7;
const CAPITAL_STAND_FACING = -1.03;
const CAPITAL_HALF = 0.33;
const CAPITAL_STEPS = 4;
const THROUGH_APART = 0.01;
/** how far from the column's middle a shaft's triangles are its own (m), and the fewest pixels its shaft must change
 *  as it's taken out, or it never left the frame */
const OWN_SHAFT = 0.6;
const LEAST_CHANGED = 200;
/** the capital's sides: how far out of its middle they stand, how high it is, and how far over its foot they're read
 *  (m: the shaft's top is open, so past these the line goes in over its rim and meets nothing of it) */
const CAPITAL_FACE = 0.39;
const CAPITAL_HIGH = 0.3;
const SIDE_ROWS = [0.02, 0.04, 0.06];
const BEHIND_COLUMN = 0.7;

/** What the capital read is drawn in. */
export function capitalMaterial(): Material {
  const over = new Vec3(TERRACE.x + HALL.columnX, CAPITAL_TOP + 1, CAPITAL_Z);
  const hits = new Raycaster(over, new Vec3(0, -1, 0), 0, 2).intersectObjects(G.scene.children, true);
  // (by its colour: the ceiling's underside lies at its top's height, hidden from above, and a ray meets what's hidden)
  const capital = hits.find((hit) => {
    const material = (hit.object as Mesh).material as LitMaterial;
    return material.color?.getHex() === GRANITE_COLOUR && Math.abs(hit.point.y - CAPITAL_TOP) < 0.05;
  });
  if (!capital) throw new Error('lab: village: no capital where it\'s read');
  return (capital.object as Mesh).material as Material;
}

/** At how many of the places read on a capital's top the shaft under it shows, and a picture of it. */
interface CapitalRead { through: number; read: number; shot: Pictured }

/** The column-kind meshes drawn in the shaft's look (the one that stands on the plinth, under its capital), and the
 *  meshes writing the depth of them all. */
function columnParts(): { shafts: Mesh[]; depths: Mesh[] } {
  const shafts: Mesh[] = [];
  const depths: Mesh[] = [];
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    const see = (mesh.material as { seeThrough?: { reach?: unknown; wholeOnly?: boolean } } | undefined)?.seeThrough;
    if (!mesh.isMesh || !see?.reach) return;
    if (see.wholeOnly) depths.push(mesh);
    else if (columnShaft(mesh.material as Material)) shafts.push(mesh);
  });
  if (shafts.length !== 2) throw new Error('lab: village: the hall\'s shafts weren\'t found');
  return { shafts, depths };
}

/** `shafts` without the one under the capital read, all else of them as it is; `null` where a mesh has none of it. The
 *  hall's shafts are one mesh: with all of it hidden, the next column down the hall, seen past the capital, was counted
 *  as this one's. */
function withoutItsShaft(shafts: readonly Mesh[]): (Geometry | null)[] {
  const corner = new Vec3();
  return shafts.map((mesh) => {
    const index = mesh.geometry.index!;
    const places = mesh.geometry.getAttribute('position') as Attribute;
    const kept: number[] = [];
    for (let at = 0; at < index.count; at += 3) {
      corner.fromBufferAttribute(places, index.getX(at)).applyMatrix4(mesh.matrixWorld);
      if (Math.hypot(corner.x - TERRACE.x - HALL.columnX, corner.z - CAPITAL_Z) < OWN_SHAFT) continue;
      kept.push(index.getX(at), index.getX(at + 1), index.getX(at + 2));
    }
    if (kept.length === index.count) return null;
    const rest = mesh.geometry.clone();
    rest.setIndex(kept);
    return rest;
  });
}

/** The places read on the capital's faces the eye sees: over its top, and along the foot of its two sides turned to
 *  `eye`, through which its shaft would show. */
function capitalPlaces(eye: Vec3): Vec3[] {
  const x = TERRACE.x + HALL.columnX;
  const sideX = x + Math.sign(eye.x - x) * CAPITAL_FACE;
  const sideZ = CAPITAL_Z + Math.sign(eye.z - CAPITAL_Z) * CAPITAL_FACE;
  const steps: number[] = [];
  for (let step = -CAPITAL_STEPS; step <= CAPITAL_STEPS; step++) steps.push((step / CAPITAL_STEPS) * CAPITAL_HALF);
  const places: Vec3[] = [];
  for (const across of steps) {
    for (const along of steps) places.push(new Vec3(x + across, CAPITAL_TOP, CAPITAL_Z + along));
    for (const row of SIDE_ROWS) {
      const y = CAPITAL_TOP - CAPITAL_HIGH + row;
      places.push(new Vec3(x + across, y, sideZ), new Vec3(sideX, y, CAPITAL_Z + across));
    }
  }
  return places;
}

/** How far a pixel's light differs between two frames, its three colours' mean (0..1). */
function apartAt(pixel: number, one: Float32Array, other: Float32Array): number {
  let apart = 0;
  for (let part = 0; part < 3; part++) apart += Math.abs(one[pixel + part] - other[pixel + part]);
  return apart / 3;
}

/** Stood so that a column's capital lies at the edge of what thins round him, at how many places on its top and its
 *  near sides the frame changes with the shaft under it taken out (from play, "but this is a defect, right ?": a bite
 *  of the shaft's top stood through the capital's corner). Checked on the pattern cover path (`rust.houseSmooth = 0`,
 *  Very low's `barePattern` where capitals write depth to occlude their shafts; under smooth `underLayers` blending,
 *  the shaft's ghost intentionally shows through the capital's middle, `rustColumnOver.ts`). `canary` takes the
 *  capital's depth away. */
async function capitalOverItsShaft(lab: Lab, canary: boolean): Promise<CapitalRead> {
  await standAt(lab, TERRACE.x, CAPITAL_STAND_Z, CAPITAL_STAND_FACING);
  const { shafts } = columnParts();
  const capital = capitalMaterial();
  const smooth = RUST.tune.houseSmooth;
  const rule = RUST.tune.houseRule;
  RUST.tune.houseSmooth = 0;
  try {
    if (canary) {
      RUST.tune.houseRule = 0;
      capital.depthWrite = false;
      capital.needsUpdate = true;
    }
    const shot = await lab.screen('a capital at the edge of what thins round him', []);
    const canvas = drawFrame(lab);
    const shown = canvas.pixels.slice();
    const rests = withoutItsShaft(shafts);
    if (rests.every((rest) => rest === null)) throw new Error('lab: village: the capital read stands on no shaft');
    const wholes = shafts.map((shaft) => shaft.geometry);
    shafts.forEach((shaft, k) => { shaft.geometry = rests[k] ?? wholes[k]; });
    // (drawn twice: the engine shows a change of what's drawn a frame late)
    drawFrame(lab);
    const without = drawFrame(lab).pixels;
    shafts.forEach((shaft, k) => { shaft.geometry = wholes[k]; });
    for (const rest of rests) rest?.dispose();
    let changed = 0;
    for (let pixel = 0; pixel < shown.length; pixel += 4) {
      if (apartAt(pixel, shown, without) > THROUGH_APART) changed++;
    }
    if (changed < LEAST_CHANGED) {
      throw new Error(`lab: village: its shaft taken out changed ${changed} pixels: it never left the frame`);
    }
    let through = 0;
    let read = 0;
    for (const place of capitalPlaces(G.camera.position)) {
      const pixel = pixelOf(place, canvas.width, canvas.height);
      if (pixel === null) continue;
      read++;
      if (apartAt(pixel, shown, without) > THROUGH_APART) through++;
    }
    return { through, read, shot };
  } finally {
    capital.depthWrite = true;
    capital.needsUpdate = true;
    RUST.tune.houseRule = rule;
    RUST.tune.houseSmooth = smooth;
  }
}

/** Stood behind a portico's column from above, it shows, ghost or whole, over the wall past it, its capital not left in
 *  the air (from play, "this geometry is messed up"). */
export async function columnsStayGhosts(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  const columnLeft = RUST.tune.columnLeft;
  const houseLeft = RUST.tune.houseLeft;
  holdHour(12);
  holdColumnsUnderWalls(canary);
  try {
    await viewBy(lab, 'top');
    const columnAt = new Vec3(TERRACE.x + COLUMN_ACROSS, TERRACE.high + COLUMN_READ_UP, COLUMN_Z);
    await standAt(lab, columnAt.x, columnAt.z - BEHIND_COLUMN, Math.PI);
    // (the fault as it was: the column thinned away to nothing instead of staying a visible ghost)
    const { depths } = columnParts();
    const heldVisible = depths.map((mesh) => mesh.visible);
    if (canary) {
      for (const mesh of depths) mesh.visible = false;
      RUST.tune.columnLeft = 0;
      RUST.tune.houseLeft = 0;
    }
    const shown = ghostShown(lab, columnAt);
    RUST.tune.columnLeft = columnLeft;
    RUST.tune.houseLeft = houseLeft;
    depths.forEach((mesh, at) => {
      mesh.visible = heldVisible[at];
    });
    const line = `a portico's column with him behind it: ${(shown * 100).toFixed(0)}% shown`;
    const wrong = shown < LEAST_GHOST;
    const shot = await lab.screen('behind a portico\'s column', []);
    const seen = await capitalOverItsShaft(lab, canary);
    const capitalLine = `the shaft's top seen through its capital at ${seen.through} of ${seen.read} places`;
    const capitalWrong = seen.through > 0;
    const lines = [line, capitalLine];
    if (canary) return { lines, problems: [], caught: wrong && capitalWrong, moments: [] };
    const problems = [...(wrong ? [line] : []), ...(capitalWrong ? [capitalLine] : [])];
    return { lines, problems, caught: null, moments: [shot, seen.shot] };
  } finally {
    RUST.tune.columnLeft = columnLeft;
    RUST.tune.houseLeft = houseLeft;
    holdColumnsUnderWalls(false);
    holdHour(null);
    faceCamera(0);
    await viewBy(lab, kept);
  }
}

/** The crypt portal's sheet, as it stands in the village. */
function cryptSheet(): Mesh {
  const place = portalPlace('crypt');
  let nearest: Mesh | null = null;
  let nearestOff = Infinity;
  G.scene.traverseVisible((object) => {
    const mesh = object as Mesh;
    // (its uniforms kept on the mesh, `portalMembrane`: the node material it's drawn with has none of three's)
    const uniforms = mesh.userData.portal as Record<string, unknown> | undefined;
    if (!mesh.isMesh || !uniforms?.uArch || !uniforms.uPower) return;
    const at = mesh.getWorldPosition(new Vec3());
    const off = Math.hypot(at.x - place.x, at.z - place.z);
    if (off < nearestOff) {
      nearest = mesh;
      nearestOff = off;
    }
  });
  if (!nearest || nearestOff > 2) throw new Error('lab: village: the crypt\'s portal sheet wasn\'t found');
  return nearest;
}

/** The pixels over the middle of `sheet`, each a place in the frame's array. */
function sheetPixels(sheet: Mesh, width: number, height: number): number[] {
  const corners = sheet.geometry.getAttribute('position') as Attribute;
  const size = new Box3().setFromBufferAttribute(corners);
  const pixels = new Set<number>();
  const across = size.max.x;
  const up = size.max.y;
  const steps = 60;
  for (let a = -steps; a <= steps; a++) {
    for (let b = -steps; b <= steps; b++) {
      const local = new Vec3((a / steps) * across * SHEET_READ.across, (b / steps) * up * SHEET_READ.up, 0);
      const pixel = pixelOf(sheet.localToWorld(local), width, height);
      if (pixel === null) continue;
      const column = (pixel / 4) % width;
      const row = Math.floor(pixel / 4 / width);
      if (column % SHEET_STRIDE === 0 && row % SHEET_STRIDE === 0) pixels.add(pixel);
    }
  }
  return [...pixels];
}

/** the rays a side sent from the camera at the sheet's middle, for what stands before it */
const BEFORE_RAYS = 9;

/** Whether `object` and everything it's under are shown (three's rays meet hidden places too). */
function shownInWorld(object: Node): boolean {
  for (let at: Node | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** What stands between the camera and the sheet's middle, shown: met by a ray from the camera before the sheet. A
 *  street lamp's post before the gate hid 7.8% of it, as it should: the check is of what's past it. */
function beforeTheSheet(sheet: Mesh): Node[] {
  const corners = sheet.geometry.getAttribute('position') as Attribute;
  const size = new Box3().setFromBufferAttribute(corners);
  const eye = G.camera.getWorldPosition(new Vec3());
  const ray = new Raycaster();
  const before = new Set<Node>();
  for (let a = 0; a < BEFORE_RAYS; a++) {
    for (let b = 0; b < BEFORE_RAYS; b++) {
      const across = (a / (BEFORE_RAYS - 1) * 2 - 1) * size.max.x * SHEET_READ.across;
      const up = (b / (BEFORE_RAYS - 1) * 2 - 1) * size.max.y * SHEET_READ.up;
      const point = sheet.localToWorld(new Vec3(across, up, 0));
      const reach = eye.distanceTo(point);
      ray.set(eye, point.clone().sub(eye).normalize());
      ray.far = reach - 0.05;
      for (const hit of ray.intersectObject(G.scene, true)) {
        if (shownInWorld(hit.object)) before.add(hit.object);
      }
    }
  }
  return [...before].filter((object) => object !== sheet);
}

/** The share of the sheet's middle the frame shows the same with the sheet hidden: what's drawn over it from past it,
 *  what stands before it hidden. */
function overTheSheet(lab: Lab, sheet: Mesh): number {
  const before = beforeTheSheet(sheet);
  for (const object of before) object.visible = false;
  const canvas = drawFrame(lab);
  const shown = canvas.pixels.slice();
  sheet.visible = false;
  const hidden = drawFrame(lab).pixels;
  sheet.visible = true;
  for (const object of before) object.visible = true;
  const pixels = sheetPixels(sheet, canvas.width, canvas.height);
  if (pixels.length === 0) return 0;
  let same = 0;
  for (const pixel of pixels) {
    let changed = 0;
    for (let part = 0; part < 3; part++) changed += Math.abs(shown[pixel + part] - hidden[pixel + part]);
    if (changed / 3 < SHEET_CHANGE) same++;
  }
  return same / pixels.length;
}

/** Where he stands before the portal (m out from it, m aside), and from what view. */
const PORTAL_STANDS: readonly { out: number; aside: number; view: ViewMode }[] = [
  { out: 7, aside: 0, view: 'third' },
  { out: 10, aside: -3, view: 'third' },
  { out: 10, aside: 3, view: 'third' },
  { out: 5, aside: -2, view: 'top' },
  { out: 5, aside: 2, view: 'top' },
  { out: 9, aside: 0, view: 'top' },
];

/** how far before the sheet the canary's plate stands (m): nearer than a ray's end, so not set aside as before it */
const PLATE_BEFORE = 0.03;

/** An opaque material the scene draws already beside the sheet (the gate's own): a plate in it compiles nothing. */
function gateMaterial(sheet: Mesh): Material {
  let found: Material | null = null;
  sheet.parent?.traverse((object) => {
    const mesh = object as Mesh;
    const material = mesh.material as Material | undefined;
    if (!found && mesh.isMesh && mesh !== sheet && material && !Array.isArray(material) && !material.transparent) {
      found = material;
    }
  });
  if (!found) throw new Error('lab: village: no opaque part of the crypt\'s gate for the canary\'s plate');
  return found;
}

/** The canary's plant: a plate of the sheet's size `PLATE_BEFORE` before it on the camera's side, as a part
 *  drawn over it would be (the engine reads no `renderOrder` and sorts what blends itself: three's order of what
 *  blends among the glows, the plant before, reached nothing). Returns its taking away. */
function plantPlate(sheet: Mesh): () => void {
  const plate = new Mesh(sheet.geometry, gateMaterial(sheet));
  const normal = new Vec3(0, 0, 1).transformDirection(sheet.matrixWorld);
  const toCamera = G.camera.getWorldPosition(new Vec3()).sub(sheet.getWorldPosition(new Vec3()));
  const side = Math.sign(normal.dot(toCamera)) || 1;
  plate.position.copy(sheet.position).addScaledVector(new Vec3(0, 0, 1), side * PLATE_BEFORE);
  plate.quaternion.copy(sheet.quaternion);
  plate.scale.copy(sheet.scale);
  sheet.parent!.add(plate);
  plate.updateMatrixWorld(true);
  return () => {
    plate.removeFromParent();
  };
}

/** Round the portal, nothing past it draws over its sheet. */
export async function portalOverAll(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  holdHour(12);
  const place = portalPlace('crypt');
  const outX = Math.sin(place.facing);
  const outZ = Math.cos(place.facing);
  const lines: string[] = [];
  const moments: Pictured[] = [];
  let worst = 0;
  try {
    for (const stand of PORTAL_STANDS) {
      await viewBy(lab, stand.view);
      const x = place.x + outX * stand.out + outZ * stand.aside;
      const z = place.z + outZ * stand.out - outX * stand.aside;
      await standAt(lab, x, z, place.facing + Math.PI);
      const sheet = cryptSheet();
      G.player.obj.visible = false;
      const unplant = canary ? plantPlate(sheet) : null;
      let share: number;
      try {
        share = overTheSheet(lab, sheet);
      } finally {
        unplant?.();
        G.player.obj.visible = true;
      }
      worst = Math.max(worst, share);
      const over = (share * 100).toFixed(1);
      lines.push(`${stand.view}, ${stand.out} m out, ${stand.aside} aside: ${over}% drawn over the sheet`);
      if (!canary && share === worst) {
        moments.length = 0;
        moments.push(await lab.screen('the crypt\'s portal, where the most stands over its sheet', []));
      }
    }
  } finally {
    holdHour(null);
    faceCamera(0);
    await viewBy(lab, kept);
  }
  const wrong = worst > MOST_OVER_THE_SHEET;
  if (canary) return { lines, problems: [], caught: wrong, moments: [] };
  const problems = wrong ? [`${(worst * 100).toFixed(1)}% over the portal's sheet`] : [];
  return { lines, problems, caught: null, moments };
}
