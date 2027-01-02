// The hall of heroes: the hero selection screen's stage (ui/heroSelect.ts), in a room of its own shown in the biome's
// place (world/heroHall.ts). Every class's hero stands in a row on a plinth in his gear from the save slot in play, each a remote player's copy (its casts play for show, dealing nothing:
// net/role.ts `dealsDamage`), the lobby's own hero hidden meanwhile. The camera comes to the hero in focus, lit by a key
// light and a rim light from the pool (fx/lights.ts: the count never changes), and he shows off a skill of his as it
// arrives (`HallDef.showcase`). Every hero's programs are warm before it opens (game/warm.ts, the `heroes` need).
import { Color, Frustum, LitMaterial, Mat4, Material, Maths, Mesh, Node, Sphere, Vec3, WebGPUCoordinateSystem } from '../engine/api/index.ts';
import { G } from '../state';
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { isTwoHanded } from '../loot/items';
import { warriorShow, warriorShowTime } from './hallWarrior';
import { crowdFar } from '../entities/models/crowd';
import { headOn } from '../entities/models/head';
import { grownOn } from '../entities/models/person/heroHead';
import { detailAt } from '../entities/models/farDetail';
import { Player } from '../entities/player';
import { buildOffstage, standOffstage } from '../entities/heroBuild';
import { loadProfile, peekProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import { clearEnemies, Enemy } from '../entities/enemy';
import { enterEnemy } from '../entities/spawner';
import { clearProjectiles } from '../combat/projectiles';
import { clearEffects } from '../fx/effects';
import { flash, flashFree, release, type LightSlot } from '../fx/lights';
import { particles } from '../fx/particles';
import { faceOn } from '../core/faceView';
import { stageCamera, type Shot } from '../core/renderer';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import { hallSpot } from '../world/heroHall';
import { heroDetail } from '../entities/models/armor';
import { RIBBON_STEPS } from '../entities/models/heroLadder';
import { coarseIndex } from '../entities/models/shadowDetail';
import { applyShadowDetail, endHallQuality, qualityLevel } from '../core/quality';
import type { QualityLevel } from '../data/quality';
import type { Profile } from '../types';
import { type BuildStep, buildLater, buildOnly, daisBudget, finishNow, finishInSlices, queued } from './behind';
import { RowPace } from './rowSlices';
import { approach, heroShare, isWarm, needShare, want, warmed, warmingRuns, type Progress } from './warm';
import { builtInSlices, type SliceMs } from '../entities/models/steps';
import { HALL, TERRACE, YARD_DUMMIES, YARD_DUMMY_FACING } from '../data/village';
import { STILL_SLICE_MS, StillAsOne, stillAsOne } from '../entities/models/stillAsOne';
import { registerCull } from '../world/culls';
import { previewLooks, profileLook } from './looks';
import { perfClock } from '../core/perfClock';
import { AHEAD, PIPELINES } from '../engine/pipelinesAside';
import { RUST } from '../engine';

/** the way the heroes face (to the camera) */
const ROW = { facing: 0 };
/** The shot on the hero in focus: the camera `back` m in front of him at `high`, looking at him at `at` m up (over
 *  where he stands: his chest, "center on chest, not groin area"), on an upright screen at `middle` m, both `upright`
 *  m higher there (`frameHall`: at his chest, he stood behind the heroes' names and the panel); the field of view,
 *  and how far it drifts round him (rad, with reduced motion none) over `driftS` s */
const SHOT = { back: 6.4, high: 2.3, at: 1.35, middle: 0.8, fov: 30, drift: 0.07, driftS: 14, upright: 0.3 };
/** The shot rolled all the way in (`zoomHall`): the camera `back` m in front of the middle of his face, `up` m over it, in
 *  `steps` turns of the wheel, and how fast it follows one (`stageCamera`'s glide). */
const NEAR = { back: 1.7, up: 0.02, steps: 8, glide: 9 };
/** Ease round the Mage's staff on the way in. Its wide cradle is well in front of his eyes. */
const STAFF_ANGLE = Math.PI / 10;
/** Keep the upright blade just beside the face when he returns to guard. */
const STRIKE_ANGLE = Math.PI / 9;
/** The key light (warm, ahead of him and up to one side) and the rim light (cold, behind him), from the pool. The key's as
 *  far off as lights his face and his hands alike: a pace before him it lit his face white, and it bloomed */
const KEY = { color: 0xffd2a0, intensity: 22, distance: 4.6, ahead: 2.3, side: 0.3, up: 2.3 };
/** the most light a highlight on a hero reflects (`Player.shine`): near, the key's glint on steel bloomed */
const SHINE = 0.55;
/** A glowing weapon head (the mage's staff's crystal) in the hall, kept under the bloom's threshold (a luminance of
 *  0.9, all or nothing) even on its facet turned to the key light, and given a halo of its own instead (`HALO`).
 *  Raised, it comes within a metre of the key light, which lit its glossy facets white and bloomed them into a blob,
 *  flaring as each facet turned to the light ("the staff's light is too bright when its flickering"). Its colour at
 *  0.4 still took that facet over the threshold every 0.7 s, its glow doubling, and under it, between those, it was a
 *  flat pink stone ("most of the time its completely boring"); its own glow over the threshold bloomed it into a flat
 *  pink coin, its saturated pink clipped (its luminance a third of its red), its facets gone. So: some of its colour
 *  (`lit`), for its facets to shade from dark to bright as a gem's, and less of its own glow (`glow` times its own),
 *  for the light's side to stay under the threshold (at 0.25 and 2 its faces were one flat pastel pink, paler than
 *  its halo); its facets rough, its coat thin and rough (polished, once a turn a facet mirrored the light warm-white:
 *  the hall's cap on highlights, `SHINE`, doesn't reach a coat's) and its highlight weak. */
const HEAD = { lit: 0.3, rough: 0.7, coat: 0.1, specular: 0.3, glow: 1.2, rings: 0.5 };
/** The light at a glowing weapon head's heart: a small glow particle a frame at its middle, brought `toward` m
 *  towards the camera so its own front faces don't hide it, its colour `white` of the way to white as a hot light's
 *  heart is, otherwise as the halo's (`HALO`): without it the gem's faces were a lit solid, paler than its halo, with no
 *  light of its own. Well over the bloom's threshold, for it to stay over it (at 1.35 it bloomed and didn't by turns),
 *  and small and pink (0.13 m across, a third white, it was a pale blob over the facets). */
const CORE = { size: 0.09, strength: 2.2, toward: 0.11, white: 0.1 };
/** The halo round a glowing weapon head: a glow particle a frame at its middle (`size` m across), each of its glow's
 *  colour fading to none over `life` s, as strong as the frame is long (`strength` a 30th of a second's), so the
 *  overlapping particles add up to the same halo at any frame rate (one every 30th of a second rippled 15% between
 *  frames); breathing by `breath` of it `rate` times a second, slow (nothing large pulses faster than 1.5 a second).
 *  Additive, as the glow pool draws (fx/particles.ts: already compiled, and dimmed near the camera). At 0.35 and
 *  0.9 m it flooded the wall magenta round a gem paler than it. */
const HALO = { life: 0.2, size: 0.75, strength: 0.22, breath: 0.2, rate: 0.4 };

/** Each hall hero's glowing weapon head: the mesh, and its glow's colour (before `HEAD.glow`). */
const halos = new WeakMap<Player, { gem: Node; colour: Color }>();
const RIM = { color: 0x8fb4ff, intensity: 5, distance: 6, behind: 1.3, side: -0.8, up: 1.95 };
/** how fast a hero turns to his showcase's spot and back: a critically damped spring's rate (1/s), so a turn speeds up
 *  from rest and settles (eased in a frame by the angle alone, he set off at full speed: turning back to the camera
 *  after Power Strike, the axe's tip went from still to 11 cm a frame) */
const TURN = 7;
/** how fast a hero is still turning back to the camera (rad/s), at which he's stood at rest as he's left */
const TURNING = 0.01;
/** a drag along the row (ui/heroSelect.ts): how far past either end it may pull the camera (heroes), and how fast the
 *  camera follows it (`stageCamera`'s glide: about a frame and a half behind the finger) */
const DRAG = { over: 0.35, glide: 24 };
/** how long after the camera starts towards a hero he shows off his skill (s), and how long before he can again */
const SHOWCASE = { after: 0.8, again: 6 };

// The hero can be inspected, rotated and chosen while the attack samples are queued.
// Leave the due time intact so only the still-focused hero performs once they are ready.
let skillsPending = false;
export function holdShowcasesUntil(submitted: Promise<void>): void {
  skillsPending = true;
  void submitted.then(() => { skillsPending = false; });
}

/** A hero of the hall: his class, the profile he wears, his copy, and his showcase's clock. */
export interface HallHero {
  id: string;
  profile: Profile;
  player: Player;
  /** game time his showcase is next due (Infinity: not until he's in focus again) */
  due: number;
  /** game time he last showed off */
  shown: number;
  /** the way he turns to face (the camera, or his showcase's spot), and how fast he's turning (rad/s) */
  facing: number;
  spin: number;
  /** a showcase under way: the skill's spot and when it fires (game time), and when he faces the camera again; a
   *  channel's, when it's let go */
  cast: { target: Vec3; fireAt: number; doneAt: number; drawn: boolean; endAt?: number } | null;
}

let heroes: HallHero[] = [];
/** The camera, tabs and hit targets belong to plinths, including those still being built. */
export interface HallSlot {
  id: string;
  profile: Profile;
  hero?: HallHero;
  progress: number;
  /** his playable copy is built too, so he can be chosen without a held frame */
  playable: boolean;
}
let slots: HallSlot[] = [];
export const hallSlots = (): readonly HallSlot[] => slots;
export const hallReady = (): boolean => slots.every(slot => slot.playable);
/** Whether `slot`'s hero can be chosen at once. */
export const hallPlayable = (slot: HallSlot): boolean => slot.playable && hallProgress(slot) === 1;
export const hallProgress = (slot: HallSlot): number => slot.hero
  ? heroShare(CLASSES[slot.id].model) : Math.max(slot.progress, 0.1 * needShare('heroes'));
/** each class's hero as the hall last built him, kept out of the scene while it's down, and the gear he wears: built
 *  afresh at every opening, the three held the click that opened it up 190 to 236 ms, and disposed held Back up 30
 *  (`npm run stalls -- --scenario heroes`) */
const kept = new Map<string, { player: Player; gear: string; profile: Profile; slot: number; level: string }>();
let focus = 0;
let lights: LightSlot[] = [];
/**
 * A co-op room's partners kept out of the hall: hidden (they'd stand in its room, among its heroes) and their casts
 * let go (`Player.replay` plays none for a hidden hero). Every frame, as a partner joining or one whose state resets
 * is shown again (four in a room stood among the heroes, a warrior's ward glowing over the mage's plinth).
 */
function hidePartners(): void {
  for (const p of G.players) {
    if (p.local || !p.obj.visible) continue;
    p.show(false);
    p.casting = null;
    if (p.channel) p.stopChannel();
  }
}
let opened = 0;
/** how much further back than `SHOT.back` the camera stands, so the hero fits the room the screen leaves him
 *  (`frameHall`) */
let further = 1;
/** the camera's place along the row while the scene is dragged (heroes from the first; null: on the hero in focus) */
let dragged: number | null = null;
/** whether the shot is an upright screen's: looking at his middle, so he stands in the middle of the room above the
 *  panel, his head clear of the window's top (looking at his hips, as beside a panel, it was cut off) */
let upright = false;
const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = (): boolean => reducedMotion?.matches ?? false;

/** the other classes' heroes standing on the plinths in the village's hall (`standHeroes`), each on his class's */
let standing: Player[] = [];
// Hidden at the roots while the camera points away. Keep the two rigs registered and their frozen meshes intact.
let hiddenRow: Player[] = [];

function recallRow(): void {
  if (!hiddenRow.length) return;
  standing = hiddenRow;
  hiddenRow = [];
  for (const p of standing) p.obj.visible = !unseen.has(p);
}

/** The next hero to build for the hall: the other classes' for its plinths, then with `own` the current class's, whom
 *  only the selection screen shows. */
const nextDisplay = (own = false): string | undefined =>
  CLASS_IDS.find(id => id !== G.profile.classId && !kept.has(id))
  ?? (own && !kept.has(G.profile.classId) ? G.profile.classId : undefined);

/** Uploads and merge slots yield after just a few meshes. Allow many cheap pieces in one slice. */
function displaySlice(id: string, ms: number): void {
  if (!queueDisplay(id)) buildOnly(`hall ${id}`, { ms, most: 48 });
}

/** A first visit opens on the whole row with the current class in focus. A return leaves its
 *  plinth empty. Queue the displays with their final profiles so openHall can resume the same jobs.
 */
export function prepareDaisBehind(ms: number, firstVisit = false): boolean {
  const id = nextDisplay(firstVisit && !kept.has(G.profile.classId));
  if (id) displaySlice(id, ms);
  return !!id;
}

/** the pace of the heroes built in the village's frames */
const daisPace = new RowPace();
/** what the last slices took past their share (ms), paid back by the frames after: a hero's piece can take 10 to 20 ms
 *  where a 144 Hz frame's share is 1.5, and one every frame held the village's first seconds at 65 FPS */
let daisOwed = 0;
/** A class to build, null for late detail work alone, undefined outside the village. */
let requestedDais: string | null | undefined;

/** Whether a hero for the village's plinths is still being built: the queue behind the lobby waits for him. */
export const daisBuilding = (): boolean => !!nextDisplay();

/** The next hero for the village's hall given his slice of this frame, `dt` s after the last, wherever the player is:
 *  a run from the square to the hall takes 6 s, and begun only at its door, at what a busy frame leaves over, the
 *  heroes stood 12 to 14 s after he set out. `near` the door the current class's follows, for the selection screen. */
export function prepareDais(near: boolean, dt: number): void {
  if (hallOpen() || loadingRow || leaving.length) return;
  const id = nextDisplay(near);
  if (!id && RUST.backend !== 'webgpu') return;
  daisPace.waited(dt * 1000, { focused: true, covered: false, booting: false });
  requestedDais = id ?? null;
}

/** The render can cost more than the entire allowance. Consume only the last request, once
 *  per drawn frame, even when network catch-up advanced the village several times. */
export function buildDaisAfterDraw(room: number): void {
  const id = requestedDais;
  requestedDais = undefined;
  if (id === undefined || hallOpen() || loadingRow || leaving.length || (id && kept.has(id))) return;
  const ms = Math.min(room, daisBudget(daisPace.sliceMs));
  if (ms <= 0) return;
  if (daisOwed > 0) {
    daisOwed -= ms;
    return;
  }
  const from = perfClock.now();
  if (id) displaySlice(id, ms);
  else for (const { player } of kept.values()) {
    if (player.heroAsOne.prepareDisplayLevel()) break;
  }
  daisOwed = Math.max(0, perfClock.now() - from - ms);
}

/** the objects of each standing hero whose matrices are held as they are (`holdStill`) */
const heldOf = new Map<Player, Node[]>();

/** each standing hero held still drawn as a few meshes (`models/stillAsOne.ts`): from the square, the two were 133
 *  draws of the frame's 439 */
const stillOf = new Map<Player, StillAsOne>();
// (held off, each let go of at once: merged again as each steps once let run)
registerCull('the standing heroes as one', (off) => {
  stillAsOne.on = !off;
  if (off) for (const still of stillOf.values()) still.undo();
});

/** `p`'s matrices held as he stands, and he drawn as a few meshes, or made each frame again and drawn part by part: a
 *  hero's 280 objects' were made again every frame he stood there, posed or not. */
function holdStill(p: Player, held: boolean): void {
  const had = heldOf.get(p);
  if (held === !!had) return;
  if (had) {
    stillOf.get(p)?.undo();
    stillOf.delete(p);
    for (const o of had) o.matrixAutoUpdate = true;
    heldOf.delete(p);
    p.heroAsOne.resume();
    return;
  }
  p.heroAsOne.pause();
  // (his world matrices made too, whatever the last frame drawn with him in the scene left: its render leaves a hidden
  // part out of them, `matricesOfShownOnly` in core/renderer.ts, and a hero who left the hall of heroes hidden, still
  // warming, was held where its room had him, on the village's fountain: from play on a slow first visit, the
  // warrior and the ranger stood on it, `lab heropick --quick`)
  p.obj.matrixWorldAutoUpdate = true;
  p.obj.updateMatrixWorld(true);
  const objects: Node[] = [];
  p.obj.traverse((o) => { if (o.matrixAutoUpdate) { objects.push(o); o.matrixAutoUpdate = false; } });
  heldOf.set(p, objects);
  stillOf.set(p, new StillAsOne(p.obj));
}

/** those standing whose plinth he can't see now, left out of the frame (`showStanding`) */
const unseen = new Set<Player>();

// Selection leaves the display copies on different plinths. Each needs up to eleven pose
// steps, so settle the whole row during the preceding interior shot. Light it only at the cut.
let tourRow = false;
let tourLit = false;
const tourLights: LightSlot[] = [];
export function showTourRow(on: boolean, staging = false): void {
  if (tourRow !== (on || staging)) {
    tourRow = on || staging;
    if (tourRow) standHeroes(true, 0);
    else standDown();
  }
  // A display copy can finish warming after the tour has claimed the dais.
  // The shot owns the three standing copies, never the playable hero.
  if (on) for (const p of standing) {
    unseen.delete(p);
    p.obj.visible = true;
    if (!p.obj.parent) G.scene.add(p.obj);
  }
  if (on === tourLit) return;
  tourLit = on;
  if (!on) {
    for (const light of tourLights) release(light);
    tourLights.length = 0;
    return;
  }
  // A soft pool along the aisle keeps the stone readable above and below the row on tall screens.
  const aisle = flashFree({ color: 0xffdebc, intensity: 46, distance: 10, hold: Infinity,
    pos: { x: TERRACE.x, y: TERRACE.high + 3.7, z: HALL.plinthZ + 7 } });
  if (aisle) tourLights.push(aisle);
  // Light each plinth and the banner hanging behind it. The braziers alone backlight the faces.
  for (const dx of HALL.plinths) {
    const x = TERRACE.x + dx, z = HALL.plinthZ;
    const slot = flashFree({ ...KEY, intensity: 18, distance: 7, hold: Infinity,
      pos: { x: x + KEY.side, y: groundHeight(x, z) + KEY.up, z: z + KEY.ahead } });
    if (slot) tourLights.push(slot);
  }
}

/** Each of those standing shown only while `seen` says he sees the hero's place (x, z): one in the fog of what
 *  he can't see is not drawn, nor his halo (from play, with one plinth seen through the door and all three
 *  heroes shown: "he should not see another character model if its in fog of war"). */
export function showStanding(seen: (x: number, z: number) => boolean): void {
  for (const p of standing) {
    const hidden = !tourRow && !seen(p.obj.position.x, p.obj.position.z);
    if (hidden === unseen.has(p)) continue;
    if (hidden) unseen.add(p);
    else unseen.delete(p);
    p.obj.visible = !hidden;
  }
}

/** Those standing in the village's hall taken down, their shadows back. */
function standDown(): void {
  recallRow();
  for (const p of standing) {
    holdStill(p, false);
    if (unseen.delete(p)) p.obj.visible = true;
    G.scene.remove(p.obj);
    p.heroAsOne.muteShadows(false);
  }
  standing = [];
  waited.clear();
  resting.clear();
}

export const hallOpen = (): boolean => slots.length > 0;
export const hallHeroes = (): readonly HallHero[] => heroes;
export const hallFocus = (): number => focus;

/** Where hero `i` of the row stands: on his plinth. */
export const hallPlinth = (i: number): Vec3 => {
  const at = hallSpot(i);
  return at.setY(groundHeight(at.x, at.z));
};

/**
 * The hall built, the hero of class `focusId` in focus: the lobby's dummies and skill visuals cleared, its hero and
 * a co-op room's partners hidden. Each hero wears his profile in the save slot in play (the local hero's own, a class never played there its
 * starter gear, kept for it if it's chosen). The camera is there at once (it flew in from the lobby's view: from play,
 * "remove the effect when entering hero hall, just show heroes immediately").
 */
export function openHall(focusId: string, step?: () => Promise<void>, eager = false): void {
  atRest = new WeakSet();
  if (hallOpen()) return;
  // A slot switch or a quick return reuses the same row. heroIn retires any replaced copies.
  // (those standing in the village's hall go to the room's plinths with the rest)
  standDown();
  clearEnemies(); clearProjectiles(); clearEffects(); particles.clear();
  G.player.idle = true;
  G.player.show(false);
  G.player.heroAsOne.park();
  hidePartners();
  villageEye.copy(G.camera.position);
  villageDetail = detailAt(villageEye.distanceTo(G.player.obj.position));
  G.arena.showHall(true);
  slots = CLASS_IDS.map(id => ({ id, profile: profileOf(id), progress: 0, playable: !step }));
  reclaimRow();
  for (const slot of slots) {
    if (step && !(isWarm('heroes') && displayed(slot))) continue;
    standInHall(slot);
    slot.playable ||= hasSpare(slot);
  }
  opened = G.time;
  rolled = 0;
  lights = [flash({ ...KEY, life: 1, hold: Infinity }), flash({ ...RIM, life: 1, hold: Infinity })];
  focusHall(Math.max(0, CLASS_IDS.indexOf(focusId)), true);
  if (step) startRow(step, eager);
}

function standInHall(slot: HallSlot): void {
  const { id, profile } = slot, i = slots.indexOf(slot);
  const player = heroIn(id, profile);
  if (stillSince.has(player)) movedAtRest(player, hallPlinth(i), ROW.facing);
  else {
    standAtRest(player, hallPlinth(i), ROW.facing);
    stillSince.add(player);
  }
  player.obj.visible = heroShare(player.cls.model) >= 1;
  slot.hero = { id, profile, player, due: i === focus ? G.time + SHOWCASE.after : Infinity,
    shown: -Infinity, facing: ROW.facing, spin: 0, cast: null };
  heroes = slots.flatMap(s => s.hero ? [s.hero] : []);
}

/** The other classes' heroes standing on the plinths in the village's hall, each on his class's (the lobby's own
 *  class's empty, as he's walking it). Hide the distant row when the camera turns away and release it when he
 *  leaves. They're built behind the lobby (game/behind.ts), then stood one per frame as they become ready. `still`: seen from too far to read a glance (from the
 *  square, through the door), they stand as they are, neither posed nor their matrices made: stood for him from
 *  however far, the two took 1.1 ms of a frame's update, and their 560 objects' matrices were made again each
 *  frame (`npm run lab -- perf --village --at=-0.6,7.2 --facing 180 --view third`). */
export function standHeroes(on: boolean, dt: number, still = false): void {
  if (hallOpen() || loadingRow || leaving.length) return;
  if (tourRow) still = false;
  // A turn through the doorway used to destroy both merges, then upload them again over the next 20 frames.
  // Only cache frozen poses, and only while still in the village, far from the door. Never hide an active rig here.
  if (!tourRow && !on) {
    if (still && hiddenRow.length) return;
    if (still && standing.length && standing.every(p => heldOf.has(p))) {
      hiddenRow = standing;
      standing = [];
      for (const p of hiddenRow) p.obj.visible = false;
    } else if (hiddenRow.length || standing.length) standDown();
    return;
  }
  if (hiddenRow.length) {
    recallRow();
    if (!standing.every(canReuseDisplay)) standDown();
  }
  const want = tourRow ? CLASS_IDS : CLASS_IDS.filter((id) => id !== G.profile.classId);
  // (those built so far kept while they're the ones wanted: the row is built a hero a frame)
  if (standing.length > want.length || standing.some((p, i) => p.cls.id !== want[i])) {
    standDown();
  }
  let added = false;
  const next = want[standing.length];
  if (next && builtToStand(next)) {
    const id = next, i = CLASS_IDS.indexOf(id);
    const player = heroIn(id, profileOf(id), false);
    const at = new Vec3(TERRACE.x + HALL.plinths[i], 0, HALL.plinthZ);
    at.y = groundHeight(at.x, at.z);
    // (facing the door, a little in toward the room's middle; at rest already unless the hall's screen has had him: the 11
    // poses, every time the doorway came on screen, took 47 ms of a frame as the view first turned to it)
    const facing = -HALL.plinths[i] * 0.06;
    // place() resets the leg solver. Keep the feet we just settled on this plinth, but settle again after
    // a build in the selection room or with a different floor under him.
    if (player.obj.position.distanceToSquared(at) > 1e-8 || player.facing !== facing) atRest.delete(player);
    // (with his head on: he isn't seen without)
    if (player.hasHead && restedToStand(player, at, facing)) {
      player.heroAsOne.muteShadows(true);
      G.scene.add(player.obj);
      standing.push(player);
      added = true;
      performance.mark('hero on the dais ' + id);
    }
  }
  // (posed in turn, one a frame, each with the time since his last pose: posed every frame, the two heroes on the
  // dais took 3 to 6 ms of each frame's update in the hall, which dropped to 62 to 80 frames a second, from play "still
  // FPS drop when entering the hall"; at 144 a second each is still posed 72 times a second, and an idle stance hides it)
  let posing: Player | undefined;
  if (!still && standing.length) {
    for (const p of standing) waited.set(p, (waited.get(p) ?? 0) + dt);
    const nextPose = standing[poseTurn % standing.length];
    if (waited.get(nextPose)! >= 1 / STAND_POSES[qualityLevel()]) {
      poseTurn++;
      // An idle display casts no shadow. Give the last camera extra room for a turn and the end of a staff.
      // Keep its turn in the rotation even when unseen, without banking a long step for its return.
      if (nextPose.obj.visible && plinthInView(nextPose)) posing = nextPose;
      else waited.set(nextPose, 0);
    }
  }
  // The hero posed this turn already updates his detail in animateBody. The others still follow the camera.
  for (const p of standing) if (p !== posing) p.farDetail.update(G.camera.position.distanceTo(p.obj.position));
  for (const p of standing) holdStill(p, still);
  // Registering a rig already costs a frame's slice. Show the unmerged pieces immediately,
  // then share one time budget. Small sets can finish together without delaying the second hero.
  if (still) {
    let left = added ? 0 : STILL_SLICE_MS;
    for (const p of standing) {
      left = stillOf.get(p)!.step(left);
      waited.set(p, 0);
    }
  }
  if (posing) {
    posing.glances = true;
    posing.update(waited.get(posing)!);
    waited.set(posing, 0);
  }
  for (const p of standing) haloRound(p, dt);
}

/** Check a returning display against the same outfit, look and quality as a fresh one. */
function canReuseDisplay(p: Player): boolean {
  const id = p.cls.id;
  const hero = kept.get(id);
  if (hero?.player !== p || hero.slot !== saveSlot() || hero.level !== qualityLevel()) return false;
  const profile = profileOf(id);
  return shownInGear(id, profile) && p.heroLook.hair === profileLook(profile).hair;
}

/** A ready model to photograph in place. On a return the current class can have no plinth copy yet. */
export function hallModel(id: string): Player['model'] | undefined {
  const display = kept.get(id)?.player;
  if (display && canReuseDisplay(display)) return display.model;
  return G.player?.cls.id === id ? G.player.model : undefined;
}

/** The plinth is stationary. Unlike the selection screen, the village camera can pass right by the row. */
function plinthInView(p: Player): boolean {
  const cam = G.camera;
  _hallViewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  _hallFrustum.setFromProjectionMatrix(_hallViewProj, WebGPUCoordinateSystem, cam.reversedDepth);
  _hallSphere.center.copy(p.obj.position);
  _hallSphere.center.y += p.model.height * 0.5;
  _hallSphere.radius = p.model.height * 0.5 + 1;
  return _hallFrustum.intersectsSphere(_hallSphere);
}

/** how many times a second a hero on his plinth is posed at the most, by the quality level (High: at his every turn,
 *  as it was) */
const STAND_POSES: Record<QualityLevel, number> = { high: Infinity, medium: 30, low: 20, verylow: 15 };

/**
 * Whether class `id`'s hall hero is built to stand on his plinth now. Only prepareDais spends the frame's allowance,
 * even when the doorway is visible. A second build here also bypassed repayment on the frames after a costly piece:
 * finished at once as the doorway came in sight, the rest of his build was one frame of 47 ms on a 4070 Ti (trace
 * 0BAM-GTXN), 100 to 200 ms on a phone (PFQA-FY0M). He was left to the queue, then finished at once after 5 s: since
 * the queue is paced to a quarter of a millisecond a frame (main.ts), that was every time, a frame of 825 ms in `lab
 * village --only heroesStandInPieces` and of 520 on an S25 (trace AT6X-8WER, the village's stage 468 ms).
 */
function builtToStand(id: string): boolean {
  // Only read a profile to check a finished display or queue a new one. Reading it on every
  // unfinished frame reloads saved gear and can roll a second starter kit on the way to the door.
  const hero = kept.get(id);
  if (hero && shownInGear(id, profileOf(id))) return true;
  if (!isWarm('heroes')) return false;
  // (one kept in other gear, at another detail or in another look is built again behind the lobby too: stood by
  // `heroIn`, he was built whole in the frame, and after a detail change the heads the workers were still making for it
  // were sculpted there, two heroes' 13 pieces, `lab behind`)
  if (hero) {
    halos.delete(hero.player);
    hero.player.dispose();
    kept.delete(id);
  }
  queueDisplay(id);
  return false;
}

/** the heroes being stood at rest for the dais, a pose a frame (`restedToStand`) */
const resting = new Map<Player, Generator<void, void, undefined>>();

/**
 * Whether hero `p` is at rest to stand on his plinth at `at`: one who isn't (a spare or one the hall's screen had) is
 * stood there a pose a frame, his plinth empty for those frames. All 11 at once in the frame he was wanted were 45 to
 * 50 ms of a frame with the CPU 4 times slower, as he neared the dais (`npm run stalls -- --scenario lobby
 * --cpu-slowdown 4 --js`: `standHeroes`, `standAtRest`).
 */
function restedToStand(p: Player, at: Vec3, facing: number): boolean {
  if (atRest.has(p)) {
    resting.delete(p);
    return true;
  }
  let steps = resting.get(p);
  if (!steps) resting.set(p, (steps = restingSteps(p, at, facing)));
  if (!steps.next().done) return false;
  resting.delete(p);
  return true;
}

/** the time each standing hero has waited since he was last posed, and whose turn it is (`standHeroes`) */
const waited = new Map<Player, number>();
let poseTurn = 0;

/** The heroes standing on the village's hall's dais. */
export const heroesStanding = (): readonly Player[] => standing;

/** Where each standing hero's merge stands, said (`StillAsOne.said`), for a lab's report. */
export const stillSaid = (): string[] => standing.map((p) =>
  `${p.cls.id}: ${p.obj.visible ? 'shown' : 'hidden'}, ${stillOf.get(p)?.said() ?? 'not held still'}`);

/** The class of the hero standing nearest (x, z) in the village's hall, or null. */
export function standingNear(x: number, z: number): string | null {
  let best: string | null = null, bestD = Infinity;
  for (const p of standing) {
    const d = Math.hypot(p.pos.x - x, p.pos.z - z);
    if (d < bestD) { best = p.cls.id; bestD = d; }
  }
  return best;
}

/** The profile class `id`'s hero wears in the hall: the lobby's own, else his in the save slot in play; one never
 *  played there is his starter gear, rolled afresh at every load, so the one the hall last showed is kept (and played
 *  if he's chosen), or the one he's being built in behind the lobby: rolled at each opening, he was built again every
 *  time and wore other gear, and rolled while his build was queued, he was built twice (`lab village --only
 *  hallBuiltBehind`: 6 heroes built, not 5). */
function profileOf(id: string): Profile {
  if (id === G.profile.classId) return G.profile;
  // The plinth owns the starter roll even while it has no model.
  const slot = slots.find(s => s.id === id);
  if (slot) return slot.profile;
  const unplayed = (profile: Profile): boolean => !profile.saved && !peekProfile(id, saveSlot());
  const hero = kept.get(id);
  if (hero && hero.slot === saveSlot() && unplayed(hero.profile)) return hero.profile;
  const pending = building.get(id);
  if (pending && unplayed(pending)) return pending;
  // On a return, warm-up can finish the playable copy before the hall rolls its starter gear.
  const spare = spares.get(id);
  if (spare?.starter && spare.slot === saveSlot() && unplayed(spare.starter)) return spare.starter;
  return loadProfile(id);
}

/** what a hero kept for the hall is built for: the gear he wears and the detail he's built at */
const gearOf = (profile: Profile): string => `${heroDetail()} ${JSON.stringify(profile.equipped)}`;
const needsSpare = (id: string): boolean => id !== G.profile.classId;

/** Each completed slice advances the bar. A hero's piece count varies with gear and detail, so estimate
 *  halfway after ten slices and leave the end of the interval for the actual completion. */
function heroBuildStep(step: () => Promise<void>, progress: Progress, i: number, count: number): () => Promise<void> {
  let slices = 0;
  return () => {
    slices++;
    progress((i + slices / (slices + 10)) / count);
    return step();
  };
}

const shownInGear = (id: string, profile: Profile): boolean => kept.get(id)?.gear === gearOf(profile);

/** Whether `slot`'s hero is built as he'd stand in the hall. */
const displayed = ({ id, profile }: HallSlot): boolean =>
  shownInGear(id, profile) && stillSince.has(kept.get(id)!.player);

/** Whether `slot`'s playable copy is built, or the lobby's own hero is it. */
function hasSpare({ id, profile }: HallSlot): boolean {
  if (!needsSpare(id)) return true;
  const spare = spares.get(id);
  return spare?.gear === gearOf(profile);
}

/** The tour needs a display copy of every class in its current gear, including the active hero. */
export function tourRowReady(): boolean {
  return CLASS_IDS.every(id => shownInGear(id, profileOf(id)));
}

/** Those of the tour's row not built yet (the boot builds the others': the lobby's own class's is left), a hero's
 *  pieces between each `pause`. */
export async function buildTourRow(pause: () => Promise<void>, progress: Progress): Promise<void> {
  warmingRuns(true);
  try {
    for (const [i, id] of CLASS_IDS.entries()) {
      const profile = profileOf(id);
      if (!shownInGear(id, profile)) await buildDisplay(id, profile, heroBuildStep(pause, progress, i, CLASS_IDS.length));
      progress((i + 1) / CLASS_IDS.length);
    }
  } finally { warmingRuns(false); }
}

async function buildDisplay(id: string, profile: Profile, pause: () => Promise<void>, ms?: SliceMs): Promise<void> {
  const slot = saveSlot();
  await finishInSlices(`hall ${id}`, pause, ms);
  if (!shownInGear(id, profile)) {
    const player = await builtInSlices(hallHeroSteps(id, profile), pause, ms);
    if (slot !== saveSlot()) { player.dispose(); return; }
    const old = kept.get(id);
    if (old) { halos.delete(old.player); old.player.dispose(); }
    keepHero(id, profile, player);
  }
  const display = kept.get(id)!.player;
  if (!standing.includes(display) && !hiddenRow.includes(display)) G.scene.remove(display.obj);
}

// Only one builder owns the queue, including through Back and an immediate reopen. A finished
// job can populate the cache, but only the opening which asked for it can put it on a plinth.
let buildingRow = Promise.resolve();
let loadingRow = false;
let rowPace: RowPace | null = null;

/** The last thing the loading screen waits for, where frames are slow: the rest of the row, `mostMs` at the most.
 *  Built in the open, two heroes held a browser of 40 ms frames under 30 FPS for its first 10 to 17 s. */
export async function slowRowStood(mostMs: number): Promise<void> {
  if (!loadingRow || !rowPace) return;
  const pace = rowPace;
  await Promise.race([buildingRow, pace.hurry(), new Promise((resolve) => { setTimeout(resolve, mostMs); })]);
  pace.unhurried();
}

function startRow(frame: () => Promise<void>, eager: boolean): void {
  approach('heroes');
  want('heroes');
  const row = slots;
  // The focused hero first, then the others a share of each frame. Asked once a frame: a build asks after each of
  // its thousand pieces.
  const pace = new RowPace(eager);
  rowPace = pace;
  const step = async (): Promise<void> => {
    const from = perfClock.now();
    await frame();
    pace.waited(perfClock.now() - from, { focused: !!row[focus]?.hero, booting: PIPELINES.booting,
      covered: !document.body.classList.contains('loaded') });
  };
  const rowSlice = (): number => pace.sliceMs;
  buildingRow = buildingRow.catch(error => console.error('Hall preparation failed', error)).then(async () => {
    await warmed('heroes');
    if (row !== slots) return;
    loadingRow = true;
    warmingRuns(true);
    try {
      // A simplifier may have returned fresh shadow indices since these heroes were cached.
      for (const slot of row) {
        if (row !== slots) return;
        if (slot.hero && slot.playable) await prepareSpareHero(slot.id, step);
      }
      const inFocusFirst = (left: (slot: HallSlot) => boolean): HallSlot | undefined =>
        left(row[focus]) ? row[focus] : row.find(left);
      for (;;) {
        const slot = inFocusFirst(s => !s.hero);
        if (!slot) break;
        const { id, profile } = slot;
        const progress = (s: number) => { slot.progress = 0.1 + 0.9 * s; };
        const pause = heroBuildStep(step, progress, 0, 1);
        await pause();
        if (row !== slots) return;
        if (!shownInGear(id, profile)) await buildDisplay(id, profile, pause, rowSlice);
        if (row !== slots) return;
        const player = kept.get(id)!.player;
        if (!stillSince.has(player)) {
          await builtInSlices(restingSteps(player, hallPlinth(row.indexOf(slot)), ROW.facing), pause, rowSlice);
        }
        await player.headReady();
        if (row !== slots) return;
        standInHall(slot);
        performance.mark('hero stands ' + CLASSES[id].model);
      }
      // (their playable copies once all three can be looked at: a choice made before its own is built waits for it)
      for (;;) {
        const slot = inFocusFirst(s => !s.playable);
        if (!slot) break;
        await prepareSpareHero(slot.id, step, rowSlice);
        if (row !== slots) return;
        slot.playable = true;
        performance.mark('hero ready ' + CLASSES[slot.id].model);
      }
    } finally { loadingRow = false; warmingRuns(false); }
  });
}

/** A first visit's hall has no lobby frames to build its playable copy; readiness must include that copy.
 *  The lobby's own class has none. */
export async function prepareSpareHero(id: string, step: () => Promise<void>, ms?: SliceMs): Promise<void> {
  if (!needsSpare(id)) return;
  warmingRuns(true);
  try {
    // Finish a partial spare at its original detail, then replace it in slices if the preset changed.
    await finishInSlices(`spare ${id}`, step, ms);
    const spare = spares.get(id);
    const slot = saveSlot(), profile = profileOf(id), gear = gearOf(profile);
    if (spare?.gear === gear) {
      await builtInSlices(mergedSteps(spare.player), step, ms);
      return;
    }
    spare?.player.dispose();
    spares.delete(id);
    const player = await builtInSlices(spareSteps(id, profile), step, ms);
    if (saveSlot() !== slot) { player.dispose(); return; }
    await player.headReady();
    spares.get(id)?.player.dispose();
    spares.set(id, { player, gear, slot, starter: profile.saved ? undefined : profile });
  } finally { warmingRuns(false); }
}

/** Roll the starter gear only once, even if the player reaches the door before the idle queue starts. */
function queueDisplay(id: string): boolean {
  if (kept.has(id) || queued(`hall ${id}`)) return false;
  const profile = profileOf(id);
  const gear = gearOf(profile);
  building.set(id, profile);
  buildLater(`hall ${id}`, hallHeroSteps(id, profile), (player) => {
    building.delete(id);
    if (kept.has(id)) {
      player.dispose();
      return;
    }
    keepHero(id, profile, player).gear = gear;
  });
  return true;
}

/**
 * Each class's hero the hall would show, and a spare of each other class as the lobby's hero (`takeSpareHero`), queued
 * to be built behind the lobby a piece a frame (game/behind.ts) where none is kept or queued: built under the heroes'
 * loading bar, a hero a frame, each held it 100 to 170 ms, and a hero chosen was built in the click. Each class's
 * two in one profile: a class never played rolls its starter gear afresh at each `profileOf`, and a spare in other
 * gear would be built again as he's chosen.
 */
export function queueHallBehind(howMany: 'one' | 'all' = 'all'): void {
  for (const id of CLASS_IDS) {
    if (queueDisplay(id) && howMany === 'one') return;
  }
  for (const id of CLASS_IDS) {
    if (id === G.profile.classId || spares.has(id) || queued(`spare ${id}`)) continue;
    // (the profile his class's hall hero is being built in, or was: `profileOf`)
    const profile = profileOf(id);
    const gear = gearOf(profile);
    const slot = saveSlot();
    buildLater(`spare ${id}`, spareSteps(id, profile), (player) => {
      spares.set(id, { player, gear, slot, starter: profile.saved ? undefined : profile });
    });
    if (howMany === 'one') return;
  }
}

/** Class `id`'s hall hero built a piece at a time, then stood at rest on his plinth in the village's hall a pose a
 *  piece (`restingSteps`), out of the scene: stood there as the doorway first came on screen, his 11 poses took 47 ms
 *  of that frame, and all in his build's last piece 40 to 60 ms (`lab behind`). */
function* hallHeroSteps(id: string, profile: Profile, look = profileLook(profile)): Generator<BuildStep, Player, undefined> {
  // No frame can draw this rig until it has settled. Entering and leaving the stage here
  // used to register and release every bone and draw in the same generator turn.
  const { player, job } = yield* buildOffstage(id, CLASSES[id].model, look.preset, false,
    Player.inSteps(id, profile.equipped, false, look, true));
  yield;
  player.readyFeet();
  yield;
  // Keep discovery off during placement. The worker can settle the model while the meshes load.
  const i = CLASS_IDS.indexOf(id);
  const at = new Vec3(TERRACE.x + HALL.plinths[i], 0, HALL.plinthZ);
  at.y = groundHeight(at.x, at.z);
  const rest = () => restingSteps(player, at, -HALL.plinths[i] * 0.06);
  yield* standOffstage(player, job, rest, prepareGeometry(player, at));
  // The glow changes the materials the merge keys on. Set it before preparing either version.
  glowingHead(player);
  yield* handedOver(player.obj);
  yield* mergedSteps(player);
  return player;
}

/** The playable copy has its own geometry. Keep it offstage and prepare its first draw in the same
 *  slices as its build, without posing it or touching the live hero's lights. */
export function* spareSteps(id: string, profile = profileOf(id), look = profileLook(profile)):
  Generator<BuildStep, Player, undefined> {
  const { player } = yield* buildOffstage(id, CLASSES[id].model, look.preset, true,
    Player.inSteps(id, profile.equipped, true, look, true));
  player.stowed();
  yield;
  player.readyFeet();
  yield;
  // Ask for shadow indices before the uploads. Otherwise the worker starts at the last slot and the
  // first draw replaces the new casters' buffers when it finds the simplified indices ready.
  player.obj.traverseVisible((part) => {
    const mesh = part as Mesh;
    if (mesh.isMesh && mesh.castShadow && !Array.isArray(mesh.material) && !mesh.material.alphaTest) {
      coarseIndex(mesh.geometry);
    }
  });
  yield;
  yield* prepareGeometry(player);
  // The bridge records the original pieces too, even when their layer leaves the drawing to the merged meshes.
  yield* handedOver(player.obj);
  yield* mergedSteps(player);
  return player;
}

/** Prepare whole meshes first so the detail levels can reuse their resident vertex buffers. */
function* prepareGeometry(player: Player, at?: Vec3): Generator<BuildStep, void, undefined> {
  if (AHEAD.loadMeshes) yield* AHEAD.loadMeshes(player.obj, RIBBON_STEPS);
  yield* player.farDetail.prepareClose(at && detailAt(G.camera.position.distanceTo(at)));
}

/** Merged geometry is distinct from the pieces used for still poses. Each slot is checked again at the live draw. */
function* mergedSteps(player: Player): Generator<BuildStep, void, undefined> {
  yield;
  for (const mesh of player.heroAsOne.prepareSlots()) {
    if (mesh instanceof Promise) { yield mesh; continue; }
    yield;
    if (mesh && AHEAD.turnsOf) yield* AHEAD.turnsOf(mesh);
  }
}

/** Walk once. Preparing a parent recursively revisited its children and could put several large
 *  uploads into one indivisible queue piece. The queue itself groups cheap turns within its budget. */
function* handedOver(hero: Node): Generator<void, void, undefined> {
  if (!AHEAD.turnsOf) return;
  const meshes: Mesh[] = [];
  hero.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
  yield;
  for (const mesh of meshes) yield* AHEAD.turnsOf(mesh);
}

/** the profile each class's hall hero building behind the lobby is built in, for his spare */
const building = new Map<string, Profile>();

/** A hero of each other class as the lobby's own would be, built behind the lobby and kept out of the scene, for
 *  the first time he's chosen (`takeSpareHero`): built in the click, he held it 100 to 170 ms. */
const spares = new Map<string, { player: Player; gear: string; slot: number; starter?: Profile }>();

/** Class `id`'s spare in the scene if he's built in `profile`'s gear at this detail (dropped if not), else null. */
export function takeSpareHero(id: string, profile: Profile): Player | null {
  finishNow(`spare ${id}`);
  const spare = spares.get(id);
  if (!spare) return null;
  spares.delete(id);
  if (registered === spare.player) registered = undefined;
  if (spare.gear !== gearOf(profile)) {
    spare.player.dispose();
    return null;
  }
  spare.player.unstowed(profile.equipped);
  const look = profileLook(profile), { preset, hair } = spare.player.heroLook;
  if (preset !== look.preset || hair !== look.hair) spare.player.wearLook(look);
  return spare.player;
}

/** Every spare let go, as if none had been built (`lab behind --canary`). */
export function dropSpareHeroes(): void {
  registerSpare();
  for (const spare of spares.values()) spare.player.dispose();
  spares.clear();
}

/** Every hero the hall keeps and every spare let go, as if none had been built: they're queued again (`lab behind`). */
export function dropHeroesBuilt(): void {
  releasing = undefined;
  for (const { player, restore } of leaving) {
    player.heroAsOne.unpark();
    restore?.();
  }
  leaving.length = 0;
  standDown();
  for (const hero of kept.values()) {
    halos.delete(hero.player);
    hero.player.dispose();
  }
  kept.clear();
  dropSpareHeroes();
}

/** `player` kept as class `id`'s hall hero, in `profile`'s gear. */
function keepHero(id: string, profile: Profile, player: Player): NonNullable<ReturnType<typeof kept.get>> {
  const hero = { player, gear: gearOf(profile), profile, slot: saveSlot(), level: qualityLevel() };
  player.quiet = true;
  player.spellLight = 0.055;
  kept.set(id, hero);
  if (id === 'ranger' && !PIPELINES.booting) previewPlayer(player);
  performance.mark('hero built ' + id);
  return hero;
}

/** Class `id`'s hero in the gear `profile` wears: the one kept from the hall's last opening if he wore
 *  the same at the same detail (a save slot switched, gear changed or the quality's detail since builds him again),
 *  his shadows as the quality has them now. For the village, leave him offstage through all the settling poses.
 *  Attaching and removing his whole rig eleven times held up the frames just after a choice. */
function heroIn(id: string, profile: Profile, attach = true): Player {
  // (one building behind the lobby finished now: he's wanted)
  finishNow(`hall ${id}`);
  const gear = gearOf(profile);
  let hero = kept.get(id);
  if (hero?.gear !== gear) {
    if (hero) halos.delete(hero.player);
    hero?.player.dispose();
    hero = keepHero(id, profile, new Player(id, profile.equipped, false, undefined,
      profileLook(profile), !attach));
    glowingHead(hero.player);
  } else {
    if (attach && !hero.player.obj.parent) G.scene.add(hero.player.obj);
    // (a walk of every mesh: 7 ms of the opening's frame, needed only where the quality changed meanwhile)
    if (hero.level !== qualityLevel()) applyShadowDetail(hero.player.obj);
    Object.assign(hero, { profile, slot: saveSlot(), level: qualityLevel() });
  }
  // Reapplying the same dye invalidates every slot the background build prepared.
  const look = profileLook(profile), { preset, hair } = hero.player.heroLook;
  if (preset !== look.preset || hair !== look.hair) hero.player.wearLook(look);
  return hero.player;
}

let previewTimer: ReturnType<typeof setTimeout> | undefined;

/** the latest look asked for of each class's hall hero whose head is on its way (`restyleHallHero`) */
const restyling = new Map<string, Promise<void>>();
/** Whether class `id`'s new look is on its way (the Look page says so meanwhile). */
export const hallHeroRestyling = (id: string): boolean => restyling.has(id);

/**
 * Class `id`'s hall hero, and the copy of him to be played, in the look his profile now has (ui/heroLook.ts, as the player
 * picks it): another hair colour at once, another head once it can be drawn, the one he had till then. The live rig keeps
 * its showcase, facing, gaze and cloth.
 */
export async function restyleHallHero(id: string): Promise<void> {
  const h = heroes.find((x) => x.id === id);
  if (!h) return;
  const look = profileLook(h.profile);
  const changed = h.player.heroLook.preset !== look.preset;
  for (const player of [h.player, spares.get(id)?.player]) player?.wearLook(look);
  if (!changed) return;
  const swap = grownOn(h.player.model)?.swapped ?? Promise.resolve();
  restyling.set(id, swap);
  await swap;
  if (restyling.get(id) === swap) restyling.delete(id);
}

/** A hall hero's glowing weapon head kept under the bloom and given a halo of its own (`HEAD`, `HALO`): its colour,
 *  glow, roughness and coat, uniforms all (no program changes), on the hall's own copy, which never fights. */
function glowingHead(player: Player): void {
  const done = new Set<Material>();
  player.model.tip?.traverse((o) => {
    const m = (o as Mesh).material as LitMaterial | undefined;
    if (!m?.emissive || m.emissiveIntensity <= 0 || m.emissive.getHex() === 0 || done.has(m)) return;
    done.add(m);
    // (a glow alone, black but for its own light, as the crystal's rings: the key light finds nothing on it, and it's
    // dimmed, its even pink a flat ring over the gem)
    if (m.color.getHex() === 0) {
      m.emissive.multiplyScalar(HEAD.rings);
      return;
    }
    halos.set(player, { gem: o, colour: m.emissive.clone() });
    m.color.multiplyScalar(HEAD.lit);
    m.emissive.multiplyScalar(HEAD.glow);
    m.roughness = Math.max(m.roughness, HEAD.rough);
    const coated = m as LitMaterial;
    if (!coated.isLitMaterial) return;
    // (its coat thinned and roughened, never to none: a coat of none is another program)
    if (coated.clearcoat > 0) coated.clearcoat = Math.min(coated.clearcoat, HEAD.coat);
    coated.clearcoatRoughness = Math.max(coated.clearcoatRoughness, HEAD.rough);
    coated.specularIntensity = Math.min(coated.specularIntensity, HEAD.specular);
  });
}

/** The engine releases a rig node by node. Even one whole rig can occupy most of a frame. */
const leaving: { player: Player; restore?: () => void }[] = [];
let releasing: Generator<void> | undefined;

/** A quick return must never reclaim a partially attached skeleton. Only the last rig can
 *  be part way through release. The others are intact and can be used in place. */
function reclaimRow(): void {
  if (releasing) G.scene.remove(leaving[leaving.length - 1].player.obj);
  releasing = undefined;
  for (const entry of leaving) {
    const { player } = entry;
    player.heroAsOne.unpark();
    // A slot still waiting for a pose or a different look must stay offstage through that work.
    if (!isWarm('heroes') || !displayed(slots.find(slot => slot.id === player.cls.id)!)) {
      entry.restore ??= player.heroAsOne.retireHidden();
      G.scene.remove(player.obj);
    }
    entry.restore?.();
    player.obj.visible = true;
  }
  leaving.length = 0;
}

function retireRow(): void {
  const entry = leaving[leaving.length - 1];
  const { player } = entry;
  const end = perfClock.now() + 0.65;
  if (!entry.restore) {
    player.heroAsOne.unpark();
    entry.restore = player.heroAsOne.retireHidden();
    if (perfClock.now() >= end) return;
  }
  releasing ??= RUST.bridge?.stage.retireHidden(player.obj);
  while (releasing && !releasing.next().done) {
    if (perfClock.now() >= end) return;
  }
  releasing = undefined;
  leaving.pop();
  G.scene.remove(player.obj);
  entry.restore();
  player.obj.visible = true;
}
let justClosed = false;
const retired: { withdraw: () => () => void; release?: () => void; nodes?: Generator<void> }[] = [];
let busyDraws = 0;

// A new practice session needs fresh meters and bodies. Construct one at a time behind the hall.
// Hidden, outside G.enemies, they can neither be targeted nor tick before the village returns.
const yard: Enemy[] = [];
const villageEye = new Vec3();
let villageDetail: ReturnType<typeof detailAt>;
function makeDummy(i: number): Enemy {
  const [x, z] = YARD_DUMMIES[i];
  return new Enemy('dummy', { pos: new Vec3(x, 0, z), facing: YARD_DUMMY_FACING });
}

export function spawnDummies(): void {
  clearEnemies();
  for (let i = 0; i < YARD_DUMMIES.length; i++) {
    const dummy = yard[i] ?? makeDummy(i);
    dummy.obj.visible = true;
    enterEnemy(dummy, dummy.pos.clone());
  }
  yard.length = 0;
}

/** Only the swap at the cut back to the village overlaps a full change of scene. */
export function retireAfterHall(withdraw: () => () => void, root: Node): void {
  if (justClosed) retired.push({ withdraw, nodes: RUST.bridge?.stage.retireHidden(root) });
  else withdraw()();
}

function retirePlayable(): void {
  const entry = retired[0];
  const { nodes } = entry;
  const end = perfClock.now() + 0.65;
  if (!entry.release) {
    entry.release = entry.withdraw();
    if (perfClock.now() >= end) return;
  }
  while (nodes && !nodes.next().done) {
    if (perfClock.now() >= end) return;
  }
  retired.shift();
  entry.release();
}

/** Only spend time removing a hidden rig once the real cost of this draw is known. A quick
 *  reopen can reclaim the row, never the old playable body. Still make progress under load. */
export function retireHallAfterDraw(elapsed: number): void {
  if (!retired.length && !leaving.length) {
    busyDraws = 0;
    return;
  }
  if (elapsed >= 15 && ++busyDraws < 4) return;
  busyDraws = 0;
  if (retired.length) retirePlayable();
  else retireRow();
}

// Revisit the focused spare after the simplifier has had time to answer. Never hold a choice for it.
let previewSpare: Player | undefined;
let previewSteps: Generator<void> | undefined;
// Keep at most one spare registered with the bridge. The body stays hidden and
// paused, outside G.players, until takeSpareHero checks the actual save on Enter.
let registered: Player | undefined;

function registerSpare(next?: Player): void {
  if (next === registered) return;
  if (registered) {
    registered.heroAsOne.unpark();
    G.scene.remove(registered.obj);
  }
  registered = next;
  if (next) {
    next.obj.visible = false;
    // The spare takes the current player's place. Prepare its index lists for that view
    // while hidden. The selection camera looks at a different scene.
    next.heroAsOne.park(G.player.heroAsOne.rungNow);
    G.scene.add(next.obj);
  }
}

/** The likely next controls diagram can be prepared while the player is deciding. */
export const focusedSpare = (): Player | undefined => previewSpare;

/** The hall taken down, the lobby's hero shown again; its heroes kept out of the scene for its next opening, the camera
 *  back at once (from play, "no need to zoom to new character after choosing"). */
export function closeHall(): void {
  if (!hallOpen()) return;
  if (G.mode !== 'menu') {
    for (const dummy of yard) dummy.dispose();
    yard.length = 0;
  }
  // (a showcase under way let go: a channel left open, Void Lance's hum played on in the lobby)
  for (const h of heroes) endShowcase(h);
  for (const h of heroes) {
    h.player.obj.visible = false;
    h.player.heroAsOne.park();
    leaving.push({ player: h.player });
  }
  justClosed = true;
  previewSpare = undefined;
  previewSteps = undefined;
  slots = [];
  heroes = [];
  endHallQuality();
  clearTimeout(previewTimer);
  restyling.clear();
  dragged = null;
  for (const l of lights) release(l);
  lights = [];
  clearProjectiles(); clearEffects(); particles.clear();
  G.arena.showHall(false);
  // (on the floor he stood on at once: hidden, his height followed the room's floor, and from the terrace he rose 1.6 m
  // out of the ground back to it, from play "when hero is not picked/cancelled, he rises from ground")
  for (const p of G.players) p.place(p.pos, p.facing);
  G.player.heroAsOne.unpark();
  G.player.show(true);
  for (const p of G.players) if (!p.local) p.show(!p.away && p.out !== 'banked' && p.out !== 'watching');
  G.player.idle = false;
  stageCamera(null, true);
}

/** The other looks of the hero in focus grown before one is picked. */
function previewFocused(): void {
  const target = slots[focus]?.hero;
  if (target) previewPlayer(target.player);
}

function previewPlayer(player: Player): void {
  const { model, heroLook } = player;
  previewLooks(player.cls.id, heroLook.preset, model.joints && headOn(model.joints.head)?.told);
}

/** Start the first visible detail after reveal. The Ranger's heads include his actual
 *  sewn outfit, so wait for his display if it isn't built yet (keepHero). */
export function previewHallLooks(): void {
  const first = slots[focus]?.id ?? G.player.cls.id;
  for (const id of [first, ...CLASS_IDS.filter(id => id !== first)]) {
    const player = kept.get(id)?.player ?? (id === G.player.cls.id ? G.player : undefined);
    if (player) previewPlayer(player);
    else if (id !== 'ranger') previewLooks(id, profileLook(profileOf(id)).preset);
  }
}

/** Hero `i` in focus, the one left standing at rest: the camera comes to him (`cut`: at once; a drag let go glides onto
 *  him), and soon after he shows off his skill. */
export function focusHall(i: number, cut = false): void {
  const n = slots.length;
  const left = slots[focus]?.hero;
  focus = ((i % n) + n) % n;
  panX = panY = orbit = turnStart = 0;
  returningAt = null;
  lightPlinth(focus);
  // Ignore a plinth passed in a swipe. Only prepare while this hero is in focus.
  const target = slots[focus]?.hero;
  clearTimeout(previewTimer);
  // After boot this also covers a change of save slot or outfit.
  if (target && !PIPELINES.booting) previewTimer = setTimeout(previewFocused, 150);
  if (left && left !== target && (left.cast || Math.abs(left.spin) > TURNING)) {
    if (left.cast?.endAt !== undefined) left.player.replay({ t: 'che' });
    left.cast = null;
    left.facing = ROW.facing;
    left.spin = 0;
    standAtRest(left.player, hallPlinth(CLASS_IDS.indexOf(left.id)), ROW.facing);
    stillSince.add(left.player);
  }
  for (const h of heroes) h.due = h === target && G.time - h.shown > SHOWCASE.again ? G.time + SHOWCASE.after : Infinity;
  stageCamera(shotAlong(focus, G.time), cut || reduced());
}

/** The shot the camera comes to rest on, on the hero in focus (its drift at its middle). */
export const hallShot = (): Shot => shotAlong(focus, opened);

/** The camera's place along the row: where a drag holds it, or on the hero in focus. */
export const hallAlong = (): number => dragged ?? focus;

/** The scene dragged: the camera held `along` the row (heroes from the first, a little past either end). */
export function dragHall(along: number): void {
  dragged = Math.max(-DRAG.over, Math.min(slots.length - 1 + DRAG.over, along));
}

/** The drag let go `along` the row: the hero nearest in focus (returned). */
export function dropHall(along: number): number {
  dragged = null;
  const i = nearest(along);
  focusHall(i);
  return i;
}

/** The hero nearest `along` the row. */
const nearest = (along: number): number => Math.max(0, Math.min(slots.length - 1, Math.round(along)));

/** The shot `along` the row at game time `t` (heroes from the first: on a hero, in front of him, drifting slowly
 *  round him; between two, between them), at the height of the plinth nearest (`glide`: how fast the camera follows
 *  it, `stageCamera`). */
function shotAlong(along: number, t: number, glide?: number): Shot {
  const at = hallSpot(along).setY(hallPlinth(nearest(along)).y);
  const slot = slots[nearest(along)];
  const weapon = slot?.profile.equipped.weapon;
  const strike = slot?.id === 'warrior' && isTwoHanded(weapon, CLASSES.warrior);
  const angle = strike ? STRIKE_ANGLE : slot?.id === 'mage' && weapon ? STAFF_ANGLE : 0;
  const neutral = angle * rolled / NEAR.steps;
  const drift = reduced() ? 0 : Math.sin(((t - opened) / SHOT.driftS) * Math.PI * 2) * SHOT.drift;
  // At full zoom even the four-degree idle drift can bring his guard back across an eye.
  const yaw = neutral + hallOrbit() + drift * (strike ? 1 - rolled / NEAR.steps : 1);
  const back = SHOT.back * further;
  const lift = upright ? SHOT.upright : 0;
  const pos = new Vec3(at.x + Math.sin(yaw) * back, at.y + SHOT.high + lift, at.z + Math.cos(yaw) * back);
  const aim = (upright ? SHOT.middle : SHOT.at) + lift;
  const look = new Vec3(at.x, at.y + aim, at.z);
  if (rolled > 0) {
    // (as much nearer a turn wherever he is: the same share of the way left to him)
    const face = faceOf(nearest(along), at), left = (NEAR.back / back) ** (rolled / NEAR.steps);
    const share = (1 - left) / (1 - NEAR.back / back), far = back * left;
    look.lerp(face, share);
    pos.set(look.x + Math.sin(yaw) * far, Maths.lerp(pos.y, face.y + NEAR.up, share), look.z + Math.cos(yaw) * far);
    // Move the eye and its target together along the screen's horizontal axis.
    for (const point of [pos, look]) {
      point.x += Math.cos(yaw) * panX;
      point.z -= Math.sin(yaw) * panX;
    }
  }
  // Height belongs to the framing, independent of the temporary orbit and available at full width.
  pos.y += panY;
  look.y += panY;
  // The side cut dips his head faster than the idle camera can follow at close range.
  const follow = rolled && slot?.id === 'warrior' && weapon && slot.hero?.cast;
  const rate = G.time < inspectingTill ? 22 : follow ? 18 : G.time < rolledTill ? NEAR.glide : undefined;
  return { pos, look, fov: SHOT.fov, glide: glide ?? rate };
}

let panX = 0, panY = 0, orbit = 0, inspectingTill = 0;
export const hallZoomed = (): boolean => rolled > 0;

/** A drag in CSS pixels. At the closest distance the boots are almost two view heights below the face. */
export function panHall(dx: number, dy: number): void {
  const back = SHOT.back * further;
  const depth = back * (NEAR.back / back) ** (rolled / NEAR.steps);
  const scale = 2 * depth * Math.tan(SHOT.fov * Math.PI / 360) / innerHeight;
  const side = Math.min(0.95, innerWidth * scale * 0.35);
  if (rolled && dx) panX = Maths.clamp(panX - dx * scale, -side, side);
  panY = Maths.clamp(panY + dy * scale, rolled ? -1.7 : -0.8, 0.32);
  inspectingTill = G.time + 0.35;
}

// Ease the angle itself so the camera follows an arc at the chosen distance.
// The quintic has zero speed and acceleration at both ends, even at full turn.
const RETURN_SECONDS = 0.84;
let returningAt: number | null = null;
let turnStart = 0;
function hallOrbit(): number {
  if (returningAt === null) return orbit;
  const t = Maths.clamp((G.time - returningAt) / RETURN_SECONDS, 0, 1);
  return orbit * (1 - t * t * t * (10 - 15 * t + 6 * t * t));
}

/** Catch a return in flight at its current angle. */
export function holdHallTurn(): void {
  turnStart = orbit = hallOrbit();
  returningAt = null;
}

/** A quarter of the window either way gives the full three-quarter view. */
export function turnHall(dx: number): void {
  orbit = Maths.clamp(turnStart - dx * Math.PI / innerWidth, -Math.PI / 4, Math.PI / 4);
  inspectingTill = G.time + 0.35;
}

export function releaseHallTurn(): void {
  if (reduced()) orbit = 0;
  returningAt = G.time;
  inspectingTill = G.time + (reduced() ? 0.35 : RETURN_SECONDS + 0.25);
}

/** how far the camera is rolled in on the hero in focus (turns of the wheel), and the game time it's followed fast till */
let rolled = 0;
let rolledTill = 0;
/** how long after a turn of the wheel the camera follows as fast (s) */
const ROLLED_FOR = 0.8;

/** The camera rolled `turns` nearer the hero in focus, to his face, or back (under 0). */
export function zoomHall(turns: number): void {
  const now = Maths.clamp(rolled + turns, 0, NEAR.steps);
  if (now === rolled) return;
  if (now < rolled) {
    panX *= now / rolled;
    panY *= now / rolled;
  }
  rolled = now;
  rolledTill = G.time + ROLLED_FOR;
}

/** The middle of hero `i`'s face, wherever his showcase has it, or where it will be before he has come (`at`: his
 *  plinth's top). */
function faceOf(i: number, at: Vec3): Vec3 {
  const joint = slots[i]?.hero?.player.model.joints?.head, face = new Vec3(at.x, at.y + FACE_AT, at.z);
  return joint ? faceOn(joint, face) : face;
}
/** how high a hero's face is before he has come (m) */
const FACE_AT = 1.75;

/** The camera `k` times as far back as the shot's own (1 or more): an upright screen leaves the hero a share of its
 *  height above the panel, and he's framed for all of it at 1 (ui/heroSelect.ts `layOut`); `up`: an upright
 *  screen's shot. */
export function frameHall(k: number, up = false): void {
  if (further === k && upright === up) return;
  further = k;
  upright = up;
  // On rotation the panel changes sides immediately. Match it before drawing the next plinth.
  if (hallOpen()) stageCamera(shotAlong(hallAlong(), G.time), true);
}

/** Stand a remote copy at `at`, facing `facing`: its reports, as its game would send them. */
function place(p: Player, at: Vec3, facing: number): void {
  Object.assign(p.remote, { x: at.x, z: at.z, vx: 0, vz: 0, f: facing, ax: at.x + Math.sin(facing) * 4, az: at.z + Math.cos(facing) * 4 });
  p.place(at, facing);
}

/** how long a hero is posed in one go as he's stood at rest (s): past what's left of any action's easing out; then the
 *  poses given his feet to step into his stance, and each one's time (s) */
const REST_POSE = 1;
const REST_STEPS = 10;
const REST_STEP = 0.1;

/** Hero `p` standing at `at` at once, whatever he was last doing. His last action eases out of his pose over a moment,
 *  and his feet, planted where that pose had them, stepped back under him as it went, on one bent knee (from play, "the
 *  previous hero starts irish dancing"), and a foot stepped into his stance after: both are run through before he shows. */
function standAtRest(p: Player, at: Vec3, facing: number): void {
  p.spawn.copy(at);
  p.reset();
  p.shine = SHINE;
  place(p, at, facing);
  p.update(REST_POSE);
  place(p, at, facing);
  for (let step = 0; step < REST_STEPS; step++) p.update(REST_STEP);
}

/** the heroes stood at rest since the hall's screen last had them, and those who haven't shown off since they were (who
 *  need no more of it for its row: the dais needs it again, or the warrior stepped 11 cm as he came to stand there) */
let atRest = new WeakSet<Player>();
const stillSince = new WeakSet<Player>();

/** `standAtRest` a pose a piece (models/steps.ts), the same poses in the same order, and kept so: each is 3 to 5 ms. */
export function* restingSteps(p: Player, at: Vec3, facing: number): Generator<void, void, undefined> {
  p.spawn.copy(at);
  p.reset();
  p.shine = SHINE;
  place(p, at, facing);
  p.update(REST_POSE);
  place(p, at, facing);
  for (let step = 0; step < REST_STEPS; step++) {
    yield;
    p.update(REST_STEP);
  }
  atRest.add(p);
  stillSince.add(p);
}

/** Hero `p`, at rest, stood at `at`: his feet brought with him, or they stepped there from where they stood. */
function movedAtRest(p: Player, at: Vec3, facing: number): void {
  place(p, at, facing);
  p.update(REST_POSE);
  place(p, at, facing);
}

const _hallFrustum = new Frustum();
const _hallViewProj = new Mat4();
const _hallSphere = new Sphere();
const _haloCol = new Color();
const _coreCol = new Color();
/** Accumulated time since each hall hero's last pose when idle beside the focused hero (`STAND_POSES`). */
const hallOwed = new WeakMap<HallHero, number>();
let hallPoseTurn = 0;

/** The hall's frame: each hero stepped, the one in focus showing off when due, the lights on him, the camera's
 *  drift. */
export function updateHall(dt: number): void {
  justClosed = false;
  if (!hallOpen()) {
    // closeHall precedes the choice. Leave the rig in place through that call, then
    // release an unchosen one (Back, a different hero, or a changed profile).
    if (registered) registerSpare();
    return;
  }
  hidePartners();
  if (G.mode === 'menu' && yard.length < YARD_DUMMIES.length) {
    const dummy = makeDummy(yard.length);
    dummy.obj.visible = false;
    // Prepare the first village view, not the camera in the selection room. Animation
    // checks the actual distance again on arrival, including a change of view.
    crowdFar(dummy, villageEye.distanceTo(dummy.obj.position));
    yard.push(dummy);
  }
  const t = G.time;
  const focused = slots[focus]?.hero;
  const spare = focused && slots[focus].playable ? spares.get(focused.id)?.player : undefined;
  if (spare !== previewSpare) {
    previewSpare = spare;
    previewSteps = spare?.farDetail.prepareClose(villageDetail, true);
    spare?.readySits();
  } else if (registered !== spare) {
    registerSpare(spare);
  } else if (previewSteps) {
    if (previewSteps.next().done) previewSteps = undefined;
  }
  const maxRate = STAND_POSES[qualityLevel()];
  const paced = dragged === null && Number.isFinite(maxRate);
  const cam = G.camera;
  cam.updateMatrixWorld();
  _hallViewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  _hallFrustum.setFromProjectionMatrix(_hallViewProj, WebGPUCoordinateSystem, cam.reversedDepth);
  let posedAside = false;
  const n = heroes.length;
  const start = paced && n > 1 ? hallPoseTurn % n : 0;
  for (let k = 0; k < n; k++) {
    const idx = (start + k) % n;
    const h = heroes[idx];
    // (a hero not yet warm left out of the frame, his plinth empty, and his showcase held till he is: drawn, his programs
    // would be made in the frame; his tab's bar says how far along he is, ui/heroSelect.ts)
    const ready = heroShare(h.player.cls.model) >= 1;
    h.player.obj.visible = ready;
    if (!ready) {
      h.due = Math.max(h.due, t + SHOWCASE.after);
      continue;
    }
    if (t >= h.due && !skillsPending && PIPELINES.compiling === 0) showOff(h, t);
    stepCast(h, t);
    // (his showcase first: no glance round while it's due or under way)
    h.player.glances = h.due === Infinity && !h.cast;
    const r = h.player.remote;
    turnTo(h, dt);
    r.ax = r.x + Math.sin(r.f) * 4; r.az = r.z + Math.cos(r.f) * 4;
    const off = ((h.facing - r.f + Math.PI) % TAU + TAU) % TAU - Math.PI;
    const idleAside = dragged === null && h !== focused && !h.cast
      && Math.abs(h.spin) < TURNING && Math.abs(off) < 0.01;
    if (idleAside) {
      _hallSphere.center.set(h.player.pos.x, h.player.pos.y + 0.95, h.player.pos.z);
      _hallSphere.radius = 0.95;
      if (!_hallFrustum.intersectsSphere(_hallSphere)) {
        hallOwed.set(h, 0);
        continue;
      }
      const owed = (hallOwed.get(h) ?? 0) + dt;
      if (paced) {
        if (posedAside || owed < 1 / maxRate) {
          hallOwed.set(h, owed);
          haloRound(h.player, dt);
          continue;
        }
        posedAside = true;
        hallPoseTurn = (idx + 1) % n;
      }
      hallOwed.set(h, 0);
      h.player.update(Math.min(owed, 1 / 15));
    } else {
      const step = Math.min(dt + (hallOwed.get(h) ?? 0), 1 / 15);
      hallOwed.set(h, 0);
      const action = h.id === 'warrior' && h.cast ? warriorShow(h.player.gear, t - h.shown) : null;
      h.player.update(step, true, action);
    }
    haloRound(h.player, dt);
  }
  lightPlinth(nearest(hallAlong()));
  stageCamera(dragged === null ? shotAlong(focus, t) : shotAlong(dragged, t, DRAG.glide));
}

/** A pooled flash can still have its last position and brightness until updateLights.
 *  Set both before the first draw of a newly focused hero. */
function lightPlinth(i: number): void {
  const at = hallPlinth(i);
  const [key, rim] = lights;
  key.light.intensity = key.peak;
  rim.light.intensity = rim.peak;
  key.light.position.set(at.x + KEY.side, at.y + KEY.up, at.z + KEY.ahead);
  rim.light.position.set(at.x + RIM.side, at.y + RIM.up, at.z - RIM.behind);
}

const _gemAt = new Vec3();
const _black = new Color(0, 0, 0);
/** How strong the halo breathes now (`HALO`), none with reduced motion. */
const breathing = (): number => (reduced() ? 1 : 1 + HALO.breath * Math.sin(G.time * HALO.rate * TAU));
/** The halo round `p`'s glowing weapon head and the light at its heart, this frame of `dt` s (`HALO`, `CORE`). */
function haloRound(p: Player, dt: number): void {
  const halo = halos.get(p);
  if (!halo || dt <= 0 || unseen.has(p)) return;
  halo.gem.getWorldPosition(_gemAt);
  const share = breathing() * dt * 30;
  glowAt(_gemAt, HALO.size, _haloCol.copy(halo.colour).multiplyScalar(HALO.strength * share));
  _gemAt.add(_toCamera.subVectors(G.camera.position, _gemAt).setLength(CORE.toward));
  glowAt(_gemAt, CORE.size, _coreCol.copy(halo.colour).lerp(_white, CORE.white).multiplyScalar(CORE.strength * share));
}

const _toCamera = new Vec3();
const _white = new Color(1, 1, 1);
/** A halo's glow particle at `at`, `size` m across, of `color` fading to none over `HALO.life`. */
function glowAt(at: Vec3, size: number, color: Color): void {
  particles.glow.spawn({ x: at.x, y: at.y, z: at.z, life: HALO.life, size, sizeEnd: size, color, colorEnd: _black });
}

/** Hero `h` turned towards the way he faces, by a critically damped spring (`TURN`). */
function turnTo(h: HallHero, dt: number): void {
  const r = h.player.remote;
  const off = ((h.facing - r.f + Math.PI) % TAU + TAU) % TAU - Math.PI;
  h.spin += (TURN * TURN * off - 2 * TURN * h.spin) * dt;
  r.f += h.spin * dt;
}

/** Hero `h` begins his showcase: the cast reported as his game would report it (a drawn shot drawn to full). */
function showOff(h: HallHero, t: number): void {
  stillSince.delete(h.player);
  h.due = Infinity;
  h.shown = t;
  if (h.id === 'warrior') {
    h.cast = { target: h.player.pos, fireAt: 0, doneAt: t + warriorShowTime(h.player.gear), drawn: false };
    return;
  }
  const { skill, at, hold = 0 } = CLASSES[h.id].hall.showcase;
  const known = h.player.known.get(skill);
  if (!known) return;
  const def = known.def, from = hallPlinth(CLASS_IDS.indexOf(h.id));
  const f = ROW.facing, right = f - Math.PI / 2;
  const target = new Vec3(from.x + Math.sin(f) * at[0] + Math.sin(right) * at[1], 0, from.z + Math.cos(f) * at[0] + Math.cos(right) * at[1]);
  h.facing = Math.atan2(target.x - from.x, target.z - from.z);
  // (a channel opened as his game reports it, aimed the way he turns: his copy's aim follows his facing)
  if (def.channel) {
    h.player.replay({ t: 'chs', s: skill, k: def.key });
    h.cast = { target, fireAt: 0, doneAt: t + hold + 0.9, drawn: false, endAt: t + hold };
    return;
  }
  const drawn = def.draw !== undefined;
  // (a bow's arrows taken from the quiver first, as the hero's own cast reports it: without, he drew an empty string)
  const nockT = h.player.nockTime(known), n = nockT ? { n: nockT } : {};
  const dur = drawn ? def.draw! : nockT + def.castTime;
  const fireIn = nockT + (drawn ? def.draw! : def.castTime * (def.fireAt ?? 0.55));
  const aim = { x: target.x, z: target.z, ...n };
  h.player.replay(drawn ? { t: 'cast', s: skill, dur, h: 1, ...aim } : { t: 'cast', s: skill, dur, ...aim });
  h.cast = { target, fireAt: t + fireIn, doneAt: t + Math.max(dur, fireIn) + 0.9, drawn };
}

/** Hero `h`'s showcase given up where it is: his channel let go, and he faces the camera again. */
function endShowcase(h: HallHero): void {
  if (h.cast?.endAt !== undefined) h.player.replay({ t: 'che' });
  h.cast = null;
  h.facing = ROW.facing;
}

/** A showcase under way: fired when due, the hero turned back to the camera once it's done. */
function stepCast(h: HallHero, t: number): void {
  const c = h.cast;
  if (!c) return;
  if (t >= c.fireAt && c.fireAt > 0) {
    const p = h.player;
    const skill = CLASSES[h.id].hall.showcase.skill;
    p.replay({ t: 'fire', s: skill, x: c.target.x, z: c.target.z, px: p.pos.x, pz: p.pos.z, f: h.facing, ...(c.drawn ? { k: 1 } : {}) });
    c.fireAt = 0;
  }
  if (c.endAt !== undefined && t >= c.endAt) {
    h.player.replay({ t: 'che' });
    c.endAt = undefined;
  }
  if (t >= c.doneAt) {
    h.cast = null;
    h.facing = ROW.facing;
  }
}
