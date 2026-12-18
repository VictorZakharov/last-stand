// The war table's timed modes (#995, steered toward #981's challenges, its "Survival Challenge" first: "survive for as
// long as possible against continuously spawning enemies... Track record times on a leaderboard"): what each is, how
// it runs and how its records are kept. Survival: foes never stop coming and grow stronger with the clock, its record
// the longest stand. Gauntlet: the battleground's first waves back to back, bosses and all, its record the fastest
// clear. Both are training runs (game/run.ts, `TrainingOpts.trial`): no loot or score, the shades' blows always land,
// no cheats; a party plays them together, every hero on the clock. game/trials.ts runs them, ui/warTable.ts offers them.
import type { BiomeId } from './biomes';
import { isChallenge, type ChallengeId } from './challenges';

/** A timed mode's id. */
export type TrialId = 'survival' | 'gauntlet';
export const TRIAL_IDS: readonly TrialId[] = ['survival', 'gauntlet'];

export interface TrialDef {
  name: string;
  /** a line on its tile */
  line: string;
  /** what the record is, said on the board's heading */
  board: string;
  /** how it goes, a line each, shown on the card */
  how: readonly string[];
  /** Begin's words */
  begin: string;
}

/** Only timed War Table runs use this pace. Challenges are Gauntlets with an extra rule. */
export const TRIAL = {
  wave: { groupInterval: 3.5, foes: 0.8, damage: 1.2, champions: 1.5 },
  survival: { every: 25 }, gauntlet: { waves: 10 }, between: 2, kept: 5,
} as const;

const change = (factor: number) => Math.round(Math.abs(factor - 1) * 100) + '%';
export const WAVE_CHANGES = [
  `Groups arrive every ${TRIAL.wave.groupInterval}s with about ${change(TRIAL.wave.foes)} fewer foes per wave.`,
  `Foes hit ${change(TRIAL.wave.damage)} harder. Champion chance rises by ${change(TRIAL.wave.champions)}.`,
  `Survival levels up every ${TRIAL.survival.every}s.`,
] as const;

export const TRIALS: Record<TrialId, TrialDef> = {
  survival: {
    name: 'Survival',
    line: 'Hold out as long as you can',
    board: 'Longest stands',
    how: [
      `Foes never stop coming and grow stronger every ${TRIAL.survival.every} seconds.`,
      'No bosses, no rests between waves.',
      'A fallen partner can be raised. When nobody stands, the clock stops.',
    ],
    begin: 'Begin Survival',
  },
  gauntlet: {
    name: 'Gauntlet',
    line: 'Ten waves against the clock',
    board: 'Fastest clears',
    how: [
      'Fight waves 1–10, including bosses.',
      'The clock pauses between waves.',
      'Clear wave 10 to set a time. A wipe ends the run.',
    ],
    begin: 'Begin the Gauntlet',
  },
};

/** A time on a mode's board: how long (s), when it was set (ms since the epoch), who fought beside him (their names),
 *  the wave or level reached and the foes slain. */
export interface TrialRecord { t: number; at: number; with: string[]; reached: number; kills: number }
/** A board: a timed mode's, or a challenge's (data/challenges.ts), each kept apart on every battleground. */
export type BoardId = TrialId | ChallengeId;
/** Whether `id` names a board. */
export const isBoard = (id: unknown): id is BoardId => TRIAL_IDS.includes(id as TrialId) || isChallenge(id);

/** A hero's times, by board and battleground (`survival:forest`, `giants:crypt`). */
export type TrialRecords = Record<string, TrialRecord[]>;

/** The key a board's times on a battleground are kept under. */
export const trialKey = (mode: BoardId, biome: BiomeId): string => `${mode}:${biome}`;

/** Whether time `a` beats time `b` on board `mode`: survival's longer, the gauntlet's and every challenge's shorter. */
export const beats = (mode: BoardId, a: number, b: number): boolean => (mode === 'survival' ? a > b : a < b);

/** `m`'s times as a profile holds them, cleaned (anything else dropped): each mode's best `TRIAL.kept`, best first. */
export function readTrialRecords(m: unknown): TrialRecords {
  const out: TrialRecords = {};
  if (!m || typeof m !== 'object') return out;
  for (const [key, list] of Object.entries(m as Record<string, unknown>)) {
    const mode = key.split(':')[0];
    if (!isBoard(mode) || !/^[a-z]+:[a-z]+$/.test(key) || !Array.isArray(list)) continue;
    const kept = list.flatMap((x): TrialRecord[] => {
      const r = x as Partial<TrialRecord>;
      if (typeof r?.t !== 'number' || !Number.isFinite(r.t) || r.t <= 0) return [];
      return [{
        t: r.t, at: typeof r.at === 'number' ? r.at : 0,
        with: Array.isArray(r.with) ? r.with.filter((n): n is string => typeof n === 'string').slice(0, 3).map((n) => n.slice(0, 24)) : [],
        reached: typeof r.reached === 'number' ? r.reached : 0, kills: typeof r.kills === 'number' ? r.kills : 0,
      }];
    });
    out[key] = bestFirst(mode, kept).slice(0, TRIAL.kept);
  }
  return out;
}

/** `list` sorted best first for mode `mode` (a copy). */
export const bestFirst = <T extends { t: number }>(mode: BoardId, list: readonly T[]): T[] =>
  [...list].sort((a, b) => (beats(mode, a.t, b.t) ? -1 : beats(mode, b.t, a.t) ? 1 : 0));

/** `s` seconds as a clock reads them: 4:56, 1:02:10. */
export function trialClock(s: number): string {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const two = (n: number): string => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

/** Boards rank to the tenth. Show what separated two finishes in the same second. */
export const recordClock = (s: number): string => `${trialClock(s)}.${Math.round(s * 10) % 10}`;
