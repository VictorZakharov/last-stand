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
import { laneGround, roundGround, showGround, sweepGround, wedgeGround, type Lane, type Shown } from '../fx/strikeGround';
import { sweepCut } from '../fx/cutSweep';
import { burstThrough, runLane, type Through } from '../fx/thrustLane';
import { warBurst } from '../fx/warriorLight';
import type { SkillDef } from '../types';
import { angleBetween } from '../util';
import { propTopAt, wallTopAt } from '../world/collision';
import { queryFoeRadius } from '../world/foeGrid';
import { groundHeight } from '../world/ground';
import { lineClear } from '../world/navigation';
import { carryEnemy, fellEnemy, hitEnemy, interruptEnemy } from './damage';
import { BRACE, paceOf, type Strike } from './heldStrikes';
import { outlineTargets } from './skills/targetOutline';

tunable('powerStrike', POWER.share);
tunable('powerLane', POWER.lane);
tunable('powerQuake', POWER.quake);
tunable('powerEach', POWER.each);
tunable('brace', BRACE);

const GOLD = 0xffc070;
/** how far to the side of him those a thrust runs through are shoved from (m) */
const VEERS = 1.5;
/** how high a thrust runs over the ground, and the shortest lane there is, a wall before him (m) */
const THRUST_HIGH = 1.15, LANE_LEAST = 1.5;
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

/** Whether his strike may become one now: it's on his bar and he has the Energy for it. */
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

/** Where an overhead let go now would come down, `reach` ahead of him (m). */
function landsAt(player: Player, way: Vec3): { at: Vec3; reach: number } {
  const reach = reachBefore(player.pos, way);
  return { at: new Vec3(player.pos.x + way.x * reach, 0, player.pos.z + way.z * reach), reach };
}

/** Everyone within `round` of `at` with nothing between (m). */
function foesRound(player: Player, at: Vec3, round: number): Enemy[] {
  const near: Enemy[] = [];
  queryFoeRadius(at.x, at.z, round, near);
  return near.filter((foe) => foe.alive && foe.struckBy(player)
    && Math.hypot(foe.pos.x - at.x, foe.pos.z - at.z) <= round + foe.radius
    && lineClear(at.x, at.z, foe.pos.x, foe.pos.z, 0, 0.85));
}

/** Everyone a blow round him takes in: `arc` in all (rad), out to `reach` from his middle (m), a foe's side counted. */
function foesAcross(player: Player, arc: number, reach: number, from = player.pos, facing = player.facing): Enemy[] {
  return foesRound(player, from, reach).filter((foe) => {
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z, side = Math.asin(Math.min(1, foe.radius / Math.max(0.01, Math.hypot(x, z))));
    return angleBetween(Math.atan2(x, z), facing) <= arc / 2 + side;
  });
}

/** The ground broken where an overhead comes down, and those round it thrown off their feet: they're returned. */
function breakGround(player: Player, def: SkillDef, way: Vec3, struck: ReadonlySet<Enemy>): Enemy[] {
  const { at, reach } = landsAt(player, way), size = reach < LANDS ? STOPPED_SIZE : 1;
  schedule(POWER.quake.after, () => showBroken(at, size, player.facing));
  blastCorpses(at, 3.4, 7, { lift: 1.1 });
  sfx.strike(size);
  const { round, share } = POWER.quake, { damage, knock } = powerBlow(player, 'overhead');
  const shaken = foesRound(player, at, round).filter((foe) => !struck.has(foe));
  for (const foe of shaken) {
    const dealt = hitEnemy(foe, damage * share, { by: player, skill: def, tags: def.tags, type: 'physical', knock: knock * 0.5,
      from: at, blow: { lift: 0.5 } });
    if (player.driven && dealt <= 0) continue;
    const x = foe.pos.x - at.x, z = foe.pos.z - at.z, far = Math.hypot(x, z) || 1;
    knockDown(player, foe, { x: x / far, z: z / far });
    if (dealt > 0) stopWindup(player, foe);
  }
  return shaken;
}

/** The lane a thrust let go now would run down: from him the way he faces, short of the first wall or pillar in it. */
function laneAhead(player: Player, facing = player.facing): Lane {
  const from = { x: player.pos.x, z: player.pos.z }, way = new Vec3(Math.sin(facing), 0, Math.cos(facing));
  const clear = (far: number): boolean => lineClear(from.x, from.z, from.x + way.x * far, from.z + way.z * far, 0, 0.85);
  let far = POWER.lane.far;
  while (far > LANE_LEAST && !clear(far)) far -= STEP;
  return { from, way, far, half: POWER.lane.half };
}

/** Everyone a thrust down `lane` runs through: what's shown before it's let go is what it strikes. */
function foesInLane(player: Player, { from, way, half }: Lane): Enemy[] {
  const { far } = POWER.lane, found: Enemy[] = [];
  queryFoeRadius(from.x, from.z, far, found);
  return found.filter((foe) => {
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z, along = x * way.x + z * way.z;
    if (!foe.alive || !foe.struckBy(player)) return false;
    if (along <= 0 || along > far + foe.radius || Math.abs(x * way.z - z * way.x) > half + foe.radius) return false;
    return lineClear(from.x, from.z, foe.pos.x, foe.pos.z, 0, 0.85);
  });
}

/** How far his weapon's strikes go: `reach` a cut across, `rises` an upswing, both from his middle (m), `arc` how far round
 *  that one is (rad), `foe` the one it's meant for, `from` where he'll stand and `facing` which way as it lands (none: as he is), and `promised` those
 *  marked as he let it go, whom it takes unless they got well away. */
export interface Reach { reach: number; rises: number; arc: number; foe?: Enemy; from?: Vec3; facing?: number; promised?: readonly Enemy[] }

/** How far past its reach one marked is still struck (m). */
const SLACK = 0.7;

/** Whom the weapon of a cut across or an upswing takes in, landed now. Settled as it lands: he goes on turning and stepping
 *  through it, and read afresh as the blade went round, one marked was missed and one never marked was hit. */
export function weaponTakes(player: Player, strike: Strike, goes: Reach): Enemy[] {
  const { reach, rises, arc, foe, from = player.pos, facing, promised = [] } = goes;
  const under = strike === 'under', far = under ? rises : reach;
  const met = new Set(foesAcross(player, under ? arc : POWER.each.across, far, from, facing));
  if (under && foe && foesRound(player, from, far).includes(foe)) met.add(foe);
  const near = promised.length ? foesRound(player, from, far + SLACK) : [];
  for (const marked of promised) if (near.includes(marked)) met.add(marked);
  return [...met];
}

/** Where his strike would land let go now, and all it would hit. */
function shownOf(player: Player, strike: Strike, goes: Reach): { shown: Shown; struck: Enemy[]; met: Enemy[] } {
  const { facing = player.facing, from: pos = player.pos } = goes, way = new Vec3(Math.sin(facing), 0, Math.cos(facing));
  const told = (ground: Shown['ground'], struck: Enemy[], met = struck) => ({ shown: { ground, targets: struck }, struck, met });
  if (strike === 'poke') {
    const lane = laneAhead(player, facing);
    return told(laneGround(lane), foesInLane(player, lane));
  }
  if (strike === 'overhead') {
    const { at } = landsAt(player, way);
    return told(roundGround(at, POWER.quake.round), foesRound(player, at, POWER.quake.round));
  }
  if (strike === 'under') {
    const met = weaponTakes(player, strike, goes);
    const all = [...new Set([...met, ...thrownWith(player, met)])];
    return told(wedgeGround(pos, facing, goes.arc, goes.rises + 0.4), all, met);
  }
  return told(sweepGround(pos, facing, strike === 'right' ? 1 : -1, POWER.each.across, goes.reach), weaponTakes(player, strike, goes));
}

/** everyone each hero's own Power Strike last showed it would hit */
const lastShown = new WeakMap<Player, readonly Enemy[]>();

/** While his own strike is held and gathering: where it will land on the ground, those it will hit outlined (whole once it's a
 *  Power Strike). Returns those the weapon itself will meet: they're promised, the list kept as
 *  they're shown till it lands. */
export function showPower(player: Player, strike: Strike, gathering: number, reach: (foe?: Enemy) => Reach): Enemy[] {
  if (gathering <= 0) return [];
  // (let go, it's a cast of its own till it lands: gone meanwhile, what's shown blinked)
  const onItsWay = (): boolean => {
    const cast = player.casting;
    return !!cast?.motion?.peak && cast.motion.strike === strike && !cast.fired;
  };
  const { shown, struck, met: promised } = shownOf(player, strike, reach());
  outlineTargets(struck, gathering < 1 ? 0.35 * gathering : 1);
  lastShown.set(player, struck);
  showGround(shown, gathering, () => {
    if (!onItsWay()) return null;
    const now = shownOf(player, strike, { ...reach(player.casting?.foe), promised });
    // (one come into it in its last frame was outlined and stood there: the blow takes those last shown)
    promised.splice(0, promised.length, ...now.met);
    outlineTargets(now.struck, 1);
    lastShown.set(player, now.struck);
    return now.shown;
  });
  return promised;
}

/** The foes of the line past the point, each run through: `struck` are those the blade itself met. */
function runThrough(player: Player, def: SkillDef, struck: ReadonlySet<Enemy>): Enemy[] {
  const { damage, knock } = powerBlow(player, 'poke'), lane = laneAhead(player), way = new Vec3(lane.way.x, 0, lane.way.z);
  const from = player.pos.clone(), through: Enemy[] = [], shown: Through[] = [];
  for (const foe of foesInLane(player, lane)) {
    const along = (foe.pos.x - from.x) * way.x + (foe.pos.z - from.z) * way.z, chest = foe.worldY + foe.height * 0.6;
    const { radius } = foe, near = new Vec3(foe.pos.x - way.x * radius, chest, foe.pos.z - way.z * radius);
    const beyond = new Vec3(foe.pos.x + way.x * radius, chest, foe.pos.z + way.z * radius), on = foe.model.joints?.chest ?? foe.obj;
    const met = struck.has(foe);
    shown.push({ along: Math.min(along, lane.far), burst: () => {
      if (!met) strikeMark({ form: 'cut', at: near, way, colour: GOLD, on, chips: 0x8f887a, size: 1.1 });
      burstThrough(beyond, way, Math.min(1.6, foe.height / 1.8));
    } });
    if (met) continue;
    through.push(foe);
    // (one off to each side by turns, the nearest hard enough to clear the one the blade met: straight on, they fell in a heap)
    const veer = (through.length % 2 ? 1 : -1) * VEERS, off = { x: from.x + way.z * veer, z: from.z - way.x * veer };
    const dealt = hitEnemy(foe, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock: knock * 0.9,
      from: off, stab: true, stabbed: POWER.each.back, blow: { dir: { x: way.x, z: way.z }, lift: 0.15 } });
    if (player.driven && dealt <= 0) continue;
    knockDown(player, foe, way);
    if (dealt > 0) stopWindup(player, foe);
  }
  runLane(lane, THRUST_HIGH, shown);
  return through;
}

/** how far aside a cut across carries those it passed (a share: the rest is away from him) */
const CARRIES = 0.8;

/** The foes on the side a cut across came from, which the blade was past by the time it bit: each cut as it went by. (Left to
 *  the weapon's own contacts, the first of three in a row stood there untouched as the other two went down.) */
function cutOnTheWay(player: Player, def: SkillDef, way: Vec3, strike: 'right' | 'left', struck: ReadonlySet<Enemy>): Enemy[] {
  const { damage, knock } = powerBlow(player, strike), from = player.pos, passed: Enemy[] = [];
  // (his left is (z, -x) of the way he faces)
  const side = strike === 'right' ? -1 : 1, goes = { x: -side * way.z, z: side * way.x };
  const reach = def.range ?? 0, on = Math.sqrt(1 - CARRIES ** 2);
  const push = { x: goes.x * CARRIES + way.x * on, z: goes.z * CARRIES + way.z * on };
  sweepCut({ from: from.clone(), facing: player.facing, side: strike === 'right' ? 1 : -1, across: POWER.each.across, reach,
    pace: paceOf(player.gear.weapon), eyes: !!player.eyes });
  for (const foe of foesAcross(player, POWER.each.across, reach)) {
    if (struck.has(foe)) continue;
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z;
    if (side * (x * way.z - z * way.x) <= 0) continue;
    passed.push(foe);
    const dealt = hitEnemy(foe, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock, from, push,
      blow: { dir: goes, lift: 0.25 } });
    if (player.driven && dealt <= 0) continue;
    throwAside(player, foe, goes);
    if (dealt > 0) stopWindup(player, foe);
    const at = new Vec3(foe.pos.x - way.x * foe.radius, foe.worldY + foe.height * 0.62, foe.pos.z - way.z * foe.radius);
    strikeMark({ form: 'cut', at, way: new Vec3(goes.x, -0.35, goes.z), colour: GOLD, on: foe.model.joints?.chest ?? foe.obj, chips: 0x8f887a, size: 1.1 });
  }
  return passed;
}

const canDisrupt = (foe: Enemy): boolean => !foe.boss && !foe.hero && !foe.guard && !foe.standIn && !foe.def.dummy;

/** A Power Strike can rock a heavy foe without breaking its poise. Stop the pending blow
 *  without adding a stun or cutting short the recovery of a blow already dealt. */
export function stopWindup(player: Player, foe: Enemy): void {
  if (canDisrupt(foe) && !foe.dazed && foe.windingUp) interruptEnemy(foe, player);
}

/** A foe no bigger than he can throw is knocked flat, the way the blow goes: whether it went down. */
export const knockDown = (player: Player, foe: Enemy, way: { x: number; z: number }): boolean =>
  !foe.hero && (foe.def.heft ?? 1) <= (player.cls.knocksUpTo ?? Infinity) && fellEnemy(foe, way, player);

/** Whether he can throw `foe` into the air. */
export const isLight = (player: Player, foe: Enemy): boolean => canDisrupt(foe)
  && (foe.def.heft ?? 1) <= (player.cls.knocksUpTo ?? Infinity);

/** A foe met by a cut across: thrown along the way the weapon goes if he can throw it, else knocked flat: whether it left its
 *  feet. `move` is how it goes: out from where he landed, a Pounce's, `after` s, bent back by it meanwhile. */
export function throwAside(player: Player, foe: Enemy, way: { x: number; z: number }, move: 'sweep' | 'blast' = 'sweep',
  after = 0.01): boolean {
  if (!isLight(player, foe) || !foe.falls || foe.frozen > 0 || foe.tossed || foe.carried) return knockDown(player, foe, way);
  carryEnemy(foe, player, way, after, move);
  return !!foe.carried;
}

/** The small foes pressed to those an upswing meets, thrown up with them. */
const thrownWith = (player: Player, met: readonly Enemy[]): Enemy[] =>
  met.flatMap((foe) => foesRound(player, foe.pos, POWER.each.throws).filter((near) => isLight(player, near)));

/** (those pressed to them go up as it lands: asked again as it came to each, one that had walked up since went too, unmarked) */
const NOBODY: ReadonlySet<Enemy> = new Set();
/** The small foes an upswing met thrown off the ground, and those pressed to all it takes (`due`), who take a share of its
 *  blow: they're returned. (By those met so far alone, one beside the last of them was marked and stood there.) */
function throwUp(player: Player, def: SkillDef, way: Vec3, struck: ReadonlySet<Enemy>, due: ReadonlySet<Enemy>): Enemy[] {
  const thrown = new Set<Enemy>();
  const shown = lastShown.get(player);
  for (const foe of [...thrownWith(player, [...due]).filter((near) => !shown || shown.includes(near)), ...struck]) {
    // (one still to be met has its own blow coming, and one in the air has had it)
    if (!foe.alive || !isLight(player, foe) || thrown.has(foe) || foe.tossed || foe.carried || (due.has(foe) && !struck.has(foe))) continue;
    thrown.add(foe);
    if (!struck.has(foe)) hitEnemy(foe, powerBlow(player, 'under').damage * POWER.quake.share, { by: player, skill: def, tags: def.tags,
      type: 'physical', from: player.pos, blow: { dir: { x: way.x, z: way.z }, lift: 1.1 } });
    if (foe.alive) carryEnemy(foe, player, { x: way.x, z: way.z }, 0.01, 'lift');
  }
  return [...thrown].filter((foe) => !struck.has(foe));
}

/** how far ahead an upswing's burst leaves the ground (m), and how big it is */
const BURSTS_AT = 1.6, BURST_SIZE = 1.7;
/** The ground thrown up with them as an upswing comes through it: in the air with nothing under them, they rose by themselves. */
function showRise(player: Player, way: Vec3): void {
  const at = new Vec3(player.pos.x + way.x * BURSTS_AT, 0, player.pos.z + way.z * BURSTS_AT);
  warBurst('quake', at, 0xff9a34, BURST_SIZE, player.facing);
  groundFlash(at, { color: GOLD, intensity: player.eyes ? 0.5 : 1, radius: 1.9, life: 0.3 });
  debris(at, { count: 16, speed: 7 });
  smokePuff(at, { count: 7, color: 0x2a241c, size: 0.8, sizeEnd: 2.2, speed: 3 });
}

/** What a Power Strike does besides its weapon's own blow, told the foes that met: as it lands (`first`), and again for
 *  those the weapon comes to after. Returns the foes it struck itself. */
export function landPower(player: Player, def: SkillDef, strike: Strike, struck: ReadonlySet<Enemy>, first: boolean,
  due: ReadonlySet<Enemy> = struck): Enemy[] {
  const way = new Vec3(Math.sin(player.facing), 0, Math.cos(player.facing));
  let through: Enemy[] = strike === 'under' ? throwUp(player, def, way, struck, first ? due : NOBODY) : [];
  if (!first) return through;
  if (strike === 'under') showRise(player, way);
  if (strike === 'overhead') through = breakGround(player, def, way, struck);
  else {
    if (strike === 'poke') through = runThrough(player, def, struck);
    else if (strike !== 'under') through = cutOnTheWay(player, def, way, strike, struck);
    sfx.strike(0.4);
  }
  const lit = { x: player.pos.x + way.x * 1.3, y: player.obj.position.y + 2.3, z: player.pos.z + way.z * 1.3 };
  flashFree({ pos: lit, color: GOLD, intensity: player.eyes ? 3 : 14, distance: 8, life: 0.35 });
  if (player.local) addShake(strike === 'overhead' ? 0.75 : 0.45);
  return through;
}
