// What a Power Strike does over a held strike's own blow (data/powerStrike.ts), each way it can come: the overhead
// breaks the ground, a cut across takes in all it crosses, a thrust runs on through the line, an upswing throws.
// The strike itself is Rending Cleave's (skills/cleave.ts), its pose and its trail too.
import { Vec3 } from '../engine/api/index.ts';
import { POWER, POWER_STRIKE } from '../data/powerStrike';
import { SKILL_KEYS } from '../loot/loadoutFit';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { schedule } from '../core/timers';
import { tunable } from '../core/tuning';
import { blastCorpses } from '../entities/corpse';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import { crackDecal, groundFlash } from '../fx/effects';
import { flashFree } from '../fx/lights';
import { scorchMark } from '../fx/marks';
import { debris, smokePuff } from '../fx/particles';
import { groundStruck, strikeMark } from '../fx/strikeMark';
import { warBurst } from '../fx/warriorLight';
import type { SkillDef } from '../types';
import { propTopAt, wallTopAt } from '../world/collision';
import { queryFoeRadius } from '../world/foeGrid';
import { groundHeight } from '../world/ground';
import { lineClear } from '../world/navigation';
import { carryEnemy, fellEnemy, hitEnemy } from './damage';
import { BRACE, type Strike } from './heldStrikes';

tunable('powerStrike', POWER.share);
tunable('powerLane', POWER.lane);
tunable('powerQuake', POWER.quake);
tunable('powerEach', POWER.each);
tunable('brace', BRACE);

const GOLD = 0xffc070;
/** how far to the side of him those a thrust runs through are shoved from (m) */
const VEERS = 1.5;
/** where an overhead lands ahead of him over open ground, and the step its way is read in (m) */
const LANDS = 2.2, STEP = 0.1;
/** a prop or the wall standing this much over the floor stops it (m), its mark on the ground then this much the size */
const STANDS = 0.25, STOPPED_SIZE = 0.35;

/** The skill where he has it on his bar (none: a held strike never becomes one). */
export function powerSkill(player: Player): SkillDef | undefined {
  for (const key of SKILL_KEYS) {
    const def = player.skillAt(key)?.def;
    if (def?.impl === POWER_STRIKE) return def;
  }
  return undefined;
}

/** Whether his strike may become one now: it's on his bar, he has the Energy for it and it has recharged. */
export function powerReady(player: Player): boolean {
  const def = powerSkill(player);
  if (!def || (!player.noCooldowns && player.cooldownLeft(def.impl) > 0)) return false;
  return player.sandbox || player.freeEnergy || player.energy >= player.costOf(def);
}

/** Paid for as it lands: one called back or dropped costs nothing. */
export function payPower(player: Player): void {
  const def = powerSkill(player);
  if (!def || player.sandbox) return;
  if (!player.freeEnergy) player.energy = Math.max(0, player.energy - player.costOf(def));
  if (!player.noCooldowns) player.cooldowns.set(def.impl, player.cooldownOf(def));
}

/** What one deals each foe it meets, and how hard it shoves: a partner's too, whose bar isn't known here. */
export function powerBlow(player: Player, strike: Strike): { damage: number; knock: number } {
  const def = player.known.get(POWER_STRIKE)?.def;
  return { damage: (def?.damage ?? 0) * POWER.share[strike], knock: def?.knock ?? 0 };
}

/** How far ahead an overhead lands (m): short of the first prop or stretch of wall in its way. */
function reachBefore(from: Vec3, way: Vec3): number {
  for (let far = STEP; far <= LANDS; far += STEP) {
    const x = from.x + way.x * far, z = from.z + way.z * far;
    if (Math.max(propTopAt(x, z), wallTopAt(x, z)) > groundHeight(x, z) + STANDS) return Math.max(STEP, far - STEP);
  }
  return LANDS;
}

/** The ground seen to break at `at`. */
function showBroken(at: Vec3, size: number, heading: number): void {
  warBurst('quake', at, 0xff9a34, 3.25 * size, heading);
  groundFlash(at, { color: GOLD, intensity: 1.2, radius: 2.4 * size, life: 0.35 });
  crackDecal(at, { size: 3.6 * size, color: 0xffa050, intensity: 1.8, life: 3 });
  scorchMark(at, { size: 5.2 * size, life: 7 });
  groundStruck(at.x, at.z, 1.6 * size);
  debris(at, { count: 30, speed: 8 });
  smokePuff(at, { count: 12, color: 0x2a241c, size: 1.2, sizeEnd: 3.4, speed: 3 });
}

/** The ground broken where an overhead comes down, and those round it thrown off their feet: they're returned. */
function breakGround(player: Player, def: SkillDef, way: Vec3, struck: ReadonlySet<Enemy>): Enemy[] {
  const reach = reachBefore(player.pos, way), size = reach < LANDS ? STOPPED_SIZE : 1;
  const at = new Vec3(player.pos.x + way.x * reach, 0, player.pos.z + way.z * reach);
  schedule(POWER.quake.after, () => showBroken(at, size, player.facing));
  blastCorpses(at, 3.4, 7, { lift: 1.1 });
  sfx.strike(size);
  const { round, share } = POWER.quake, { damage, knock } = powerBlow(player, 'overhead');
  const near: Enemy[] = [];
  queryFoeRadius(at.x, at.z, round, near);
  const shaken = near.filter((foe) => foe.alive && !struck.has(foe) && lineClear(at.x, at.z, foe.pos.x, foe.pos.z, 0, 0.85));
  for (const foe of shaken) {
    const dealt = hitEnemy(foe, damage * share, { by: player, skill: def, tags: def.tags, type: 'physical', knock: knock * 0.5,
      from: at, blow: { lift: 0.5 } });
    if (player.driven && dealt <= 0) continue;
    const x = foe.pos.x - at.x, z = foe.pos.z - at.z, far = Math.hypot(x, z) || 1;
    knockDown(player, foe, { x: x / far, z: z / far });
  }
  return shaken;
}

/** The foes of the line past the point, each run through: `struck` are those the blade itself met. */
function runThrough(player: Player, def: SkillDef, way: Vec3, struck: ReadonlySet<Enemy>): Enemy[] {
  const { damage, knock } = powerBlow(player, 'poke');
  const { far, half } = POWER.lane, from = player.pos, found: Enemy[] = [], through: Enemy[] = [];
  queryFoeRadius(from.x, from.z, far, found);
  for (const foe of found) {
    if (!foe.alive || struck.has(foe)) continue;
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z, along = x * way.x + z * way.z;
    if (along <= 0 || along > far + foe.radius || Math.abs(x * way.z - z * way.x) > half + foe.radius) continue;
    if (!lineClear(from.x, from.z, foe.pos.x, foe.pos.z, 0, 0.85)) continue;
    through.push(foe);
    // (one off to each side by turns, the nearest hard enough to clear the one the blade met: straight on, they fell in a heap)
    const veer = (through.length % 2 ? 1 : -1) * VEERS, off = { x: from.x + way.z * veer, z: from.z - way.x * veer };
    const dealt = hitEnemy(foe, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock: knock * 0.9,
      from: off, stab: true, stabbed: POWER.each.back, blow: { dir: { x: way.x, z: way.z }, lift: 0.15 } });
    if (player.driven && dealt <= 0) continue;
    knockDown(player, foe, way);
    const at = new Vec3(foe.pos.x - way.x * foe.radius, foe.worldY + foe.height * 0.6, foe.pos.z - way.z * foe.radius);
    strikeMark({ form: 'cut', at, way, colour: GOLD, on: foe.model.joints?.chest ?? foe.obj, chips: 0x8f887a, size: 1.1 });
  }
  const end = new Vec3(from.x + way.x * 1.9, 0, from.z + way.z * 1.9);
  // (down the line alone: as wide as a rush's, its streaks fanned out to the sides and said nothing of the way it went)
  warBurst('claw', end, 0xffefab, far - 1.9, player.facing, player.obj.position.y + 1.15, undefined, POWER.lane.across);
  return through;
}

/** The foes on the side a cut across came from, which the blade was past by the time it bit: each cut as it went by. (Left to
 *  the weapon's own contacts, the first of three in a row stood there untouched as the other two went down.) */
function cutOnTheWay(player: Player, def: SkillDef, way: Vec3, strike: 'right' | 'left', struck: ReadonlySet<Enemy>): Enemy[] {
  const { damage, knock } = powerBlow(player, strike), from = player.pos, near: Enemy[] = [], passed: Enemy[] = [];
  // (his left is (z, -x) of the way he faces)
  const side = strike === 'right' ? -1 : 1, goes = { x: -side * way.z, z: side * way.x };
  const reach = def.range ?? 0;
  queryFoeRadius(from.x, from.z, reach, near);
  for (const foe of near) {
    if (!foe.alive || struck.has(foe)) continue;
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z, ahead = x * way.x + z * way.z, aside = side * (x * way.z - z * way.x);
    if (aside <= 0 || ahead <= -foe.radius || Math.hypot(x, z) > reach + foe.radius) continue;
    if (!lineClear(from.x, from.z, foe.pos.x, foe.pos.z, 0, 0.85)) continue;
    passed.push(foe);
    const dealt = hitEnemy(foe, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock, from,
      blow: { dir: goes, lift: 0.25 } });
    if (player.driven && dealt <= 0) continue;
    knockDown(player, foe, goes);
    const at = new Vec3(foe.pos.x - way.x * foe.radius, foe.worldY + foe.height * 0.62, foe.pos.z - way.z * foe.radius);
    strikeMark({ form: 'cut', at, way: new Vec3(goes.x, -0.35, goes.z), colour: GOLD, on: foe.model.joints?.chest ?? foe.obj, chips: 0x8f887a, size: 1.1 });
  }
  return passed;
}

/** A foe no bigger than he can throw is knocked flat, the way the blow goes: whether it went down. */
export const knockDown = (player: Player, foe: Enemy, way: { x: number; z: number }): boolean =>
  !foe.hero && (foe.def.heft ?? 1) <= (player.cls.knocksUpTo ?? Infinity) && fellEnemy(foe, way, player);

/** The small foes an upswing met thrown off the ground, and those pressed to them, who take a share of its blow: they're
 *  returned. */
function throwUp(player: Player, def: SkillDef, way: Vec3, struck: ReadonlySet<Enemy>): Enemy[] {
  const thrown = new Set<Enemy>(), near: Enemy[] = [];
  for (const met of struck) {
    queryFoeRadius(met.pos.x, met.pos.z, POWER.each.throws, near);
    near.push(met);
  }
  for (const foe of near) {
    const light = !foe.boss && !foe.hero && !foe.guard && !foe.standIn && !foe.def.dummy
      && (foe.def.heft ?? 1) <= (player.cls.knocksUpTo ?? Infinity);
    if (!foe.alive || !light || thrown.has(foe)) continue;
    thrown.add(foe);
    if (!struck.has(foe)) hitEnemy(foe, powerBlow(player, 'under').damage * POWER.quake.share, { by: player, skill: def, tags: def.tags,
      type: 'physical', from: player.pos, blow: { dir: { x: way.x, z: way.z }, lift: 1.1 } });
    if (foe.alive) carryEnemy(foe, player, { x: way.x, z: way.z }, 0.01, 'lift');
  }
  return [...thrown].filter((foe) => !struck.has(foe));
}

/** What a Power Strike does besides its weapon's own blow, told the foes that met: as it lands (`first`), and again for
 *  those the weapon comes to after. Returns the foes it struck itself. */
export function landPower(player: Player, def: SkillDef, strike: Strike, struck: ReadonlySet<Enemy>, first: boolean): Enemy[] {
  const way = new Vec3(Math.sin(player.facing), 0, Math.cos(player.facing));
  let through: Enemy[] = strike === 'under' ? throwUp(player, def, way, struck) : [];
  if (!first) return through;
  if (strike === 'overhead') through = breakGround(player, def, way, struck);
  else {
    if (strike === 'poke') through = runThrough(player, def, way, struck);
    else if (strike !== 'under') through = cutOnTheWay(player, def, way, strike, struck);
    sfx.strike(0.4);
  }
  const lit = { x: player.pos.x + way.x * 1.3, y: player.obj.position.y + 2.3, z: player.pos.z + way.z * 1.3 };
  flashFree({ pos: lit, color: GOLD, intensity: player.eyes ? 3 : 14, distance: 8, life: 0.35 });
  if (player.local) addShake(strike === 'overhead' ? 0.75 : 0.45);
  return through;
}
