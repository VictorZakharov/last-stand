// Damage rolls and application for both sides.
import { damageTaken, spotTaken } from '../entities/bossKit';
import type { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { BACKSTAB, NUMBER_COLORS, ROOTED } from '../data/balance';
import { floatText } from '../ui/floaters';
import { dealsDamage } from '../net/role';
import { countDealt } from '../game/stats';
import { landed, struck } from './frenzy';
import { missesAloft } from './aloft';
import { rand } from '../util';
import { yardBinds, yardHarmAt } from '../game/yardBounds';
import type { Carry } from '../entities/carry';
import type { Enemy } from '../entities/enemy';
import type { HitResult, Player } from '../entities/player';
import type { DamageType, DerivedStats, FightStats, SkillDef, XZ } from '../types';
import type { Blow, Fling } from './fling';
import { insightShare, insightStruck } from '../game/insights';

const ELEMENTAL = new Set(['cold', 'fire', 'lightning']);

/** Damage types by number, as co-op's messages carry them. */
export const DAMAGE_TYPES: DamageType[] = ['arcane', 'cold', 'fire', 'lightning', 'physical', 'vitality'];

/** A hit's spread about its damage: rolled between these shares of it. */
export const DAMAGE_ROLL = { low: 0.9, high: 1.1 };
/** a headshot's more chance of a critical hit (points of a hundred): every one is (#750, the owner's choice: as the
 *  berserker's punch to the head) */
const HEADSHOT_SHARP = 100;

/** What a player's modifiers add to a hit with these tags (%): all damage, and arcane's or elemental's where its tags
 *  are (a skill's tooltip spells them out, `ui/skillDamage.ts`). */
export function damageBonuses(s: DerivedStats, tags: readonly string[]): { all: number; arcane: number; elemental: number } {
  return {
    all: s.damagePct,
    arcane: tags.includes('arcane') ? s.arcanePct : 0,
    elemental: tags.some((t) => ELEMENTAL.has(t)) ? s.elementalPct : 0,
  };
}

/** The share a player's modifiers make a hit with these tags of its base, before its roll and a crit. */
export function damageScale(s: FightStats, tags: readonly string[]): number {
  const b = damageBonuses(s, tags);
  return (1 + (b.all + b.arcane + b.elemental) / 100) * (s.damageMore ?? 1);
}

/** Roll a player's outgoing damage for a skill with the given tags, `sharp` more chance of a critical hit (points
 *  of a hundred) than his own. */
export function rollPlayerDamage(by: Player, base: number, tags: readonly string[], sharp = 0): { amount: number; crit: boolean } {
  const s = by.stats;
  let amount = base * damageScale(s, tags) * rand(DAMAGE_ROLL.low, DAMAGE_ROLL.high);
  const crit = Math.random() * 100 < s.crit + sharp;
  if (crit) amount *= 1 + s.critDmg / 100;
  return { amount, crit };
}

export interface HitOpts {
  /** the player whose skill it is (its stats, its kill, its leech) */
  by: Player;
  /** the skill the hit is from, as the battle log names it (from a dash's step, a timer or a channel's tick too, so
   *  it can't be told from what is being cast) */
  skill: SkillDef;
  /** more chance of a critical hit for this hit than his own (points of a hundred: a punch thrown well) */
  sharp?: number;
  /** it struck the foe's head (combat/strikes.ts `onHead`: an arrow, #750): a critical hit but on a boss, its number
   *  labelled a headshot */
  head?: boolean;
  /** a stab: from behind the foe it's a backstab (`BACKSTAB`), its number labelled so */
  stab?: boolean;
  /** how many times a backstab's damage this one deals (none: `BACKSTAB.damage`) */
  stabbed?: number;
  tags?: readonly string[];
  type?: DamageType;
  knock?: number;
  /** the way the knock drives it along the ground, in place of straight away from `from` (a blade's own way) */
  push?: XZ;
  from?: XZ;
  /** Horizontal projectile velocity at contact, when the impact follows its flight. */
  flight?: XZ;
  chill?: number;
  freeze?: number;
  /** suppress the damage number (crits are still shown) */
  silent?: boolean;
  /** no number at all, a crit's neither: whoever deals it shows its sum itself (a burn's bites, a second's at a time) */
  unnumbered?: boolean;
  /** how the blow drives what it kills (combat/fling.ts): away from `from` (or the player) when not given */
  blow?: Blow;
  /** where a shot struck the body (an arrow's, a bolt's point): what a boss's weak spot reads (entities/bossKit.ts
   *  `spotTaken`); a blow has none, and the spot reads where its line from `from` meets the body instead */
  at?: { x: number; y: number; z: number };
}

/** What the local player dealt a foe, with its effects, as co-op reports it to the host (set by net/sync). */
export interface DealtHit {
  /** damage before the host applies the foe's defences, when different from the predicted damage */
  roll?: number;
  amount: number; crit: boolean; type: DamageType; knock?: number; from?: XZ; chill?: number; freeze?: number; daze?: number;
  /** set alight for this long (s), which deals nothing itself (`igniteEnemy`, combat/burn.ts) */
  burn?: number;
  /** rooted by vines for this long (s), which deals nothing itself (`rootEnemy`) */
  root?: number;
  /** knocked round by so much as it is dazed (rad) */
  turn?: number;
  /** sent this way off its balance, so far (m), as it is dazed or on its feet (`throwOffBalance`) */
  stumble?: { way: XZ; metres: number };
  /** knocked flat, the way the blow went (`fellEnemy`) */
  felled?: XZ;
  /** a shot's limp or a shoulder struck (`hobbleEnemy`) */
  hobble?: Hobble;
  /** a charge's carry: how long (s) and its way (`carryEnemy`) */
  carry?: { seconds: number; way: XZ; move?: Carry['move'] };
  /** a kill's throw */
  fling?: Fling;
  /** it got out of the hero's attack (entities/evade.ts): how (`EVADE_HOW`), and where to for a blink */
  evade?: { how: number; x: number; z: number };
}
let dealtSink: ((enemy: Enemy, hit: DealtHit) => void) | null = null;
export function setDealtSink(fn: typeof dealtSink): void { dealtSink = fn; }
/** What the local player did to a foe, told to the host where it's a co-op guest's copy (`evades`, entities/evade.ts). */
export function tellHost(enemy: Enemy, hit: DealtHit): void { dealtSink?.(enemy, hit); }

/** How a foe's attack came at a player, as the battle log names it. */
/** every attack the battle log names: these, and a foe's own added by its file in entities/foes/ (`declare module`) */
export interface EnemyAttacks { strike: true; slam: true; bolt: true; lava: true; burn: true }
export type EnemyAttack = keyof EnemyAttacks;

/** Who dealt a hit on a player: the foe (none: one gone before its blow landed) and its attack. */
export interface Attacker { foe: Enemy | null; attack: EnemyAttack }

/** A hit as the battle log lists it (ui/battleLog): one the local hero dealt a foe, or one he took. */
export type LoggedHit =
  | { dealt: true; skill: SkillDef; foe: Enemy; amount: number; type: DamageType; crit: boolean; kill: boolean; head: boolean; back?: boolean }
  | { dealt: false; by: Attacker | null; type: DamageType; armor: number; r: HitResult };
let logSink: ((hit: LoggedHit) => void) | null = null;
/** Where the hits go for the battle log (null while it's off: nothing is made for it). */
export function setLogSink(fn: typeof logSink): void { logSink = fn; }

let sparSink: ((p: Player, from: Vec3 | null, foe: Enemy | null) => void) | null = null;
/** Where a harmless foe's blows at the local hero go outside a run (the village's tutorial spars by them:
 *  game/tutorial.ts). */
export function setSparSink(fn: typeof sparSink): void { sparSink = fn; }

/** A damage number over an enemy (a headshot's and a backstab's larger, labelled so). */
export function damageNumber(enemy: Enemy, amount: number, crit: boolean, type: DamageType, head = false, back = false): void {
  const p = enemy.pos, kind = back ? 'back' : head ? 'head' : crit ? 'crit' : 'dmg';
  floatText(p.x, enemy.worldY + enemy.height * 0.9 + 0.3, p.z, Math.round(amount), kind, NUMBER_COLORS[type]);
}

/** Hit an enemy with a skill. Returns damage dealt (0 for a partner's skill, which its own game deals). On a co-op
 *  guest the foe is a copy: the hit shows on it at once (its life, a kill) and goes to the host, which deals it. */
export function hitEnemy(enemy: Enemy, base: number, opts: HitOpts): number {
  if (!enemy.alive || enemy.invulnerable || !dealsDamage(opts.by) || !enemy.struckBy(opts.by)) return 0;
  // (the yard's fence holds harm: nothing past its fade band takes damage from a lobby cast)
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return 0;
  const type: DamageType = opts.type ?? 'arcane';
  const tags = opts.tags ?? [type];
  const by = opts.by;
  // (a headshot is always a critical hit, whatever his chance; a boss's head is struck as any other part of it, from
  // the owner: "no headshot for bosses")
  const head = !!opts.head && !enemy.boss;
  const back = !!opts.stab && !enemy.boss && !enemy.inFront(by.pos.x, by.pos.z, Math.PI - BACKSTAB.arc);
  const { amount: rolled, crit } = rollPlayerDamage(by, base, tags, head ? HEADSHOT_SHARP : opts.sharp);
  // (a marked foe takes more from everyone: the largest of the marks on it)
  // (and a boss in its weak-spot window, `taken` times as much, more where a shot struck its weak spot:
  // entities/bossKit.ts)
  // (and a rooted one, `ROOTED.taken` more: as its dealer's game sees it, a guest's copy rooted by the host's reports)
  const amount = (enemy.marks.length ? rolled * (1 + Math.max(...enemy.marks)) : rolled) * damageTaken(enemy)
    * spotTaken(enemy, opts.at, opts.from) * (enemy.rooted > 0 ? 1 + ROOTED.taken : 1) * insightShare(by, enemy)
    * (back ? opts.stabbed ?? BACKSTAB.damage : 1);
  // (a class whose blows knock back the small foes alone leaves the bigger standing: the warrior's, `knocksUpTo`)
  const shove = opts.skill.impl === 'colossusGrip' && !enemy.boss && !enemy.def.dummy;
  const knock = !shove && (enemy.def.heft ?? 1) > (by.cls.knocksUpTo ?? Infinity) ? undefined : opts.knock;
  // (co-op tells a knock by where it came from, so a push of its own way is one from the other side of the foe)
  const from = knock && opts.push ? { x: enemy.pos.x - opts.push.x, z: enemy.pos.z - opts.push.z } : opts.from;
  const dealt = enemy.takeDamage(amount, { type, crit, knock, from, flight: opts.flight, chill: opts.chill, freeze: opts.freeze, by, blow: opts.blow });
  const fling = enemy.alive ? undefined : enemy.fling ?? undefined;
  // (a duel's rival is no foe of the host's: its hits go to the hero it stands for, entities/rival.ts)
  // The host calls takeDamage too. Send the roll before armour or Glass Cannon, so each applies only once.
  if (!enemy.standIn) dealtSink?.(enemy, { amount: dealt, roll: amount, crit, type, knock, from, chill: opts.chill, freeze: opts.freeze, fling });
  // Bots are driven here too, but their hits do not belong in our hero's numbers or log.
  if (by.local) {
    logSink?.({ dealt: true, skill: opts.skill, foe: enemy, amount: dealt, type, crit, kill: !enemy.alive, head, back });
    if (!enemy.ally) countDealt(dealt, !enemy.alive);
  }
  // (what he dealt it uses up his Insight of it, and the foe is met: game/insights.ts)
  if (dealt > 0) insightStruck(by, enemy, dealt);
  // everyone sees their own numbers (a rival's is the struck hero's own, as his game worked the hit out)
  if (!opts.unnumbered && (!opts.silent || crit) && !enemy.standIn) damageNumber(enemy, dealt, crit, type, head, back);
  // (a partner struck by friendly fire feeds none of it: game/friendlyFire.ts)
  if (!enemy.foeOf(by)) return dealt;
  if (by.stats.leech > 0 && by.alive) by.heal(dealt * by.stats.leech / 100, true);
  // (the warrior's Frenzy: its decay waits again, and its stacks heal back their share)
  landed(by, dealt, !opts.skill.holdsNoFrenzy);
  return dealt;
}

/** Daze a foe for `seconds` with a player's skill (`Enemy.daze`), judged as hits are: only by its own game, which on a
 *  (`turn`: knocked round by so much with it, rad)
 *  co-op guest shows it on the copy at once and tells the host, whose snapshots show it on every other game. */
export function dazeEnemy(enemy: Enemy, seconds: number, by: Player, turn = 0): void {
  if (!enemy.alive || !dealsDamage(by)) return;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return;
  enemy.daze(seconds, by);
  if (turn) enemy.twist(turn);
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'arcane', daze: seconds, turn });
}

/** What a foe was doing broken off by a player's skill, with no stun (`Enemy.breakOff`), judged as `dazeEnemy`'s are: told to a host as
 *  a daze of less than nothing. */
export function interruptEnemy(enemy: Enemy, by: Player): void {
  if (!enemy.alive || !dealsDamage(by)) return;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return;
  if (enemy.action) {
    const y = enemy.worldY + Math.min(3, enemy.height * 0.9 + 0.6);
    floatText(enemy.pos.x, y, enemy.pos.z, 'Interrupted', 'called', '#ffd27a');
  }
  enemy.breakOff();
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', daze: -1 });
}

/** Send a foe `metres` along `way` off its balance with a player's blow (`Enemy.stumble`), dazed for `seconds` (none: shoved on
 *  its feet) and turned by `turn` (rad) as it goes, judged as `dazeEnemy`'s are. */
export function throwOffBalance(enemy: Enemy, way: XZ, metres: number, seconds: number, by: Player, turn = 0): void {
  if (!enemy.alive || !dealsDamage(by)) return;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return;
  if (seconds) enemy.daze(seconds, by);
  if (turn) enemy.twist(turn);
  if (metres > 0) enemy.stumble(way, metres);
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', daze: seconds, turn, stumble: { way, metres } });
}

/** Knock a foe flat with a player's blow going `way` (`Enemy.fell`), judged as `dazeEnemy`'s are: whether it went down. */
export function fellEnemy(enemy: Enemy, way: XZ, by: Player): boolean {
  if (!enemy.alive || !dealsDamage(by)) return false;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return false;
  if (!enemy.fell(way)) return false;
  dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', felled: way });
  return true;
}

/** A foe slowed by where a shot struck it: a limp or its wind gone for so long (s), and the side struck (1 its left). */
export interface Hobble { limp?: number; winded?: number; side?: number }

/** Slow a foe a shot struck in the leg, the shoulder or the body (`Enemy.hobble`), judged as `dazeEnemy`'s are. */
export function hobbleEnemy(enemy: Enemy, how: Hobble, by: Player): void {
  if (!enemy.alive || !dealsDamage(by)) return;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return;
  enemy.hobble(how);
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', hobble: how });
}

/** Root a foe in vines for `seconds` with a player's skill (`Enemy.root`), judged as hits are: only by its own game,
 *  which on a co-op guest roots the copy at once and tells the host, whose snapshots show it on every other game. */
export function rootEnemy(enemy: Enemy, seconds: number, by: Player): boolean {
  if (!enemy.alive || !dealsDamage(by)) return false;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return false;
  if (!enemy.root(seconds)) return false;
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', root: seconds });
  return true;
}

/** Carry a foe before a player's charge along `way` for `seconds` (`Enemy.carry`), judged as hits are: only by its
 *  own game, which on a co-op guest carries the copy at once and tells the host, whose reports show it on every other
 *  game. */
export function carryEnemy(enemy: Enemy, by: Player, way: XZ, seconds: number, move?: Carry['move']): void {
  if (!enemy.alive || !dealsDamage(by)) return;
  if (yardBinds() && !yardHarmAt(enemy.pos.x, enemy.pos.z)) return;
  enemy.carry(by, way, seconds, move);
  if (!enemy.standIn) dealtSink?.(enemy, { amount: 0, crit: false, type: 'physical', carry: { seconds, way, move } });
}

/** Whether the training shades fight back (the ghost's card says so, on): their blows land, and their bosses'
 *  holds and stuns. A training attacker outside a live round (the tutorial's sparring shade) never lands. */
export const trainingFoesLive = (): boolean => G.run?.training === true && !G.run.trialEnd && (G.run.topts?.harm ?? true);

/** Damage a player (after armor / resistance / ward), dealt `by` a foe's attack. Only its own game's: a partner's is
 *  judged where its player sees the blow (net/role). */
export function hurtPlayer(
  p: Player, amount: number, type: DamageType = 'physical', from: Vec3 | null = null, by: Attacker | null = null,
): number {
  if (!p.active || !p.driven) return 0;
  // (thrown through the air: nothing lands on him till he's down, his landing hurt by what threw him once he is)
  if (p.flying) return 0;
  // (aloft on a leap of his own, what is aimed at the ground he left misses him: combat/aloft.ts)
  if (missesAloft(p, by?.attack)) return 0;
  // training shades are harmless unless the ghost's card says they fight back (on): a training attacker
  // outside a live round (the tutorial's sparring shade) never lands
  if ((G.run?.training || by?.foe?.training) && !trainingFoesLive()) {
    if (!G.run) sparSink?.(p, from, by?.foe ?? null);
    return 0;
  }
  const s = p.stats;
  const reduce = type === 'physical' ? s.armor : s.resist;
  // (held by a partner's vines, he takes more: `Player.snare`)
  // Only direct blows can break a chain. A pool ticking underfoot can't.
  const attack = by?.attack;
  const blow = attack === 'slam' || attack === 'crush' ? 'heavy'
    : attack === 'strike' || attack === 'bolt' ? 'light' : undefined;
  const r = p.takeDamage(amount * (1 - reduce / 100) * (1 + p.snaredShare), type, from, blow);
  if (r && r.taken > 0) by?.foe?.revealOnDamage();
  if (r && p.local) logSink?.({ dealt: false, by, type, armor: amount * reduce / 100, r });
  // (a blow that reached him builds a stack of his Frenzy whatever it dealt, blocked, warded or none: combat/frenzy.ts)
  if (r) struck(p, by?.attack);
  return r?.taken ?? 0;
}

/** A rival's hit on the local hero in a duel (game/duel.ts), as his own game works it out: his armour or resistance,
 *  then his block and ward (`Player.takeDamage`). Null: it didn't land (he's down, or guarded). */
export function hurtByRival(p: Player, amount: number, type: DamageType, from: Vec3 | null): HitResult | null {
  if (!p.active || !p.driven) return null;
  const s = p.stats;
  const reduce = type === 'physical' ? s.armor : s.resist;
  const r = p.takeDamage(amount * (1 - reduce / 100), type, from);
  if (r && p.local) logSink?.({ dealt: false, by: null, type, armor: amount * reduce / 100, r });
  return r;
}
