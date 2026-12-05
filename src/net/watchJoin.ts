// Joining a party whose run is under way (#956, from play: show "Game in progress" when a player joins a party that is
// already in a game; they spawn in the village and may spectate it). The host's welcome says the run it's in (its
// battleground, wave, props' seed, training, the fight's server), and the joiner's game offers to watch it
// (`ui/screens/inProgress/`): watching, it begins that run as the others' does, its hero out of it from the start
// (`Player.out` 'watching': no loot, no vote, nothing for the foes to go for), the camera on the partners as a banked
// player's is (`game/spectate.ts`). Its state says it watches (`StateMsg.wt`), so every other game, the host's first,
// counts its hero out of the run as the same report puts him in it: no message of its own, nothing to race.
import { G } from '../state';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import type { Player } from '../entities/player';
import { fight } from './role';
import { fightServer } from './fightServer';
import { fairTrainingOpts, readTrainingOpts, type TrainingOpts } from '../types';

/** A run under way that a joiner may watch, as the host's welcome says it (`rw`). */
export interface RunWatch {
  biome: BiomeId;
  wave: number;
  /** the run's props' seed, so the arena stands as the others' does */
  seed: number;
  training: boolean;
  /** the ghost's options, so a watched training round fights as the party's does */
  topts: TrainingOpts;
  /** the fight's server's peer, '' where the host's game runs the fight */
  fs: string;
}

/** this game's run under way as it began (none in a duel: a duel's watchers are its menu's) */
let begun: { biome: BiomeId; seed: number; training: boolean; topts: TrainingOpts } | null = null;

/** A run began on this game (a host's, a guest's or solo): what a joiner would be told of it. */
export function runBegun(biome: BiomeId, seed: number, training: boolean, duel: boolean, topts: TrainingOpts = fairTrainingOpts()): void {
  begun = duel ? null : { biome, seed, training, topts };
}

/** Host: the run a joiner may watch, for its welcome; none out of a run, in a duel or once it's over. */
export function runToWatch(): RunWatch | undefined {
  const r = G.run;
  if (G.mode !== 'run' || !r || r.duel || r.phase === 'over' || !begun) return undefined;
  return { ...begun, wave: r.wave, fs: fight.server ? fightServer.id : '' };
}

/** A welcome's `rw` as a run to watch, or null where it says none or isn't one (a partner's word: checked). */
export function readWatch(v: unknown): RunWatch | null {
  if (!v || typeof v !== 'object') return null;
  const w = v as Record<string, unknown>;
  if (!BIOME_IDS.includes(w.biome as BiomeId)) return null;
  if (!Number.isInteger(w.wave) || (w.wave as number) < 1 || (w.wave as number) > 9999) return null;
  if (!Number.isFinite(w.seed)) return null;
  return { biome: w.biome as BiomeId, wave: w.wave as number, seed: w.seed as number, training: w.training === true, topts: readTrainingOpts(w.topts), fs: typeof w.fs === 'string' ? w.fs : '' };
}

/** the lab's canary (`lab coop --scenarios watch-join --canary`): this game's state never says it watches */
let unsaid = false;

/** The lab's canary: this game's state never says it watches while `hold`. */
export function keepWatchUnsaid(hold: boolean): void { unsaid = hold; }

/** Whether this game's hero watches the run, for its state (`wt`). */
export const watchingRun = (): boolean => !unsaid && G.mode === 'run' && G.player.out === 'watching';

/** A partner's state said he watches (`wt`): his hero out of the run here too. Whether that changed anything. */
export function partnerWatches(p: Player, wt: unknown): boolean {
  if (wt !== 1 || G.mode !== 'run' || !G.run || p.out) return false;
  p.out = 'watching';
  return true;
}
