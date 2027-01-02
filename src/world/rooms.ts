// The rooms' kit: what every house's room is built of (world/houses/<id>.ts builds each, data/houses/<id>.ts says its
// cottage, its size and what stands in it; world/houses.ts finds them, game/rooms.ts takes the hero in and out). Each
// room is built once at boot beside the places and shown in the village's stead (`Arena.showRoom`), as the hall of
// heroes' room is: a timber-framed room under beams, plastered over a panelled wainscot, on a plank floor (`begin`,
// `finish`), lit warm by a hearth's fire and a chandelier (its two lights casting the still shadows), candles, lanterns
// and sconces: as a biome, 10 point lights, two casting, so showing one compiles nothing the village's programs don't
// have; warmed with the `rooms` need (game/warmup.ts). Its furniture is here to share (tables, benches, bookcases,
// barrels, banners, boards written on). The walls and the ceiling the camera stands outside of aren't drawn
// (`cutAway`): from above the room is seen as a dollhouse, and over the shoulder the camera's boom stops at the walls
// (`Room.wall`).
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, LitMaterial, Material, Mesh,
  Node, Outline, PointLight, Texture, UnlitMaterial, Vec2, Vec3,
  type Geometry,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { TavernKeeper } from './tavernKeeper';
import type { Keeper } from '../entities/models/keeper';
import type { Player } from '../entities/player';
import type { Scholar } from '../entities/models/scholar';
import type { Rounds } from './scholarRounds';
import type { AreaSight } from '../core/areaSight';
import { HOUSES, roomAt, roomBehind, ROOM_IDS, type RoomId, type TrophyKind, type TrophyPlace } from '../data/houses';
import type { Odo } from '../entities/models/merchant';
import type { EnemyId } from '../data/enemies';
import { ashlar, bannerCloth, ctx2d, canvasOf, flagstone, floorboards, limewash, pbrMaterialMaps, textureFromCanvas, wood } from '../core/textures';
import { keptPicture } from '../core/keptPictures';
import { wovenRug } from './roomRugs';
import { LAMP_SOFT } from '../core/lamps';
import { lettered } from '../core/lettered';
import { mulberry } from '../util';
import { STOOL_R } from '../data/joinery';
import { joinParts, seatWoods } from './stool';
import { drawRows, extentOfRows, type Prop } from './propRows';
import { bannerGeo, CRYPT_ENV } from './cryptKit';
import { boxWithUV, staticShadow, type Updater } from './propKit';
import type { SunBox } from './arenaRig';
import type { PlaceMap } from './placeMap';
import type { BiomeLook } from './props';
import { mergeStillSteps } from './stillMerge';
import { Wall } from './wall';
import { buildDoor, type Door } from './door';
import { bendWall, chordAt, roundAt, roundSheet } from './roundRoom';
import { doorIronMaterial, doorLeafMaterial } from './doorLook';
import { glowingDoor } from './doorGlow';
import { SHOP_LEAF } from './shopLeaf';
import { JAMB_STANDS, pointedArch, pointedWindow } from './pointedWindow';
import { windowGlass, windowLight } from './windowLight';
import {
  CANDLE_FLAME, CHAMBERSTICK, chamberstickGeometry, fingerLoopGeometry, flameGeometry, spilledWax, taperWax, taperWick,
  tavernFlame,
} from './candleKit';
import type { Relief } from './ground';
import type { Obstacle } from '../types';
import { stoolSeat, type Seat } from './seatKit';
import { piece, standing } from './solids';
// (a piece's own group: what's drawn into it is what's stood round)
export { piece };
import type { Prepared } from './roomPrepare';
import { shelfOfBooks, shelveAsOne, type Shelving } from './books';

/** A board of rows the house of records writes on a surface (a ledger's page, a board, a plaque): its title and each
 *  row's words and figure. */
export interface Board { title: string; rows: readonly (readonly [string, string])[] }

/** What the house of records shows: its boards (the bests by map and hero, the feats, the ledger's two pages) and how
 *  often each boss was slain. */
export interface RecordsShown {
  bests: Board; feats: Board; left: Board; right: Board;
  slain: Partial<Record<EnemyId, number>>;
}

/** A room as built: its look, its wall (the shell a body is kept in and the camera's boom stops at), what stands in it
 *  (circles), its floor, and its frame's step. */
/** A trophy place of the house of records as it stands (`Room.trophyPlaces`). */
export interface TrophyPlaceShown {
  place: TrophyPlace; kind: TrophyKind; boss?: EnemyId; shown: boolean; at: Vec3; out: Vec3;
  trophy?: Node;
  /** its brass plaque, and the words on it while it's shown (none while its boss stands: no label) */
  plate?: Mesh; label?: string;
}

export interface Room {
  id: RoomId;
  /** what's shown for it: its own group, or its house's scene's (world/houseScene.ts) */
  group: Node;
  /** in a house's scene, each of its rooms' own group, in that room's own frame (tools/lab reads a room by it) */
  own?: Partial<Record<RoomId, Node>>;
  look: BiomeLook;
  /** its look follows the hour while it's shown, read again each frame: under the open `sky`, graded and shadowed as
   *  the village is, or through its `windows` */
  byHour?: 'sky' | 'windows';
  /** where the sun's shadow box is laid (its middle, and how far it reaches), if not round the place's own middle as
   *  far as the arena's (`MOON.reach`, world/arenaRig.ts): a place that reaches further one way */
  sun?: SunBox;
  wall: Wall;
  obstacles: Obstacle[];
  relief: Relief;
  update(dt: number, t: number): void;
  /** the walls and the ceiling the camera at `eye` stands outside of: from above left out of the frame, in the
   *  close views (`close`) a ghost of each (`roomGhosts.ts`) */
  cutAway(eye: Vec3, close?: boolean): void;
  /** Which floor is being edited, independent of the hero's feet. */
  arranging?: 'ground' | 'loft';
  /** which are cut away now: of 'back', 'front', 'west', 'east' and 'ceiling' (tools/lab `houses`) */
  cutNow(): string[];
  /** which are a ghost now, or coming to be one, by the same names */
  ghostNow(): string[];
  /** wall `side` shown or cut away, what stands against it with it (a house's scene, its wall between two rooms:
   *  world/houseScene.ts) */
  showSide(side: WallSide, shown: boolean): void;
  /** the camera's own wall, where it has one: none in a room, which the camera passes, but for the ceilings it
   *  stays under (the Homestead's loft, world/homeLoft.ts) */
  camera?: Wall;
  /** its own map on the minimap, where it has one (ui/placeMinimap.ts) */
  map?: PlaceMap;
  /** Optional visibility from above. Rooms without a map keep fog off. */
  sight?: AreaSight;
  /** what a staged camera's flight keeps off besides the room's walls, where it has any: what the camera's boom passes
   *  and a body is kept off as a line alone (the Homestead's loft's railings, posts and stair, world/homeLoft.ts) */
  flight?: Wall;
  /** every part shown, the cut away walls and the trophies not yet won among them (a warm-up's draw: a hidden mesh
   *  compiles nothing) */
  showAll(): void;
  /** after the warm-up's draw of every part (`showAll`): what only that draw showed hidden again, and what's kept on
   *  the GPU only while the room is shown let go (the library's study books, its chart and plate) */
  warmed?(): void;
  /** the house of records' boards written and its trophies hung (none in the tavern) */
  showRecords?(shown: RecordsShown): void;
  /** the house of records' trophy places as they stand: each one's kind, the boss whose trophy takes it (none yet for a
   *  place waiting), whether that trophy is shown, the place's middle in the world, the way it faces (into
   *  the room) and the trophy (tools/lab `houses`
   *  and `trophies` read it) */
  trophyPlaces?(): TrophyPlaceShown[];
  /** the folk who live in it seated (the library's scholar, the merchant's Odo): built on the heroes' heads and hands, so once their
   *  workers have made them: as the house is first walked into (game/rooms.ts `folkComing`), a piece at a time
   *  (models/steps.ts), a frame painted between slices: built whole at the boot, each was one task of seconds on a
   *  player's laptop (#838) */
  seatFolk?(whole?: boolean): Generator<void | PromiseLike<unknown>, void, undefined>;
  /** After placing the hero on the real floor, before the first solo draw. */
  firstStances?(): Generator<void>;
  /** A room can finish its geometry and seat folk while its textures are painting. Upload only once ready. */
  readonly painting?: Promise<void>;
  /** Shadow-only meshes are final before the visible parts merge. */
  prepareCasters?(): void;
  /** Prioritize the entrance. The room prepares the remaining meshes over its first live frames. */
  arrivalUploads?(roots: Node[]): Node[];
  /** the library's scholar, once seated (tools/lab `houses`, `scholar`) */
  folk?(): Scholar | undefined;
  /** what a hero sits on in it (from the owner: "dont forget to add sitting in houses, where possible, some houses have
   *  armchair etc"): its benches, stools and chairs, none the folk sit on */
  seats: Seat[];
  /** the merchant's Odo, once seated (tools/lab `odo`) */
  odo?(): Odo | undefined;
  /** his rounds through the room, once he's seated (world/scholarRounds.ts; tools/lab `scholar`) */
  rounds?(): Rounds | undefined;
  /** the tavern's keeper, once seated (tools/lab `tavern`) */
  keeper?(): Keeper | undefined;
  /** ale asked of the tavern's keeper by `hero` (world/tavernKeeper.ts): false if he isn't seated */
  serveAle?(hero: Player, brew?: import('../data/tavern').BrewId): boolean;
  /** the tavern's keeper and his mugs, whole (tools/lab `tavern`) */
  tavern?(): TavernKeeper;
  hourglass?: ReturnType<typeof import('./decor/hourglass').runningGlass>;
  /** what goes on in it whether it's shown or not (the tavern's keeper at work, his mugs), every frame */
  always?(dt: number): void;
}

/**
 * `object` and all under it kept out of its room's merge (`mergeRoom`): what moves (the things Odo handles), what a seat
 * outlines and sits on, what the lab reads by name. `within`: it stands still but is shown and hidden as one (a cut
 * away wall, a trophy), so it's merged within itself and kept apart.
 */
export function keepApart(object: Node, within = false): void {
  object.traverse((part) => { part.userData.noMerge = true; });
  if (within) object.userData.mergeWithin = true;
}

/**
 * The room's still parts drawn as one a material, as the village's are (`mergeStill`), once its static shadows are
 * baked: built a mesh a part, the merchant's shop drew 853 times from above and the library 717, more than any stand
 * outside (`lab village --only sweepWithinBudgets`). Frozen first (`matrixAutoUpdate` off, which the merge takes as
 * standing still), but for what's kept apart (`keepApart`) and not merged within.
 */
export function mergeRoom(group: Node): void {
  for (const _ of mergeRoomSteps(group)) { /* run synchronously */ }
}

/** `mergeRoom`, a material at a time. */
export function* mergeRoomSteps(group: Node, fine = false): Generator<void, void, undefined> {
  group.updateMatrixWorld(true);
  const freeze = (object: Node, inWhole: boolean): void => {
    const whole = inWhole || !!object.userData.mergeWithin;
    if (object.userData.noMerge && !whole) return;
    if ((object as Mesh).isMesh) object.matrixAutoUpdate = false;
    for (const child of object.children) freeze(child, whole);
  };
  freeze(group, false);
  if (fine) yield;
  yield* mergeStillSteps(group, fine);
}

/** A room's light: warm, from the fires, the windows' night faint. */
export const ROOM_LOOK: BiomeLook = {
  background: 0x0a0604,
  fog: { color: 0x0a0604, near: 18, far: 40 },
  hemi: { sky: 0x869bbb, ground: 0x573928, intensity: 0.72 },
  moon: { color: 0xffd0a0, intensity: 0, pos: [-6, 30, 12] },
  env: CRYPT_ENV,
  envIntensity: 0.12,
};

/** how far past a wall's inner face the camera stands before that wall is cut away (m): the boom stops a little short
 *  of it over the shoulder, which must see it whole */
const OUTSIDE = 0.05;
/** how thick the walls are (m), the wainscot's height, the door's half width and height, the windows' */
export const WALL_THICK = 0.3, WAINSCOT = 1.05, DOOR = { half: 0.6, high: 2.2 }, WINDOW = { half: 0.45, low: 1.2, high: 2.1 };
/** how far under the lower room's ceiling the head of the opening between a house's two rooms is (m): the lower
 *  room's plate under its ceiling (`shell`'s, 0.2 m), which spans it as its beam. It's the rooms' whole width, the two
 *  one room (from Kenneth's review of #1076: "should be just 1 room, connected through, no separate doorway"): a
 *  doorway 1.5 m wide and 2.45 m tall stood there, and before it a door. A lintel at 2.85 m over it stood across the
 *  middle of the view at the eye's height over the shoulder, and a sill board across the floor where the wall had
 *  been, both read as two rooms (the manager's review of the pictures); the head at 3.1 m is over the eye. */
const OPENING_UNDER = 0.2;

/** The opening between room `id` and the room it's one with (`HOUSES.within`, `roomBehind`), in the wall between
 *  them: its half width (the room's own, wall to wall) and its head's height (m), or none for a room on its own. */
export function openingOf(id: RoomId): { half: number; high: number } | null {
  const other = HOUSES[id].within ?? roomBehind(id);
  if (!other) return null;
  return { half: HOUSES[id].half[0], high: Math.min(HOUSES[id].high, HOUSES[other].high) - OPENING_UNDER };
}

/** the fires' light: the hearth's (soft close to, as the village's bonfire), a chandelier's, a candle's, a lantern's */
export const HEARTH = { color: 0xff8e40, intensity: 55, reach: 8, soft: 6 };
const CHANDELIER = { color: 0xffd6a0, intensity: 30, reach: 9 };
export const CANDLE = { color: 0xffb060, intensity: 2.4, reach: 3.6 };
export const LANTERN = { color: 0xffb35f, intensity: 6.5, reach: 5.5 };
/** how far out from its flame a lantern's light is (m, along the way it hangs off its wall) */
const LANTERN_OUT = 0.75;

/** what a room's materials are */
export interface Mats {
  floor: LitMaterial; plaster: LitMaterial; timber: LitMaterial;
  panel: LitMaterial; oak: LitMaterial; stone: LitMaterial;
  hearthStone: LitMaterial; iron: LitMaterial; brass: LitMaterial; pewter: LitMaterial;
  wax: LitMaterial; flame: LitMaterial; tongue: UnlitMaterial;
  tavernWax?: LitMaterial;
  glow: UnlitMaterial;
  glass: LitMaterial; paper: LitMaterial; leather: LitMaterial;
  rug: LitMaterial; dark: LitMaterial;
  /** the door's own look, painted and hammered (world/doorLook.ts) */
  doorLeaf: LitMaterial; doorIron: LitMaterial;
}

function makeMats(): Mats {
  return {
    floor: new LitMaterial({ ...pbrMaterialMaps(floorboards(), 0.5, 0.68), color: 0x9c8067, vertexColors: true }),
    // (named: `lab houses` reads every wall's plaster by it)
    plaster: new LitMaterial({ ...pbrMaterialMaps(limewash(), 1, 0.8), color: 0xc3b9ad, name: 'room plaster' }),
    timber: new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x4a3222 }),
    panel: new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x6e4a2e }),
    oak: new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x8a6440 }),
    doorLeaf: doorLeafMaterial(),
    doorIron: doorIronMaterial(),
    stone: new LitMaterial({ ...pbrMaterialMaps(ashlar(21, 6, 3), 1, 1.55), color: 0xc0b3a6 }),
    hearthStone: new LitMaterial({ ...pbrMaterialMaps(flagstone(47, 5), 1, 1), color: 0x807468 }),
    iron: new LitMaterial({ color: 0x222024, metalness: 0.85, roughness: 0.6 }),
    brass: new LitMaterial({ color: 0xc89a4a, metalness: 0.9, roughness: 0.38 }),
    // (a tavern's chambersticks: a dull grey worn soft, neither the iron's near black nor the brass's shine)
    pewter: new LitMaterial({ color: 0x8e8b84, metalness: 0.7, roughness: 0.55 }),
    wax: new LitMaterial({ color: 0xf2e6c8, roughness: 0.7 }),
    // (a candle's flame as the chronicle's lectern's is, `candleFlame` in village.ts: a pale core, its programs the
    // torches', in a see-through orange tongue)
    flame: new LitMaterial({ color: 0x2a2014, roughness: 0.3, emissive: 0xffe6a0, emissiveIntensity: 2.4 }),
    tongue: new UnlitMaterial({ color: 0xff7a20, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false }),
    glow: new UnlitMaterial({ color: 0xff8a30, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false }),
    // (night outside: a deep blue pane, a little lit)
    glass: new LitMaterial({ color: 0x0c1424, roughness: 0.32, metalness: 0.1,
      emissiveMap: windowGlass(), emissive: 0x74a2dd, emissiveIntensity: 0.68, name: 'room glass' }),
    paper: new LitMaterial({ color: 0xe8d8b0, roughness: 0.9 }),
    // (named: a harness tells a book of the old kind, a leather box, by it)
    leather: new LitMaterial({ color: 0x5a2a1a, roughness: 0.65, name: 'room leather' }),
    rug: new LitMaterial({ color: 0xffffff, roughness: 0.95 }),
    dark: new LitMaterial({ color: 0x120c08, roughness: 0.9 }),
  };
}

/** A box `w` x `h` x `d` standing on (x, y, z) (its foot's middle), casting and taking shadows, added to `g`. */
export function box(g: Node, w: number, h: number, d: number, x: number, y: number, z: number, m: Material,
  grained = true): Mesh {
  const mesh = new Mesh(boxWithUV(w, h, d, 0.5, grained), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A cylinder standing on (x, y, z), added to `g`. */
export function drum(g: Node, rTop: number, rFoot: number, h: number, x: number, y: number, z: number, m: Material,
  sides = 14): Mesh {
  const mesh = new Mesh(shapes.cylinder(rTop, rFoot, h, sides), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** a candle's flame's parts, the chronicle's lectern's (`candleKit.ts`), and the soft glow round it */
// (in fewer rows and sides than the lectern's 12 and 10: a room's dozens of candles, mostly a chandelier's, were 720
// triangles a flame, `lab village --only sweepWithinBudgets`)
const TONGUE = flameGeometry(CANDLE_FLAME.tongue.r, CANDLE_FLAME.tongue.h, CANDLE_FLAME.tongue.lean, 7, 10);
const CORE = flameGeometry(CANDLE_FLAME.core.r, CANDLE_FLAME.core.h, CANDLE_FLAME.core.lean, 5, 6);
const HALO = flameGeometry(0.03, 0.11, 0, 5, 6);
const TAVERN_FLAME = tavernFlame();
/** a room candle's flame against the lectern's, and the chess table's (`near`: seen a foot off, a room's flame read as
 *  a lit top with no flame over it) */
const ROOM_FLAME = 0.75, NEAR_FLAME = 0.9;
/** a near candle's light (`near`): how far over its wax it is (m), and how much stronger than a room candle's to light
 *  what's round it as much from there. 0.12 over, the hollow of its own top, under it, was lit some ten times the
 *  board's light, a white disc on a drum lit orange ("a cup", Kenneth's); 0.3 over it's some three times. */
const NEAR_LIGHT = { over: 0.3, stronger: 1.7 };

/** A candle on (x, y, z), as the chronicle's lectern's is (`candleKit.ts`): a taper melted hollow at its top with wax
 *  run down it, its wick, its flame (a tongue round a core) and the glow round it; and its light, if it has one (one of
 *  the room's ten). The room makes its flames waver as it's finished (`liveFlames` in candleFlames.ts), and its light
 *  breathe with them: the light the tongue it returns names (`userData.light`). */
export function candle(g: Node, M: Mats, x: number, y: number, z: number, high = 0.16,
  light?: typeof CANDLE, near = false): Mesh {
  const stick = new Node();
  stick.position.set(x, y, z);
  g.add(stick);
  const tavern = !!M.tavernWax;
  taperWax(stick, near ? M.tavernWax ?? M.wax : M.wax, high, false, near ? 'near' : 'room');
  taperWick(stick, near ? M.dark : M.iron, high, near);
  const foot = y + high + (tavern ? -0.002 : CANDLE_FLAME.over);
  // (a room's flames three quarters of the lectern's, which stands alone where the player looks at it close: at its
  // size on a mantel's taper the flame read as "a torch tip", from review)
  const tongue = new Mesh(tavern ? TAVERN_FLAME : TONGUE, M.tongue);
  tongue.position.set(x, foot, z);
  const flame = near ? NEAR_FLAME : ROOM_FLAME;
  tongue.scale.setScalar(flame);
  tongue.userData.candleFlame = 'tongue';
  tongue.userData.draught = tavern;
  g.add(tongue);
  if (!tavern) {
    const core = new Mesh(CORE, M.flame);
    core.position.set(x, foot + CANDLE_FLAME.coreOver * flame, z);
    core.scale.setScalar(flame);
    const halo = new Mesh(HALO, M.glow);
    halo.position.set(x, y + high - 0.01, z);
    halo.scale.setScalar(ROOM_FLAME * 0.6);
    core.userData.candleFlame = 'core';
    halo.userData.candleFlame = 'halo';
    g.add(core, halo);
  }
  if (!light) return tongue;
  const over = near ? NEAR_LIGHT.over : 0.12;
  const l = new PointLight(light.color, light.intensity * (near ? NEAR_LIGHT.stronger : 1), light.reach, 2 + LAMP_SOFT * 0.25);
  l.position.set(x, y + high + over, z);
  // (the near candle's light steady: right over the chess table, its breathing was the table round the board seen
  // flickering, "there are still lights flickering for the table around the chess board, fix it somehow", Kenneth's)
  if (near) l.userData.steady = true;
  tongue.userData.light = l;
  g.add(l);
  return tongue;
}

/** the chambersticks' body and finger loop, made once for every room */
const CHAMBERSTICK_BODY = chamberstickGeometry();
const FINGER_LOOP = fingerLoopGeometry();
/** a near candle's (`heldCandle`'s `near`): rounder, seen a foot off */
const NEAR_CHAMBERSTICK_BODY = chamberstickGeometry(40);
const NEAR_FINGER_LOOP = fingerLoopGeometry(true);

/** A candle in a pewter chamberstick standing on a top at (x, y, z) (`CHAMBERSTICK` in candleKit.ts): the stick's dish
 *  flat on the top, the taper seated in its socket, wax run over the socket's rim into the dish, its finger loop
 *  turned `turn` (rad, about the vertical, 0 along +x). The candle as `candle` makes it. */
export function heldCandle(g: Node, M: Mats, x: number, y: number, z: number, high = 0.16, light?: typeof CANDLE,
  turn = 0, near = false): Mesh {
  const stick = new Node();
  stick.position.set(x, y, z);
  g.add(stick);
  // (small, under its own flame: none casts; the body round, the loop and the wax alone turned, so the body's box is
  // its own)
  const [body, loop] = near ? [NEAR_CHAMBERSTICK_BODY, NEAR_FINGER_LOOP] : [CHAMBERSTICK_BODY, FINGER_LOOP];
  for (const geometry of [body, loop]) {
    const part = new Mesh(geometry, M.pewter);
    part.castShadow = false;
    part.receiveShadow = true;
    if (geometry === loop) part.rotation.y = turn;
    stick.add(part);
  }
  spilledWax(stick, M.wax, turn);
  return candle(g, M, x, y + CHAMBERSTICK.floor, z, high, light, near);
}

/** A lantern's body and its bracket built by a room of its own (world/shopArms.ts `bracketLantern`, Odo's shop): `wall`
 *  where its bracket meets the wall, `at` its candle's foot, `out` the way off the wall. */
export type LanternBody = (g: Node, wall: Vec3, at: Vec3, out: Vec3) => void;

/** A wall lantern on the wall at (x, y, z), its arm out along (dx, dz): an iron frame round a glowing pane, its light;
 *  `body` builds the lantern and its bracket instead of the kit's frame. */
export function lantern(g: Node, M: Mats, x: number, y: number, z: number, dx: number, dz: number, lit: typeof LANTERN & { out?: number } = LANTERN,
  body?: LanternBody): void {
  const at = new Vec3(x + dx * 0.32, y - 0.2, z + dz * 0.32);
  if (body) body(g, new Vec3(x, y, z), at, new Vec3(dx, 0, dz));
  else {
    box(g, Math.abs(dz) > 0 ? 0.08 : 0.04, 0.3, Math.abs(dx) > 0 ? 0.08 : 0.04, x, y - 0.15, z, M.iron).castShadow = false;
    box(g, Math.abs(dx) * 0.32 + 0.04, 0.04, Math.abs(dz) * 0.32 + 0.04, x + dx * 0.16, y + 0.05, z + dz * 0.16, M.iron).castShadow = false;
    box(g, 0.2, 0.03, 0.2, at.x, at.y - 0.02, at.z, M.iron).castShadow = false;
    box(g, 0.22, 0.05, 0.22, at.x, at.y + 0.28, at.z, M.iron).castShadow = false;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      box(g, 0.02, 0.28, 0.02, at.x + sx * 0.09, at.y, at.z + sz * 0.09, M.iron).castShadow = false;
    }
  }
  const flame = candle(g, M, at.x, at.y + 0.01, at.z, 0.1);
  const l = new PointLight(lit.color, lit.intensity, lit.reach, 2 + LAMP_SOFT * 0.5);
  // (swayed by its candle's flame)
  flame.userData.light = l;
  // (well out from its wall: 0.47 m off it, its light fell on the plaster at some 30 times the room's and blew out
  // to a flat orange disc round every lantern, from play "we need to fix the overglow"; the room's light is the same)
  const out = lit.out ?? LANTERN_OUT;
  l.position.set(at.x + dx * out, at.y + 0.18, at.z + dz * out);
  g.add(l);
}

/** how far under the ceiling the ridge beam's underside is (m: `shell`'s ridge, 0.24 deep from 0.5 down, under the
 *  cross beams) */
export const RIDGE_UNDER = 0.5;
/** how far under the ceiling a cross beam's underside is (m: `shell`'s beams across the room, 0.26 deep, one every
 *  1.6 m from 0.9 in off the west wall) */
export const CROSS_UNDER = 0.26;
/** the same over an upper floor, whose rooms are 2.8 m high: shallow beams, and in the ridge's place a flat board up
 *  between them (from Kenneth, of the tavern's corridor, which the ridge ran the length of at the eyes' height: "top beam
 *  a bit too in the way, maybe remove it, or have it be less in the way, have it flusher with the ceiling") */
export const LOFT_UNDER = 0.15;
/** how much lower than the ceiling a chandelier under the ridge beam hangs (m): its candles' flames reach about 0.21
 *  over its wheel, which hangs 0.65 under the height it's given: 0.2 lower they stop 0.14 under the beam, where at the
 *  ceiling's height they reached 0.06 into it */
export const CHANDELIER_DROP = 0.2;

/** A chandelier hung at (x, high, z): an iron wheel on chains, candles round it, its light (casting). Its four chains
 *  meet at `hook` over its middle (the ceiling's, `high`, unless it hangs from a beam's underside), on an iron `boss`. */
export function chandelier(room: Node, M: Mats, x: number, high: number, z: number, hook = high, boss = false): PointLight {
  const y = high - 0.65;
  // (its parts in a group of their own, named, for `lab houses` to hold them clear of the ceiling's beams)
  const g = new Node();
  g.name = 'chandelier';
  room.add(g);
  const ring = new Mesh(shapes.torus(0.55, 0.03, 6, 28).rotateX(Math.PI / 2), M.iron);
  ring.position.set(x, y, z);
  g.add(ring);
  const top = new Vec3(x, hook, z);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = new Vec3(x + Math.cos(a) * 0.55, y, z + Math.sin(a) * 0.55);
    // (each chain from its point on the wheel to the hook, as long as that is)
    const chain = new Mesh(shapes.cylinder(0.008, 0.008, foot.distanceTo(top), 4), M.iron);
    chain.position.copy(foot).add(top).multiplyScalar(0.5);
    chain.lookAt(top);
    chain.rotateX(Math.PI / 2);
    g.add(chain);
  }
  if (boss) {
    const held = new Mesh(shapes.cylinder(0.06, 0.035, 0.03, 10), M.iron);
    held.position.set(x, hook - 0.016, z);
    g.add(held);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    candle(g, M, x + Math.cos(a) * 0.55, y + 0.02, z + Math.sin(a) * 0.55, 0.13);
  }
  // Mark the finished wheel. Marking its empty parent lets the room merge take the ring and chains.
  keepApart(g, true);
  const l = new PointLight(CHANDELIER.color, CHANDELIER.intensity, CHANDELIER.reach, 2 + LAMP_SOFT * 0.5);
  l.position.set(x, y + 0.25, z);
  staticShadow(l);
  // (the light on the room itself, as it was: only the meshes are the group's)
  room.add(l);
  return l;
}

/** a hole in a wall for a window (its frame: its middle along it, its half width, its sill's and head's heights) */
interface Opening { x: number; half: number; low: number; high: number; pointed?: true; lights?: number }

/** the plaster's texture's tiles a metre of wall (`box`'s, as each piece had it) */
const PLASTER_TILES = 0.5;

/**
 * A piece of a wall's plaster: a box `w` x `h`, the wall's thickness deep, standing on (x, y) of the wall's frame
 * behind its inner face, its texture mapped from where it stands on the wall, `along` m on round the room from its
 * west wall's corner with the back (and up from the floor). Every piece round the openings and every wall in turn
 * reads one plaster, with no seam but the one corner where the round closes; each face's texture runs the way
 * three's box runs it (`boxWithUV`), so the normal map lies as it did.
 */
function plaster(side: Node, M: Mats, w: number, h: number, x: number, y: number, along: number): void {
  const t = WALL_THICK, mesh = box(side, w, h, t, x, y, -t / 2, M.plaster, false);
  plasterMap(mesh.geometry, x + along, y + h / 2, -t / 2);
}

/** `geometry`'s texture mapped as the plaster's is (`plaster`), its own origin at (x, y, z) of the walls in turn. */
function plasterMap(geometry: Geometry, x: number, y: number, z: number): void {
  const { position, normal, uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) {
    const X = position.getX(k) + x, Y = position.getY(k) + y, Z = position.getZ(k) + z;
    const nx = normal.getX(k), ny = normal.getY(k), nz = normal.getZ(k);
    // (three's box: its faces across z run u along x, mirrored behind; its ends u along z; its top and foot v along z)
    const [u, v] = Math.abs(nz) > 0.5 ? [nz > 0 ? X : -X, Y] : Math.abs(nx) > 0.5 ? [nx > 0 ? -Z : Z, Y] : [X, ny > 0 ? -Z : Z];
    uv.setXY(k, u * PLASTER_TILES, v * PLASTER_TILES);
  }
}

/** The room's shell: the floor, the walls (plaster over a panelled wainscot between timber posts, a door in the front,
 *  windows either side of it), the ceiling's planks on beams. Each wall and the ceiling in a group of its own (the
 *  cut away's), each added to the room's wall. */
function shell(g: Node, M: Mats, id: RoomId, wall: Wall): Pick<Build, 'sides' | 'door'> {
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high, { round } = HOUSES[id];
  // (a room one with another runs its floor on to the middle of the walls between them, its boards laid from the
  // scene's frame, so the two floors are one: a sill board across the gap read as the wall's line)
  const opensBack = !!roomBehind(id), opensFront = !!HOUSES[id].within;
  const past = { back: opensBack ? WALL_THICK : 0.1, front: opensFront ? WALL_THICK : 0.1 };
  const plane = shapes.plane(hx * 2 + 0.2, hz * 2 + past.back + past.front, Math.ceil(hx * 16), Math.ceil(hz * 16)).rotateX(-Math.PI / 2)
    .translate(0, 0, (past.front - past.back) / 2);
  if (round) roundSheet(plane, hx + 0.12);
  const floor = new Mesh(plane, M.floor);
  floor.userData.roomSurface = true;
  const uv = floor.geometry.attributes.uv;
  if (opensBack || opensFront) {
    const position = floor.geometry.attributes.position, at = roomAt(id);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (position.getX(k) + hx) * 0.5, -(position.getZ(k) + at) * 0.5);
  } else {
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (hx * 2) * 0.5, uv.getY(k) * (hz * 2) * 0.5);
  }
  floor.receiveShadow = true;
  g.add(floor);
  const sides: Build['sides'] = [];
  // each wall in its own frame: x along it, its inner face at z = 0, facing +z (into the room)
  let door: Door | null = null;
  // (the front's two windows every room's but a room within another's, whose front is the wall it shares with that one:
  // windows there looked out of the Homestead's living room into the night through the Hall of Records, from Kenneth's
  // review of #1076; the others a house's own, `House.windows`)
  const own = (side: 'back' | 'front' | 'west' | 'east'): Opening[] => (HOUSES[id].windows ?? []).filter((w) => w.side === side)
    .map((w) => ({ x: w.x, half: w.half ?? WINDOW.half, low: w.low, high: w.high, pointed: w.pointed, lights: w.lights }));
  const front = (HOUSES[id].within || HOUSES[id].ownFront ? [] : [-hx * 0.55, hx * 0.55]).map((x) => ({ x, half: WINDOW.half, low: WINDOW.low, high: WINDOW.high })).concat(own('front'));
  const walls: { length: number; at: Vec3; turn: number; door: boolean; windows: Opening[]; outside: Past }[] = [
    { length: hx * 2, at: new Vec3(0, 0, -hz), turn: 0, door: !!roomBehind(id), windows: own('back'), outside: { axis: 'z', way: -1, beyond: hz + OUTSIDE } },
    { length: hx * 2, at: new Vec3(0, 0, hz), turn: Math.PI, door: true, windows: front, outside: { axis: 'z', way: 1, beyond: hz + OUTSIDE } },
    { length: hz * 2, at: new Vec3(-hx, 0, 0), turn: Math.PI / 2, door: false, windows: own('west'), outside: { axis: 'x', way: -1, beyond: hx + OUTSIDE } },
    { length: hz * 2, at: new Vec3(hx, 0, 0), turn: -Math.PI / 2, door: false, windows: own('east'), outside: { axis: 'x', way: 1, beyond: hx + OUTSIDE } },
  ];
  if (round) {
    // (a quarter of the way round each, and gone from before the camera as it's past that quarter: world/roundRoom.ts)
    for (const w of walls) w.length = hx * Math.PI / 2;
  }
  const under = HOUSES[id].upper ?? Infinity;
  windowLight(plane, round ? walls.flatMap((w) => w.windows.map((one) => {
    const turn = w.turn - one.x / hx;
    return { at: new Vec3(-Math.sin(turn) * hx, 0, -Math.cos(turn) * hx), turn, windows: [{ ...one, x: 0 }] };
  })) : walls.map((w) => ({ ...w, windows: w.windows.filter((o) => o.low < under) })), id === 'library');
  for (const [i, w] of walls.entries()) {
    const side = new Node();
    side.name = `${SIDE_NAMES[i]} wall`;
    side.position.copy(w.at);
    side.rotation.y = w.turn;
    g.add(side);
    // (the back and front walls run past the corners; the side walls stop at their faces, and what runs along a side
    // wall stops short of the front's and the back's by its own depth: run into the corner, the two walls' tops, rails,
    // skirtings and plates lay in one plane there and flickered from above)
    // (a round room's have no corners: each ends where the next begins)
    const across = i >= 2, t = WALL_THICK, L = across || round ? w.length : w.length + t * 2;
    const short = (depth: number): number => (across && !round ? depth : 0);
    // the plaster's body behind, in pieces round the door and windows
    // (between a room and the room within it, an opening the room's whole width, the two one room: `OPENING`)
    const inner = w.door && (i === 0 || (i === 1 && !!HOUSES[id].within));
    const opening = inner ? openingOf(id)! : DOOR;
    // (a corner left open for a tower: the front wall's right end, faced from inside, and the west wall's left)
    const corner = HOUSES[id].corner, ends = [-w.length / 2, w.length / 2];
    if (corner && i === 1) ends[1] = -corner.x;
    if (corner && i === 2) ends[0] = -corner.z;
    const open = corner && i === 1 ? [ends[1], L / 2] : corner && i === 2 ? [-L / 2, ends[0]] : null;
    const holes: Opening[] = [...(open ? [{ x: (open[0] + open[1]) / 2, half: (open[1] - open[0]) / 2, low: 0, high }] : []),
      ...(w.door ? [{ x: 0, half: opening.half, low: 0, high: opening.high }] : []),
      ...w.windows].sort((a, b) => a.x - b.x);
    // (each piece's texture mapped from where it stands on the wall, the walls in turn round the room: each piece
    // began its own once, and every edge round the openings showed as a hard band up the wall, from the owner, #1076)
    const along = round ? [0.5, 2.5, 3.5, 1.5][i] * w.length : [hx, 3 * hx + 2 * hz, 4 * hx + 3 * hz, 2 * hx + hz][i];
    const piece = (w: number, h: number, x: number, y: number): void => plaster(side, M, w, h, x, y, along);
    // (a column between each two of the openings' edges, filled round whichever openings it crosses: one opening over
    // another, an upper floor's window over the door, was two pieces of plaster in one plane)
    const edges = [...new Set([-L / 2, ...holes.flatMap((h) => [h.x - h.half, h.x + h.half]), L / 2])].sort((a, b) => a - b);
    for (let e = 1; e < edges.length; e++) {
      const a = edges[e - 1], b = edges[e], x = (a + b) / 2;
      if (b - a < 1e-6) continue;
      let up = 0;
      for (const hole of holes.filter((h) => Math.abs(h.x - x) < h.half).sort((p, q) => p.low - q.low)) {
        if (hole.low > up) piece(b - a, hole.low - up, x, up);
        up = Math.max(up, hole.high);
      }
      if (up < high) piece(b - a, high - up, x, up);
    }
    // the wainscot's panels and its rail, broken by the door
    // (stopped under the door's frame, which stands out past them all: ended in it a hand in, the skirting's face lay
    // in one plane with the frame's and flickered)
    // (none across the opening between two rooms, the wall's width)
    const runs = inner ? [] : w.door ? [[ends[0], -opening.half - 0.1], [opening.half + 0.1, ends[1]]] : [ends];
    const run = (a: number, b: number, depth: number, h: number, y: number, z: number, m: Material): void => {
      const from = a + (a <= -w.length / 2 ? short(depth) : 0), to = b - (b >= w.length / 2 ? short(depth) : 0);
      box(side, to - from, h, depth, (from + to) / 2, y, z, m);
    };
    for (const [a, b] of runs) {
      // (a window whose sill is under its rail stands down into it, the panels under its sill: run on, the library's
      // rail and the head of its panels crossed the foot of every window's glass, #1796)
      const deep = w.windows.filter((o) => o.pointed && o.low < WAINSCOT + 0.07 && o.x > a && o.x < b).sort((p, q) => p.x - q.x);
      const ends = [a, ...deep.flatMap((o) => [o.x - o.half - JAMB_STANDS, o.x + o.half + JAMB_STANDS]), b];
      const topAt = (x: number): number => (deep.find((o) => Math.abs(o.x - x) < o.half + JAMB_STANDS)?.low ?? WAINSCOT + 0.11) - 0.11;
      for (let k = 1; k < ends.length; k++) {
        const [from, to] = [ends[k - 1], ends[k]];
        run(from, to, 0.04, topAt((from + to) / 2), 0, 0.02, M.panel);
        if (k % 2) run(from, to, 0.07, 0.07, WAINSCOT, 0.035, M.timber);
      }
      run(a, b, 0.09, 0.12, 0, 0.065 - 0.02, M.timber);
      // (its panels' stiles every 0.7 m)
      for (let x = a + 0.35; x < b - 0.2; x += 0.7) box(side, 0.06, topAt(x) - 0.12, 0.03, x, 0.12, 0.055, M.timber);
    }
    // posts and a plate under the ceiling
    for (const x of round ? [-w.length / 2 + 0.1] : [-w.length / 2 + 0.1, w.length / 2 - 0.1, ...(w.length > 8 ? [-w.length / 4, w.length / 4] : [])]) {
      if (holes.some((h) => Math.abs(h.x - x) < h.half + 0.2)) continue;
      // (up to the plate, not through it: their tops lay in one plane with the plate's, seen from above)
      box(side, 0.2, high - 0.2, 0.12, x, 0, 0.06, M.timber);
    }
    const plate = [ends[0] + short(0.14), ends[1] - short(0.14)];
    box(side, plate[1] - plate[0], 0.2, 0.14, (plate[0] + plate[1]) / 2, high - 0.2, 0.07, M.timber);
    // the door in its frame, its reveal lined, shut (the night beyond: world/door.ts), and each window's casing, panes
    // and sill. (Its jambs stood half into the wall's thickness, their faces in one plane with the plaster's beside the
    // hole and under its head, which flickered against them seen from inside, from play)
    // (the front wall's door is the room's own, which glows as he comes near: world/doorGlow.ts)
    const mats = { frame: M.timber, leaf: M.doorLeaf, iron: M.doorIron };
    // (between a room and the room within it, the opening: nothing over it but the plate and the plaster above it,
    // the floors run through under it, the other room seen through it whole, the two one scene (world/houseScene.ts),
    // walked into with no prompt; from Kenneth's review of #1076, "should be just 1 room, connected through, no
    // separate doorway", and Victor's, "no transition")
    if (inner) {
      if (i === 1) door = { group: new Node(), top: opening.high + 0.18 };
    } else if (w.door && i > 0) {
      door = buildDoor(mats, {
        wide: DOOR.half * 2, high: DOOR.high, leafZ: -0.12, hinge: 1, face: 'back', style: HOUSES[id].door, frame: true, lining: 0.03, deep: t,
      }, 3 + ROOM_IDS.indexOf(id));
      // (Odo's swings as his swords are carried in: world/shopDoor.ts `swingRoomDoor`)
      if (id === 'merchant' && door.leaf) { door.leaf.name = SHOP_LEAF; door.leaf.traverse((o) => { o.userData.noMerge = true; }); }
      side.add(door.group);
      if (round) { door.group.userData.straight = true; door.group.position.z += 0.075; }
      if (door.leaf && ['apiary', 'dyehouse', 'gardener', 'orchard', 'pottery', 'tavern'].includes(id)) {
        door.leaf.name = 'cottage hinge ' + id;
        keepApart(door.leaf);
      }
      glowingDoor(`${id}Out`, M.doorLeaf, M.doorIron);
    }
    for (const { x, low, high: head, half, pointed, lights = 2 } of w.windows) {
      if (pointed) {
        pointedWindow(side, M, x, low, pointedArch(half, head), (geometry, px, py) => plasterMap(geometry, px + along, py, -t));
        continue;
      }
      const pane = new Mesh(shapes.box(half * 2, head - low, 0.03), M.glass);
      pane.position.set(x, (low + head) / 2, -t / 2);
      pane.receiveShadow = true;
      side.add(pane);
      for (let k = 1; k < lights; k++) box(side, 0.05, head - low, 0.05, x + half * (2 * k / lights - 1), low, -t / 2 + 0.02, M.timber);
      // (thinner than the upright it crosses: their faces lay in one plane)
      box(side, half * 2, 0.05, 0.044, x, (low + head) / 2, -t / 2 + 0.02, M.timber);
      // (its casing on the wall's face, a hair off it: half into the wall, its faces lay in the hole's, as the door's did)
      for (const sx of [-1, 1]) box(side, 0.1, head - low + 0.1, 0.08, x + sx * (half + 0.05), low - 0.05, 0.042, M.timber);
      box(side, half * 2 + 0.3, 0.1, 0.1, x, head, 0.052, M.timber);
      box(side, half * 2 + 0.36, 0.06, 0.2, x, low - 0.07, 0.08, M.timber);
    }
    // (a wall between two rooms stops the camera alone: bodies are kept off it beside its doorway by the scene's
    // keep-offs, and the scene's wall is bounded by its outer walls, reckoned from its middle, houseScene.ts)
    if (round) bendWall(side, hx);
    wall.add(side, false, inner ? 'beyond' : 'wall');
    const { axis, way } = w.outside;
    sides.push({ group: side, outside: round ? (eye) => eye[axis] * way > hx * 0.72 && Math.hypot(eye.x, eye.z) > hx + OUTSIDE : w.outside, opening: inner });
  }
  if (!door) throw new Error(`room ${id} has no door`);
  // the ceiling: planks over beams across the room, a ridge beam along it
  const ceiling = new Node();
  ceiling.name = 'ceiling';
  g.add(ceiling);
  const cut = HOUSES[id].corner?.ceiling;
  if (cut) ceilingRound(ceiling, hx + 0.3, hz + 0.3, high, cut, M.panel);
  else if (round) {
    // (boards laid across the tower, cut round its wall)
    const top = roundAt(hx, high) + WALL_THICK;
    for (let x = -top + 0.11, k = 0; x < top; x += 0.22, k++) box(ceiling, 0.224, 0.08 + (k % 3) * 0.004, Math.sqrt(Math.max(0.01, top * top - Math.max(0, Math.abs(x) - 0.106) ** 2)) * 2, x, high - (k % 2) * 0.006, 0, M.panel);
  } else box(ceiling, hx * 2 + 0.6, 0.08, hz * 2 + 0.6, 0, high, 0, M.panel);
  const long = (off: number): number => (round ? chordAt(hx, high, Math.abs(off) + 0.11) * 2 + 0.06 : hz * 2);
  const deep = id === 'tavern' ? LOFT_UNDER : CROSS_UNDER;
  for (let x = -hx + 0.9; x < hx - 0.5; x += 1.6) {
    // (a beam ends in the stone of a tower at its corner)
    const end = cut ? Math.min(hz, edgeAt(cut, x - 0.11), edgeAt(cut, x + 0.11)) : hz;
    box(ceiling, 0.22, deep, cut ? hz + end : long(x), x, high - deep, (end - hz) / 2, M.timber);
  }
  // (no ridge beam across a room open at its back to the room behind it: under the Hall of Records' 3.3 m ceiling
  // it ran across the room at 2.8 to 3.04 m, where the eye stands over the shoulder, and stood edge on across the
  // middle of the view looking through to the living room, a black band; its chandeliers hang from the planks)
  if (id === 'tavern') box(ceiling, hx * 2, 0.045, 0.2, 0, high - 0.045, 0, M.timber);
  else if (!roomBehind(id)) box(ceiling, round ? long(0.02) : hx * 2, 0.24, 0.26, 0, high - 0.5, 0, M.timber);
  wall.add(ceiling, false);
  sides.push({ group: ceiling, outside: { axis: 'y', way: 1, beyond: high - 0.05 } });
  return { sides, door };
}

/** How far toward the front `edge` (a line of corners seen from above, x falling along it) lets a ceiling go at `x`. */
function edgeAt(edge: readonly (readonly [number, number])[], x: number): number {
  for (let k = 1; k < edge.length; k++) {
    const [[x0, z0], [x1, z1]] = [edge[k - 1], edge[k]];
    if (x <= x0 && x >= x1 && x0 - x1 > 1e-6) return z0 + ((x0 - x) / (x0 - x1)) * (z1 - z0);
  }
  return Infinity;
}

/** A ceiling `hx` by `hz` either way of the middle at `high`, its front west corner left open round `edge`. */
function ceilingRound(g: Node, hx: number, hz: number, high: number, edge: readonly (readonly [number, number])[], m: Material): void {
  const outline: (readonly [number, number])[] = [[-hx, -hz], [hx, -hz], [hx, hz], [edge[0][0], hz], ...edge.slice(1, -1), [-hx, edge[edge.length - 1][1]]];
  const shape = new Outline();
  outline.forEach(([x, z], k) => (k ? shape.lineTo(x, z) : shape.moveTo(x, z)));
  shape.closePath();
  // (drawn in x and z, laid down: its underside at `high`, its planks along x as every ceiling's)
  const geometry = shapes.extrude(shape, { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2), { position, uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, position.getZ(k) * 0.5, position.getX(k) * 0.5);
  const mesh = new Mesh(geometry, m);
  mesh.position.y = high + 0.08;
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/** A hearth's fire, waiting on its hearth (`userData.hearthFire`) to be lit as the room is finished, on the page
 *  (`lightHearths` in roomFinish.ts): where the hearth stands and how it's turned, its light, and where its fire's
 *  updater goes among the room's (`Build.updaters`) */
export interface HearthFire {
  at: Vec3; turn: number; light: PointLight; updaterAt: number; clearance: number;
  /** its logs, laid as the room's pure finish begins (`layLogs` in roomPrepare.ts), merged within themselves, given
   *  their char on the page */
  logs?: Node;
}

/** A hearth in the middle of a wall (the wall's frame: `side`, 0 its middle, facing +z): a stone chimney breast, its
 *  opening, logs on firedogs, its fire, a mantel; the fire's light (casting). Its circles, from what's drawn of it
 *  (its mantel's ends: one circle round its middle left 58 cm of them walked through, `lab solids`), into
 *  `obstacles`, as tall as the room (the breast goes up to the ceiling; `stack`, set back to `deep` from the height
 *  `from`, where a gallery passes before it; what's over the mantel is given to `cut`, to be cut away with its wall:
 *  from past the wall it stood before the room, a black slab; `mantel`, how wide its shelf is where windows stand close
 *  by). `apron`: how high its slab stands before the breast (m). */
export function hearth(g: Node, M: Mats, at: Vec3, turn: number, high: number, updaters: Updater[], obstacles: Obstacle[],
  apron = 0.06, stack?: { from: number; deep: number; mantel?: number; cut?: (over: Node) => void }): void {
  const h = piece(g, 'hearth');
  h.position.copy(at);
  h.rotation.y = turn;
  const W = 2.0, D = 0.75, open = { half: 0.6, high: 1.0 };
  // the breast either side of and over the opening, to the ceiling
  for (const sx of [-1, 1]) box(h, W / 2 - open.half, open.high, D, sx * (open.half + (W / 2 - open.half) / 2), 0, D / 2, M.stone, false);
  const breast = stack?.from ?? high;
  const over = stack?.cut ? piece(h, 'chimney breast') : h, lintel = stack?.cut ? open.high + 0.4 : breast;
  box(h, W, lintel - open.high, D * 0.85, 0, open.high, D * 0.42, M.stone, false);
  if (stack?.cut) { box(over, W, breast - lintel, D * 0.85, 0, lintel, D * 0.42, M.stone, false); stack.cut(over); }
  if (stack) box(over, W, high - breast, stack.deep, 0, breast, stack.deep / 2, M.stone, false);
  // its back, one fireproof floor under the fire and before it, the mantel shelf
  box(h, open.half * 2, open.high, 0.1, 0, 0, 0.05, M.dark, false);
  // (one stone slab from under the fire out before it: two slabs here overlapped and flickered as the camera moved)
  // (and where it's stood on to tend the fire, level with the floor before the breast: two slabs edge to edge)
  const under = apron < 0.06 ? 0.95 : 1.45;
  box(h, W + 0.4, 0.06, under, 0, 0, under / 2 - 0.05, M.hearthStone, false);
  if (under < 1.45) box(h, W + 0.4, apron, 1.45 - under, 0, 0, (under + 1.45) / 2 - 0.05, M.hearthStone, false);
  const mantel = stack?.mantel ?? W + 0.3;
  box(h, mantel, 0.1, 0.32, 0, open.high + 0.35, D + 0.06, M.timber);
  for (const sx of [-1, 1]) box(h, 0.12, 0.3, 0.2, sx * (mantel / 2 - 0.1), open.high + 0.05, D + 0.02, M.timber);
  // firedogs (the logs on them lit with the fire)
  const world = (x: number, y: number, z: number) => new Vec3(x, y, z).applyAxisAngle(new Vec3(0, 1, 0), turn).add(at);
  for (const sx of [-1, 1]) box(h, 0.04, 0.22, 0.4, sx * 0.32, 0.06, 0.4, M.iron);
  const light = new PointLight(HEARTH.color, HEARTH.intensity, HEARTH.reach, 2 + HEARTH.soft);
  light.position.copy(world(0, 0.75, 1.1));
  staticShadow(light);
  g.add(light);
  // (its logs and its fire lit as the room is finished, on the page, `lightHearths` in roomFinish.ts: a fire is the
  // engine's look and the fight's particles. Its updater goes where it stood among the room's, as built here)
  const fire: HearthFire = { at: at.clone(), turn, light, clearance: open.high - .06, updaterAt: updaters.length };
  h.userData.hearthFire = fire;
  standing(h, g, obstacles, { h: high });
}

/** A rug laid on the floor at (x, z), `w` by `d`, in a woven pattern of `colours`, its picture `fine` times as fine. */
export function rug(g: Node, M: Mats, x: number, z: number, w: number, d: number, colours: readonly string[], seed: number, fine = 1): void {
  const m = M.rug.clone();
  m.map = wovenRug(w, d, colours, seed, M.floor.name === 'Home floor', fine);
  m.vertexColors = true;
  m.alphaTest = 0.36;
  const mesh = new Mesh(shapes.plane(w, d, Math.ceil(w * 9), Math.ceil(d * 9)).rotateX(-Math.PI / 2), m);
  mesh.userData.roomSurface = true;
  mesh.position.set(x, 0.006, z);
  mesh.receiveShadow = true;
  g.add(mesh);
}

/** A surface written on: a canvas `w` by `h` px on a plane `pw` by `ph` m, its material and how to write it. What's
 *  written is lettering (a board, a page, a plate, a tag), drawn by the engine at the screen's own pixels whatever the
 *  scene's (core/lettered.ts); a `picture` is a painting or a cloth with none, drawn as the scene is. */
export interface Writing { mesh: Mesh; write(draw: (cx: CanvasRenderingContext2D, w: number, h: number) => void): void }
export function writing(M: Mats, w: number, h: number, pw: number, ph: number, picture = false): Writing {
  const c = canvasOf(w, h), texture = textureFromCanvas(c);
  texture.anisotropy = 4;
  const m = M.paper.clone();
  m.map = texture;
  if (!picture) lettered(m);
  const mesh = new Mesh(shapes.plane(pw, ph), m);
  mesh.receiveShadow = true;
  return {
    mesh,
    write(draw) {
      const cx = ctx2d(c);
      cx.clearRect(0, 0, w, h);
      draw(cx, w, h);
      texture.needsUpdate = true;
    },
  };
}

/** A surface written on (`writing`), its mesh built elsewhere (a room built in a worker, #1506), taken up again here to
 *  be written on: a canvas of its picture's size, with what it showed, made its picture. */
export function writingOf(mesh: Mesh): Writing {
  const texture = (mesh.material as LitMaterial).map!;
  const shown = texture.image as CanvasImageSource & { width: number; height: number };
  const w = shown.width, h = shown.height;
  const c = canvasOf(w, h);
  ctx2d(c).drawImage(shown, 0, 0);
  texture.image = c;
  texture.needsUpdate = true;
  return {
    mesh,
    write(draw) {
      const cx = ctx2d(c);
      cx.clearRect(0, 0, w, h);
      draw(cx, w, h);
      texture.needsUpdate = true;
    },
  };
}

export const DISPLAY = "'Cinzel', Georgia, serif", BODY = "'Alegreya Sans', 'Segoe UI', sans-serif";

/** A parchment's ground: warm paper, darker at its edges, speckled. */
export function parchment(cx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const g = cx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, '#f1e2bc'); g.addColorStop(1, '#b89462');
  cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  const rng = mulberry(seed);
  for (let k = 0; k < 900; k++) {
    cx.fillStyle = `rgba(90,60,30,${0.03 + rng() * 0.05})`;
    cx.fillRect(rng() * w, rng() * h, 1 + rng() * 3, 1 + rng() * 2);
  }
}

/** A frame of dark timber round a board hung on a wall (in the wall's frame, facing +z): its board's middle at (x, y). */
export function framed(g: Node, M: Mats, writing: Writing, x: number, y: number, pw: number, ph: number): void {
  box(g, pw + 0.16, ph + 0.16, 0.05, x, y - ph / 2 - 0.08, 0.025, M.timber);
  writing.mesh.position.set(x, y, 0.052);
  g.add(writing.mesh);
}

/** A wall's frame in the room: x along it from its middle, its inner face at z = 0, facing into the room. */
export function onWall(g: Node, id: RoomId, side: WallSide, along = 0): Node {
  const [hx, hz] = HOUSES[id].half, frame = new Node();
  // (what's put on it goes with its wall as the camera cuts that away, `finish`'s `cutAway`)
  againstWall(frame, side);
  if (side === 'back') { frame.position.set(along, 0, -hz); }
  if (side === 'front') { frame.position.set(-along, 0, hz); frame.rotation.y = Math.PI; }
  if (side === 'west') { frame.position.set(-hx, 0, -along); frame.rotation.y = Math.PI / 2; }
  if (side === 'east') { frame.position.set(hx, 0, along); frame.rotation.y = -Math.PI / 2; }
  g.add(frame);
  return frame;
}

/** a room's four walls, as a frame on one is named (`onWall`) */
export type WallSide = 'back' | 'front' | 'west' | 'east';

/** `object` stands against wall `side`: shown and hidden with it as the camera cuts it away (#748: from above, a
 *  wall cut away left its bookcases standing, tall dark slabs over the room). Added to the room's group, in its space. */
export function againstWall(object: Node, side: WallSide): void {
  object.userData.againstWall = side;
}

/** A bookcase against a wall (its frame `g`, an `onWall`'s, facing +z) at x, `w` wide: its carcass, its shelves, and
 *  the library's books on them (world/books.ts: boards round a block of pages, a rounded spine, its spine painted; from
 *  play, Kenneth's: "better book models (same as Hollis's library)": they were plain leather boxes, dark and flat), put
 *  on `shelving` in the wall frame's parent's space (`addBook`) for `shelveOnWall` to draw with the wall's other cases'. */
export function bookcase(g: Node, M: Mats, x: number, w: number, high: number, rng: () => number, shelving: Shelving): void {
  const D = 0.38, shelves = 5;
  for (const sx of [-1, 1]) box(g, 0.06, high, D, x + sx * (w / 2 - 0.03), 0, D / 2, M.panel);
  box(g, w, 0.06, D, x, high - 0.06, D / 2, M.panel);
  box(g, w, 0.02, 0.02, x, 0, 0.01, M.panel);
  box(g, w - 0.1, high, 0.02, x, 0, 0.012, M.timber);
  const shelfH = (high - 0.2) / shelves;
  for (let k = 0; k < shelves; k++) {
    const y = 0.08 + k * shelfH;
    box(g, w - 0.1, 0.035, D - 0.02, x, y, D / 2, M.panel);
    // (the shelf's lip, a hair proud, as the library's)
    box(g, w - 0.1, 0.04, 0.018, x, y, D - 0.01, M.timber);
    shelfOfBooks(g, M, shelving, g, x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.035, shelfH - 0.06, rng);
  }
}

/** A wall's bookcases' books (`bookcase`'s `shelving`) drawn in a group against it (`g` its frame: cut away with it),
 *  as one mesh (`shelveAsOne`: a wall's ghost is blended and sorted, and a mesh a spine split the run at every book). */
export function shelveOnWall(g: Node, shelving: Shelving): void {
  const books = new Node();
  books.name = 'bookcase books';
  againstWall(books, g.userData.againstWall as WallSide);
  g.parent!.add(books);
  shelveAsOne(books, shelving);
}

/** A table (`prop`, its rows in `data/joinery.ts`) at (x, z), a piece of its own in `g`. Its circles, from what's drawn
 *  of it, into `obstacles` (in `g`'s frame), and returned. */
export function table(g: Node, woods: Readonly<Record<string, Material>>, prop: Prop, x: number, z: number, obstacles: Obstacle[],
  how?: Parameters<typeof standing>[3]): Obstacle[] {
  const t = piece(g, 'table');
  drawRows(t, prop, woods, [x, 0, z]);
  return standing(t, g, obstacles, how);
}

/** A piece of furniture as built: all of it (outlined as a seat), and its top (what a body sits on). */
export interface Furniture { group: Node; top: Mesh }

/** A bench (`benchProp`) built at (x, z), turned `turn`, its frame joined into a mesh a wood. Its footprint in its own
 *  frame, x along it, from its rows (the room's circles keep bodies off it; the tavern's keeper stood in its length
 *  to take up a mug when its one circle covered its middle alone, Kenneth's round 9, `lab tavern --parts pickups`). */
export function bench(g: Node, M: Mats, prop: Prop, x: number, z: number, turn = 0): Furniture {
  const b = new Node();
  const top = drawRows(b, prop, seatWoods(M));
  b.position.set(x, 0, z);
  b.rotation.y = turn;
  b.name = 'bench';
  g.add(b);
  const extent = extentOfRows(prop.rows);
  b.userData.footprint = { hx: (extent.max.x - extent.min.x) / 2, hz: (extent.max.z - extent.min.z) / 2 };
  joinParts(b, top);
  return { group: b, top: top[0] };
}

/** A stool (`stool.ts`): built there, named here with the kit's other furniture. */
export { stool } from './stool';

/** A stool sat on, where it stands (`x`, `z`, as built). */
export function stoolSeatOf(f: Furniture, x: number, z: number): Seat {
  return stoolSeat(x, z, STOOL_R, [f.top], [{ root: f.group }]);
}

/** A barrel (`barrel.ts`): built there, named here with the kit's other furniture. */
export { barrel } from './barrel';

/** A tankard at (x, y, z). */
export function tankard(g: Node, M: Mats, x: number, y: number, z: number, metal = false): void {
  // Decorative tankards keep their wide foot and handle, distinct from the keeper's playable mugs.
  const turn = (profile: number[][], material: Material) => {
    const mesh = new Mesh(shapes.lathe(profile.map(([r, h]) => new Vec2(r / 1000, h / 1000)), 20), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  turn([[0, 0], [47, 0], [48, 3], [48, 14], [44, 107], [44, 126], [46, 128], [44, 130],
    [41, 130], [40, 128], [40, 120]], metal ? M.brass : M.oak);
  turn([[40, 120], [44, 7], [0, 7]], M.dark);
  const binding = metal ? M.pewter : M.iron;
  turn([[47, 2], [50, 3], [50, 8], [49, 10], [49, 16], [47, 17]], binding);
  turn([[43, 105], [46, 106], [46, 114], [43, 115]], binding);
  const handle = new Mesh(shapes.torus(0.035, 0.009, 8, 14, Math.PI), binding);
  handle.position.set(x + 0.05, y + 0.07, z);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);
}

/** A banner hung from an iron rod at (x, top) on a wall (its frame), in `base` velvet. */
export function banner(g: Node, M: Mats, x: number, top: number, base: readonly number[], rng: () => number, scale = 0.8): void {
  const cloth = bannerCloth(256, 512, base);
  const velvet = new LitMaterial({
    map: cloth, roughness: 0.9, sheen: 1, sheenColorMap: cloth, sheenColor: new Color(1.6, 1.6, 1.6),
    sheenRoughness: 0.4, side: DoubleSide,
  });
  const hung = new Mesh(bannerGeo(rng).rotateY(Math.PI).scale(scale, scale, scale), velvet);
  hung.position.set(x, top + 0.011, 0.12);
  hung.castShadow = hung.receiveShadow = true;
  g.add(hung);
  const rod = new Mesh(shapes.cylinder(0.02, 0.02, 0.9 * scale + 0.2, 8).rotateZ(Math.PI / 2), M.iron);
  rod.position.set(x, top + 0.03, 0.12);
  g.add(rod);
  // (an iron at each end out from the wall, holding it: it hung 10 cm off the wall on nothing)
  for (const s of [-1, 1]) box(g, 0.014, 0.024, 0.13, x + s * (0.45 * scale + 0.07), top + 0.018, 0.06, M.iron);
}

/** a page's chapter mark: its initial, its square's colour and its letter's */
export interface PageMark { letter: string; ground: string; ink: string }
/** the chapter marks a book's first page may open with, one a book (from play: "maybe colorize the C letter, or even
 *  have different letters, so books don't look same"): a deep manuscript colour's square each (red, blue, green,
 *  ochre, purple), its letter gold or cream. The first is the Chronicle's own. */
export const PAGE_MARKS: readonly PageMark[] = [
  { letter: 'C', ground: '#8a1a14', ink: '#e8c070' },
  { letter: 'A', ground: '#1f3a78', ink: '#e8c070' },
  { letter: 'D', ground: '#1e5a32', ink: '#f0e2bc' },
  { letter: 'E', ground: '#8a5a10', ink: '#f6ead0' },
  { letter: 'M', ground: '#4e1f5e', ink: '#e8c070' },
  { letter: 'R', ground: '#7a1420', ink: '#f0e2bc' },
  { letter: 'S', ground: '#183a6a', ink: '#f0e2bc' },
  { letter: 'H', ground: '#24502e', ink: '#e8c070' },
];

/** A page of the Chronicle in a scribe's hand: an initial on the left page (`mark`), rows of ink as words, the last
 *  row of a paragraph short and the next begun a line lower, a rule or two. */
export function inkedPage(cx: CanvasRenderingContext2D, w: number, h: number, initial: boolean, seed: number, mark = PAGE_MARKS[0]): void {
  const rng = mulberry(seed);
  const ground = cx.createLinearGradient(initial ? w : 0, 0, initial ? 0 : w, 0);
  ground.addColorStop(0, '#d8c498'); ground.addColorStop(0.15, '#efe2c0'); ground.addColorStop(1, '#e8d8b0');
  cx.fillStyle = ground; cx.fillRect(0, 0, w, h);
  const margin = 26;
  let top = margin + 10;
  if (initial) {
    cx.fillStyle = mark.ground;
    cx.fillRect(margin, top - 6, 46, 50);
    cx.fillStyle = mark.ink;
    cx.font = `700 44px ${DISPLAY}`;
    cx.textBaseline = 'top';
    cx.textAlign = 'center';
    cx.fillText(mark.letter, margin + 23, top - 2);
    cx.textAlign = 'start';
  }
  cx.fillStyle = 'rgba(40,24,10,0.82)';
  let indent = 0;
  for (let row = 0; top < h - margin; row++, top += 14) {
    const from = (initial && row < 4 ? margin + 56 : margin) + indent;
    // (a paragraph's last row short, the next indented a line lower)
    const last = row > 4 && rng() < 0.11, end = last ? from + (w - margin - from) * (0.25 + rng() * 0.45) : w - margin - 10;
    let x = from;
    while (x < end) {
      const word = 8 + rng() * 26;
      cx.fillRect(x, top + 4 + rng(), Math.min(word, w - margin - x), 2.2);
      if (rng() < 0.4) cx.fillRect(x + 2, top + 1, 1.5, 4);
      x += word + 5;
    }
    indent = last ? 14 : 0;
    if (last) top += 8;
  }
}

/** an open book's page's size on the page atlas (px), and how many across it */
const PAGE_CELL = { w: 192, h: 256, across: 4 };
/** every page an open book may show, drawn once into one canvas: each of `PAGE_MARKS`, its first page (the mark's) and
 *  its facing one, each laid out by its own seed. Made the first time a book asks for a page. */
let pageAtlas: CanvasTexture | null = null;
function pagesAtlas(): CanvasTexture {
  if (pageAtlas) return pageAtlas;
  pageAtlas = textureFromCanvas(keptPicture('open book pages', paintPages));
  pageAtlas.anisotropy = 4;
  return pageAtlas;
}

/** Every page an open book may show painted. */
function paintPages(): HTMLCanvasElement {
  const { w, h, across } = PAGE_CELL, rows = Math.ceil((PAGE_MARKS.length * 2) / across);
  const c = canvasOf(w * across, h * rows), cx = ctx2d(c);
  PAGE_MARKS.forEach((mark, v) => {
    for (const initial of [true, false]) {
      const cell = v * 2 + (initial ? 0 : 1);
      cx.save();
      cx.translate((cell % across) * w, Math.floor(cell / across) * h);
      cx.beginPath(); cx.rect(0, 0, w, h); cx.clip();
      inkedPage(cx, w, h, initial, 1000 + v * 13 + (initial ? 0 : 7), mark);
      cx.restore();
    }
  });
  return c;
}
/** `page` (a clone of the page atlas) set to show book `variant`'s first page (`initial`) or its facing one: the atlas's
 *  cell picked by the texture's offset and repeat, a uniform, its image one for every book */
export function showPage(page: Texture, initial: boolean, variant: number): void {
  const { across } = PAGE_CELL, rows = Math.ceil((PAGE_MARKS.length * 2) / across);
  const cell = (((variant % PAGE_MARKS.length) + PAGE_MARKS.length) % PAGE_MARKS.length) * 2 + (initial ? 0 : 1);
  page.repeat.set(1 / across, 1 / rows);
  page.offset.set((cell % across) / across, 1 - (Math.floor(cell / across) + 1) / rows);
}
/** An open book's page's texture: the page atlas (`pagesAtlas`), its image shared, showing book `variant`'s page. */
export function pageTexture(initial: boolean, variant: number): Texture {
  const page = pagesAtlas().clone();
  showPage(page, initial, variant);
  return page;
}
/** a book's page variant from a number of its own (a shelf book's place among them all) */
export const pageVariant = (n: number): number => (Math.imul(n + 1, 0x9e3779b1) >>> 0) % PAGE_MARKS.length;

/** A painted sign hung on a wall (its frame) at (x, y): the house's name in gold on dark boards. */
export function sign(g: Node, M: Mats, x: number, y: number, words: string, sub: string): void {
  const board = writing(M, 768, 192, 2.2, 0.55);
  board.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(1, '#24160c');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    for (let yy = 0; yy < h; yy += 48) { cx.fillStyle = 'rgba(0,0,0,0.35)'; cx.fillRect(0, yy, w, 3); }
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#e8c070'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.42)}px ${DISPLAY}`;
    cx.fillText(words, w / 2, h * 0.42, w - 60);
    cx.font = `italic 500 ${Math.round(h * 0.16)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    cx.fillText(sub, w / 2, h * 0.78, w - 60);
  });
  framed(g, M, board, x, y, 2.2, 0.55);
}

// ---------------------------------------------------------------------------------------------------------------------
// The rooms

/** the shell's walls and its ceiling by name, in the order it builds them */
export const SIDE_NAMES = ['back', 'front', 'west', 'east', 'ceiling'] as const;

/** What both rooms share as they're built. */
export interface Build { g: Node; M: Mats; wall: Wall; obstacles: Obstacle[]; updaters: Updater[]; rng: () => number;
  /** (`gone`: left out in the close views too, not a ghost: a case of books, some twenty faces one behind the other, was a
   *  black slab as one) */
  sides: { group: Node; outside: Outside; opening?: boolean; gone?: true }[]; door: Door; seats: Seat[] }

/** Where an eye is outside a wall or the ceiling: past a plane of the room's along one of its axes (`way` the side
 *  of it, `beyond` how far along it, m), and past each of `and` too: data, so a room built in a worker carries it to the page (#1506). */
export interface Past { axis: 'x' | 'y' | 'z'; way: 1 | -1; beyond: number; and?: readonly Past[] }
/** A side's test of an eye outside it: a plane it's past, or a test of its own (the Homestead's loft's, which
 *  reads the hero: `homeLoft.ts`, built on the page). */
export type Outside = Past | ((eye: Vec3) => boolean);
/** Whether `eye` (the room's frame) is outside a side by its test `outside`. */
export const isOutside = (outside: Outside, eye: Vec3): boolean =>
  typeof outside === 'function' ? outside(eye) : eye[outside.axis] * outside.way > outside.beyond && (outside.and?.every((one) => isOutside(one, eye)) ?? true);

export function begin(id: RoomId, group: Node, seed: number): Build {
  const M = makeMats(), wall = new Wall('village');
  if (id === 'home' || id === 'records') M.floor.name = 'Home floor';
  if (id === 'library') M.floor.color.setHex(0x918374);
  if (id === 'tavern') {
    M.floor.color.setHex(0x9c7c61);
    M.tavernWax = new LitMaterial({ vertexColors: true, roughness: 0.52 });
    M.tongue = new UnlitMaterial({ transparent: true, vertexColors: true, blending: AdditiveBlending, depthWrite: false });
  }
  if (id === 'merchant') M.floor.color.setHex(0x9c7460);
  const { sides, door } = shell(group, M, id, wall);
  return { g: group, M, wall, obstacles: [], updaters: [], rng: mulberry(seed), sides, door, seats: [] };
}

/** A room built and left unfinished by its builder, which may not load what a room does as it runs (#1506): finished
 *  on the page (`finishSteps` in roomFinish.ts), with what its house does as it runs made from it there (its `life`,
 *  world/roomLives/<id>.ts). Its build, what it adds to its `Room`, and what its life is made from. */
export interface Built<Life = undefined> {
  unfinished: true; id: RoomId; b: Build; extra: Partial<Room>; life: Life;
  /** what its pure finish left, where a worker ran it (`prepareRoom` in roomPrepare.ts) */
  prepared?: Prepared;
}

/** A room laid by its builder, what it does as it runs and all its finish left to the page, which makes it a room
 *  from its `life` (its life in world/roomLives/<id>.ts, `LaidLife` in roomFinish.ts): the Trials' islands, which build
 *  no room of the rooms' kit (#1506). Its group, and what its life is made from. */
export interface Laid<Life = unknown> { unfinished: true; laid: true; id: RoomId; group: Node; life: Life }

/** Room `id` laid into `group`, its life made from `life` on the page (`Laid`). */
export const laid = <Life>(id: RoomId, group: Node, life: Life): Laid<Life> =>
  ({ unfinished: true, laid: true, id, group, life });

/** Room `id` built, its finish left to the page (`Built`). */
export function built<Life>(id: RoomId, b: Build, extra: Partial<Room>, life: Life): Built<Life> {
  return { unfinished: true, id, b, extra, life };
}
