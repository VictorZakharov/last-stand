// The war table's challenges' reward (from play, Kenneth's: "Complte all challenges once to recuive an artifact from
// Hollis giving you 3% extra energy for all charecters for ever... when ready you get the labels to go to hollis, he
// hands you an artifact... and done"). Every challenge (data/challenges.ts) cleared once, on any battleground, by any
// hero of the save slot (a time on its board, as the war table counts "cleared": game/trials.ts `boardOf`), and the
// reward waits on Hollis: the markers lead to him (ui/houseMarks.ts, the minimap), his talk offers it (its
// `challengeReward` act), and his hand-over (ui/screens/artifact/handOver.ts) takes it (`claimChallengeReward`): every
// hero of the slot marked done, forever, +3% energy for each (`challengeEnergyBonus`, in the player's recompute), the
// Marshal's Medallion on its stand in the Hall of Records (world/trophies/medallion.ts). Hollis's parchment hunt
// (game/hollisQuest.ts) is the model; the two wait on him side by side, each with its own act.
import { G } from '../state';
import { emit } from '../events';
import { CLASS_IDS } from '../data/classes/index';
import { BIOME_IDS } from '../data/biomes';
import { CHALLENGE_IDS, type ChallengeId } from '../data/challenges';
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { boardOf } from './trials';
import { questFound } from './hollisQuest';
import { peekProfile, saveProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import type { Profile } from '../types';

/** the reward's own bus line (emitted here as it's taken) */
declare module '../events' {
  interface GameEvents {
    challengeRewardTaken: [];
  }
}

/** the reward as the lab reads it where the game has it (`G.challengeReward`; a tree without it has none) */
export interface ChallengeRewardApi {
  cleared: () => readonly ChallengeId[];
  need: () => number;
  ready: () => boolean;
  done: () => boolean;
}

/** how long a reading of the boards and the slot's heroes is kept (ms): the markers and the minimap ask every frame,
 *  and each asks every board of every battleground of every hero */
const KEPT_FOR = 500;
let kept: { at: number; profile: Profile; cleared: ChallengeId[]; done: boolean } | null = null;

/** whether `p` has taken the reward */
const tookIt = (p: Profile | null | undefined): boolean => !!p?.questChallenges?.done;

/** The boards and the slot read afresh, or as kept a moment ago (the hero switched reads afresh). */
function reading(): { cleared: ChallengeId[]; done: boolean } {
  const now = performance.now();
  if (kept && kept.profile === G.profile && now - kept.at < KEPT_FOR) return kept;
  const cleared = CHALLENGE_IDS.filter((id) => BIOME_IDS.some((biome) => boardOf(id, biome).length > 0));
  let done = tookIt(G.profile);
  if (!done) {
    try {
      const slot = saveSlot();
      done = CLASS_IDS.some((id) => id !== G.profile.classId && tookIt(peekProfile(id, slot)));
    } catch { /* storage unavailable: this hero's own still counts */ }
  }
  kept = { at: now, profile: G.profile, cleared, done };
  return kept;
}

/** The challenges cleared once by the slot's heroes, on any battleground. */
export const challengesCleared = (): readonly ChallengeId[] => reading().cleared;
/** How many challenges there are to clear. */
export const challengesNeed = (): number => CHALLENGE_IDS.length;
/** Whether the slot has taken the reward: every hero's, forever. */
export const challengeRewardDone = (): boolean => reading().done;
/** Every challenge cleared and the reward not yet taken: it waits on Hollis. */
export const challengeRewardReady = (): boolean => {
  const r = reading();
  return !r.done && r.cleared.length >= CHALLENGE_IDS.length;
};

/** +3% energy once any hero of the slot has taken the medallion (every hero, forever). */
export const challengeEnergyBonus = (): number => (challengeRewardDone() ? CHALLENGE_REWARD.energy : 0);

/** Hollis has something to hand over: the parchments' circlet or the challenges' medallion (the markers that lead to
 *  him, ui/houseMarks.ts and ui/minimapGpu.ts). */
export const hollisHasGift = (): boolean => questFound() || challengeRewardReady();
/** The marker over Hollis himself in the library: the hunt's hand-in first, while it waits too. */
export const hollisTalkMark = (): string =>
  (questFound() ? 'Talk to Hollis · hand in the quest ▼' : 'Talk to Hollis · collect your reward ▼');

/** The medallion taken from Hollis's hand (his hand-over, ui/screens/artifact/handOver.ts): every hero of the slot
 *  marked done, the hero's stats recomputed with its energy. True when it counted (ready, not taken before). */
export function claimChallengeReward(): boolean {
  if (!challengeRewardReady()) return false;
  G.profile.questChallenges = { done: true };
  saveProfile(G.profile);
  // (every hero, forever: the energy is slot-wide, so mark each played hero done too)
  try {
    const slot = saveSlot();
    for (const id of CLASS_IDS) {
      if (id === G.profile.classId) continue;
      const p = peekProfile(id, slot);
      if (!p || tookIt(p)) continue;
      p.questChallenges = { done: true };
      saveProfile(p, slot);
    }
  } catch { /* this hero's own still stands */ }
  kept = null;
  // (the energy now: his stats recomputed with the medallion's share, no re-equip asked)
  try { G.player?.recomputeStats(G.player.equipped); } catch { /* reload recomputes him anyway */ }
  emit('challengeRewardTaken');
  return true;
}

/** the reward where the lab (and any late reader) finds it */
(G as unknown as { challengeReward?: ChallengeRewardApi }).challengeReward = {
  cleared: challengesCleared,
  need: challengesNeed,
  ready: challengeRewardReady,
  done: challengeRewardDone,
};
