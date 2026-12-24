// The war table's timed modes kept (data/trials.ts what each is; game/run.ts runs them as training runs): a time set
// kept on the hero's profile where it makes his board, and each mode's board on a battleground as the save slot's
// heroes have it together (the house of records' way: the slot's, every hero's deeds side by side).
import { G } from '../state';
import { CLASS_IDS, CLASSES } from '../data/classes/index';
import { beats, bestFirst, readTrialRecords, TRIAL, trialKey, type BoardId, type TrialRecord } from '../data/trials';
import { peekProfile, saveProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import type { BiomeId } from '../data/biomes';

/** A time on the save slot's board, and the hero who set it. */
export interface BoardRow extends TrialRecord { hero: string }

/** What a mode run to its end came to here: its time, whether it counts (survival's always, the gauntlet's cleared),
 *  the slot's best before it, and whether it beat that (a first counts). */
export interface TrialResult {
  mode: BoardId; biome: BiomeId; t: number; won: boolean; reached: number; kills: number;
  before: number | null; record: boolean;
}

/** Board `mode`'s (a timed mode's or a challenge's) times on battleground `biome`: every hero of the save slot's times, best first. */
export function boardOf(mode: BoardId, biome: BiomeId): BoardRow[] {
  const key = trialKey(mode, biome);
  const rows = CLASS_IDS.flatMap((id) => {
    const p = id === G.profile.classId ? G.profile : peekProfile(id, saveSlot());
    if (!p) return [];
    return (readTrialRecords(p.records.trials)[key] ?? []).map((r) => ({ ...r, hero: CLASSES[id].name }));
  });
  return bestFirst(mode, rows).slice(0, TRIAL.kept);
}

/** The local hero's time `t` on mode `mode` kept (where it counts and makes his own board) and what it came to. */
export function recordTrial(mode: BoardId, biome: BiomeId, t: number, won: boolean, reached: number, kills: number): TrialResult {
  const before = boardOf(mode, biome)[0]?.t ?? null;
  t = Math.round(t * 10) / 10;
  const counts = t > 0 && (mode === 'survival' || won);
  if (counts) {
    const rec = G.profile.records, all = readTrialRecords(rec.trials), key = trialKey(mode, biome);
    const partners = G.players.filter((p) => !p.local && p.inRun).map((p) => p.tag || 'A partner');
    const entry: TrialRecord = { t, at: Date.now(), with: partners, reached };
    all[key] = bestFirst(mode, [...(all[key] ?? []), entry]).slice(0, TRIAL.kept);
    rec.trials = all;
    saveProfile(G.profile);
  }
  return { mode, biome, t, won, reached, kills, before, record: counts && (before === null || beats(mode, t, before)) };
}
