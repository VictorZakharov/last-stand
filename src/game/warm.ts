// Whether the programs something needs are warm. The lobby shows once its own are compiled (game/warmup.ts
// warmLobby); the rest in two needs (warmAfterReveal): the fight's (the foes, the other biomes), compiled behind the lobby
// where they come from a cache, and the heroes' (the other classes'), compiled when something needs them. Until then
// what needs them waits, pressed early, and goes ahead once they're warm, the fight's loading bar shown meanwhile
// (ui/readying.ts), saying what it readies: Start and a biome pick need the fight's; a class pick the heroes'; a save
// slot pick both where it brings another class to play; a co-op room the partners' (the other heroes' pipelines alone:
// a partner's hero is any class).

import { G } from '../state';

/** what's warmed after the lobby shows: the fight's programs, the other heroes', the village's houses' rooms; and
 *  `partners`, warm with the heroes since each hero hands over his own pieces; it was their warm-up as far as their
 *  pipelines, before it built their playable spares and the hall's
 *  heroes (a co-op room waits for it alone: waiting for the heroes whole, Open a room held its bar 9.9 s on the
 *  owner's 4070 Ti, 6.5 s of it those builds, trace X9G1-EVEH) */
export type Need = 'fight' | 'heroes' | 'partners' | 'rooms';
const NEEDS: Need[] = ['fight', 'heroes', 'partners', 'rooms'];

/** One need's state: warm, wanted now, how far its warm-up has got (0 to 1), and the acts waiting for it. */
interface NeedState {
  warm: boolean;
  resolveWarm: () => void;
  warmed: Promise<void>;
  resolveWanted: () => void;
  wanted: Promise<void>;
  share: number;
  waiting: number;
  /** whether something asked for it (`wanted` resolved): its warm-up goes on at once, not behind the lobby */
  asked: boolean;
  /** resolved as the hero comes near where it's needed (`approach`): warmed while no frame is held */
  resolveNear: () => void;
  near: Promise<void>;
}

function needState(): NeedState {
  const state = { warm: false, share: 0, waiting: 0, asked: false } as NeedState;
  state.warmed = new Promise<void>((resolve) => { state.resolveWarm = resolve; });
  state.wanted = new Promise<void>((resolve) => {
    state.resolveWanted = (): void => {
      state.asked = true;
      resolve();
    };
  });
  state.near = new Promise<void>((resolve) => { state.resolveNear = resolve; });
  return state;
}

const needs: Record<Need, NeedState> = { fight: needState(), heroes: needState(), partners: needState(), rooms: needState() };
const listeners: (() => void)[] = [];

/** What a press waiting for its needs readies, as the fight's loading bar says it (`Readying the heroes`, ui/readying.ts
 *  `READYING`): a text, or one made from what was pressed. */
export type ReadyingLabel<A extends unknown[]> = string | ((...args: A) => string);
/** the presses waiting, each its label, the latest asked last */
const waitingFor: { label: string }[] = [];
const changed = (): void => { for (const fn of listeners) fn(); };

/** resolved once `need` is warm */
export const warmed = (need: Need): Promise<void> => needs[need].warmed;
/** resolved once something waits for `need` (`whenWarm`), or `hurry` is called: compiled at once then */
export const wanted = (need: Need): Promise<void> => needs[need].wanted;
/** resolved once the hero comes near where `need` is needed (`approach`), or it's wanted */
export const approached = (need: Need): Promise<void> => Promise.race([needs[need].near, needs[need].wanted]);
/** Whether something asked for `need` (`want`, `whenWarm`): warmed at once, a held frame or not. */
export const isAsked = (need: Need): boolean => needs[need].asked;
/** Whether `need` is warm already (a first visit's heroes, warmed with the lobby). */
export const isWarm = (need: Need): boolean => needs[need].warm;
export const isAllWarm = (): boolean => NEEDS.every((need) => needs[need].warm);

/** The needs not warm yet, each how far along and whether it was asked for, and whether a warm-up is running: what a
 *  slow frame's mark says was under way (`perf/frameParts.ts`), `warming: fight 40% asked, heroes 0%, running`; empty
 *  once all are warm. */
export function warmingNote(): string {
  const cold = NEEDS.filter((need) => !needs[need].warm).map((need) => {
    const { share, asked } = needs[need];
    return `${need} ${Math.round(share * 100)}%${asked ? ' asked' : ''}`;
  });
  if (!cold.length && running === 0) return '';
  return `warming: ${[...cold, ...(running > 0 ? ['running'] : [])].join(', ')}`;
}
/** what's readied now beside the needs, under the fight's loading bar (`readyingWhile`: a boss at its wave), each
 *  with how long the bar may take to glide to its share (`glideMs`, a long step's guess) */
const tasks: { label: string; share: number; glideMs: number }[] = [];
/** whether something pressed is waiting (the lobby shows the fight's loading bar) */
export const isReadying = (): boolean => NEEDS.some((need) => needs[need].waiting > 0) || tasks.length > 0;
/** how far the warm-ups waited for have got, 0 to 1: their mean */
export function readyingShare(): number {
  const shares = [...NEEDS.filter((need) => needs[need].waiting > 0).map((need) => needs[need].share),
    ...tasks.map((task) => task.share)];
  return shares.length ? shares.reduce((sum, share) => sum + share, 0) / shares.length : 0;
}
/** How long the bar may glide to its share (ms): the latest task's guess at the step under way, 0 for its usual ease. */
export const readyingGlide = (): number => tasks[tasks.length - 1]?.glideMs ?? 0;
/** How far `need`'s warm-up has got (0 to 1; 1 once it's warm). */
export const needShare = (need: Need): number => (needs[need].warm ? 1 : needs[need].share);
/** what the latest press still waiting readies (its `whenWarm` label), else what's readied beside, '' with none */
export const readyingLabel = (): string => waitingFor[waitingFor.length - 1]?.label ?? tasks[tasks.length - 1]?.label ?? '';

/** How far a readying's work has got (0 to 1), and, before a step that holds the page (a build), how long that step
 *  is guessed to take (ms): the bar glides to `share` over it, drawn by the compositor while the page is held. */
export type Progress = (share: number, glideMs?: number) => void;

/** `work` done under the fight's loading bar, which says `label` and how far `work` has told it it is (0 to 1). */
export async function readyingWhile(label: string, work: (progress: Progress) => Promise<void>): Promise<void> {
  const task = { label, share: 0, glideMs: 0 };
  tasks.push(task);
  changed();
  try {
    await work((share, glideMs = 0) => {
      // (never back: a bar that slid back read as begun again)
      task.share = Math.max(task.share, share);
      task.glideMs = glideMs;
      changed();
    });
  } finally {
    tasks.splice(tasks.indexOf(task), 1);
    changed();
  }
}
/** `fn` called as something starts or stops waiting, and as a warm-up waited for gets further */
export function onReadying(fn: () => void): void { listeners.push(fn); }

/** the warm-ups running after the lobby shows (game/warmup.ts `inTurn`) */
let running = 0;
/** whether a warm-up is running: its frames aren't the device's measure (core/quality.ts's Auto leaves them out) */
export const isWarming = (): boolean => running > 0;
export function warmingRuns(on: boolean): void { running += on ? 1 : -1; }

/** Every need wanted now (the lab's boot, which then waits for them). */
export function hurry(): void { for (const need of NEEDS) needs[need].resolveWanted(); }
/** whether the village tour is under way and waits on the heroes for a later stop */
let urged = false;
export const heroesUrged = (): boolean => urged;
/** The heroes built at a lobby frame's full share while `on` (the tour's flight reaches the hall in twelve seconds:
 *  at the idle trickle they took thirty). */
export function urgeHeroes(on: boolean): void { urged = on; }
/** `need` wanted now, nothing waiting on it (a first visit's hero selection, warmed under the loading screen). */
export function want(need: Need): void { needs[need].resolveWanted(); }

/** The hero comes near where `need` is needed (the hall of heroes, for its heroes): its warm-up begins, but behind the
 *  lobby, given up at a frame held past `WARM_BEHIND.heldMost` until something asks for it (`want`). */
export function approach(need: Need): void { needs[need].resolveNear(); }

/** `need`'s warm-up has got `share` of the way. */
export function warming(need: Need, share: number): void {
  needs[need].share = share;
  if (needs[need].waiting > 0) changed();
}

export function markWarm(need: Need): void {
  needs[need].warm = true;
  needs[need].resolveWarm();
  changed();
}

/** how far each other class's hero is warmed, by his model (0 to 1; 1 warm): the hall of heroes shows him once he is,
 *  and his tab's bar till then (from play, "we can only load currently selected/default hero... and then load the two
 *  others, show some loading bars on those heroes") */
const heroShares = new Map<string, number>();
/** How far the hero of `model` is warmed (0 to 1): the lobby's own and every hero once the heroes are, 1. */
export const heroShare = (model: string): number =>
  (needs.heroes.warm || model === G.player?.cls.model ? 1 : heroShares.get(model) ?? 0);
/** The hero of `model` warmed `share` of the way. */
export function heroWarming(model: string, share: number): void {
  heroShares.set(model, share);
  changed();
}

/** The lab's: `need` cold again till `markWarm` (tools/lab `ui --states readyingHeroes`), so a press that needs it waits
 *  under the fight's loading bar as a first visit's does (the lab's boot warms every need at once). */
export function chill(need: Need): void {
  needs[need] = needState();
  if (need === 'heroes') heroShares.clear();
}

/**
 * `act`, done at once if what it needs (`of`; one that turns on what was pressed is worked out from it) is warm, else
 * as soon as it is: pressed again meanwhile, its last asking alone, and one that needs nothing cold is done at once and
 * the one that waited dropped. Meanwhile the fight's loading bar says what it readies (`label`, of what was asked last).
 */
export function whenWarm<A extends unknown[]>(
  of: readonly Need[] | ((...args: A) => readonly Need[]), act: (...args: A) => void, label: ReadyingLabel<A>,
): (...args: A) => void {
  /** the press waiting: what it asks, what it waits for, and its place among the presses waiting */
  interface Waiting { args: A; cold: Need[]; shown: { label: string } }
  let waiting: Waiting | null = null;
  /** the press no longer waits: its label off the bar, and the bar down if nothing else waits */
  const letGo = ({ cold, shown }: Waiting): void => {
    waiting = null;
    waitingFor.splice(waitingFor.indexOf(shown), 1);
    for (const need of cold) needs[need].waiting--;
  };
  return (...args: A) => {
    const cold = (typeof of === 'function' ? of(...args) : of).filter((need) => !needs[need].warm);
    if (!cold.length) {
      if (waiting) {
        letGo(waiting);
        changed();
      }
      act(...args);
      return;
    }
    const shown = { label: typeof label === 'string' ? label : label(...args) };
    if (waiting) {
      // (pressed again meanwhile: the latest press, saying what this asking readies)
      waitingFor.splice(waitingFor.indexOf(waiting.shown), 1);
      waitingFor.push(shown);
      waiting.args = args;
      waiting.shown = shown;
      changed();
      return;
    }
    const mine: Waiting = { args, cold, shown };
    waiting = mine;
    waitingFor.push(shown);
    for (const need of cold) {
      needs[need].waiting++;
      needs[need].resolveWanted();
    }
    changed();
    void Promise.all(cold.map((need) => needs[need].warmed)).then(() => {
      if (waiting !== mine) return;   // dropped meanwhile
      letGo(mine);
      act(...mine.args);
      changed();
    });
  };
}
