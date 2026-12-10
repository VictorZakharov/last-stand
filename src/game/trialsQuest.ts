// Hollis's second quest, the way into the Trials (from Kenneth's design; data/trials.ts): once this hero has reached
// wave 15 on a battleground, Brother Hollis asks him to find what lies under the ruins behind the hall of heroes. Till
// he takes it up the sunken stair in the ruins stays shut (`lockRoom`: its door sealed, its line sends him to Hollis);
// taken up, Hollis gives him the Sunken Key (round 20), and the key turned in the door wakes the ruins in a cutscene
// (game/ruinsWake.ts) and opens it for good; then the stair takes him down into the stone chamber, and walking into it
// is the quest's step done. The stone at its
// middle shows his class's trial (ui/screens/trials), whose fight is part 2's.
// Each hero takes it up for himself (classes share no progress), kept in his profile. Co-op: each game sees its own
// hero's quest alone and nothing is sent; a guest joined to a host already in the chamber is put there with him.
import { G } from '../state';
import { emit, on } from '../events';
import { BIOME_IDS } from '../data/biomes';
import { CHAMBER, TRIALS_WAVE } from '../data/trials';
import { saveProfile } from '../loot/profile';
import { villageUse } from './villageUses';
import { earnTrialSkill } from './trialReward';
import { lockRoom } from './rooms';
import { openTrials, trialsOpen, closeTrials } from '../ui/screens/trials/trials';
import { wakeStone } from '../world/trials/stone';
import { rubbleSounds } from '../core/sounds/rubble';
import { playWaySound } from '../core/sounds/trialWay';
import { pr1286RuinsAsked } from '../loot/pr1130Trials'; // PR 1286's test states: to remove, unbind these lines only
import { pr1286ResetAsked } from '../loot/pr1286Reset'; // PR 1286's reset: to remove, unbind these lines only
import { LOCK_HANDLED } from './rooms';
import { saySealed } from '../ui/sealedDoorMark';
import { discover, discovered, forgetDiscovered, type Discovery } from './discovered';

declare module '../data/village' {
  interface VillageUses { trialStone: true }
}

declare module '../events' {
  interface GameEvents {
    /** the Trials' quest taken up or its step done (ui/questTracker.ts draws it again) */
    trialsChanged: [];
  }
}

/** The quest as a hero keeps it: taken up, the chamber found (its step done), the stone touched (its card seen: the
 *  tracker lets the quest go till part 2 opens the trial) and the trial won (part 2); the Sunken Key given with it and
 *  the sunken door opened by it (round 20: a quest taken up before the key was read as given it, its door still shut);
 *  the Stone Chamber woken by his first way down into it (round 21: `woke`, its cutscene game/chamberWake.ts's). */
export interface TrialsQuestState {
  started: boolean; found: boolean; touched?: boolean; done: boolean; key?: boolean; open?: boolean; woke?: boolean;
}

/** the quest's API where the lab reads it (`G.trialsQuest`: missing on a tree without it, read as "not in this tree") */
export interface TrialsQuestApi {
  available: () => boolean;
  started: () => boolean;
  found: () => boolean;
  /** the crack's line while it's shut, null once it opens */
  lockedLine: () => string | null;
  /** the Sunken Key held, and the sunken door opened by it (round 20) */
  hasKey: () => boolean;
  open: () => boolean;
  /** for a harness: this hero's ruins put in a state (dormant: the quest not begun; key: begun, the door shut; open) */
  setRuins: (state: RuinsState) => void;
  /** whether the player has seen a discovery's cutscene, with any hero (game/discovered.ts, round 25) */
  discovered: (scene: Discovery) => boolean;
  /** for a harness and the owner's tests: a discovery forgotten (all with none), so its cutscene plays again */
  forgetDiscovered: (scene?: Discovery) => void;
}

/** where a hero's ruins stand: the quest not begun (dormant, sealed), begun with the key in hand (still dormant, the
 *  door to unlock), the door opened (alive, the chamber below still asleep), or the chamber woken too (awake) */
export type RuinsState = 'dormant' | 'key' | 'open' | 'awake';

const fresh = (): TrialsQuestState => ({ started: false, found: false, done: false });

/** the ruins and the chamber forgotten by PR 1286's reset link, once a page */
let discoveriesReset = false; // PR 1286's reset
/** the profiles a preview's asked state was put on, once a page (PR 1286's) */
const asked = new WeakSet<object>();

/** this hero's quest as kept (a profile from before it reads fresh) */
export function trialsOf(): TrialsQuestState {
  const kept = G.profile as { questTrials?: TrialsQuestState };
  if (!kept.questTrials || typeof kept.questTrials.started !== 'boolean') kept.questTrials = fresh();
  const q = kept.questTrials;
  // (taken up before the key was given with it: given it now)
  if (q.started && q.key === undefined) q.key = true;
  if (pr1286ResetAsked() && !discoveriesReset) { // PR 1286's reset
    discoveriesReset = true; // PR 1286's reset
    forgetDiscovered(); // PR 1286's reset
  } // PR 1286's reset
  const state = pr1286RuinsAsked(); // PR 1286's test states
  if (state && !asked.has(G.profile)) { // PR 1286's test states
    asked.add(G.profile); // PR 1286's test states
    putRuins(q, state); // PR 1286's test states
  } // PR 1286's test states
  return q;
}

/** A hero's quest put where `state` says, the rest of it as it was. */
function putRuins(q: TrialsQuestState, state: RuinsState): void {
  q.started = state !== 'dormant';
  q.key = state !== 'dormant';
  q.open = state === 'open' || state === 'awake';
  q.woke = state === 'awake';
  if (!q.open) q.found = q.touched = false;
}

/** wave 15 reached on a battleground by this hero: banked, reached or his best anywhere (training never counts) */
export function trialsAvailable(): boolean {
  const rec = G.profile.records;
  if (rec.bestWave >= TRIALS_WAVE) return true;
  for (const id of BIOME_IDS) {
    if ((rec.bestReached?.[id] ?? 0) >= TRIALS_WAVE || (rec.bestBanked?.[id] ?? 0) >= TRIALS_WAVE) return true;
  }
  return trialsOf().started;
}

export const trialsStarted = (): boolean => trialsOf().started;
export const trialsFound = (): boolean => trialsOf().found;
/** the Sunken Key in his hand (given with the quest, kept after) */
export const hasRuinsKey = (): boolean => trialsOf().key === true;

/** the way opened for this page alone, by PR 1286's `?go=` (the walk skipped: game/pr1286Go.ts) */
let pageOpen = false;
/** For PR 1286's `?go=`: the sunken door taken as open for this page, so the walk to the chamber can be skipped. */
export function openRuinsForPage(): void {
  pageOpen = true;
  emit('trialsChanged');
}

/** The sunken door opened by the key: the ruins alive and the stair going down (for good, once turned). */
export const ruinsOpen = (): boolean => trialsOf().open === true || pageOpen;

/** The key turned and the ruins woken (game/ruinsWake.ts, at its cutscene's end or skip): the door open for good. */
export function openRuins(): void {
  const q = trialsOf();
  if (q.open) return;
  q.open = true;
  save();
}

/** the chamber woken for this page alone, by PR 1286's `?go=` (its cutscene skipped with the walk) */
let pageWoke = false;
/** For PR 1286's `?go=` and the lab's pages that go down: the chamber taken as awake for this page. */
export function wakeChamberForPage(): void { pageWoke = true; }

/** The Stone Chamber awake: woken by his first way down (for good, saved), or for the page, or by the player's first
 *  way down with any hero (round 25: "you only discover it once", game/discovered.ts). */
export const chamberAwake = (): boolean => trialsOf().woke === true || pageWoke || discovered('chamber');

/** The chamber woken for good (game/chamberWake.ts, as its cutscene begins: a cutscene cut short or a page closed
 *  leaves it awake). */
export function wakeChamber(): void {
  discover('chamber');
  const q = trialsOf();
  if (q.woke) return;
  q.woke = true;
  save();
}

/** what turns the key in the door, the cutscene's (game/ruinsWake.ts registers it; none: opened at once); it says
 *  whether the door opened at once, with no cutscene (the player has seen it with another hero: round 25) */
let turnKey: (() => boolean) | null = null;
/** The key's turning in the sunken door, as game/ruinsWake.ts plays it. */
export function onKeyTurned(turn: () => boolean): void { turnKey = turn; }

function save(): void {
  saveProfile(G.profile);
  emit('trialsChanged');
}

/** Hollis's quest taken up (his talk's `trials` act): the crack opens. */
export function acceptTrials(): void {
  const q = trialsOf();
  if (q.started || !trialsAvailable()) return;
  q.started = true;
  q.key = true;
  save();
}

/** The trial won (game/trialFight.ts): the quest done. */
export function wonTrial(): void {
  // (his class's Trial skill, earned on the first win with this hero, whatever the quest: game/trialReward.ts)
  earnTrialSkill();
  const q = trialsOf();
  if (q.done) return;
  q.done = true;
  save();
}

// (the door sealed till the key has turned in it; the lock is asked only as the stair is used. Without the quest a use
// shoves the fallen stone, heard (round 15, "Rocks when you come up to them and interact should make a satisfying
// sound"), and says over the door where to go: to Hollis with the wave reached, else the wave to beat, round 23's
// ui/sealedDoorMark.ts; with the key, the key is turned and the ruins wake: round 20)
export function trialsLock(): string | null {
  if (ruinsOpen()) return null;
  if (hasRuinsKey()) {
    if (!turnKey) {
      openRuins();
      return null;
    }
    // (opened at once, the ruins already discovered: he goes down as the key turns)
    return turnKey() ? null : LOCK_HANDLED;
  }
  // (no fallen stone to shove once the ruins show awake, discovered with another hero: round 25)
  if (!discovered('ruins')) rubbleSounds.shut();
  saySealed(trialsAvailable() ? 'hollis' : 'wave');
  return LOCK_HANDLED;
}
lockRoom('trials', trialsLock);

// (the chamber walked into: the quest's step done)
on('roomEntered', (id, from) => {
  if (id !== 'trials') return;
  // (come down from the village, by the stair or `?go=cave`: the teleport's onset on the cut; Kenneth's round 23, in
  // place of the heap's stones moving aside)
  if (from === null) playWaySound('teleport', 0);
  const q = trialsOf();
  if (!q.started || q.found) return;
  q.found = true;
  save();
});

// (the stone used, by E, the touch Use button, or a click or a tap on it: the trial of the class played)
villageUse('trialStone', {
  use() {
    wakeStone();
    openTrials(G.profile.classId);
    const q = trialsOf();
    if (q.started && !q.touched) {
      q.touched = true;
      save();
    }
  },
  leave() { closeTrials(); },
  shows: () => trialsOpen(),
});

(G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest = {
  available: trialsAvailable,
  started: trialsStarted,
  found: trialsFound,
  lockedLine: () => (ruinsOpen() ? null : CHAMBER.locked),
  hasKey: hasRuinsKey,
  open: ruinsOpen,
  setRuins: (state) => {
    putRuins(trialsOf(), state);
    save();
  },
  discovered,
  forgetDiscovered,
};

// (gone back up the stair: the teleport's onset on the cut, as coming down)
on('roomLeft', (id, quiet) => {
  if (id === 'trials' && !quiet) playWaySound('teleport', 0);
});
