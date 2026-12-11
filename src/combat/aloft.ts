// A hero held aloft by a skill of his own (the ranger's Moonleap, combat/skills/moonleap.ts): what the shared systems ask
// of him while he floats, kept here so the player, the bow's shots and the hits on him needn't import the skill. Only he
// is slowed: the foes, the effects and his partners go on at their own pace.
import { G } from '../state';
import type { Player } from '../entities/player';
import type { SkillDef } from '../types';
import type { Vec3 } from '../engine/api/index.ts';
import type { EnemyAttack } from './damage';

/** What a leap gives him while he floats, until game time `until`. */
export interface Aloft {
  until: number;
  /** his casting and drawing sped by this (`Player.haste`): the slow world gives him time for more shots */
  haste: number;
  /** his own body's time slowed by this (his pose's step: the cloth, the hair, the legs' ease) */
  slow: number;
  /** the moon arrows he has left to loose this leap */
  arrows: number;
}

const held = new WeakMap<Player, Aloft>();

/** Him aloft till `until` (none: down). */
export function setAloft(player: Player, aloft: Aloft | null): void {
  if (aloft) held.set(player, aloft); else held.delete(player);
}

/** What holds him aloft now, or null. */
export function aloftOf(player: Player): Aloft | null {
  const a = held.get(player);
  return a && G.time <= a.until ? a : null;
}

/** His casting speed's factor aloft (1 on the ground). */
export const aloftHaste = (player: Player): number => aloftOf(player)?.haste ?? 1;
/** His own body's time's factor aloft (1 on the ground). */
export const aloftSlow = (player: Player): number => aloftOf(player)?.slow ?? 1;

/**
 * The foes' attacks that still reach a hero aloft: a bolt flies at him wherever he is (`Projectile`'s hostile hit
 * reads his circle, not his height). Every other (a strike, a slam, a splash, a pool, a ring on the floor) is aimed at
 * the ground he left, and misses him up there. A hit with no attacker named (a lab's blow) still lands.
 */
const REACHES_ALOFT: ReadonlySet<EnemyAttack> = new Set<EnemyAttack>(['bolt']);
export function missesAloft(player: Player, attack: EnemyAttack | undefined): boolean {
  return attack !== undefined && !REACHES_ALOFT.has(attack) && aloftOf(player) !== null;
}

/** A shot taken over by a skill aloft (a moon arrow in place of a bow's own): true when it was. Set by the skill. */
type ShotTaker = (player: Player, def: SkillDef, target: Vec3, power: number) => boolean;
let taker: ShotTaker | null = null;
export function takeShotsAloft(fn: ShotTaker): void { taker = fn; }
/** The bow's shot loosed aloft as the skill has it, or false to loose it as ever. */
export const shotAloft = (player: Player, def: SkillDef, target: Vec3, power: number): boolean =>
  !!taker && aloftOf(player) !== null && taker(player, def, target, power);
