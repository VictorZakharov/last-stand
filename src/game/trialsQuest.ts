// Hollis's second quest, the way into the Trials (from Kenneth's design; data/trials.ts): once this hero has reached
// wave 15 on a battleground, Brother Hollis asks him to find what lies under the ruins behind the hall of heroes. Till
// he takes it up the sunken stair in the ruins stays shut (`lockRoom`: its hold says fallen stone blocks it); taken up,
// the stair takes him down into the stone chamber, and walking into it is the quest's step done. The stone at its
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
import { pr1130WayOpen } from '../loot/pr1130Trials'; // PR 1130's test progress: to remove, unbind these lines only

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
 *  tracker lets the quest go till part 2 opens the trial) and the trial won (part 2). */
export interface TrialsQuestState { started: boolean; found: boolean; touched?: boolean; done: boolean }

/** the quest's API where the lab reads it (`G.trialsQuest`: missing on a tree without it, read as "not in this tree") */
export interface TrialsQuestApi {
  available: () => boolean;
  started: () => boolean;
  found: () => boolean;
  /** the crack's line while it's shut, null once it opens */
  lockedLine: () => string | null;
}

const fresh = (): TrialsQuestState => ({ started: false, found: false, done: false });

/** this hero's quest as kept (a profile from before it reads fresh) */
export function trialsOf(): TrialsQuestState {
  const kept = G.profile as { questTrials?: TrialsQuestState };
  if (kept.questTrials && typeof kept.questTrials.started === 'boolean') return kept.questTrials;
  kept.questTrials = fresh();
  return kept.questTrials;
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

function save(): void {
  saveProfile(G.profile);
  emit('trialsChanged');
}

/** Hollis's quest taken up (his talk's `trials` act): the crack opens. */
export function acceptTrials(): void {
  const q = trialsOf();
  if (q.started || !trialsAvailable()) return;
  q.started = true;
  save();
}

/** The crack open: the quest begun, or PR 1130's preview (its seed: the chamber gone down to without the quest). */
const crackOpen = (): boolean => trialsStarted() || pr1130WayOpen(); // PR 1130's test progress

/** The trial won (game/trialFight.ts): the quest done. */
export function wonTrial(): void {
  // (his class's Trial skill, earned on the first win with this hero, whatever the quest: game/trialReward.ts)
  earnTrialSkill();
  const q = trialsOf();
  if (q.done) return;
  q.done = true;
  save();
}

// (the crack shut till the quest has begun; the lock is asked only as the stair is used, so a use while it's shut
// shoves the fallen stone, heard: round 15, "Rocks when you come up to them and interact should make a satisfying
// sound")
export function trialsLock(): string | null {
  if (crackOpen()) return null;
  rubbleSounds.shut();
  return CHAMBER.locked;
}
lockRoom('trials', trialsLock);

// (the chamber walked into: the quest's step done)
on('roomEntered', (id) => {
  if (id !== 'trials') return;
  // (gone down: the heap's stones moving aside behind him)
  rubbleSounds.down();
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
  lockedLine: () => (crackOpen() ? null : CHAMBER.locked),
};
