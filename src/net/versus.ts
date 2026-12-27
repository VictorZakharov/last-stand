// Versus (from the owner: "4 players against mobs... but mobs can be possessed by human players on the other team",
// "versus will be an option, not a requirement... games will ask how they would like to be created, if they were PvE,
// then no versus"). A room is opened as PvE (as ever: no mob team) or Versus (`versusRoom`, its host's choice on the
// create page, told to every guest in the welcome's `vs`). In a Versus room each player picks a side at the campfire
// (Hero or Mob, said in the player's state, `StateMsg.vm`): up to four heroes take a portal as any party does, and
// every mob player free in the village goes along with them (`Departure.mobs`, the room's host choosing them as it
// arranges the departure), the foes' side: their heroes out of the run from its start (`Player.out` 'watching'),
// unseen, a free camera over the battleground in black and white (game/versus.ts). A mob player points at a foe and
// asks the fight's simulator to possess it (`vs?`); the simulator alone rules it (`vsy` to the whole group, or `vsn`
// to the asker), drives the foe by the player's controls as they come (`vsc`, `entities/possessed.ts`: its own AI's
// attacks, aimed at the hero nearest the player's aim), and lets it go (`vsx`) as it dies, as its player lets go or
// as his controls stop coming. Each message names the departure's key (`k`), so a word of an old run never takes a
// foe of a new one. The server or the party's leader runs the fight. The heroes' spoils grow with the mob team
// (`versusLootBonus`: a quarter more a mob player,
// doubled at four); the mob team gets none (from the owner: "mob team doesn't get any loot, they only get fun").
import { G } from '../state';
import { AI_HERO, aiLevelOf, type AiLevelId } from '../data/aiHeroes';
import { isCoop } from './role';
import { onMessages } from './messages';
import type { Player } from '../entities/player';
import type { Enemy } from '../entities/enemy';
import { enemyById } from '../entities/enemyAI';
import { energyFilled, energyOf, FOE_ENERGY } from '../entities/foeMoves';
import { controlled, controlFor, letGoOf, moveMade, takeOver, type Control } from '../entities/possessed';
import { leadNone, steerOwn } from './ownFoeLead';

/** the most heroes a Versus party fights with, and the mob players at which the heroes' spoils are doubled */
export const VERSUS = { heroes: 4, fullBonusAt: 4 } as const;
/** how often a possessed foe's player sends his controls (s), and how long the simulator goes without them before it
 *  lets the foe go (his game gone, his link dropped) */
export const CONTROL = { every: 0.05, lost: 3 } as const;

/** The room's mode: Versus or not (PvE), as its host opened it, and the AI heroes its runs bring (`ai`, 0 to 4, at
 *  `level`: game/aiHeroes.ts), so mob players can fight with no human heroes at all. */
export const versusRoom: { on: boolean; ai: number; level: AiLevelId } = { on: false, ai: 0, level: AI_HERO.level };
/** Whether this room is a Versus room now. */
export const versusOn = (): boolean => versusRoom.on && isCoop();

/** The welcome's word of the room's mode (`vs`), from the host. */
export const versusWelcome = (): { vs?: 1; vai?: number; val?: AiLevelId } =>
  (versusRoom.on ? { vs: 1, vai: versusRoom.ai, val: versusRoom.level } : {});
/** A guest told the room's mode by its host's welcome. */
export function readVersusWelcome(vs: unknown, ai?: unknown, level?: unknown): void {
  versusRoom.on = vs === 1;
  versusRoom.ai = aiCountOf(ai);
  versusRoom.level = aiLevelOf(level);
  sides.clear();
}

// --- sides ------------------------------------------------------------------------------------------------------
/** the side this game's player picked at the campfire (a Versus room's alone) */
let ownSide: 'hero' | 'mob' = 'hero';
/** the partners on the mob side, by peer id, as their states say */
const sides = new Set<string>();

/** How many AI heroes a message says: a whole number from 0 to `AI_HERO.most`, else none. */
export const aiCountOf = (v: unknown): number =>
  (typeof v === 'number' && Number.isInteger(v) ? Math.max(0, Math.min(AI_HERO.most, v)) : 0);

/** The local player's side picked (the campfire's choice in a Versus room). */
export function pickSide(side: 'hero' | 'mob'): void { ownSide = side; }
/** The local player's side. */
export const sideOf = (): 'hero' | 'mob' => ownSide;
/** What this game's state says of its side (`vm`: on the mob side). */
export const versusSaid = (): { vm?: 1 } => (versusOn() && ownSide === 'mob' ? { vm: 1 } : {});
/** A partner's state heard: his side as it says. */
export function heardSide(id: string, vm: unknown): void {
  if (vm === 1) sides.add(id);
  else sides.delete(id);
}
/** Whether the partner with peer id `id` is on the mob side. */
export const onMobSide = (id: string): boolean => versusOn() && (net && id === net.self() ? ownSide === 'mob' : sides.has(id));
/** A partner left the room: his side forgotten. */
export function sideLeft(id: string): void { sides.delete(id); }
/** The room left or opened afresh: no Versus, no sides. */
export function versusReset(): void {
  versusRoom.on = false;
  versusRoom.ai = 0;
  versusRoom.level = AI_HERO.level;
  sides.clear();
  possessions.clear();
  mine.foe = null;
}

// --- the group a run is fought by -------------------------------------------------------------------------------
/** What the session tells this module of the run's group: set by `net/session.ts` (`setVersusNet`), so this module never
 *  imports the session (which imports it). */
export interface VersusNet {
  /** the departure's key ('' none) */
  key(): string;
  /** this game's peer id */
  self(): string;
  /** the peer that simulates this run's fight */
  simulator(): string;
  /** every other game in this run's group (its heroes and its mob team) */
  group(): string[];
  /** the mob team of this run's departure */
  mobs(): string[];
  /** a peer's name tag ('' none known) */
  tagOf(id: string): string;
  /** a control message to `to` (one peer, or a list) */
  send(m: Record<string, unknown>, to: string | readonly string[]): void;
  /** whether this game simulates the run's fight */
  simulates(): boolean;
}
let net: VersusNet | null = null;
export function setVersusNet(n: VersusNet | null): void { net = n; }
/** The link Versus speaks through now (a lab state playing a mob team of its own puts the session's back). */
export const versusNetNow = (): VersusNet | null => net;

/** Whether this game's player is on the mob team of the run it's in. */
export const playsMobs = (): boolean => G.mode === 'run' && goesAsMob();
/** Whether this game's player goes with the departure it's in as one of its mob team, the run begun or not. */
export const goesAsMob = (): boolean => !!net && net.mobs().includes(net.self());
/** The mob team of the run this game is in (none out of a Versus run). */
export const mobTeam = (): string[] => (net && G.mode === 'run' ? net.mobs() : []);

/** The share more the heroes' spoils come to: a quarter a mob player, the whole at `VERSUS.fullBonusAt` and over. */
export function versusLootBonus(): number {
  return Math.min(mobTeam().length, VERSUS.fullBonusAt) / VERSUS.fullBonusAt;
}

// --- who possesses what -----------------------------------------------------------------------------------------
/** every possession this game knows of: the foe's id to its player's peer id and name tag */
const possessions = new Map<number, { by: string; tag: string }>();
/** this game's own possession: the foe it plays (none: the free camera), and when it last sent its controls */
const mine = {
  foe: null as Enemy | null, sentAt: -Infinity, asked: -1, refused: '', ready: [] as number[],
  /** the foe's energy as the simulator last said it, and when (none: full since it was taken) */
  energy: FOE_ENERGY.pool as number, energyAt: -Infinity,
};
/** This game's foe's energy now: its own where this game simulates the fight, else as the simulator last said it,
 *  filled since. */
export const energyHere = (): number =>
  (mine.foe && net?.simulates() ? energyOf(mine.foe) : energyFilled(mine.energy, mine.energyAt));

/** Seconds till this game's foe's move `i` is ready again, as the simulator last said (0: now). */
export const moveReadyIn = (i: number): number => Math.max(0, (mine.ready[i] ?? 0) - G.time);
/** this game's foe's move `i` made, ready again in `every` s */
function moveSaid(i: number, every: number, energy: number): void {
  mine.ready[i] = G.time + every;
  mine.energy = energy;
  mine.energyAt = G.time;
}

/** The foe this game's player plays now (none: the free camera). */
export const possessedHere = (): Enemy | null => mine.foe;
/** The foe this game's player asked for and is waiting on (-1 none). */
export const possessionAsked = (): number => mine.asked;
/** Why the last ask was refused ('' none), for the HUD. */
export const refusedWhy = (): string => mine.refused;
/** Whether a player possesses foe `e`, on every game of the group (its reflexes are his to use then). */
export const playedByPlayer = (e: Enemy): boolean => possessions.has(e.id);
/** Who possesses foe `e` here, its player's name tag ('' none). */
export const possessorOf = (e: Enemy): string => possessions.get(e.id)?.tag ?? '';
/** Every possessed foe and its player's tag, for the name tags over them. */
export const possessedFoes = (): { foe: Enemy; tag: string; mine: boolean }[] => {
  const list: { foe: Enemy; tag: string; mine: boolean }[] = [];
  for (const [id, p] of possessions) {
    const foe = enemyById(id);
    if (foe?.alive) list.push({ foe, tag: p.tag, mine: !!net && p.by === net.self() });
  }
  return list;
};

/** Each player who plays a foe now, and the foe. */
export const playersOfFoes = (): { by: string; foe: Enemy }[] => {
  const list: { by: string; foe: Enemy }[] = [];
  for (const [id, p] of possessions) {
    const foe = enemyById(id);
    if (foe?.alive) list.push({ by: p.by, foe });
  }
  return list;
};

/** Why nobody could possess foe `e` yet ('' it's up): dead, rising, asleep, or no foe at all (a dummy, a duel's
 *  stand-in). */
export function notYet(e: Enemy | null | undefined): string {
  if (!e || !e.alive) return 'That foe is gone.';
  if (e.standIn || e.def.dummy || e.def.broughtBy) return 'That can\'t be possessed.';
  if (e.spawning > 0) return 'It is still rising.';
  // (a guardian kneeling asleep till the trial wakes it: played, it would walk off its knee)
  if (e.brain.dormant === 1) return 'It sleeps till it is woken.';
  return '';
}

/** Why foe `e` can't be possessed by `by` ('' it can): not up (`notYet`), or taken. */
export function cannotPossess(e: Enemy | null | undefined, by = ''): string {
  const why = notYet(e);
  if (why || !e) return why;
  const taken = possessions.get(e.id);
  if (taken && taken.by !== by) return `${taken.tag || 'Another player'} plays it.`;
  return '';
}

/** Ask the fight's simulator for foe `e` (the mob player's click or tap). */
export function askPossess(e: Enemy): void {
  if (!net || !playsMobs()) return;
  const why = cannotPossess(e, net.self());
  if (why) { mine.refused = why; return; }
  mine.asked = e.id;
  mine.refused = '';
  if (net.simulates()) answerAsk(net.self(), e.id);
  else net.send({ t: 'vs?', k: net.key(), id: e.id }, net.simulator());
}

/** This game's player lets go of his foe (back to the free camera). */
export function letGo(): void {
  if (!net || !mine.foe) return;
  const id = mine.foe.id;
  mine.foe = null;
  leadNone();
  if (net.simulates()) release(id);
  else net.send({ t: 'vsx', k: net.key(), id }, net.simulator());
}

/** This game's player's controls for his foe, sent to the simulator every `CONTROL.every` s (the simulator's own taken
 *  at once). */
export function sendControls(c: Omit<Control, 'by' | 'heard'>): void {
  if (!net || !mine.foe) return;
  steerOwn(mine.foe.id, c.mx, c.mz, c.ax, c.az);
  if (net.simulates()) {
    heardControls(net.self(), mine.foe.id, c);
    return;
  }
  if (G.time - mine.sentAt < CONTROL.every) return;
  mine.sentAt = G.time;
  net.send({ t: 'vsc', k: net.key(), id: mine.foe.id, mx: r2(c.mx), mz: r2(c.mz), ax: r2(c.ax), az: r2(c.az), m: c.move }, net.simulator());
}
const r2 = (v: number): number => Math.round(v * 100) / 100;

// --- the simulator's rulings ------------------------------------------------------------------------------------
/** The simulator rules an ask: the foe the asker's, told to the whole group, or refused, told to the asker. */
function answerAsk(by: string, id: number): void {
  if (!net) return;
  const e = enemyById(id);
  const why = !net.mobs().includes(by) ? 'Only the mob team possesses foes.' : cannotPossess(e, by);
  if (why) {
    if (by === net.self()) { mine.asked = -1; mine.refused = why; }
    else net.send({ t: 'vsn', k: net.key(), id, why }, by);
    return;
  }
  // (one foe a player: the one he played before let go)
  for (const [other, p] of possessions) if (p.by === by && other !== id) release(other);
  const tag = net.tagOf(by);
  granted(id, by, tag);
  takeOver(e!, by);
  net.send({ t: 'vsy', k: net.key(), id, by, tag }, net.group());
}

/** The simulator gives foe `id` to player `by`, who waited for it (net/versusMuster.ts). */
export const grantFoe = (by: string, id: number): void => answerAsk(by, id);

/** The simulator lets foe `id` go (its player let go, it died, his controls stopped), told to the whole group. */
function release(id: number): void {
  if (!net) return;
  released(id);
  letGoOf(id);
  net.send({ t: 'vsx', k: net.key(), id }, net.group());
}

/** A player's controls heard on the simulator, for the foe he possesses alone. */
function heardControls(by: string, id: number, c: Omit<Control, 'by' | 'heard'>): void {
  const own = controlFor(id);
  if (!own || own.by !== by) return;
  Object.assign(own, c, { heard: G.time });
}

/** Every frame on the simulator: a possessed foe dead or gone, or whose player's controls stopped, is let go. */
export function versusTick(): void {
  if (!net || G.mode !== 'run') return;
  if (net.simulates()) {
    for (const [id, c] of controlled()) {
      const e = enemyById(id);
      if (!e || !e.alive || G.time - c.heard > CONTROL.lost) release(id);
    }
  }
  // (here: the foe played died, as this game shows it, back to the free camera at once)
  if (mine.foe && !mine.foe.alive) mine.foe = null;
}

// --- what every game hears --------------------------------------------------------------------------------------
/** The simulator tells a foe's player each move it made, and when it's ready again: his bar's cooldowns. */
moveMade.tell = (e, move, every, energy) => {
  const p = possessions.get(e.id);
  if (!net || !p) return;
  if (p.by === net.self()) moveSaid(move, every, energy);
  else {
    const said = { t: 'vsm', k: net.key(), id: e.id, m: move, r: Math.round(every * 100) / 100, en: Math.round(energy) };
    net.send(said, p.by);
  }
};

function granted(id: number, by: string, tag: string): void {
  possessions.set(id, { by, tag });
  if (net && by === net.self()) {
    mine.asked = -1;
    mine.refused = '';
    mine.foe = enemyById(id) ?? null;
    mine.ready = [];
    mine.energy = FOE_ENERGY.pool;
    mine.energyAt = -Infinity;
  }
}

function released(id: number): void {
  possessions.delete(id);
  if (mine.foe?.id === id) {
    mine.foe = null;
    leadNone();
  }
  if (mine.asked === id) mine.asked = -1;
}

/** Player `by` gone from the run (its fight handed on as he left: net/session.ts `aiFightHandedOn`): every foe he
 *  played let go on this game, the foe its own again. */
export function possessionsLeft(by: string): void {
  for (const [id, held] of possessions) {
    if (held.by !== by) continue;
    if (net?.simulates()) release(id);
    else { released(id); letGoOf(id); }
  }
}

/** The new simulator already knows the grants. Restore the controls so the next input reaches each foe. */
export function resumePossessions(): void {
  for (const [id, held] of possessions) {
    const e = enemyById(id);
    if (e?.alive && net?.mobs().includes(held.by)) takeOver(e, held.by);
    else release(id);
  }
}

/** A run left or begun: no foe possessed, none asked for. */
export function versusRunReset(): void {
  possessions.clear();
  mine.foe = null;
  leadNone();
  mine.asked = -1;
  mine.refused = '';
  for (const [id] of controlled()) letGoOf(id);
}

/** Whether a message is of this run (its departure's key). */
const ofThisRun = (m: Record<string, unknown>): boolean => !!net && G.mode === 'run' && m.k === net.key();
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** a move's place as a message says it: a whole number from 0 to 7, else none (-1) */
const moveOf = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 8 ? (v as number) : -1);

onMessages(['vs?', 'vsy', 'vsn', 'vsx', 'vsc', 'vsm'], (m, from) => {
  if (!net || !ofThisRun(m)) return;
  const id = num(m.id);
  if (m.t === 'vsm') {
    if (from !== net.simulator() || mine.foe?.id !== id) return;
    const energy = Math.min(FOE_ENERGY.pool, Math.max(0, num(m.en)));
    moveSaid(moveOf(m.m), Math.min(120, Math.max(0, num(m.r))), energy);
    return;
  }
  if (m.t === 'vs?') {
    if (net.simulates()) answerAsk(from, id);
    return;
  }
  if (m.t === 'vsc') {
    if (net.simulates()) {
      heardControls(from, id, {
        mx: clampUnit(num(m.mx)), mz: clampUnit(num(m.mz)), ax: num(m.ax), az: num(m.az), move: moveOf(m.m),
      });
    }
    return;
  }
  if (m.t === 'vsx') {
    // (a player letting go of his own foe, to the simulator; the simulator's word to everyone)
    if (net.simulates()) {
      if (possessions.get(id)?.by === from) release(id);
    } else if (from === net.simulator()) released(id);
    return;
  }
  if (from !== net.simulator()) return;
  if (m.t === 'vsy') granted(id, String(m.by), typeof m.tag === 'string' ? m.tag.slice(0, 32) : '');
  else if (m.t === 'vsn' && mine.asked === id) {
    mine.asked = -1;
    mine.refused = typeof m.why === 'string' ? m.why.slice(0, 80) : 'Refused.';
  }
});
const clampUnit = (v: number): number => Math.max(-1, Math.min(1, v));

/** A hero of the run (for the HUD's count): one in the fight, not of the mob team. */
export const heroesOf = (): Player[] => G.players.filter((p) => p.inRun);
