// The village's houses walked into (data/houses.ts, world/rooms.ts): a door used takes the hero into its room, shown in
// the village's stead (`Arena.showRoom`), and its door inside back out before the cottage's door; the walls the camera
// stands outside of left out every frame (`Room.cutAway`); the house of records' boards and trophies written from the
// save slot's heroes' records as he comes in. A house of two rooms is one scene (world/houseScene.ts): the room he's in
// is the one his side of the wall between them is, nothing shown, moved or loaded as he walks through its doorway. A
// run or the hall of heroes taking the lobby from under him takes him out.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { CAMERA } from '../data/balance';
import { ENTER_IN, HOUSE_OBJECTS, HOUSES, insideOf, outsideOf, roomOfScene, roomsOfScene, ROOM_IDS, sameScene, TROPHIES, type RoomId } from '../data/houses';
import { circletOnShow } from '../world/trophies/circlet';
import { medallionOnShow } from '../world/trophies/medallion';
import { BIOMES, BIOME_IDS, bossesOf, rungBoss } from '../data/biomes';
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { RARITIES } from '../data/items';
import { peekProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import { faceCamera, holdZoom, setZoom, settleCamera, updateCamera, viewMode } from '../core/renderer';
import { HERO_RADIUS } from '../entities/player';
import { resolveWorld } from '../world/collision';
import { groundHeight, upperSeen } from '../world/ground';
import { particles, col } from '../fx/particles';
import { clearEffects } from '../fx/effects';
import { releaseFlashes } from '../fx/lights';
import { clearProjectiles } from '../combat/projectiles';
import { clearFloaters, floatText } from '../ui/floaters';
import { emit } from '../events';
import { rand } from '../util';
import { chronicleForDisplay, favouriteSkill } from './chronicle';
import { invitations, visitHome, visitedHome } from './home';
import { ownExhibits } from './displayGear';
import { updateDisplays } from '../world/displayCopies';
import { furnitureNode, showDeckPieces, showFurniture } from '../world/furniture';
import { arrangementOf, furnitureOf, turnsOf } from '../loot/decor';
import { support } from './furniture';
import { homeDecor, showHomeDecor } from '../world/homeDecor';
import { readyingWhile, whenWarm, type Progress } from './warm';
import { builtInSlices } from '../entities/models/steps';
import { painted } from '../world/arena';
import { PIPELINES, AHEAD, pipelinesReady } from '../engine/pipelinesAside';
import type { Board, RecordsShown, Room } from '../world/rooms';
import type { Profile } from '../types';
import { trialFoe } from './trialState';

/** a room's bus line: the hero came into room `id` (game/trialsQuest.ts: the stone chamber found) */
declare module '../events' {
  interface GameEvents {
    /** a room come into (`from`: the room he was in, null from the village) */
    roomEntered: [id: RoomId, from: RoomId | null];
    /** a room left for the village (`quiet`: a run's start or a party's spawn takes him out, not its way out) */
    roomLeft: [id: RoomId, quiet: boolean];
  }
}

/** what keeps a room's way in shut, by its owner (`lockRoom`): the line said as it's used, or null when it opens */
const locks: Partial<Record<RoomId, () => string | null>> = {};
/** Room `id`'s way in shut while `why` says a line (the stone chamber's crack, until Hollis's quest has begun:
 *  game/trialsQuest.ts). A co-op guest joined to a host inside is let in all the same (`joinInRoom`). */
export function lockRoom(id: RoomId, why: () => string | null): void { locks[id] = why; }
/** what a lock says when it shut the way and did its own thing with the use (the sunken door's key turned, a
 *  cutscene begun: game/ruinsWake.ts), so nothing is floated over him */
export const LOCK_HANDLED = '\u0000handled';

/** what a room reached from another does as its way out is used, by its owner (`backFrom`) */
const backs: Partial<Record<RoomId, () => void>> = {};
/** Room `id`'s way out (one reached from another room, `House.from`: the Guardian's Deep) done by `back` (the trial
 *  called off and the hero put back before the stone: game/trialRise.ts), not by going out into the village. */
export function backFrom(id: RoomId, back: () => void): void { backs[id] = back; }

/** what's told as the hero goes in or out (main.ts: the panels put away, co-op told) */
let told: (room: RoomId | null) => void = () => undefined;
export function onRoomChange(fn: (room: RoomId | null) => void): void { told = fn; }

/** The room the hero stands in, or null: the village. */
export const roomHere = (): RoomId | null => G.arena?.room ?? null;

/** A puff of dust and a glint as a door swings, at (x, z). */
function doorPuff(x: number, z: number): void {
  for (let i = 0; i < 14; i++) {
    particles.smoke.spawn({
      x: x + rand(-0.4, 0.4), y: rand(0.2, 1.6), z: z + rand(-0.4, 0.4), vx: rand(-0.3, 0.3), vy: rand(0.1, 0.5), vz: rand(-0.3, 0.3),
      life: rand(0.6, 1.1), size: rand(0.12, 0.3), sizeEnd: rand(0.4, 0.7), color: col(0x8a7a66, 0.25), colorEnd: col(0x5a4a3a, 0),
    });
  }
}

/** the top view's zoom inside a room (game's zoom: 1 the run's, the lobby 0.45): near enough that the room fills the
 *  screen, never out to where it stood small amid the black past its cut away walls (from play) */
export const ROOM_ZOOM = { least: 0.24, most: 0.36 };

/** where the camera over the shoulder starts in a room (m behind his shoulder): under `ENTER_IN`, so it comes in on
 *  his side of the front wall he came through. At the village's own 4.6 m it stood out past it, the room seen through
 *  that wall's ghost (from play: "have the cam zoom in so that you cant see through the back wall, you can if you want,
 *  but thats for the user to zoom out for") */
export const ROOM_BOOM = 1.6;

/** The hero put at `at`, facing `facing`, the camera behind him there at once. */
function placeHero(at: { x: number; z: number; facing: number }): void {
  const p = G.player;
  p.walkTo = null;
  p.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), at.facing);
  faceCamera(at.facing);
  // (there at once: gliding from the other place, the camera swept through the room's walls)
  settleCamera(p.pos);
  // (and the camera itself moved there now: the frame moves it only after `updateRooms` has judged the walls by it, so
  // the first frame of a room left out or ghosted the walls by where it stood outside)
  updateCamera(0, p.pos, p.framedHeight(), p.obj.position.y);
}

/** offsets from a room's entry spot (`insideOf`) by guest slot (1..3), offset from `(0, 0)` so guests never stack
 *  on a host at the doorway or on each other, compact enough for every house and kept clear by `resolveWorld` */
const JOIN_SPOTS: readonly [number, number][] = [[-0.85, 0.25], [0.85, 0.25], [0, -0.85]];

/** A house entry deferred while the hall of heroes is open (e.g. a first-visit invitee picking a hero): applied once
 *  the hall closes (`enterPendingRoom`). */
let pendingJoin: { id: RoomId; slot: number; still: () => boolean } | null = null;

/** the most of a villager's build run in one task before a frame is painted (ms): the bar keeps moving, and a frame
 *  waited for after each costs the build a third of its time at most */
const FOLK_SLICE_MS = 50;
/** the longest the bar waits for a villager's pipelines (ms), as a warm-up's wait (core/shaders.ts) */
const FOLK_PIPELINES_MOST = 15000;
/** what a harness holds (`lab housebar --canary`): false keeps a house from telling the bar how far it is */
export const ROOM_BAR = { reports: true };
/** the bar's share as a house's folk are built, as its pipelines compile and before its room shows, and how long it
 *  glides there (ms): a guess at the build, which tells no count of its pieces; the compiles are counted */
const FOLK_BUILT = { share: 0.65, glideMs: 2000 };
const FOLK_COMPILED = { from: 0.75, to: 0.95, every: 50 };
const FOLK_FULL = { glideMs: 150, held: 300 };
/** the houses whose folk are seated, and those being seated now */
const seated = new Set<RoomId>();
const seating = new Map<RoomId, Promise<void>>();

/**
 * House `id`'s folk (the library's scholar, the merchant's Odo) built, the first time it's walked into, a piece at a
 * time under the fight's loading bar; null where there's none to build. Nothing shows a room but the hero inside it,
 * and the engine makes a room's pipelines as it's first drawn, so nothing of a villager is needed before: built at
 * the boot, each whole, they were two tasks of 2.7 and 4.1 s of a player's laptop's loading screen, for houses that
 * visit may never open (#838; from the owner: "we dont need to build villagers, they are inside houses").
 * Seated, the room is handed to the engine and its pipelines waited for under the bar: what a villager shows only
 * now and then (the back of the page the scholar turns, drawn back-faced) was met first by the
 * engine's walk of the scene in play, and compiled as the hero walked the village (`lab tutorial`: one program on
 * one walk in two, the room's warm-up having shown the page only where he was seated before it).
 */
function folkComing(id: RoomId, bar = true): Promise<void> | null {
  // (a room built only as it's first needed may not be yet: it has no folk)
  const room = G.arena.rooms[id] as Room | undefined;
  if (!room?.seatFolk || seated.has(id)) return null;
  let coming = seating.get(id);
  if (!coming) {
    const build = async (progress: Progress): Promise<void> => {
      progress(FOLK_BUILT.share, FOLK_BUILT.glideMs);
      await builtInSlices(room.seatFolk!(), painted, FOLK_SLICE_MS);
      progress(FOLK_COMPILED.from);
      await AHEAD.handOver?.([room.group]);
      await compiled(progress);
      seated.add(id);
    };
    // (under the bar, shown full for a moment before the room: gone the moment its work was done, a short wait's
    // bar was never seen filled)
    const shown = async (progress: Progress): Promise<void> => {
      await build(progress);
      progress(1, FOLK_FULL.glideMs);
      await new Promise((resolve) => setTimeout(resolve, FOLK_FULL.held));
    };
    coming = (bar ? readyingWhile(`Opening ${HOUSES[id].name}`, ROOM_BAR.reports ? shown : () => build(() => {}))
      : build(() => {})).finally(() => seating.delete(id));
    seating.set(id, coming);
  }
  return coming;
}

/** The pipelines compiling waited for, the bar told how many of them are done. */
async function compiled(progress: Progress): Promise<void> {
  const most = Math.max(1, PIPELINES.compiling);
  const { from, to, every } = FOLK_COMPILED;
  const counted = setInterval(() => progress(from + (to - from) * (1 - PIPELINES.compiling / most)), every);
  try {
    await pipelinesReady(FOLK_PIPELINES_MOST);
  } finally {
    clearInterval(counted);
  }
}

/** `go` once house `id`'s folk are seated: at once where they are (or it has none). */
function withFolk(id: RoomId, go: () => void): void {
  const coming = folkComing(id);
  if (coming) void coming.then(go);
  else go();
}

/** Every house's folk seated, no bar (the lab's boot, which readies everything at once: its commands walk in and
 *  read a villager in the same task). */
export function seatEveryFolk(): Promise<void> {
  return Promise.all(ROOM_IDS.map((id) => folkComing(id, false))).then(() => undefined);
}

/** Whether every house's folk are seated (the lab's boot waits for it with every need). */
export const everyFolkSeated = (): boolean =>
  ROOM_IDS.every((id) => !(G.arena.rooms[id] as Room | undefined)?.seatFolk || seated.has(id));

/** Put the hero inside room `id` immediately (`rooms` must already be warm), in by its door from the village (a room
 *  within another's, by the doorway from that one: a partner joining him there, a harness). `slot`: party slot (0 for
 *  solo entry). */
function goIntoRoom(id: RoomId, slot = 0): void {
  if (G.mode !== 'menu' || roomHere() === id) return;
  const from = roomHere();
  const at = insideOf(id);
  // (already in its house: only stood in that room of it, as the scene stands)
  if (sameScene(roomHere(), id)) {
    placeHero(at);
    G.arena.showRoom(id);
    return;
  }
  leaveTheVillageBehind();
  G.arena.showRoom(id);
  showFoes(false);
  // (what each of its rooms shows written as he comes into the house: its rooms are one scene, seen through the doorway)
  const rooms = roomsOfScene(id);
  if (rooms.includes('records')) {
    writeRecords();
    const displayed = [...(visitedHome()?.pieces ?? arrangementOf(G.profile)).values()];
    circletOnShow(displayed.includes('circlet'));
    medallionOnShow(displayed.includes('medallion'));
  }
  if (rooms.includes('home')) writeHome();
  // (his zoom reset as he comes into a house, each view's: from above the village's own, held to the room's range,
  // a house's own where it has one: the Trials' chamber is wider)
  holdZoom({ ...(HOUSES[id].zoom ?? ROOM_ZOOM), boom: ROOM_BOOM });
  setZoom(CAMERA.lobbyZoom);
  if (slot > 0) {
    const [ox, oz] = JOIN_SPOTS[(slot - 1) % JOIN_SPOTS.length];
    const pos = { x: at.x + ox, z: at.z + oz };
    resolveWorld(pos, HERO_RADIUS);
    at.x = pos.x;
    at.z = pos.z;
  }
  placeHero(at);
  // (the dust where he came in by, the door's inside or the way he came down: a doorway has none)
  const by = HOUSES[id].out?.at;
  if (!HOUSES[id].within) doorPuff(by?.[0] ?? 0, by?.[1] ?? at.z + ENTER_IN - 0.4);
  told(roomHere());
  emit('roomEntered', id, from);
}

/** The hero put in room `id` now, where a hero coming in stands (`insideOf`), from the village or another room: no
 *  lock asked and no warm-up waited for (the Trial's way between the stone chamber and the Guardian's Deep, whose
 *  readying is its own: game/trialRise.ts). */
export function intoRoomNow(id: RoomId): void {
  goIntoRoom(id);
}

/** whether a harness keeps what the village has going as a room is shown, as it was */
let villageKept = false;

/** For a harness (tools/lab): what the village has going kept as a room is shown, as it was (a canary's). */
export function holdVillageKept(kept: boolean): void {
  villageKept = kept;
}

/** What the village has going let go as a room is shown in its stead, as the hall of heroes' opening does: the room
 *  stands at the world's middle and the training yard is a few metres off it, so a skill left going there (a partner's
 *  held channel or a draw, whose end never comes while he's away, or his own) drew its projectiles, beams, ground marks,
 *  particles, lights and numbers over the room's frame, and its hum played on (from play, "make sure you cant see any
 *  casts while inside the village houses"; `lab coop --scenarios houses`). A partner out in the village is away while
 *  he's inside (`syncAway` in net/session.ts), so nothing he casts there is played here after. */
function leaveTheVillageBehind(): void {
  if (villageKept) return;
  for (const p of G.players) p.standDown();
  clearProjectiles();
  clearEffects();
  releaseFlashes();
  particles.clear();
  clearFloaters();
}

const enterWarm = whenWarm<[RoomId, string?]>(['rooms'], (id, owner = ''): void => {
  pendingJoin = null;
  withFolk(id, () => {
    if (owner && (id !== 'records' || !invitations.has(owner) || roomHere() || G.mode !== 'menu')) return;
    if (!roomHere()) visitHome(owner);
    goIntoRoom(id, owner ? invitations.get(owner)!.entry : 0);
  });
}, (id: RoomId) => `Opening ${HOUSES[id].name}`);

/** where a party stands at the war table, slot by slot, either side of its middle (m apart) */
const AT_TABLE_APART = 0.9;

/** The hero back at the Homestead's war table, his partners beside him by slot: a battle begun there and left
 *  (main.ts `enterMenu`; #995, from play: "place war table at house -- Homestead"). */
export const backToWarTable = whenWarm(['rooms'], (slot: number): void => {
  withFolk('records', () => {
    if (G.mode !== 'menu') return;
    goIntoRoom('records');
    const o = HOUSE_OBJECTS.find((x) => x.id === 'warTable');
    if (roomHere() !== 'records' || !o?.stand) return;
    const facing = Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]);
    const aside = G.players.length > 1 ? (slot - (G.players.length - 1) / 2) * AT_TABLE_APART : 0;
    const at = { x: o.stand[0] + Math.cos(facing) * aside, z: o.stand[1] - Math.sin(facing) * aside };
    resolveWorld(at, HERO_RADIUS);
    placeHero({ ...at, facing });
  });
}, () => `Opening ${HOUSES.records.name}`);

/** The hero into house `id`'s room (its programs warmed first, under the loading bar if they aren't yet); a way in
 *  still shut (`lockRoom`) says so over him, and nothing opens. */
export function enterRoom(id: RoomId, owner = ''): void {
  const shut = locks[id]?.();
  if (shut) {
    if (shut !== LOCK_HANDLED) floatText(G.player.pos.x, 2.6, G.player.pos.z, shut, 'info', '#e8c27a');
    return;
  }
  enterWarm(id, owner);
}

const enterJoined = whenWarm(['rooms'], (id: RoomId, slot: number, still: () => boolean): void => {
  withFolk(id, () => {
    if (!still() || G.mode !== 'menu') return;
    if (G.arena.hallShown) { pendingJoin = { id, slot, still }; return; }
    pendingJoin = null;
    goIntoRoom(id, slot);
  });
}, (id: RoomId) => `Opening ${HOUSES[id].name}`);

/**
 * A guest welcomed into a party whose host stands in house `id` (null: outside in the village): put in the same place
 * so the party starts together (the entire village is already loaded and warmed at boot, so leaving the house after
 * does not lag). Already in that house, stay where they stand; in another or outside, enter once `rooms` is warm (or
 * once the hall of heroes closes if it's up). `still`: whether the guest is still in the same party.
 */
export function joinInRoom(id: RoomId | null, slot: number, still: () => boolean): void {
  pendingJoin = null;
  if (G.mode !== 'menu') return;
  if (id) {
    if (sameScene(roomHere(), id)) return;
    if (G.arena.hallShown) { pendingJoin = { id, slot, still }; return; }
    enterJoined(id, slot, still);
    return;
  }
  const wasIn = roomHere();
  if (wasIn) leaveRoom(true, true);
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  if (wasIn) settleCamera(G.player.pos);
}

/** Drop any deferred party house entry (leaving the room or starting a run). */
export function clearPendingRoom(): void { pendingJoin = null; }

/** If a guest joined a host inside a house while the hall of heroes was open, enter it now that the hall closed. */
export function enterPendingRoom(): void {
  const next = pendingJoin;
  pendingJoin = null;
  if (!next || !next.still() || G.mode !== 'menu' || G.arena.hallShown) return;
  enterJoined(next.id, next.slot, next.still);
}

/** The hero out of the room he's in, before its cottage's door (`quiet`: nothing placed, a run's start or party spawn
 *  places him; `giveBackZoom`: restore the outside zoom held when entering, true unless a run sets its own). */
export function leaveRoom(quiet = false, giveBackZoom = !quiet): void {
  const id = roomHere();
  if (!id) return;
  // (a room reached from another goes back into it by its way out, as its owner has it: never out to the village)
  const back = HOUSES[id].from ? backs[id] : undefined;
  if (back && !quiet) { back(); return; }
  visitHome('');
  G.arena.showRoom(null);
  emit('roomLeft', id, quiet);
  showFoes(true);
  // (his own zoom given back as it was, but as a run takes him out: it sets its own)
  holdZoom(null, giveBackZoom);
  if (!quiet) {
    const out = outsideOf(id);
    placeHero(out);
    doorPuff(out.x - Math.sin(out.facing) * 0.9, out.z - Math.cos(out.facing) * 0.9);
  }
  told(null);
}

/** The lobby's foes (the yard's dummies) shown, or hidden while he's in a room: they stand in the village's frame, which
 *  the room's floor lies over. */
function showFoes(on: boolean): void {
  // (by its dissolve: a foe drawn in its kind's crowd is drawn whatever its own meshes' visibility, and a dissolved
  // one casts no shadow)
  for (const e of G.enemies) {
    // (the trial's foes stand in the chamber itself: game/trialFight.ts)
    if (trialFoe(e)) continue;
    e.obj.visible = on;
    e.model.kit.u.uDissolve.value = on ? 0 : 1;
  }
}

const _eye = new Vec3();
/** The room's frame: the walls the camera stands outside of left out; out of it if the lobby's gone from under him;
 *  the room of a house of two he's in as his side of the wall between them says (one scene: nothing moves). */
export function updateRooms(): void {
  const id = roomHere();
  if (!id) return;
  if (G.mode !== 'menu') { leaveRoom(true); return; }
  const now = roomOfScene(id, G.player.pos.z);
  // (nothing told: it's one place, its panels left as they are; a partner reads his room off his state, StateMsg.rm)
  if (now !== id) G.arena.showRoom(now);
  // (every frame: the dummies' own update shows them again)
  showFoes(false);
  const room = G.arena.rooms[now];
  room.cutAway(G.camera.getWorldPosition(_eye), viewMode() !== 'top');
  if (room === G.arena.rooms.home) {
    updateDisplays(() => visitedHome()?.exhibits ?? ownExhibits());
    showDeckPieces(room.arranging ? room.arranging === 'loft' : upperSeen());
    for (const p of homeDecor()) {
      const id = p.shown && p.spot && support(p.spot);
      if (id) p.piece.visible = furnitureNode(id).visible;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The house of records' boards

/** seconds as h:mm:ss or m:ss */
function clock(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Every hero of the save slot in play as stored (the one played from the game: his records are the freshest). */
function heroesOfSlot(): { id: string; p: Profile }[] {
  return CLASS_IDS.flatMap((id) => {
    const p = id === G.profile.classId ? G.profile : peekProfile(id, saveSlot());
    return p ? [{ id, p }] : [];
  });
}

/** The skill named by its `impl` in class `classId`'s data, or the impl itself. */
function skillName(classId: string, impl: string): string {
  return CLASSES[classId].skills.find((s) => s.impl === impl)?.name ?? impl;
}

/** What the house of records shows for the save slot in play and the hero played. */
export function recordsShown(): RecordsShown {
  return visitedHome()?.records ?? ownRecords();
}

export function ownRecords(): RecordsShown {
  const heroes = heroesOfSlot(), p = G.profile, r = p.records, c = chronicleForDisplay(p);
  const name = CLASSES[p.classId].name;
  const bests: Board = {
    title: 'Best Waves Banked',
    rows: heroes.flatMap(({ id, p: h }) => BIOME_IDS.map((b) => [`${CLASSES[id].name} · ${BIOMES[b].title}`, String(h.records.bestBanked[b] ?? '—')] as const)),
  };
  const fav = favouriteSkill(c);
  const feats: Board = {
    title: `Feats of the ${name}`,
    rows: [
      ['Longest run', c.longestRun ? clock(c.longestRun) : '—'],
      ['Most waves in one run', c.mostWaves ? String(c.mostWaves) : '—'],
      ['Most foes in one run', c.mostKills ? num(c.mostKills) : '—'],
      ['Most damage in one run', c.mostDealt ? num(c.mostDealt) : '—'],
      ['Favourite skill', fav ? skillName(p.classId, fav.impl) : '—'],
      ['Times cast', fav ? num(fav.casts) : '—'],
      ['Falls', String(c.deaths)],
      ['Partners raised', String(c.revives)],
      ['Runs with a party', String(c.coopRuns)],
    ],
  };
  const slain = slainBy(heroes);
  const left: Board = {
    title: 'Runs & Spoils',
    rows: [
      ['Runs begun', num(r.runs)],
      ['Runs banked', num(c.banks)],
      ['Best score', num(r.bestScore)],
      ['Foes slain', num(r.kills ?? 0)],
      ['Time in battle', clock(r.time ?? 0)],
      ['Items banked', num(r.banked)],
      ...RARITIES.map((x) => [`· ${x.name}`, num(c.bankedBy[x.id] ?? 0)] as const),
    ],
  };
  // (every boss a battleground can bring, its ladder's and its exceptions', a pair under its first by its pair's name)
  const bosses = [...new Set([...BIOME_IDS.flatMap((b) => bossesOf(b)), ...(Object.keys(TROPHIES) as EnemyId[])])]
    .filter((b) => rungBoss(b) === b);
  const right: Board = {
    title: 'Bosses Slain',
    rows: [
      ...bosses.map((b) => [ENEMIES[b]?.pair ?? ENEMIES[b]?.name ?? b, String(slain[b] ?? 0)] as const),
      ['By this hero', String(Object.values(c.bosses).reduce((a, n) => a + n, 0))],
      ['Damage over all runs', num(c.dealt)],
      ['Heroes of this slot', String(heroes.length)],
    ],
  };
  return { bests, feats, left, right, slain };
}

/** How often each boss fell to any hero of the slot (the trophies are the slot's, its records hall the heroes'). */
function slainBy(heroes: { p: Profile }[]): Partial<Record<EnemyId, number>> {
  const slain: Partial<Record<EnemyId, number>> = {};
  for (const { p } of heroes) {
    for (const [boss, n] of Object.entries(p.records.chronicle?.bosses ?? {})) {
      slain[boss as EnemyId] = (slain[boss as EnemyId] ?? 0) + n;
    }
  }
  return slain;
}

/** The house of records' boards and trophies written afresh. */
export function writeRecords(): void {
  G.arena.rooms.records.showRecords?.(recordsShown());
}

/** The player's house shown as the save slot has it: its curios as arranged (world/homeDecor.ts). */
export function writeHome(draft?: import('../data/furniture').Layout): void {
  const owner = visitedHome();
  showFurniture(G.arena.rooms.home, owner?.layout ?? draft ?? furnitureOf(G.profile));
  showHomeDecor(owner?.pieces ?? arrangementOf(G.profile), true, owner?.turns ?? turnsOf(G.profile));
}
