// The fight's loading bar. The lobby shows before the fight's and the other heroes' programs are compiled
// (game/warmup.ts warmAfterReveal): pressed before they are, Start (or a class, save slot, biome or co-op pick) shows how
// far along their warm-up is, in the middle of the dimmed lobby, and goes ahead once it's done (game/warm.ts). It says
// what it readies, the latest press's: the fight, the hero picked, the save slot, the battleground, co-op. A co-op
// guest's start shows it too, warm or not, over whatever the guest has open, until its run has begun (`showJoining`).
// Under the bar a line says what is being done now, the step under way's own words (`stepSaid`; from play: "maybe lets
// display in text what its doing, so people have some idea of progress"), and the bar never stands still while it
// waits (`readyingPace.ts`).
import { isReadying, onReadying, readyingGlide, readyingLabel, readyingShare } from '../game/warm';
import { coverFight, fightCovered, onFightCover } from '../game/fightCover';
import { BIOMES, BIOME_IDS, type BiomeId } from '../data/biomes';
import { SAVE_SLOTS } from '../loot/saveSlots';
import { onStep, stepSaid } from '../game/readyingSteps';
import { StepLine } from './readyingPace';

/** What each press readies, as the bar says it (each `whenWarm`'s label): Start the fight (a guest's start too), the
 *  hero selection screen the heroes, a battleground pick its battleground, a save slot pick its slot, a co-op room co-op. */
export const READYING = {
  fight: 'Readying the fight',
  heroes: 'Readying the heroes',
  biome: (biome: BiomeId): string => `Readying ${BIOMES[biome].title}`,
  slot: (slot: number): string => `Readying slot ${slot}`,
  coop: 'Readying co-op',
  /** a co-op guest's, from the host's start till its run has begun (its fight's programs warm or not) */
  join: 'Joining the fight',
  /** a duel begun, its first round waiting for every game in it (game/duel.ts `enterDuel`) */
  duel: 'Waiting for players',
  /** a boss readied at its wave, as Continue leads into it (game/bossReady.ts) */
  boss: (short: string): string => `Readying ${short}`,
};

/** every boss's short name, each biome's ladder's and those of its boss waves */
const bossShorts = (): string[] => BIOME_IDS.flatMap((id) => [
  ...BIOMES[id].bosses.map((rung) => rung.short),
  ...(BIOMES[id].bossWaves ?? []).map((wave) => wave.short),
]);

/** Every label the bar can show (tools/lab `ui --states readyingHeroes` lays each out on its screen). */
export const readyingLabels = (): string[] => [
  READYING.fight,
  READYING.heroes,
  ...BIOME_IDS.map(READYING.biome),
  ...SAVE_SLOTS.map(READYING.slot),
  READYING.coop,
  READYING.join,
  READYING.duel,
  ...bossShorts().map(READYING.boss),
];

const el = (): HTMLElement => document.getElementById('readying')!;

/** whether a co-op guest is joining the run its host started (`showJoining`) */
let joining = false;

/** How far a guest joining its host's run has got (0 to 1): its fight's warm-up, or all the way once it's warm. */
export const joiningShare = (): number => (isReadying() ? readyingShare() : 1);
export const isJoining = (): boolean => joining;

/** a duel's first round waiting for every game in it: how many are in (0 to 1), or null (`showDuelWait`) */
let duelIn: number | null = null;

/** the battleground whose first frames are drawn under the bar (`coverBattle`), and whether the bar was up as its run
 *  began: a run whose needs were all warm showed none, and gets the dark alone for its few frames */
let coveredLabel = '';
let barWasUp = false;
/** when the bar was last up (ms): it comes down in the task that begins the run */
let lastUp = -Infinity;
/** the bar is taken as up till the run began if it was within this (ms) */
const JUST_UP_MS = 250;

/** the line under the bar, each step's words up long enough to be read; `asked` the timer that says the next's */
const line = new StepLine();
let asked = 0;

/** a line's room kept under the bar before its first words, so the panel doesn't grow as they come */
const NO_WORDS_YET = '\u00a0';

/** The line's words painted: the step's under way while something is readied; none for a wait on other players. */
function paintLine(bar: HTMLElement, on: boolean): void {
  clearTimeout(asked);
  if (!on) line.clear();
  const wait = on && isReadying() ? line.say(stepSaid(), performance.now()) : 0;
  if (wait > 0) asked = window.setTimeout(paint, wait);
  const words = line.words || (on && (joining || isReadying()) ? NO_WORDS_YET : '');
  const step = bar.querySelector('.rd-step')!;
  if (step.textContent !== words) step.textContent = words;
}

function paint(): void {
  const bar = el();
  const covered = fightCovered();
  const on = isReadying() || joining || duelIn !== null || covered;
  paintLine(bar, on);
  if (isReadying() || joining) lastUp = performance.now();
  bar.classList.toggle('on', on);
  // (the arena's first frames, slow ones, drawn under it: game/fightCover.ts)
  bar.classList.toggle('covers', covered);
  bar.classList.toggle('bare', covered && !barWasUp);
  // (a duel's arena hidden whole till its first round: no one seen where he stood before it, #406's spawns)
  bar.classList.toggle('duel', duelIn !== null && !joining && !isReadying());
  // (over the hall of heroes, the save slots and the dialogs: a guest's start isn't its own press, and it may be
  // anywhere in its lobby as the host's comes)
  bar.classList.toggle('join', joining);
  const waited = joining ? joiningShare() : isReadying() || duelIn === null ? readyingShare() : duelIn;
  bar.style.setProperty('--p', String(covered ? 1 : waited));
  // (creeping on while nothing more is told, but for a duel's: its share is the players already in)
  bar.style.setProperty('--creeps', joining || isReadying() ? '1' : '0');
  // (a step that holds the page, a biome's build: the fill glides over its guessed time)
  const glide = readyingGlide();
  if (glide > 0) bar.style.setProperty('--glide', `${Math.round(glide)}ms`);
  else bar.style.removeProperty('--glide');
  // (a class pick said "Readying the fight": the text was the page's own, whatever was waiting)
  if (on && covered) label(bar, coveredLabel);
  else if (on) label(bar, joining ? READYING.join : isReadying() || duelIn === null ? readyingLabel() : READYING.duel);
}

/** how many times the bar has been given another label (`--labelled`: a wait only begun under a new one begins again
 *  at empty, readyingPace.ts) */
let labels = 0;

function label(bar: HTMLElement, words: string): void {
  const sub = bar.querySelector('.rd-sub')!;
  if (sub.textContent === words) return;
  sub.textContent = words;
  bar.style.setProperty('--labelled', String(++labels));
}

/** A duel begun on this game, its first round not yet called (game/duel.ts): the bar over its arena, dark, filled by
 *  how many of the players are in it, till the host calls the round and everyone stands at his gate (from play:
 *  "lets just have loading, then spawn in but across the map"). null lets it go. */
export function showDuelWait(share: number | null): void {
  if (share === duelIn) return;
  duelIn = share;
  paint();
}

/** A co-op guest's start (main.ts `guestStarted`): the bar shown from the host's start till the guest's run has begun,
 *  its fight's programs warm or not (from play: party members "may see none while waiting for the battle to begin",
 *  #561). */
export function showJoining(on: boolean): void {
  joining = on;
  paint();
}

/** A run begun in `biome` (main.ts `beginRun`): the bar stays, full, over the arena till its first frames are drawn. */
export function coverBattle(biome: BiomeId): void {
  const now = performance.now();
  barWasUp = joining || isReadying() || now - lastUp < JUST_UP_MS;
  coveredLabel = joining ? READYING.join : READYING.biome(biome);
  coverFight(now);
}

export function initReadying(): void {
  onFightCover(paint);
  onReadying(paint);
  onStep(() => { if (isReadying()) paint(); });
}

/** The bar as the warm-ups have it: hidden but while something waits for them. */
export const settleReadying = (): void => paint();
