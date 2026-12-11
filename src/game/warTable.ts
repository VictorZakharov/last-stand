// The war table's choice (#995; data/warTable.ts its steps, ui/warTable.ts its card): whether the training grounds'
// run the lobby holds is the war table's, its mode (a timed one of data/trials.ts, a challenge of data/challenges.ts,
// or a custom battle), the challenge picked and a custom battle's knobs. The host's (and a player's alone): a
// co-op guest reads the host's off the room (`TrainingOpts.knobs`, told with the wave). The run reads them off its own
// options (`customTerms`), so a wave begun again or continued keeps them.
import { G } from '../state';
import { ENEMIES } from '../data/enemies';
import { usualKnobs, WAR_TABLE, waveTerms, type WaveTerms } from '../data/warTable';
import { TRIALS, type BoardId, type TrialId } from '../data/trials';
import { CHALLENGES, type ChallengeId, type ChallengeRules } from '../data/challenges';
import type { WaveKnobs } from '../types';

let chosen = false;
let knobs: WaveKnobs = usualKnobs();

/** What the war table offers: a timed mode (data/trials.ts), a challenge (data/challenges.ts: the gauntlet under one
 *  rule, `warChallenge` which) or a custom battle (its knobs). */
export type WarMode = TrialId | 'challenge' | 'custom';
let mode: WarMode = 'survival';
/** The mode the war table holds (the host's: a guest's card reads the room's). */
export const warMode = (): WarMode => mode;
/** The war table's mode picked (the host's). */
export function setWarMode(m: WarMode): void { mode = m; }

let challenge: ChallengeId = 'weak';
/** The challenge the war table holds (the host's), played when its mode is `challenge`. */
export const warChallenge = (): ChallengeId => challenge;
/** The war table's challenge picked (the host's). */
export function setWarChallenge(c: ChallengeId): void { challenge = c; }

/** The challenge the run is, if it is one (`TrainingOpts.challenge`, the host's on every game). */
export const challengeOf = (): ChallengeId | null => (G.run?.training && G.run.topts.trial ? G.run.topts.challenge ?? null : null);
/** The run's challenge's rules, or none: read where each acts (the foes, the hero, the wave's clock, the screen). */
export const challengeRules = (): ChallengeRules | null => { const c = challengeOf(); return c ? CHALLENGES[c].rules : null; };
/** The board the run's time goes on: its challenge's, or its timed mode's. */
export const boardOfRun = (): BoardId | null => challengeOf() ?? trialOf();

/** The timed mode the run is, if it is one (`TrainingOpts.trial`, the host's on every game). */
export const trialOf = (): TrialId | null => (G.run?.training ? G.run.topts.trial ?? null : null);

/** Whether the war table's battle is the one the lobby holds (its card opened last, not the ghost's or a portal's). */
export const warTableChosen = (): boolean => chosen;
/** The war table chosen (its card opened) or not (the ghost's, a portal's). */
export function chooseWarTable(on: boolean): void { chosen = on; }

/** The knobs the war table holds (kept while the village stands: walked back to, the table is as it was left). */
export const warKnobs = (): WaveKnobs => ({ ...knobs, kinds: knobs.kinds ? [...knobs.kinds] : null });
/** The war table's knobs changed (the host's). */
export function setWarKnobs(k: WaveKnobs): void { knobs = { ...k, kinds: k.kinds ? [...k.kinds] : null }; }

/** The custom battle's terms where the run is one (training with the war table's knobs, the host's on every game), or
 *  none: read by the wave's build (game/run.ts) and every foe's life and blows (entities/enemy.ts). */
export const customTerms = (): WaveTerms | null => {
  const r = G.run;
  return r?.training && r.topts.knobs ? waveTerms(r.topts.knobs) : null;
};

/** What a run's banner calls a training wave: a custom battle's, or the training grounds'. */
export const trainingLabel = (): string => {
  const trial = trialOf();
  const c = challengeOf();
  return c ? CHALLENGES[c].name : trial ? TRIALS[trial].name : G.run?.training && G.run.topts.knobs ? 'Custom Battle' : 'Training';
};

/** A custom battle's banner line: its knobs that differ from the wave as a run fights it, before what's at stake. */
export function customSub(stake: string): string {
  const k = G.run?.training ? G.run.topts.knobs : undefined;
  if (!k) return stake;
  const said: string[] = [];
  const foes = stepOf(WAR_TABLE.foes, k.foes), might = stepOf(WAR_TABLE.might, k.might);
  if (foes !== WAR_TABLE.foes[WAR_TABLE.usual.foes]) said.push(`${foes.name} foes`);
  if (might !== WAR_TABLE.might[WAR_TABLE.usual.might]) said.push(might.name);
  if (k.kinds) said.push(k.kinds.length === 1 ? `${ENEMIES[k.kinds[0]]?.name ?? 'One kind'} only` : `${k.kinds.length} kinds`);
  return [...said, stake].join(' · ');
}

/** `list`'s step `i`, clamped. */
const stepOf = <T>(list: readonly T[], i: number): T => list[Math.min(Math.max(Math.round(i), 0), list.length - 1)];
