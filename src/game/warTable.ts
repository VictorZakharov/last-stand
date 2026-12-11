// The war table's choice (#995; data/warTable.ts its steps, ui/warTable.ts its card): whether the training grounds'
// wave the lobby holds is a custom battle the war table set up, and its knobs. The host's (and a player's alone): a
// co-op guest reads the host's off the room (`TrainingOpts.knobs`, told with the wave). The run reads them off its own
// options (`customTerms`), so a wave begun again or continued keeps them.
import { G } from '../state';
import { ENEMIES } from '../data/enemies';
import { usualKnobs, WAR_TABLE, waveTerms, type WaveTerms } from '../data/warTable';
import type { WaveKnobs } from '../types';

let chosen = false;
let knobs: WaveKnobs = usualKnobs();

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
export const trainingLabel = (): string => (G.run?.training && G.run.topts.knobs ? 'Custom Battle' : 'Training');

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
