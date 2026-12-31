// Odo's quest, The Homeward Horn: asked for in his shop, he leads the way to the Hall of Heroes and up its
// ladder into the attic (game/odoLead.ts). Its way up and down is that ladder, climbed (game/ladderClimb.ts): the attic
// is readied while the hero is still on the lower rungs. Till Odo has gone up it, the hatch is bolted, and says so.
// Each game sees its own hero's quest alone; the step reached is kept in his profile (`questAttic`), so leaving,
// reloading or dying in a run finds Odo at the step he'd got to.
import { G } from '../state';
import { onErrand } from '../chess/villagers';
import { emit } from '../events';
import { BIOME_IDS } from '../data/biomes';
import { houseDoor } from '../data/houses';
import { ATTIC_WAVE } from '../data/quests/attic';
import { HALL_LADDER } from '../data/ladders';
import { villageObject } from './village';
import { saveProfile } from '../loot/profile';
import { banner } from '../ui/hud';
import { atticLadder, climbing, climbLadder, type ClimbRooms } from './ladderClimb';
import { ladderFree, lead, leadIntoAttic, leadOver, odoComing, odoGoingHome, odoHome, odoLeg, odoOut, saysDark, underOdo, updateLead } from './odoLead';
import { hornSounds } from '../core/sounds/hornCall';
import { gateHornShown } from '../world/places/gatehorn';
import { hornFilmPlaying, readyHornFilm, updateHornFilm } from './hornFilm';
import { endHornScene, hornScenePlaying, playHornScene, readyHornScene, updateHornScene } from './hornScene';
import { searchKept, updateSearch } from './atticSearch';
import { villageUse } from './villageUses';
import { shuttersKept, updateShutters } from './atticShutters';
import { everyRoomReady, intoRoomNow, leaveBy, leaveRoom, LOCK_HANDLED, lockRoom, placeHero, readyRoom } from './rooms';

declare module '../data/village' {
  interface VillageUses { gateHorn: true }
}
declare module '../events' {
  interface GameEvents { atticChanged: [] }
}

/** The quest's steps, as `questAttic` keeps them. */
export const ATTIC = { none: 0, led: 1, up: 2, light: 3, den: 4, done: 5 } as const;

export const atticStep = (): number => G.profile.questAttic ?? ATTIC.none;
export const atticDone = (): boolean => atticStep() >= ATTIC.done;
export const atticStarted = (): boolean => atticStep() > ATTIC.none;
/** Whether Odo asks it of this hero now. */
export function atticAvailable(): boolean {
  const rec = G.profile.records;
  return rec.bestWave >= ATTIC_WAVE || BIOME_IDS.some((id) =>
    Math.max(rec.bestReached?.[id] ?? 0, rec.bestBanked?.[id] ?? 0) >= ATTIC_WAVE);
}

/** Where Odo's quest has the player go now, for the signs and the map: his shop while he'd ask it, himself as he leads
 *  the way, the ladder once he has gone up it. */
export function atticAim(): { x: number; z: number; says: string; high: number } | null {
  if (G.mode !== 'menu' || G.arena.room !== null || atticDone()) return null;
  if (!atticStarted()) {
    if (!atticAvailable() || onErrand('odo')) return null;
    const { x, z } = houseDoor('merchant');
    return { x, z, says: 'Something on his mind', high: 3.05 };
  }
  // (none on the way up it: the sign stood in the climber's own back)
  if (climbing()) return null;
  if (ladderFree() && odoOut()) return { x: HALL_LADDER.x, z: HALL_LADDER.z, says: 'Up the ladder', high: 2.5 };
  const odo = odoOut();
  return odo && { x: odo.root.position.x, z: odo.root.position.z, says: odoLeg() === 'way' ? 'Follow him' : 'By the ladder', high: 2.35 };
}

/** The quest moved on to `step` (never back), and kept. */
export function atticTo(step: number): void {
  if (step <= atticStep()) return;
  G.profile.questAttic = step;
  saveProfile(G.profile);
  emit('atticChanged');
}

/** Taken up in Odo's shop: he'll be by its door. */
export function acceptAttic(): void {
  if (!atticAvailable() || atticStarted()) return;
  atticTo(ATTIC.led);
  lead();
}

const rooms: ClimbRooms = {
  ready: () => everyRoomReady(['attic']),
  intoAttic: ({ x, z }) => {
    intoRoomNow('attic', { x, z, facing: atticLadder().facing });
    leadIntoAttic();
  },
  intoHall: ({ x, z }) => {
    leaveRoom(true, true);
    placeHero({ x, z, facing: HALL_LADDER.facing });
  },
};

/** The hero sent up the hall's ladder. */
export function climbToAttic(): void {
  readyRoom('attic');
  climbLadder(G.player, 1, rooms, () => {
    if (atticStep() !== ATTIC.led) return;
    atticTo(ATTIC.up);
    saysDark();
  }, underOdo);
}

lockRoom('attic', () => {
  if (!atticStarted()) banner('The hatch is bolted', 'It’s Odo’s bolt. He would know what’s up there.');
  else if (!atticDone() && odoOut() && !ladderFree()) banner('Odo goes first', odoLeg() === 'way' ? 'He’s on his way with you.' : 'Follow him up.');
  else if (!atticDone() && onErrand('odo')) banner('Odo is fetching his swords', 'He’ll go up with you when he’s back.');
  else if (!atticDone() && !odoOut()) banner('The hatch is bolted', 'Odo is on his way to open it.');
  else climbToAttic();
  return LOCK_HANDLED;
});
leaveBy('attic', () => { climbLadder(G.player, -1, rooms); });

// (thrown open the first time up, and so for good)
shuttersKept(() => atticStep() >= ATTIC.light, () => atticTo(ATTIC.light));
searchKept({
  lit: () => atticStep() >= ATTIC.light, moved: () => atticStep() >= ATTIC.den, taken: atticDone,
  pushed: () => { atticTo(ATTIC.den); readyHornFilm(); },
  lift: () => {
    // (the old wall is built while they look at the den: asked before it's ready, Odo is still coming over)
    lifting = true;
    if (!readyHornScene()) banner('Odo is coming', 'Give him a moment.');
  },
});
/** the cloth has been asked for: the scene begins as soon as all it needs is ready, with no second press */
let lifting = false;
function liftOnceReady(here: boolean): void {
  if (!here || atticStep() !== ATTIC.den) lifting = false;
  if (!lifting || !readyHornScene()) return;
  lifting = false;
  playHornScene(() => {
    atticTo(ATTIC.done);
    odoHome();
    banner('The Homeward Horn', 'It hangs over the gate. It will sound each time you come home.');
  });
}
villageObject('gateHorn')!.away = () => !atticDone();
villageUse('gateHorn', { use: () => { hornSounds.call('full'); }, shows: () => false });

/** A hero home from a run by either way: the horn over the gate tells the village (main.ts, as he comes out of it). */
export function soundsHome(): void { if (atticDone()) hornSounds.call('far'); }

/** Each frame, after the hero's climb. */
export function updateAtticQuest(dt: number): void {
  updateShutters(dt);
  const here = G.mode === 'menu' && G.arena.room === 'attic';
  updateSearch(dt, here && !hornScenePlaying());
  if (!hornScenePlaying()) liftOnceReady(here);
  if (hornScenePlaying()) {
    if (G.mode !== 'menu') return endHornScene();
    updateHornScene(dt);
    if (G.arena.room !== 'oldWall') updateLead(dt);
    return;
  }
  // (the film played by itself, outside its scene: a harness)
  if (hornFilmPlaying()) return updateHornFilm(dt);
  gateHornShown(atticDone());
  const step = atticStep(), under = (step >= ATTIC.led && step < ATTIC.done) || odoGoingHome();
  if (G.mode !== 'menu' || !under) {
    // (still being made too: a hero changed for one just taking it up had him made for the other's step, by the ladder)
    if (odoComing()) leadOver();
    return;
  }
  // (come back to it: a reload, a run, another hero of the slot. In his shop he's at his counter; out of doors he's by
  // his door, and up the ladder already once they had been up)
  if (!odoOut() && (G.arena.room === null || G.arena.room === 'attic')) lead(step > ATTIC.led);
  updateLead(dt);
}
