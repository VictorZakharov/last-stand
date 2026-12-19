// What the hero can see from where he stands, from above (from play, "we have a bug that allows character to see inside
// buildings while staying outside, we need to evaluate cone of possible view (360) and hide the areas player cannot
// possibly see (black out)"): rays all round him against the walls, as far as each goes kept in a strip of a texture, and
// each pixel of the frame fogged as the post chain starts (before the bloom, so nothing unseen glows), its place in the
// world read from the frame's depth. One program, for every renderer; a wall is a line on the floor, so nothing else in
// the scene compiles or draws more. Through the eyes and over the shoulder the camera stands where he does, and walls hide
// what they hide.
import {
  Camera, ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, Mat4, Maths, NearestFilter,
  RedFormat, RepeatWrapping, RGBAFormat, Texture, toHalfFloat, UnsignedByteType, Vec2, Vec4,
} from '../engine/api/index.ts';
import { onWholeView, wholeView } from './wholeView';
import { mistCentre, mistEdge, mistReach, mistRevision } from './mist';

/** A wall as a line on the floor, from (x0, z0) to (x1, z1). */
export interface SightWall { x0: number; z0: number; x1: number; z1: number }

/** A house's roof from above: its middle, its half sides, and its turn about y (as `SightWall`s are turned). */
export interface SightRoof { x: number; z: number; halfW: number; halfD: number; cos: number; sin: number }

/** A door his sight passes through into a room: its middle on its wall's line, the way into the room (a unit), its half
 *  width, how far out from it he looks in through it (m), and optionally the doorway passage thickness (m). */
export interface SightDoor { x: number; z: number; nx: number; nz: number; half: number; reach: number; deep?: number }

/** how many rays go round him, and how far one goes that meets nothing (m) */
const RAYS = 1024;
const FAR = 120;
/** how far he must move for the rays to be cast again (m) */
const MOVED = 0.02;
/** A ray's reach jumping by this much in one cast has passed a corner (m), and what the jump uncovers or covers fades in
 *  place over this long (s). A reach that only slides, as he walks up to a wall, follows at once: eased too, the fog lagged
 *  him past the wall by half a metre, walking; and a reach eased across the jump swept a far place from fog to sight in a
 *  frame all the same. From play, "fog of war should ease in/out, not jerk", "sometimes it's jerking left and right as I'm
 *  walking in straight line": a corner's edge crossed the rays a whole ray at a time, 12 cm a step at 20 m. At 0.5 m a
 *  slide followed at once moved a place 0.35 of the way into sight in a frame as the mage walked past a corner
 *  (`lab village --only fogHoldsSteady`, at most 0.34); at 0.4, 0.33 for every hero. */
const JUMP = 0.4;
const FADES_OVER = 0.22;

/** the rays' strips, four half floats a ray: the band of a jump's nearer and further reach, how much of it is seen, and
 *  its reach as last cast, settled (the hall's sight cone's, `seeSeenFrom` in seeThrough.ts); his in the first row, the
 *  door's he sees through in the second (`DOOR_ROW`) */
const strip = new Uint16Array(RAYS * 4 * 2);
/** Float32 mirror of `strip` so JS readers (`seenAlongRay`) avoid hundreds of thousands of `fromHalfFloat` calls/sec. */
const stripFloat = new Float32Array(RAYS * 4 * 2);
const sightTexture = new DataTexture(strip, RAYS, 2, RGBAFormat, HalfFloatType);
/** Monotonic revision incremented whenever `stripFloat` or sight origin/door uniforms change. */
let revision = 0;
export const sightRevision = (): number => revision;
/** Precomputed unit directions for each of the `RAYS` rays (matching `((i + 0.5) / RAYS - 0.5) * 2π`). */
const RAY_COS = new Float32Array(RAYS);
const RAY_SIN = new Float32Array(RAYS);
const TAU = Math.PI * 2;
for (let i = 0; i < RAYS; i++) {
  const angle = ((i + 0.5) / RAYS - 0.5) * TAU;
  RAY_COS[i] = Math.cos(angle);
  RAY_SIN[i] = Math.sin(angle);
}
const rayScratch = new Float32Array(RAYS);
/** where each row is read, as a texture's v: his rays and the door's */
export const HIS_ROW = 0.25;
export const DOOR_ROW = 0.75;
/** how far inside a door its rays are cast from (m), off its wall's line; and how far past that line what they see
 *  comes in, soft (m) */
const DOOR_IN = 0.05;
export const DOOR_SOFT = 0.3;
/** how much nearer the door than him the room's seen from (m): in the doorway the whole room, and out from it the
 *  wedge through its jambs, all but his own line of sight (a lean of his head). At 1.5 m, anywhere on the portico
 *  the whole room counted as seen and none of it lay in the fog, the walls thinned over it, from play, "whree is fog
 *  of war inside the building ?" */
const WEDGE_FROM = 0.3;
/** how far aside of a door he may stand and still look in through it: its half width and this share of how far out he
 *  stands. Stood against its wall beside it he saw the doorway edge on, and the whole room came out of the fog, the
 *  portico's column before him cleared with it (`lab village --only columnsStayGhosts`) */
const DOOR_ASIDE = 0.25;
// (each ray read alone: filtered, two rays' bands in the middle of their own fades met as a third that neither was)
sightTexture.minFilter = sightTexture.magFilter = NearestFilter;
sightTexture.wrapS = RepeatWrapping;
sightTexture.wrapT = ClampToEdgeWrapping;
sightTexture.needsUpdate = true;

/** each ray's reach before its last jump, its reach as last cast, and how far it has faded from the one to the other */
const from = new Float32Array(RAYS).fill(FAR);
const to = new Float32Array(RAYS).fill(FAR);
const faded = new Float32Array(RAYS).fill(1);

/** Where the roofs are, in a map of the ground: what stands high over what's unseen stays seen on a roof alone. By height
 *  alone a tree's lower crown read as one, bright green over the fog (from play, "and tree leaves should be grey too?"). */
const ROOFS_TEXELS = 512;
export const ROOFS_HALF = 64;
/** how far past its walls a roof reaches (m), and how far it's soft (the eaves) */
const ROOF_EAVES = 1.1;
const roofMap = new Uint8Array(ROOFS_TEXELS * ROOFS_TEXELS);
const roofTexture = new DataTexture(roofMap, ROOFS_TEXELS, ROOFS_TEXELS, RedFormat, UnsignedByteType);
roofTexture.minFilter = roofTexture.magFilter = LinearFilter;
roofTexture.needsUpdate = true;

/** what the map holds within a house's walls, and under its eaves past them: a roof's alpha lets the fog off what's under
 *  it within its walls alone, as a house's inside is always hidden from him. Under the eaves too, the ground past the wall
 *  lay half out of the fog, a strip of green round a house he can't see past (from play, "and here should be all grey,
 *  right ?") */
const WITHIN_WALLS = 255;
/** how far either side of a house's walls the map rises from the one to the other (m) */
const ROOF_RAMP = 1;
const UNDER_EAVES = 127;
/** the roofs last painted, and whether a harness has their eaves count as within their walls, as they did */
let roofsPainted: readonly SightRoof[] = [];
let eavesHeld = false;

/** For a harness (tools/lab): the roofs' eaves letting the fog off what's under them, as they did. */
export function holdEavesAsWithin(held: boolean): void {
  eavesHeld = held;
  paintRoofs(roofsPainted);
}

/** the place's own roofs while a harness has others painted */
let roofsOfPlace: readonly SightRoof[] | null = null;

/** For a harness (tools/lab): `roofs` painted into the map in the place's own stead; `null` paints the place's again. */
export function holdRoofsAs(roofs: readonly SightRoof[] | null): void {
  if (roofs) {
    roofsOfPlace ??= roofsPainted;
    paintRoofs(roofs);
  } else if (roofsOfPlace) {
    paintRoofs(roofsOfPlace);
    roofsOfPlace = null;
  }
}

/** For a harness (tools/lab): the roofs' map at a place on the ground, 0 to 1, read between its texels as a shader
 *  reads it. */
export function roofsMapAt(x: number, z: number): number {
  const texel = (ROOFS_HALF * 2) / ROOFS_TEXELS;
  const column = (x + ROOFS_HALF) / texel - 0.5;
  const row = (z + ROOFS_HALF) / texel - 0.5;
  const column0 = Math.floor(column);
  const row0 = Math.floor(row);
  const at = (c: number, r: number): number => {
    const inColumn = Math.max(0, Math.min(ROOFS_TEXELS - 1, c));
    const inRow = Math.max(0, Math.min(ROOFS_TEXELS - 1, r));
    return roofMap[inRow * ROOFS_TEXELS + inColumn] / 255;
  };
  const acrossColumns = column - column0;
  const acrossRows = row - row0;
  const near = at(column0, row0) * (1 - acrossColumns) + at(column0 + 1, row0) * acrossColumns;
  const far = at(column0, row0 + 1) * (1 - acrossColumns) + at(column0 + 1, row0 + 1) * acrossColumns;
  return near * (1 - acrossRows) + far * acrossRows;
}

/** the height the floors' map's 255 stands for (m): Bulwark's `FLOOR_MAP_TOP` */
export const FLOOR_MAP_TOP = 8;
/** the floors' heights over the ground, a byte a texel of the roofs' map's grid: read by a cover whose floor is the
 *  map's (`Kind.floorMap`), handed to the engine as the roofs' map's second byte (engine/sightFog.ts) */
const floorMap = new Uint8Array(ROOFS_TEXELS * ROOFS_TEXELS);
let floorsPainted = false;

/** The floors' heights painted into their map from `floorAt` (m at a place on the ground), or none. */
function paintFloors(floorAt: ((x: number, z: number) => number) | undefined): void {
  if (!floorAt && !floorsPainted) return;
  floorsPainted = !!floorAt;
  const texel = (ROOFS_HALF * 2) / ROOFS_TEXELS;
  for (let row = 0; row < ROOFS_TEXELS; row++) {
    const z = (row + 0.5) * texel - ROOFS_HALF;
    for (let column = 0; column < ROOFS_TEXELS; column++) {
      const height = floorAt ? floorAt((column + 0.5) * texel - ROOFS_HALF, z) : 0;
      floorMap[row * ROOFS_TEXELS + column] = Math.round(Math.max(0, Math.min(1, height / FLOOR_MAP_TOP)) * 255);
    }
  }
  roofTexture.needsUpdate = true;
}

/** The floors' heights as painted (a byte a texel, `FLOOR_MAP_TOP` at 255), or null while none are. */
export const floorsPaintedNow = (): Uint8Array | null => floorsPainted ? floorMap : null;

/** The roofs painted into their map. */
function paintRoofs(roofs: readonly SightRoof[]): void {
  roofsPainted = roofs;
  roofMap.fill(0);
  const texel = (ROOFS_HALF * 2) / ROOFS_TEXELS;
  for (const roof of roofs) {
    const reach = Math.hypot(roof.halfW, roof.halfD) + ROOF_EAVES;
    const first = (at: number): number => Math.max(0, Math.floor((at - reach + ROOFS_HALF) / texel));
    const last = (at: number): number => Math.min(ROOFS_TEXELS - 1, Math.ceil((at + reach + ROOFS_HALF) / texel));
    for (let row = first(roof.z); row <= last(roof.z); row++) {
      for (let column = first(roof.x); column <= last(roof.x); column++) {
        const dx = (column + 0.5) * texel - ROOFS_HALF - roof.x;
        const dz = (row + 0.5) * texel - ROOFS_HALF - roof.z;
        // (back by the turn `turned` in the village's walls made)
        const alongW = dx * roof.cos - dz * roof.sin;
        const alongD = dx * roof.sin + dz * roof.cos;
        if (Math.abs(alongW) <= roof.halfW + ROOF_EAVES && Math.abs(alongD) <= roof.halfD + ROOF_EAVES) {
          // (how far in from the walls, m, under 0 past them: the map rises with it across `ROOF_RAMP` either side
          // of the walls' line, halfway at the line itself. Read between its texels a ramp is exact, so a line
          // drawn at one value of it is the wall's own, straight on a house turned any way; as two values with a
          // step at the walls it was the texels' staircase, from play "wth is this wave", "same jigsaw blade")
          const inside = Math.min(roof.halfW - Math.abs(alongW), roof.halfD - Math.abs(alongD));
          const share = 0.5 + 0.5 * Math.max(-1, Math.min(1, inside / ROOF_RAMP));
          const value = eavesHeld ? WITHIN_WALLS : Math.round(UNDER_EAVES + (WITHIN_WALLS - UNDER_EAVES) * share);
          const at = row * ROOFS_TEXELS + column;
          roofMap[at] = Math.max(roofMap[at], value);
        }
      }
    }
  }
  roofTexture.needsUpdate = true;
}

/** The uniforms of the frame's sight, the same objects in WebGL's pass and WebGPU's nodes. */
export const SIGHT = {
  tSight: { value: sightTexture as Texture },
  tSightRoofs: { value: roofTexture as Texture },
  /** how much of the fog is on: 0 where it's off, eased in as the view comes down from above */
  uSightOn: { value: 0 },
  uSightFrom: { value: new Vec2() },
  uSightInverse: { value: new Mat4() },
  /** the building that may be shut to him (least x, least z, most x, most z), and how shut it is: eased as he walks in
   *  and out of it */
  uSightSealed: { value: new Vec4(1, 1, 0, 0) },
  uSightShut: { value: 0 },
  /** whether the ground seen through a roof away from him is taken as unseen whatever the rays say (`seenColour`):
   *  0, or 1 under a harness, as it was */
  uSightRoofOne: { value: 0 },
  /** a harness's: a ghost's share of what's under it let off the fog whole, its hue too, as it was */
  uSightHueLetOff: { value: 0 },
  /** the door he sees through, where its rays are cast from and the way into its room (x, z, nx, nz), and how much of
   *  what they see counts: eased in as he comes to see through it and out as he stops */
  uSightDoor: { value: new Vec4(0, 0, 0, 1) },
  uSightDoorOn: { value: 0 },
  /** how much of what he can't see is hidden whole, black, not greyed: a room's that keeps what's past his sight for him
   *  to find (`RoomSight`: the Trials' chamber, from play, "would ruin the surprise") */
  uSightHides: { value: 0 },
};

/** A room's own fog of what he can't see (`Room.sight`): its walls as lines on the floor, what he can't see past them
 *  hidden whole, from above alone, and while the view glides to or from it or anything of the room is on its way
 *  to cut or back (`cut`: eased in with the glide, the chamber showed whole as its walls went, from play "switching
 *  views briefly reveals everything"). */
export interface RoomSight {
  walls: readonly SightWall[];
  /** the floor's height at a place on the ground (m), for what's cut away by the houses' rule over floors of many
   *  heights (`Kind.floorMap`: the Trials' tunnel, its steps and its stair up) */
  floorAt?: (x: number, z: number) => number;
  /** whether any of the room is on its way to cut or back now */
  cut?: () => boolean;
}

/** How far past a wall's near face the fog is whole, none of it nearer than `wallFrom` (m): from a wall's line the place
 *  past it is unseen at once, and it took 2.3 m past the wall to come in, a green band round the hall as he stood in it
 *  (from play, "grass should be grey outside through a wall"). Across a ray its edge is soft instead, by reading the
 *  rays beside it, `edge` m aside at most `edgeAngle` rad (a corner's edge is the only one the wall doesn't stand over).
 *  How high over what's unseen stays seen: from `over` to `roofs` (a house's roof, over its walls), a crown over that
 *  fogged as the ground under it is (from play, "and tree leaves should be grey too?"); over a building shut to him, up
 *  from `overSealed`, its roof's own height whatever it is. What the fog leaves of what's unseen, and how much of its
 *  colour goes to the fog's own (from play, "solid black does not look good": a wedge of black read as a hole in the
 *  picture, where a dim, colourless village still reads as the place he's in). Its light is pressed into a narrow range,
 *  `floor` up to `floor + range` as `light / (light + knee)` goes: only dimmed, its shadows fell to black and its white
 *  walls stayed the brightest thing there (a review). The inside of a building shut to him is fogged as the open is
 *  (`sealed`, `sealedFloor`, the shares of that it keeps: all): at a quarter, the hall's room seen through its thinned
 *  walls was too dark to read as fog at all, a dark room with its torches lit ("whree is fog of war inside the
 *  building ?"); with none it was a pure black mass over him on the terrace, a void (a review). */
export const SIGHT_LOOK = {
  roofNear: 0.8, roofFar: 1.8, eaves: 0.5, eavesBy: 2.5, groundFrom: 0.4, groundTo: 0.7, wallFrom: 0.05, wall: 0.5, edge: 0.6, edgeAngle: 0.12, over: 3.2, roofs: 5.3, overSealed: 8, overSoft: 0.4, ghostFrom: 0.55, ghostTo: 0.8,
  floor: 0.022, range: 0.2, knee: 0.5, sealed: 1, sealedFloor: 1, grey: 0.85,
  tint: [0.72, 0.82, 1] as const,
};

let walls: readonly SightWall[] = [];
let doors: readonly SightDoor[] = [];
let building: Vec4 | null = null;
let castFrom: { x: number; z: number } | null = null;
/** the door whose rays the second row holds, and whether a harness has the doors left out, as they were */
let doorCast: SightDoor | null = null;
let doorsHeldOff = false;
/** whether a harness has the door's rays cast without his line of sight through it, as they were */
let wedgeLeft = false;
/** whether a harness has the door's wedge shift horizontally toward the doorway center even when standing near a jamb */
let wedgeCenteredHeld = false;
let heldOff = false;
/** whether a harness has the rays shown as cast, at once and one read a pixel, as they were */
let heldSharp = false;
/** how far he must move before a harness has the rays cast again (m), or null for `MOVED` */
let heldStep: number | null = null;

/** The walls that stop his sight, the building a wall of which he may be outside (its least x and z, its most), and the
 *  roofs over what they stand round. */
export function sightWalls(
  lines: readonly SightWall[],
  sealedBuilding: Vec4 | null,
  roofs: readonly SightRoof[],
  doorways: readonly SightDoor[] = [],
  floorAt?: (x: number, z: number) => number,
): void {
  walls = lines;
  doors = doorways;
  paintFloors(floorAt);
  paintRoofs(roofs);
  building = sealedBuilding;
  castFrom = null;
  doorCast = null;
  revision++;
  // (none: a box that holds nothing, or the last building's box kept a room's places over it seen)
  if (sealedBuilding) SIGHT.uSightSealed.value.copy(sealedBuilding);
  else SIGHT.uSightSealed.value.set(1, 1, 0, 0);
}

/** For a harness (tools/lab): the doors left out, his rays alone telling what he sees past one, as they did. */
export function holdDoorsOff(off: boolean): void {
  doorsHeldOff = off;
  revision++;
}

/** For a harness (tools/lab): the door's wedge shifted toward the doorway center at the jambs, as it was. */
export function holdDoorWedgeCentered(held: boolean): void {
  wedgeCenteredHeld = held;
  doorCast = null;
  revision++;
}

/** For a harness (tools/lab): the door's rays cast as from the doorway alone, his line of sight through it left out, as
 *  they were (from the next cast). */
export function holdDoorWedgeOff(off: boolean): void {
  wedgeLeft = off;
  doorCast = null;
  revision++;
}

/** The fog held off whatever else asks for it (`lab village --only sightBlacksOut`'s canary). */
/** For a harness (tools/lab): under a ghost, its share let off the fog whole, its hue too, as it was. */
export function holdFogHueLetOff(held: boolean): void {
  SIGHT.uSightHueLetOff.value = held ? 1 : 0;
}

export function holdSightOff(off: boolean): void {
  heldOff = off;
  revision++;
}

/** For a harness (tools/lab): the rays shown as they're cast, at once, as they were (`--only fogHoldsSteady`'s canary). */
export function holdSightSharp(sharp: boolean): void {
  heldSharp = sharp;
  revision++;
}

/** For a harness (tools/lab): the rays cast again only once he has moved `metres`, null as the game casts them
 *  (`--only fogHoldsSteady`'s canary: the fog stepping on the screen as he walks, #1270). */
export function holdSightStep(metres: number | null): void {
  heldStep = metres;
}

/** Nominal visibility in metres under Limited Vision. The rays follow the banks of mist instead of village walls. */
let within: number | null = null;
let lastMist = 0;
/** How far he sees under Limited Vision (m), or null where the fog is the village's. */
export const seenWithin = (): number | null => within;
/** The fog laid round him `metres` out wherever he is (a challenge's run), or as the village has it (null). */
export function seeWithin(metres: number | null): void {
  if (metres === within) return;
  within = metres;
  castFrom = null;
  revision++;
}

/** How far a ray from (x, z) along (dx, dz) goes before a wall. */
function rayReach(x: number, z: number, dx: number, dz: number): number {
  if (within !== null) return mistReach(within, dx, dz);
  let nearest = FAR;
  for (const wall of walls) {
    const ex = wall.x1 - wall.x0;
    const ez = wall.z1 - wall.z0;
    const facing = dx * ez - dz * ex;
    if (Math.abs(facing) < 1e-6) continue;
    const ox = wall.x0 - x;
    const oz = wall.z0 - z;
    const along = (ox * ez - oz * ex) / facing;
    const on = (ox * dz - oz * dx) / facing;
    if (along > 0 && along < nearest && on >= 0 && on <= 1) nearest = along;
  }
  return nearest;
}

/** how far the eye may move between casts for the rays to fade as they jump (m): further, as it moves across a door's
 *  line (`sightEyeZ` in game/village.ts), a ray of an angle runs along another line from there, and each is cast as it
 *  is, at once */
const EYE_JUMPS = 0.3;

/** The rays cast again from (x, z), where they were last cast from (ox, oz): a jump fades from where the ray stood, a
 *  slide moves its band with it. With the eye moved past `EYE_JUMPS`, each ray as it is now: faded from its reach by
 *  its angle alone, a reach from the other side of the hall's door line was another line's, and the portico's columns,
 *  seen from both, went into the fog in a frame and came back over the fade (`lab village --only hallEntrySteady`);
 *  faded from what was shown along its own line, found by rounds along it, a frame of it stood brighter. */
/** Fills `rayScratch` with the nearest wall reach for all `RAYS` rays from `(x, z)` by sweeping only the angular arc
 *  spanned by each wall segment (~15 rays/wall vs 1,024), falling back to a full sweep when `(x, z)` is nearly collinear
 *  with a wall. Bit-for-bit equivalent to calling `rayReach` for every ray. */
function castAllWallRays(x: number, z: number): void {
  rayScratch.fill(FAR);
  for (let w = 0; w < walls.length; w++) {
    const wall = walls[w];
    const ox = wall.x0 - x;
    const oz = wall.z0 - z;
    const ex = wall.x1 - wall.x0;
    const ez = wall.z1 - wall.z0;
    const ox1 = wall.x1 - x;
    const oz1 = wall.z1 - z;
    const a0 = Math.atan2(oz, ox);
    const a1 = Math.atan2(oz1, ox1);
    let d = a1 - a0;
    if (d > Math.PI) d -= TAU;
    else if (d <= -Math.PI) d += TAU;
    let i0: number, i1: number;
    if (Math.abs(d) > Math.PI - 0.05) {
      i0 = 0;
      i1 = RAYS - 1;
    } else {
      const lo = d >= 0 ? a0 : a1;
      const hi = d >= 0 ? a0 + d : a1 - d;
      i0 = Math.floor((lo / TAU + 0.5) * RAYS - 0.5) - 1;
      i1 = Math.ceil((hi / TAU + 0.5) * RAYS - 0.5) + 1;
      if (i1 - i0 >= RAYS) { i0 = 0; i1 = RAYS - 1; }
    }
    const crossO = ox * ez - oz * ex;
    for (let k = i0; k <= i1; k++) {
      const i = (k + RAYS * 2) & (RAYS - 1);
      const dx = RAY_COS[i];
      const dz = RAY_SIN[i];
      const facing = dx * ez - dz * ex;
      if (Math.abs(facing) < 1e-6) continue;
      const along = crossO / facing;
      if (along <= 0 || along >= rayScratch[i]) continue;
      const on = (ox * dz - oz * dx) / facing;
      if (on >= 0 && on <= 1) rayScratch[i] = along;
    }
  }
}

function castRays(x: number, z: number, ox: number, oz: number): void {
  const jumped = Math.hypot(x - ox, z - oz) > EYE_JUMPS;
  if (within === null) castAllWallRays(x, z);
  for (let i = 0; i < RAYS; i++) {
    // (as the shader reads them: an angle by `atan(z, x)`, from -pi to pi over the strip, a ray at a texel's middle)
    const now = within === null ? rayScratch[i] : within * mistEdge(((i + 0.5) / RAYS - 0.5) * TAU);
    const change = now - to[i];
    if (jumped || within !== null) {
      from[i] = now;
      faded[i] = 1;
    } else if (Math.abs(change) <= JUMP) from[i] += change;
    else if (faded[i] >= 1) {
      from[i] = to[i];
      faded[i] = 0;
    } else if ((now - to[i]) * (to[i] - from[i]) < 0) {
      // (a jump back within a fade goes on from where it had come to; one further on goes on as it was: begun again at
      // each, a ray along a wall he's crossing the line of, which jumps every frame, took a place to and fro)
      from[i] = to[i];
      faded[i] = 1 - faded[i];
    }
    to[i] = now;
  }
}

/** Each ray's fade taken on by `by`, and the strip written if anything changed. */
function showRays(moved: boolean, by: number): void {
  let any = moved;
  for (let i = 0; i < RAYS; i++) {
    if (faded[i] < 1) {
      any = true;
      faded[i] = heldSharp ? 1 : Math.min(1, faded[i] + by);
    }
  }
  if (!any) return;
  for (let i = 0; i < RAYS; i++) {
    const growing = to[i] > from[i];
    const r0 = growing ? from[i] : to[i];
    const r1 = growing ? to[i] : from[i];
    const r2 = growing ? faded[i] : 1 - faded[i];
    const r3 = to[i];
    const base = i * 4;
    stripFloat[base] = r0;
    stripFloat[base + 1] = r1;
    stripFloat[base + 2] = r2;
    stripFloat[base + 3] = r3;
    strip[base] = toHalfFloat(r0);
    strip[base + 1] = toHalfFloat(r1);
    strip[base + 2] = toHalfFloat(r2);
    strip[base + 3] = toHalfFloat(r3);
  }
  revision++;
  sightTexture.needsUpdate = true;
}

/** The nearest door he sees through from (x, z): him outside it, before it (`DOOR_ASIDE`) within its reach, no wall
 *  between him and its middle. */
function doorSeenFrom(x: number, z: number): SightDoor | null {
  let seen: SightDoor | null = null;
  let nearest = Infinity;
  for (const door of doors) {
    const dx = door.x - x;
    const dz = door.z - z;
    const away = Math.hypot(dx, dz);
    const out = dx * door.nx + dz * door.nz;
    const aside = Math.abs(dx * door.nz - dz * door.nx);
    const before = out > 0 && aside <= door.half + out * DOOR_ASIDE;
    if (!before || away < 0.01 || away > door.reach || away >= nearest) continue;
    if (rayReach(x, z, dx / away, dz / away) < away) continue;
    seen = door;
    nearest = away;
  }
  return seen;
}

/** How far a ray from (x, z) along (dx, dz) goes before it leaves what's seen from (hx, hz) through the door: the wedge
 *  between the lines from there through its outer and (when `withDepth`) inner jambs. */
function wedgeReach(
  door: SightDoor,
  hx: number,
  hz: number,
  x: number,
  z: number,
  dx: number,
  dz: number,
  withDepth: boolean,
): number {
  let nearest = FAR;
  const depths = withDepth && door.deep ? [0, door.deep] : [0];
  for (const depth of depths) {
    for (const side of [-1, 1]) {
      const ex = door.x - door.nz * door.half * side + door.nx * depth - hx;
      const ez = door.z + door.nx * door.half * side + door.nz * depth - hz;
      if (withDepth) {
        // (jambs at or behind (hx, hz) along the doorway cannot block forward sight through it)
        if (ex * door.nx + ez * door.nz <= 0.01) continue;
        const inX = side * ez;
        const inZ = -side * ex;
        const s0 = (x - hx) * inX + (z - hz) * inZ;
        if (s0 <= 0) return 0;
        const sd = dx * inX + dz * inZ;
        if (sd < -1e-6) {
          const along = s0 / -sd;
          if (along < nearest) nearest = along;
        }
      } else {
        const facing = ex * dz - ez * dx;
        if (Math.abs(facing) < 1e-6) continue;
        const along = -(ex * (z - hz) - ez * (x - hx)) / facing;
        if (along > 0 && along < nearest) nearest = along;
      }
    }
  }
  return nearest;
}

/** The door's rays cast into its second row, from just inside its inner jambs, each as far as the room's walls and
 *  his line of sight through its jambs from (hx, hz) let it: past the jambs' lines from him he sees none of the room
 *  (from play, "new thinning ignores line of sight": from the stair the whole room came out of the fog and the wall
 *  over the door opened from end to end). */
function castDoor(door: SightDoor, hx: number, hz: number): void {
  const deep = door.deep ?? 0;
  const x = door.x + door.nx * (deep + DOOR_IN);
  const z = door.z + door.nz * (deep + DOOR_IN);
  const row = RAYS * 4;
  let ax = hx;
  let az = hz;
  let wedged = !wedgeLeft;
  const withDepth = !wedgeCenteredHeld;
  if (wedgeCenteredHeld) {
    // (legacy pull toward doorway middle along with outer-only jamb check, for `--canary`)
    const out = -((hx - door.x) * door.nx + (hz - door.z) * door.nz);
    const fromDoor = out > WEDGE_FROM ? (out - WEDGE_FROM) / out : 0;
    ax = door.x + (hx - door.x) * fromDoor;
    az = door.z + (hz - door.z) * fromDoor;
    wedged = !wedgeLeft && fromDoor > 0;
  }
  if (within === null) castAllWallRays(x, z);
  const halfOne = toHalfFloat(1);
  for (let i = 0; i < RAYS; i++) {
    const dx = RAY_COS[i];
    const dz = RAY_SIN[i];
    const wallHit = within === null ? rayScratch[i] : mistReach(within, dx, dz);
    const seen = Math.min(wallHit, wedged ? wedgeReach(door, ax, az, x, z, dx, dz, withDepth) : FAR);
    const reach = toHalfFloat(seen);
    const base = row + i * 4;
    stripFloat[base] = seen;
    stripFloat[base + 1] = seen;
    stripFloat[base + 2] = 1;
    stripFloat[base + 3] = seen;
    strip[base] = reach;
    strip[base + 1] = reach;
    strip[base + 2] = halfOne;
    strip[base + 3] = reach;
  }
  SIGHT.uSightDoor.value.set(x, z, door.nx, door.nz);
  revision++;
  sightTexture.needsUpdate = true;
}

/** The door he sees through cast and eased in, `rate` a share a frame: what he sees through a doorway is the room as
 *  seen from the doorway (from play, "is hall is tall, I need to see tall from top down, from entrance, so no slanted
 *  walls that make it small"; "the character will see closest interior walls, but not the wall behind it"). By his rays
 *  alone, the door's jambs cut the room's floor beside the door out of what he saw, two dark wedges either side that
 *  read as slanted walls narrowing the hall ("you should not be ignoring the door, in field of view calc"). */
function seeThroughDoor(x: number, z: number, rate: number, moved: boolean): void {
  const door = doorsHeldOff || within !== null ? null : doorSeenFrom(x, z);
  if (door && (door !== doorCast || moved)) {
    castDoor(door, x, z);
    doorCast = door;
  }
  const on = SIGHT.uSightDoorOn;
  const prevOn = on.value;
  on.value += Math.max(-rate, Math.min(rate, (door ? 1 : 0) - on.value));
  if (on.value !== prevOn) revision++;
}

/** The hero at (x, z), the requested share of fog (0 to 1), and the most it may change in this frame of `dt` seconds. */
export function seeFrom(x: number, z: number, wanted: number, rate: number, dt: number): void {
  if (within !== null) ({ x, z } = mistCentre());
  const target = heldOff ? 0 : within !== null ? 1 : wanted;
  fogAsked += Math.max(-rate, Math.min(rate, target - fogAsked));
  // (none of it drawn in a whole view, the game's own eased on underneath: `core/wholeView.ts`)
  SIGHT.uSightOn.value = wholeView() ? 0 : fogAsked;
  if (fogAsked <= 0) return;
  const moved = !castFrom || Math.hypot(castFrom.x - x, castFrom.z - z) > (heldStep ?? MOVED)
    || (within !== null && mistRevision() !== lastMist);
  if (moved) {
    if (within !== null) lastMist = mistRevision();
    castRays(x, z, castFrom?.x ?? x, castFrom?.z ?? z);
    castFrom = { x, z };
  }
  showRays(moved, dt / FADES_OVER);
  seeThroughDoor(x, z, rate, moved);
  const prevFromX = SIGHT.uSightFrom.value.x;
  const prevFromZ = SIGHT.uSightFrom.value.y;
  SIGHT.uSightFrom.value.set(x, z);
  if (x !== prevFromX || z !== prevFromZ) revision++;
  const inside = building && x > building.x && x < building.z && z > building.y && z < building.w;
  const shut = SIGHT.uSightShut;
  shut.value += Math.max(-rate, Math.min(rate, (building && !inside && within === null ? 1 : 0) - shut.value));
}

/** how near a door he stands for the wall it's in to open whole (m), and how far for none of that */
export const DOOR_WHOLE = { within: 3.2, past: 5.2 };

/** How far he stands before the door whose inner sill's middle is (x, z), seeing in through it, 0 to 1: all of
 *  it on the porch by the door, none from further off (from the hall's stair he sees a wedge of the room, and
 *  its front wall opens over that alone). Eased by the door's own share (`uSightDoorOn`) and by his walk. The
 *  wall with that door in it opens whole by this share (`engine/seeKinds.ts`; from play, "he just needs to
 *  see whole wall behind it"), and its room is drawn whole meanwhile (`world/hallPortal.ts`). */
export function seesInAt(x: number, z: number, room?: readonly [number, number, number, number]): number {
  // (and stood aside of the door, by his own rays through it into `room`: at the lectern beside the hall's
  // door the wall opened over the wedge of floor he saw past the jamb alone, a slanted ghost on one side of
  // the door, from play "also glitch on right side")
  const aside = room && seesIntoRoom(room) ? 1 : 0;
  const cast = SIGHT.uSightDoor.value;
  const before = Math.hypot(cast.x - x, cast.y - z) > 1.5 ? 0 : SIGHT.uSightDoorOn.value;
  return Math.max(before, aside) * nearDoorAt(x, z);
}

/** How near the door whose inner sill's middle is (x, z) he stands, 0 to 1 (`DOOR_WHOLE`), whichever side of it:
 *  stood in the room by its door he sees out as he saw in, and the wall opens whole the same (from play, "same
 *  problem but the other way around"). */
export function nearDoorAt(x: number, z: number): number {
  const from = SIGHT.uSightFrom.value;
  const away = Math.hypot(from.x - x, from.y - z);
  return Math.min(1, Math.max(0, (DOOR_WHOLE.past - away) / (DOOR_WHOLE.past - DOOR_WHOLE.within)));
}

/** how far the game has the fog on (0 to 1): `uSightOn`, but in a whole view, which draws none */
let fogAsked = 0;
onWholeView((whole) => {
  SIGHT.uSightOn.value = whole ? 0 : fogAsked;
});

/** Whether the fog lies over (x, z), from where the rays were last cast (a thing in it needn't move). */
export function inTheFog(x: number, z: number): boolean {
  if (SIGHT.uSightOn.value < 0.5 || !castFrom) return false;
  const dx = x - castFrom.x;
  const dz = z - castFrom.z;
  const away = Math.hypot(dx, dz);
  if (away < 0.3) return false;
  if (away <= rayReach(castFrom.x, castFrom.z, dx / away, dz / away) + SIGHT_LOOK.wall) return false;
  return seenThroughDoorAt(x, z) <= 0;
}

/** How far (x, z) is seen through the door he sees through, 0 to 1, as `SIGHT_GLSL` reads its row. */
function seenThroughDoorAt(x: number, z: number): number {
  const door = SIGHT.uSightDoor.value;
  const on = SIGHT.uSightDoorOn.value;
  if (on <= 0) return 0;
  const dx = x - door.x;
  const dz = z - door.y;
  const past = Maths.smoothstep(dx * door.z + dz * door.w, -DOOR_SOFT, 0);
  return past > 0 ? seenAround(dx, dz, 1) * past * on : 0;
}

const SEEN_SPAN = SIGHT_LOOK.wall - SIGHT_LOOK.wallFrom;
function seenPast(away: number, reach: number): number {
  const past = (away - reach - SIGHT_LOOK.wallFrom) / SEEN_SPAN;
  if (past <= 0) return 1;
  if (past >= 1) return 0;
  return 1 - past * past * (3 - 2 * past);
}

/** How far a place `away` m off is seen along the ray at `across` (a share of the strip) of `row` (0 his, 1 the door's),
 *  as `seenAlong` reads it. */
function seenAlongRay(across: number, away: number, row: number): number {
  const ray = (((Math.floor(across * RAYS) % RAYS) + RAYS) & (RAYS - 1)) + row * RAYS;
  const base = ray * 4;
  const nearer = seenPast(away, stripFloat[base]);
  const further = seenPast(away, stripFloat[base + 1]);
  return nearer + (further - nearer) * stripFloat[base + 2];
}

/** For a harness (tools/lab): how far (x, z) is seen now, 0 to 1, as `SIGHT_GLSL` reads it off the rays (a harness can't
 *  draw a grid of places a frame). */
export function seenShareAt(x: number, z: number): number {
  const place = SIGHT.uSightFrom.value;
  return Math.max(seenAround(x - place.x, z - place.y, 0), seenThroughDoorAt(x, z));
}

/** How far a place (dx, dz) off a row's rays' middle is seen, read soft across the rays as `SIGHT_GLSL` reads it. */
function seenAround(dx: number, dz: number, row: number): number {
  const away = Math.hypot(dx, dz);
  const across = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5;
  const aside = Math.min(SIGHT_LOOK.edge / Math.max(away, 0.01), SIGHT_LOOK.edgeAngle) / (Math.PI * 2);
  let open = 0;
  for (let tap = -4; tap <= 4; tap++) open += seenAlongRay(across + (aside * tap) / 4, away, row) / 9;
  return open;
}

/** how far apart a room's floor is tried for whether he sees any of it (m), how far in from its walls (past the
 *  fog's soft end beyond a wall, `SIGHT_LOOK.wall`, which sees no room), and how far seen a place counts */
const ROOM_SEEN = { step: 0.7, inset: 0.9, share: 0.5 };
/** per-room cache of `seesIntoRoom`: `SeeKinds.write` queries multiple wall boxes every frame, so a single-entry
 *  cache thrashed and re-sampled every room's floor grid on every frame */
const roomSeenCache = new Map<string, { state: string; seen: boolean }>();

/** Whether he sees any of the floor of `room` (its least x and z, its most) from where he stands, by the rays:
 *  in it, or through a door or a gap from outside it. A roof over a room he sees into is gone whole (the
 *  owner's rule: "if player can see inside the home (anything), we will thin whole roof 100%"). Tried again
 *  only when he or the door's rays have moved. */
export function seesIntoRoom(room: readonly [number, number, number, number]): boolean {
  if (SIGHT.uSightOn.value <= 0) return false;
  const from = SIGHT.uSightFrom.value;
  const door = SIGHT.uSightDoor.value;
  const on = SIGHT.uSightDoorOn.value;
  const roomKey = `${room[0]},${room[1]},${room[2]},${room[3]}`;
  const state = `${revision}:${from.x.toFixed(2)},${from.y.toFixed(2)},${door.x.toFixed(2)},${door.y.toFixed(2)},${on.toFixed(2)}`;
  const cached = roomSeenCache.get(roomKey);
  if (cached && cached.state === state) return cached.seen;
  let seen = false;
  const { step, inset, share } = ROOM_SEEN;
  for (let x = room[0] + inset; x <= room[2] - inset && !seen; x += step) {
    for (let z = room[1] + inset; z <= room[3] - inset; z += step) {
      if (seenShareAt(x, z) < share) continue;
      seen = true;
      break;
    }
  }
  if (cached) {
    cached.state = state;
    cached.seen = seen;
  } else {
    roomSeenCache.set(roomKey, { state, seen });
  }
  return seen;
}

/** The frame's camera told to the fog, as it's about to be drawn. */
export function aimSight(camera: Camera): void {
  if (SIGHT.uSightOn.value <= 0) return;
  camera.updateMatrixWorld();
  SIGHT.uSightInverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
}

/** WebGL's pass: `colour` at `uv` as he sees it, in the fog where he can't. */
export const SIGHT_GLSL = /* glsl */`
  uniform sampler2D tSight; uniform sampler2D tSightDepth; uniform sampler2D tSightRoofs; uniform float uSightOn; uniform vec2 uSightFrom;
  uniform mat4 uSightInverse; uniform vec4 uSightSealed; uniform float uSightShut; uniform float uSightRoofOne; uniform float uSightHueLetOff;
  uniform vec4 uSightDoor; uniform float uSightDoorOn;
  float seenAlong(float across, float away, float row) {
    vec3 ray = texture2D(tSight, vec2(across, row)).rgb;
    float nearer = 1.0 - smoothstep(ray.r + ${SIGHT_LOOK.wallFrom.toFixed(2)}, ray.r + ${SIGHT_LOOK.wall.toFixed(2)}, away);
    float further = 1.0 - smoothstep(ray.g + ${SIGHT_LOOK.wallFrom.toFixed(2)}, ray.g + ${SIGHT_LOOK.wall.toFixed(2)}, away);
    return mix(nearer, further, ray.b);
  }
  // (how far a place \`to\` off a row's rays' middle is seen, soft across the rays only: the strip read ray by ray)
  float seenAround(vec2 to, float row) {
    float away = length(to);
    if (away < 0.3) return 1.0;
    float across = atan(to.y, to.x) / ${(Math.PI * 2).toFixed(6)} + 0.5;
    float aside = min(${SIGHT_LOOK.edge.toFixed(2)} / away, ${SIGHT_LOOK.edgeAngle.toFixed(2)}) / ${(Math.PI * 2).toFixed(6)};
    float open = 0.0;
    for (int tap = -4; tap <= 4; tap++) open += seenAlong(across + aside * float(tap) * 0.25, away, row);
    return open / 9.0;
  }
  vec3 seenColour(vec3 colour, vec2 uv, float under) {
    if (uSightOn <= 0.0) return colour;
    float depth = texture2D(tSightDepth, uv).r;
    if (depth >= 0.99999) return colour;
    vec4 world = uSightInverse * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec3 place = world.xyz / world.w;
    vec2 to = place.xz - uSightFrom;
    // (atan(0, 0) is undefined, and NaN smears over the frame in the bloom)
    float away = length(to);
    if (away < 0.3) return colour;
    float open = seenAround(to, ${HIS_ROW.toFixed(2)});
    // (past the door he sees through, the room as seen from the doorway: \`seeThroughDoor\`)
    if (uSightDoorOn > 0.0) {
      vec2 fromDoor = place.xz - uSightDoor.xy;
      float pastDoor = smoothstep(${(-DOOR_SOFT).toFixed(2)}, 0.0, dot(fromDoor, uSightDoor.zw));
      if (pastDoor > 0.0) open = max(open, seenAround(fromDoor, ${DOOR_ROW.toFixed(2)}) * pastDoor * uSightDoorOn);
    }
    // (the ground seen through a roof is by the rays, green where he sees it, the owner's choice: taken as unseen
    // there, with the ghost of a far wall through a roof, the ground he saw past a house's corner lay grey under its roof)
    float offGround = smoothstep(${SIGHT_LOOK.groundFrom.toFixed(2)}, ${SIGHT_LOOK.groundTo.toFixed(2)}, place.y);
    float throughRoof = (1.0 - smoothstep(0.9, 0.99, under))
      * smoothstep(${SIGHT_LOOK.roofNear.toFixed(2)}, ${SIGHT_LOOK.roofFar.toFixed(2)}, away) * (1.0 - offGround);
    open *= 1.0 - uSightRoofOne * throughRoof;
    float inIt = step(uSightSealed.x, place.x) * step(place.x, uSightSealed.z)
      * step(uSightSealed.y, place.z) * step(place.z, uSightSealed.w);
    float shut = inIt * uSightShut;
    float over = mix(${SIGHT_LOOK.over.toFixed(2)}, ${SIGHT_LOOK.overSealed.toFixed(2)}, shut);
    float above = smoothstep(over, over + ${SIGHT_LOOK.overSoft.toFixed(2)}, place.y);
    float roof = texture2D(tSightRoofs, place.xz / ${(ROOFS_HALF * 2).toFixed(1)} + 0.5).r;
    // (read through a roof, by what's under it, eaves and all: fogged whole past its walls, the roof's own colour went
    // with it, and its eaves stood round it as a dark plate, a review)
    // (and a thinned column's own share, whatever lies past it: fogged with the wall behind it, its ghost stood as a dark
    // slab over the portico, "without 'slanted roof' on it"; none under it is a ghost left whole, fogged as itself)
    float ghostShare = (1.0 - smoothstep(0.9, 0.99, under)) * smoothstep(0.01, 0.05, under);
    // (ground outside every roof's eaves that he can't see is fogged whole, whatever ghost lies over it in the picture: by a
    // far roof's share, its overhang let the grass under it through as green, from play, "still seeing green where
    // character cannot see", \`--only fogPastCottages\`)
    float pastRoofs = (1.0 - offGround) * (1.0 - smoothstep(0.01, 0.05, roof));
    float ghosted = max(throughRoof, ghostShare) * (1.0 - pastRoofs);
    float letOff = mix(1.0, under, max(smoothstep(0.6, 0.9, roof), ghosted));
    if (inIt <= 0.0) {
      above *= min(roof * 2.0, 1.0) * (1.0 - smoothstep(${SIGHT_LOOK.roofs.toFixed(2)},
        ${(SIGHT_LOOK.roofs + SIGHT_LOOK.overSoft).toFixed(2)}, place.y));
    }
    float light = dot(colour, vec3(0.2126, 0.7152, 0.0722));
    vec3 tint = vec3(${SIGHT_LOOK.tint.map((part) => part.toFixed(2)).join(', ')});
    float pressed = ${SIGHT_LOOK.range.toFixed(3)} * light / (light + ${SIGHT_LOOK.knee.toFixed(3)});
    float kept = mix(${SIGHT_LOOK.floor.toFixed(3)} + pressed, ${(SIGHT_LOOK.floor * SIGHT_LOOK.sealedFloor).toFixed(3)} + pressed * ${SIGHT_LOOK.sealed.toFixed(3)}, shut);
    // (under a ghost, its share of the light alone is let off the fog, never its hue: a roof's pixel is roof and ground
    // blended, and fogged by the ground's share alone, the roof's share of the grass under it stayed green, another
    // green under each ghost and each count of them, from play, "not the same greyness of grass at different angles";
    // \`--only fogOneGrey\`)
    float keptUnder = mix(light, kept, letOff);
    vec3 fogged = mix(colour * keptUnder / max(light, 0.001), tint * keptUnder, ${SIGHT_LOOK.grey.toFixed(2)});
    vec3 shown = mix(colour, fogged, (1.0 - max(open, above)) * uSightOn);
    // (only where the place read is the ground's: a ghost that keeps its depth, a wall open round him, is read at
    // its own place, unseen, whatever shows through it, and the grass he sees past the wall he stands at went grey
    // under its hole, from play, "this grass should be green right ?"; there its share lets the fog off whole, as
    // it did)
    // (from over the grass's blades, which stand to half a metre: by groundFrom, their tips under a roof stayed green)
    float byItsShare = max(smoothstep(${SIGHT_LOOK.ghostFrom.toFixed(2)}, ${SIGHT_LOOK.ghostTo.toFixed(2)}, place.y),
      uSightHueLetOff);
    if (byItsShare > 0.0) {
      vec3 whole = mix(colour * kept / max(light, 0.001), tint * kept, ${SIGHT_LOOK.grey.toFixed(2)});
      shown = mix(shown, mix(colour, whole, (1.0 - max(open, above)) * uSightOn * letOff), byItsShare);
    }
    // (the eaves, past its walls, in the fog's hue and their own light: the lit grass under them stood green round the
    // roof; where a roof's map reaches alone, as a column's ghost tells its share too, and fogged so, it stood dark. To
    // the map's last trace: from 0.1, the eave's outer edge, where the map fades out, stood green, \`--only fogUnderEaves\`)
    float eaves = throughRoof * (1.0 - smoothstep(0.6, 0.9, roof)) * smoothstep(0.01, 0.05, roof)
      * uSightOn * (1.0 - open);
    return mix(shown, tint * light * ${SIGHT_LOOK.eaves.toFixed(2)}, eaves * min(under * ${SIGHT_LOOK.eavesBy.toFixed(1)}, 1.0));
  }
`;
