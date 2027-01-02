// Rending Cleave: cut, return, then drive down the same line or turn through a new pack.
import { warBurst } from '../../fx/warriorLight';
import { openedBy, takeOpenBack } from '../seized';
import { Vec3, type ColorRepresentation } from '../../engine/api/index.ts';
import { G } from '../../state';
import { SwordStroke, swordPreparation } from '../swordStroke';
import { CLEAVE, CLEAVE_STAGGER, OPENED, POISE, PVP } from '../../data/balance';
import { BRAKE, stepVelocity } from '../../entities/movement';
import { chooseMove, chainLink, cutKind, swordChain, cleaveBeat, finishOf, maceContact, stride, strideSpeed, sweepTime, PAIR_PREVIEW, type CleaveBeat, type CleaveMove, type CleavePivot, type Stride, type Style } from '../cleaveMotion';
import { yardBinds, yardDashLen } from '../../game/yardBounds';
import { dazeEnemy, hitEnemy, throwOffBalance } from '../damage';
import { particles, col } from '../../fx/particles';
import { flashFree } from '../../fx/lights';
import { cutLine } from '../../fx/cutLine';
import { groundStruck, strikeMark } from '../../fx/strikeMark';
import { sweptBy } from '../../fx/swingTrail';
import { openWound, woundedPart } from '../../fx/wound';
import { lineClear } from '../../world/navigation';
import { addEffect } from '../../fx/effects';
import { addShake, cameraYaw, fightsNow, seenFromArms, viewMode, viewPitch } from '../../core/renderer';
import { onGround } from '../../core/screenWays';
import { sfx, type Heft } from '../../core/audio';
import { angleBetween, clamp, lerp, rand, smooth, turnBetween } from '../../util';
import { blowMeets } from '../blowReach';
import type { InstantSkill, Needs } from './types';
import { hurtProp, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { hurtsProps } from '../../net/role';
import type { Player } from '../../entities/player';
import type { Blade, SkillDef, XZ } from '../../types';
import type { Enemy } from '../../entities/enemy';
import { Poise, type Impact } from '../../entities/impact';
import { stumbleOf, stumbleStun } from '../../entities/stumble';
import { swingOn, swingWay, type Blow } from '../fling';
import { queryFoeRadius } from '../../world/foeGrid';
import { contactScale } from '../cleaveSlice';
import { BladePass, type Contact } from '../bladeContact';
import { edgeTouch } from '../edgeTouch';
import { SwingPath } from '../swingPath';
import { headSeen } from '../../entities/models/chainEyes';
import { CUT } from '../chainLinks';
import { POWER } from '../../data/powerStrike';
import { knockDown, landPower, stopWindup, throwAside, payPower, powerBlow, powerReady, showPower, weaponTakes, type Reach } from '../powerStrike';
import { BRACE, deep, draggedTo, trailed, looksHigh, lowStrike, pairStrikes, paceOf, settling, type Brace, STRIKES, heldPower, pullBy, pulledTo, steppedTo, type Strike } from '../heldStrikes';
import { powerSweep, sweepsRound } from '../powerSweep';
import { CATCHES, CAUGHT, CROWNED, biteOf, bitten, checkedBeat, dragOf, heldFor } from '../bite';
import { input } from '../../core/input';

const COMBAT_VIEW = !import.meta.env?.FIGHT_SERVER;

type Def = Needs<'damage' | 'range' | 'arc' | 'combo'>;
const { OPEN, RETURN, DRIVE, WHEEL } = CLEAVE;
const surface = (e: Enemy) => ({ x: e.pos.x, y: e.worldY, z: e.pos.z, r: e.radius, height: e.height });

/** How heavy what the hero swings is, for its sound: a blade in each hand, a one-hander, a great weapon. */
export const heftOf = (player: Player): Heft => (player.weaponStyle === 'twoHanded' ? 2 : player.weaponStyle === 'dual' ? 0 : 1);

/** The target vector belongs to just this cast, including one buffered during recovery. */
interface Swing {
  foe?: Enemy; steered?: boolean; landed: boolean; side: number; track?: Stride; next?: number; blocked?: number;
  contact?: number; close?: number; aside?: number; seen?: number;
  impact?: Impact;
  releasing?: boolean;
  response?: CleaveBeat['response'];
  stroke?: SwordStroke;
  preparation?: number;
  /** Bearing chosen as the single Sword leaves the windup. */
  line?: number;
  path?: SwingPath;
  crossing?: SwingPath;
  /** Clearance on the previous tick of a paired side cut, in metres. */
  edgeGap?: number;
  pairTarget?: Vec3;
  confirmed?: boolean;
  /** how much of its lunge there is room for, as it landed */
  room?: number;
  /** its sound has been started */
  heard?: boolean;
  /** the chain's strike has been judged */
  struck?: Set<Enemy>;
  /** a Power Strike's, across or from underneath: those it takes, settled as it lands */
  due?: Set<Enemy>;
  /** ...and those marked as he let it go, who are among them unless they got well away */
  promised?: readonly Enemy[];
  pass?: BladePass;
  /** A fight worker has body circles and a cut clock, but no posed blade. */
  reached?: Enemy[];
  pending?: Contact[];
  planted?: boolean;
  landedAt?: number;
  refit?: boolean;
  sweep?: { step: Step; start: number; phase: number };
}
const swings = new WeakMap<object, Swing>();
/** The beat a hero's cut is posed at now, held back by a body it met (read by the lab). */
export const posedBeat = (player: Player): number | undefined => player.casting ? swings.get(player.casting.target)?.seen : undefined;
// A paid finisher ends the damage combo. Its other arm can still
// open the next phrase, even though player.combo has already cleared.
const freeHand = new WeakMap<Player, { side: number; until: number }>();
const swords = (p: Player) => !p.eyes && p.gear.weapon === 'Sword' && p.gear.offWeapon === 'Sword';
const passSide = (p: Player, step: Step) => step.carry && swords(p) ? -step.side : step.side;
const balance = new WeakMap<Enemy, Poise>();
// A miss also goes through the 0.3 s return to guard in warrior.ts.
// A held retry during that blend still needs the travelling entry.
const swordRecovery = new WeakMap<Player, number>();

/** Apply pressure only on the player's own confirmed contact. Daze
 *  withdraws the telegraph and reports the break through co-op. */
export function stagger(e: Enemy, player: Player, finish: boolean, force: number): number {
  if (e.boss || e.hero || e.guard || e.standIn || e.def.dummy || e.dazed || e.frozen ||
      e.tossed || e.carried) return 0;
  const big = (e.def.heft ?? 1) > (player.cls.knocksUpTo ?? Infinity);
  let poise = balance.get(e);
  if (!poise) balance.set(e, poise = new Poise());
  const tune = CLEAVE_STAGGER;
  const rear = !e.inFront(player.pos.x, player.pos.z, Math.PI / 2);
  const pressure = poise.take(G.time, force * (finish ? POISE.finish : 1) * (rear ? POISE.rear : 1),
    big ? POISE.heavy : POISE.light, big ? tune.heavyRecovery : tune.lightRecovery);
  if (pressure === 1) dazeEnemy(e, big ? tune.heavy : finish ? tune.finish : tune.light, player);
  return pressure;
}
/** a strike let go in a charge starts down this long before the charge stops (s) */
const RUSH_LEAD = 0.16;
/** when each foe was last knocked round (game time) */
const opened = new WeakMap<Enemy, number>();
/** A strong side cut knocks the foe round the way the blade went, its back to him, and stuns it: for longer with a slower
 *  weapon (a Maul threw it a step and a half off, and it was round again before he could reach its back). */
function open(e: Enemy, player: Player, side: number): boolean {
  if (e.boss || e.hero || e.guard || e.standIn || e.def.dummy || e.frozen || e.tossed || e.carried) return false;
  if (G.time - (opened.get(e) ?? -Infinity) < OPENED.again) return false;
  opened.set(e, G.time);
  const big = (e.def.heft ?? 1) > (player.cls.knocksUpTo ?? Infinity);
  dazeEnemy(e, OPENED.stun * paceOf(player.gear.weapon), player, -side * OPENED.turn * (big ? OPENED.heavy : 1));
  return true;
}
/** A Maul throws what it meets off its balance, the way the blow goes and by the strength of it (from the owner: "small
 *  enemies ... will walk few steps in that direction to regain balance, and be stunned, depending on strike strength"): a
 *  small foe turns to walk it off, stunned until it stands, a big one is moved on its feet and stunned by its poise alone. */
function topple(e: Enemy, player: Player, way: XZ, strength: number, finish: boolean, force: number): number {
  if (e.boss || e.hero || e.guard || e.standIn || e.def.dummy || e.frozen || e.tossed || e.carried) return 0;
  const heft = e.def.heft ?? 1, metres = stumbleOf(heft, e.radius, strength);
  if (heft > (player.cls.knocksUpTo ?? Infinity)) {
    throwOffBalance(e, way, metres, 0, player);
    return stagger(e, player, finish, force);
  }
  const round = turnBetween(e.facing, Math.atan2(way.x, way.z));
  // (thrown straight back it goes backwards, its face to him)
  const turn = Math.abs(round) > TOPPLES.backwards ? 0 : round * lerp(TOPPLES.turns, 1, strength);
  throwOffBalance(e, way, metres, stumbleStun(metres, strength), player, turn);
  return 1;
}
/** past `backwards` (rad) off the way it faces a foe goes off its balance backwards; a tap turns it `turns` of the way round */
const TOPPLES = { backwards: 2.6, turns: 0.45 };
const nearby: Enemy[] = [];
/** how much of a cut across drives a foe sideways, the rest away from him */
const ASIDE = 0.72;
/** ...and of a Power Strike across, which throws it along with the blade */
const THROWN_ASIDE = 0.92;
/** ...and a strong one that knocks him round: back, off the point's line by little, or the poke after it passes him */
const OPENED_ASIDE = 0.15;
const STEP_CONE = 0.55;
// A turn can start during the previous release and finish in the next
// windup. Carry angular velocity across that boundary, even on a reversal.
const TURN_RATE = 11.2, TURN_ACCEL = 118, PUSH_ANGLE = 0.6;
interface Step extends CleavePivot {
  sweepAt?: number;
  tight?: boolean;
  foe: Enemy;
  start: number;
  arc: number;
  radius: number;
}
const turns = new WeakMap<Player, { at: number; speed: number; step?: Step }>();

function turnTime(angle: number): number {
  const ramp = TURN_RATE / TURN_ACCEL;
  return angle < TURN_RATE * ramp ? 2 * Math.sqrt(angle / TURN_ACCEL) : angle / TURN_RATE + ramp;
}

function turnState(p: Player) {
  let state = turns.get(p);
  if (!state) {
    state = { at: -Infinity, speed: 0 };
    turns.set(p, state);
  }
  if (G.time - state.at > G.dt + 0.001) {
    state.speed = 0;
    state.step = undefined;
  }
  return state;
}

function rotateInto(p: Player, remaining: number, dt: number): void {
  if (dt <= 0) return;
  const state = turnState(p);
  if (state.at === G.time) return;
  state.at = G.time;
  // Brake over the distance still available. A last-frame pointer
  // reversal can change the next cut, never spin this one instantaneously.
  const steps = Math.ceil(dt * 120), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const change = TURN_ACCEL * h;
    const safe = Math.sqrt(2 * TURN_ACCEL * Math.abs(remaining) + change * change / 4) - change / 2;
    const target = Math.sign(remaining) * Math.min(TURN_RATE, safe, Math.abs(remaining) * 36);
    state.speed += clamp(target - state.speed, -change, change);
    const step = state.speed * h;
    p.facing += step;
    remaining -= step;
  }
}
const pushAngle = (p: Player) => p.weaponStyle === 'dual' ? 0.82 : PUSH_ANGLE;
const downward = (_p: Player, form?: number) => form === DRIVE;
const bearing = (p: Player, to: { x: number; z: number }) => Math.atan2(to.x - p.pos.x, to.z - p.pos.z);
/** the middle of where `foes` stand */
function middleOf(foes: ReadonlySet<Enemy>): { x: number; z: number } {
  let x = 0, z = 0;
  for (const foe of foes) { x += foe.pos.x / foes.size; z += foe.pos.z / foes.size; }
  return { x, z };
}
const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** How much of the raise a two-hander needs as a chain follows a chain: his last cut ended with it wound over a shoulder.
 *  (Given the whole of it, he stood there with it raised for 0.7 s, which read as unsure.) */
const STILL_WOUND = 0.35;

/** Which way his eyes look over the ground: he turns to face the foe he strikes, and the view stays where it was. */
const lookingTo = (): number => cameraYaw() + Math.PI;

/** Give the enemy under the pointer priority over a closer body at the edge of the lane. */
function ahead(player: Player, angle: number, reach: number, steering = false): Enemy | undefined {
  const p = player.pos;
  let best = Infinity, target: Enemy | undefined;
  nearby.length = 0;
  queryFoeRadius(p.x, p.z, reach, nearby);
  for (const e of nearby) {
    if (!e.alive || e.ally || e.invulnerable || e.spawning || e.concealed) continue;
    const gap = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.radius;
    const off = angleBetween(angle, bearing(player, e.pos));
    const pointed = !steering && (player.aimFoe === e || Math.hypot(e.pos.x - player.aim.x, e.pos.z - player.aim.z) < e.radius);
    if (gap > reach || off > (pointed ? 0.95 : STEP_CONE)) continue;
    const score = gap + off * 6 - (pointed ? 10 : 0);
    if (score < best && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85)) { best = score; target = e; }
  }
  nearby.length = 0;
  return target;
}

/** Whom each hero's last cut was at, and which way he pointed as it began. */
const chainedOn = new WeakMap<Player, { foe: Enemy; aim: number; at: number }>();
/** how far he points aside before the next cut may go at another foe (radians), and how long after a cut began (s): past a
 *  chain's last too, so the next chain opens on the same foe */
const POINTS_ASIDE = 0.15, KEEPS_FOE = 1.6;

/** The foe a chain goes on at: the last cut's, while he points where he did. (Chosen afresh at every tap, a foe swaying
 *  into the pointer's line took each second cut, and the chain's third was a turn back to the first, never the overhead.) */
function stillOn(player: Player, aim: number, reach: number): Enemy | undefined {
  const last = chainedOn.get(player);
  if (!last || G.time - last.at > KEEPS_FOE || Math.abs(delta(aim, last.aim)) > POINTS_ASIDE) return undefined;
  const { foe } = last;
  if (!foe.alive || foe.ally || foe.invulnerable || foe.concealed || gapTo(player, foe) > reach) return undefined;
  if (angleBetween(aim, bearing(player, foe.pos)) > STEP_CONE) return undefined;
  return lineClear(player.pos.x, player.pos.z, foe.pos.x, foe.pos.z, 0, 0.85) ? foe : undefined;
}

/** how near the lone Sword's chain is cut, from his middle to the foe's edge, and how far off it still lands (m) */
const CHAIN_REACH = 0.95, CHAIN_LANDS = 1.5, POKE_LANDS = 1.8;
/** ...and to the middle of a foe no bigger than a man: his circle is wider than his body, a big foe leans out of its */
const CHAIN_MIDDLE = 1.3;
const chainReach = (foe: Enemy) => ((foe.def.heft ?? 1) > 1 ? CHAIN_REACH : CHAIN_MIDDLE - foe.radius);
/** Whether `motion` is a cut of the chain, whatever he holds: it steps in, lands on its strike and goes on after a miss. A
 *  pair's own cuts have their own way; its held strikes are the chain's (`pairStrikes`). */
const chains = (p: Player, motion?: CleaveMove) =>
  !!motion && !!p.gear.weapon && (swordChain(motion) || !!motion.strike || !!p.casting?.brace);
/** Whether a pair's own cut goes through `foe`: stepped in to and cut through, whatever its build.
 *  (Held off at its round, wider than it looks, the blades passed half a metre before a dummy's middle, and some missed.) */
const pairCuts = (p: Player, foe: Enemy, motion?: CleaveMove) =>
  p.weaponStyle === 'dual' && !p.eyes && !foe.boss && !chains(p, motion);
/** the head's bite with which a pair's landed blow deals its whole damage (`contactScale`: an axe's edge adds the rest) */
const WHOLE: Record<string, number> = { Mace: 0.025, Axe: 0.01 };
/** how much further off a great weapon's blow is struck from than the Sword's: its head, not its haft, is to meet the foe (m) */
const FURTHER: Record<string, number> = { Greatsword: 0.4, Greataxe: 0.36, Maul: 0.4, Axe: -0.08, Mace: -0.08 };
const furtherBy = (p: Player) => FURTHER[p.gear.weapon ?? ''] ?? 0;
/** How much further he keeps from a big foe's middle with a great weapon than its `bulk` puts him: its head goes in at the
 *  front of it. (From where a Sword cuts one, a Greataxe's came out of a Magma Brute's far side, and a pair stood buried in
 *  its arm.) */
const standsOff = (p: Player, foe: Enemy) => ((p.gear.twoHanded ? 1.2 : p.weaponStyle === 'dual' ? 0.55 : 0.4) * bulk(foe));
/** the least there is between his middle and a foe's as he cuts at it (m) */
const ELBOW_ROOM = 1;
/** ...and with a weapon in each hand: at 1.05 his front shin stood in a dummy's foot, and his back hid the blow */
const PAIR_ROOM = 1.2;
// The paired descent projects both heads past the fists. A narrow target
// needs the same room for the swing as a broad one or both heads land behind it.
const PAIR_DROP = 1.43;
/** how many times its own weight a one-handed poke lands with; how much further off it is driven from (m), and the pace he steps in with a strike let go (m/s): the foe before him
 *  may just have been knocked back */
const BEHIND_POKE = 3.5, POKE_FURTHER = 0.25, LUNGE = 4.4;
/** held ready for one, how much further off he backs than it is struck from (m), how fast (m/s), and for how long (s) */
const GIVES_GROUND = { by: 0.5, pace: 2.6, for: 0.8 };
/** the poke takes only what stands on its line (rad, the whole width) */
const POKE_ARC = 0.6, UNDER_ARC = 0.9;
const arcOf = (strike?: Strike) => (strike === 'poke' ? POKE_ARC : strike === 'under' ? UNDER_ARC : undefined);
/** Whether a held strike lands straight ahead of him, behind his own back over the shoulder. */
const landsAhead = (strike?: Strike): boolean => deep(strike) || strike === 'overhead';
/** the most he steps in as a held strike comes down (m) */
const STEPS_IN = 0.6;
/** How far his Power Strikes go, from where he'll have stepped in to and turned to face as it lands: he makes for the foe it's
 *  meant for once it's let go. (From where he stood, those an upswing would hit went unmarked till he had let it go, and a
 *  thrust shown down one line ran down another 32 degrees off it.) */
function powerReach(p: Player, def: Def, foe?: Enemy): Reach {
  // (what's left of it: on its way he has done some)
  const c = p.casting, left = !c || c.brace ? 1 : clamp(1 - c.t / c.fireAt, 0, 1);
  const steps = foe ? left * clamp(gapTo(p, foe) - chainReach(foe) - furtherBy(p), 0, STEPS_IN) : 0;
  const way = foe ? bearing(p, foe.pos) : p.facing;
  return { reach: def.range, rises: CHAIN_LANDS + furtherBy(p), arc: UNDER_ARC, foe, facing: p.facing + left * delta(way, p.facing),
    from: p.pos.clone().addScaledVector(new Vec3(Math.sin(way), 0, Math.cos(way)), steps) };
}
/** How far off the foe a held strike is meant for may stand (m). An upswing goes no further than his step and his weapon: meant
 *  for one 3 m ahead, it went by the one at his side and hit nobody. */
const seeks = (p: Player, def: Def, strike: Strike): number =>
  (strike === 'under' ? CHAIN_LANDS + furtherBy(p) : def.range) + STEPS_IN;
/** Whom his Power Strike takes, landing now. */
function settle(p: Player, def: Def, strike: Strike, { foe, promised }: Swing): Set<Enemy> {
  const takes = weaponTakes(p, strike, { ...powerReach(p, def, foe), from: p.pos, facing: p.facing, promised });
  // (those last outlined and nobody else: he turns on for a frame after, and one just come into its arc was hit unmarked)
  return new Set(promised?.length ? takes.filter((e) => promised.includes(e)) : takes);
}
const gapTo = (p: Player, foe: Enemy) => Math.hypot(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z) - foe.radius;
/** how far off a foe's edge a thrust is struck from (m) */
const thrustsFrom = (p: Player, foe: Enemy) => Math.max(chainReach(foe) + furtherBy(p) + POKE_FURTHER,
  ELBOW_ROOM + bulk(foe) + standsOff(p, foe) + Math.max(0, furtherBy(p)) - foe.radius);
const pace = (p: Player) => p.travelSpeed * (p.chilledUntil > G.time ? PVP.chill : 1);

/** Lateral input relative to the cursor. Walking away keeps the original line and the escape. */
function crossStep(player: Player, aim: number): number {
  if (player.moveHeading === undefined || player.dash) return 0;
  const angle = delta(player.moveHeading, aim);
  return Math.abs(angle) < 2.25 ? Math.sin(angle) : 0;
}

/** On a near half turn either shoulder can lead. A sidestep picks which way
 *  around to go before the shortest path becomes unambiguous. */
function turnTo(p: Player, angle: number): number {
  const turn = delta(angle, p.facing);
  if (Math.abs(turn) < Math.PI - 0.15) return turn;
  const step = crossStep(p, p.facing);
  return Math.abs(step) > 0.6 && step * turn < 0 ? turn + Math.sign(step) * 2 * Math.PI : turn;
}

function styleOf(player: Player): Style {
  if (player.weaponStyle === 'dual' || player.weaponStyle === 'shield') return player.weaponStyle;
  switch (player.gear.weapon) {
    case 'Maul': return 'maul';
    case 'Greataxe': return 'greataxe';
    case 'Greatsword': return 'greatsword';
    default: return 'single';
  }
}

/** How much closer than a Brute a pair is brought to a foe of ordinary build (m): from the Brute's distance, each blow
 *  passed half a metre in front of a dummy's or a skeleton's middle. */
const PAIR_IN = 0.42;
const pairIn = (foe: Enemy) => ((foe.def.heft ?? 1) > 1 ? 0 : PAIR_IN);

/** Fit the step to the target's near edge at contact. A charging foe covers
 *  part of the distance itself. Shorten the same trajectory to intercept it. */
function stopShort(p: Player, foe: Enemy) {
  if (p.weaponStyle === 'dual') return (p.gear.weapon === 'Sword' && p.gear.offWeapon === 'Sword' ? 1.65 : 1.38) - pairIn(foe);
  switch (p.gear.weapon) {
    // (the lone Sword's chain is cut with a bent arm, closer in than the other cuts' long reach)
    case 'Sword': return p.eyes && p.gear.offWeapon ? 1.49 : 1.12;
    case 'Axe': return 1.08;
    case 'Mace':
      // In a turn the gripping shoulder trails the new line.
      if (p.casting?.form === OPEN && (p.casting.motion?.cut === 'reverse' || p.casting.motion?.cut === 'cross')) return 1.03;
      if (p.casting?.form === WHEEL) return 1.14;
      return p.combo?.form === OPEN || p.casting?.form === RETURN ? 1.25 : 1.32;
    case 'Greataxe': return 1.39;
    default: return 1.65;
  }
}
function approach(p: Player, foe: Enemy, load: number, wind: number): Stride | undefined {
  const distance = gapTo(p, foe) - stopShort(p, foe);
  if (distance < 0.28 || p.dash || p.rooted) return;
  const angle = bearing(p, foe.pos), x = Math.sin(angle), z = Math.cos(angle);
  const closing = clamp(-foe.vel.x * x - foe.vel.z * z, 0, foe.speed), top = pace(p);
  const carry = clamp(p.vel.x * x + p.vel.z * z, 0, top);
  if (closing <= 0.1) return stride(distance, carry, top, load, wind);
  let lo = 0, hi = distance;
  for (let i = 0; i < 8; i++) {
    const d = (lo + hi) / 2, step = stride(d, carry, top, load, wind);
    if (d + closing * step.end < distance) lo = d;
    else hi = d;
  }
  // A short approach can give ground at the plant. On a full run
  // the Warrior needs the whole lead to meet a charging target.
  const run = p.weaponStyle === 'oneHanded' ? clamp((distance - 1.8) / 1.6, 0, 1) : 1;
  const lead = p.gear.weapon === 'Sword' && p.weaponStyle !== 'dual' ? closing * (0.055 + 0.105 * run) : 0;
  return stride(Math.max(0, hi - lead), carry, top, load, wind);
}

/** A redirect during the run can spend the last stride braking on
 *  the old heading. Before drawing back, predict the actual closing
 *  speed through the windup. Allow at most one more running step.
 *  Never wait at rest, repeat the extension or slow an active cut. */
function fitRedirect(p: Player, swing: Swing, foe: Enemy, angle: number): void {
  const c = p.casting!, run = c.run ?? 0;
  if (!swing.refit || c.t >= run || c.t + G.dt < run) return;
  swing.refit = false;
  const x = Math.sin(angle), z = Math.cos(angle);
  const velocity = { x: p.vel.x, z: p.vel.z };
  if (x * velocity.x + z * velocity.z < 1 || Math.abs(turnTo(p, angle)) > pushAngle(p)) return;
  const wind = c.fireAt - c.t, speed = pace(p);
  const closing = clamp(-foe.vel.x * x - foe.vel.z * z, 0, foe.speed);
  let gap = gapTo(p, foe) - stopShort(p, foe), time = 0;
  while (gap > 0 && time < wind + 0.14) {
    const dt = Math.min(1 / 60, wind + 0.14 - time);
    const want = Math.min(speed, (gap + 0.15) * 4);
    stepVelocity(velocity, { x: x * want, z: z * want }, dt);
    gap -= (velocity.x * x + velocity.z * z + closing) * dt;
    time += dt;
  }
  const extra = Math.max(0, time - wind);
  c.run = run + extra;
  c.fireAt += extra;
  c.dur += extra;
}

/** A chase can end early when the aim changes, a foe closes in or the
 *  player brakes against a crowd. Spend only the approach time still
 *  needed. Preserve the whole attack and recovery, including its sound. */
function trimApproach(p: Player, swing: Swing, changed: boolean): void {
  const c = p.casting!, run = c.run ?? 0;
  // The low Sword opener reserves a pivot even when its target is
  // already in reach. A stationary plant is not a blocked approach.
  if (c.t >= run || swing.stroke) return;
  const foe = swing.foe, angle = bearing(p, foe?.pos ?? p.aim);
  const turn = viewMode() === 'top' ? Math.abs(turnTo(p, angle)) : 0;
  const facing = turn <= pushAngle(p);
  const stalled = facing && p.vel.lengthSq() < 0.4 ** 2 && c.t > (swing.track?.load ?? 0);
  swing.blocked = stalled ? (swing.blocked ?? 0) + G.dt : 0;
  const blocked = swing.blocked > 0.15;
  if (!changed && !blocked && foe && gapTo(p, foe) > stopShort(p, foe) + 0.28) return;
  const wind = c.fireAt - run;
  const load = Math.max(0, (turn - pushAngle(p)) / TURN_RATE);
  const track = changed && foe && !blocked ? approach(p, foe, load, wind) : undefined;
  const need = Math.max(wind, turnTime(turn), track?.end ?? 0);
  const saved = Math.min(run - (swing.preparation ?? 0), c.fireAt - c.t - need);
  if (saved <= 0) return;
  c.run = run - saved;
  c.fireAt -= saved;
  c.dur -= saved;
  swing.track = undefined;
}

/** Open the stride to the free side of a body blocking the line. Follow its
 *  tangent until the way to the chosen foe clears. Never steer through a wall. */
function stepAround(p: Player, foe: Enemy, angle: number, room: number, side: number): number {
  if (room < 0.8) return angle;
  const x = Math.sin(angle), z = Math.cos(angle);
  let nearest = Math.min(4, room + 0.45), offset = 0;
  nearby.length = 0;
  queryFoeRadius(p.pos.x, p.pos.z, nearest + 1, nearby);
  for (const other of nearby) {
    if (other === foe || !other.alive || other.spawning || other.tossed || other.carried || other.buried) continue;
    const dx = other.pos.x - p.pos.x, dz = other.pos.z - p.pos.z;
    const ahead = x * dx + z * dz, across = z * dx - x * dz;
    const clear = other.radius + p.radius + 0.2;
    if (ahead <= 0.12 || ahead >= nearest || Math.abs(across) >= clear) continue;
    const sign = Math.abs(across) < 0.05 ? side : -Math.sign(across);
    const tangent = Math.asin(Math.min(1, clear / Math.hypot(ahead, across))) - Math.atan2(Math.abs(across), ahead);
    nearest = ahead;
    offset = sign * Math.min(0.86, tangent * 1.2);
  }
  nearby.length = 0;
  if (!offset) return angle;
  const reach = Math.min(room, nearest);
  return lineClear(p.pos.x, p.pos.z, p.pos.x + Math.sin(angle + offset) * reach,
    p.pos.z + Math.cos(angle + offset) * reach, p.radius, 0.85) ? angle + offset : angle;
}

/** Choose the exit before committing a foot. A second threat on the far
 *  side of the target leaves no room to spread both arms on the return. */
function crowded(foe: Enemy): boolean {
  nearby.length = 0;
  queryFoeRadius(foe.pos.x, foe.pos.z, 2.15, nearby);
  const tight = nearby.some(e => e !== foe && e.alive && !e.ally && !e.concealed && !e.spawning && !e.buried && !e.tossed
    && !e.carried && Math.hypot(e.pos.x - foe.pos.x, e.pos.z - foe.pos.z) < 1.45 + e.radius + foe.radius);
  nearby.length = 0;
  return tight;
}

/** The last enemy can crowd a turn all by itself. Reserve room for
 *  the foe's approach through the foot plant before choosing a lane. */
function tightTurn(p: Player, foe: Enemy) {
  const gap = gapTo(p, foe);
  const d = Math.max(0.01, gap + foe.radius);
  const closing = ((p.pos.x - foe.pos.x) * foe.vel.x + (p.pos.z - foe.pos.z) * foe.vel.z) / d;
  return gap - 0.3 * Math.max(0, closing) < stopShort(p, foe) + 0.14 || crowded(foe);
}

/** Step around the loaded leg. The old hand can either keep circling or
 *  fold back across the ribs. Keep that choice through the cast boundary.
 *  Integrate the tangent through ordinary locomotion so a wall, crowd or
 *  stagger can shorten the step without dragging a locked boot. */
function stepThrough(p: Player, swing: Swing, foe: Enemy, angle: number, goal: Vec3): boolean {
  const c = p.casting!;
  const state = turnState(p);
  if (state.step?.foe !== foe) state.step = undefined;
  let step = state.step;
  let remaining = turnTo(p, angle);
  if (!step && Math.abs(remaining) > 2.4 && (c.fired || c.fireAt - c.t > 0.18)) {
    const side = Math.sign(remaining);
    const carry = side === (c.fired ? swing.side : c.motion?.from?.side);
    const gap = gapTo(p, foe);
    // Pick this step on release or at the start of a planned reversal.
    // A late pointer change has already committed the foot to a stride.
    const planned = c.motion?.cut === 'reverse' && swing.side === side && c.t <= G.dt;
    const close = p.weaponStyle === 'dual' && gap < 4 && (c.fired || planned);
    const tight = close && (c.fired ? tightTurn(p, foe) : c.motion?.tight);
    // Surrounded, turn over the planted foot. Asking for a second
    // sidestep between bodies lifted both boots through the whole cut.
    // Set the supporting boot sooner for the shorter paired axe return.
    const stride = p.gear.weapon === 'Axe' && p.gear.offWeapon === 'Axe' ? 0.17 : 0.245;
    const radius = close ? tight ? 0 : stride : p.vel.length() > 1.2 || gap > 3 ? 0 : 0.105;
    step = { foe, side, carry, tight, phase: 0, angle: 0, weight: 0, start: p.facing, arc: Math.abs(remaining),
      sweepAt: close ? G.time : undefined, radius };
  }
  if (!step || G.dt <= 0) return false;
  // Don't switch shoulders at the antipode when the first step itself
  // moves the target across the seam.
  const pivoting = step.radius > 0 || step.sweepAt !== undefined;
  if (pivoting && remaining * step.side < -2.75) remaining += step.side * Math.PI * 2;
  // On a run, measure the turn without advancing locomotion a frame
  // early. The windup tracks the target after movement in pivot().
  if (pivoting || c.fired) rotateInto(p, remaining, G.dt);
  const swept = (p.facing - step.start) * step.side;
  step.phase = clamp(swept / step.arc, 0, 1);
  step.angle = swept;
  const wave = Math.sin(Math.PI * step.phase);
  step.weight = wave * wave;
  state.step = step.phase < 1 && remaining * step.side > 0.02 ? step : undefined;
  if (!step.radius || angleBetween(angle, p.facing) <= pushAngle(p)) return false;
  // Lead the velocity easing into the arc. The free boot opens first,
  // then the other leg pushes out on the new heading.
  const lead = Math.min(Math.PI, step.sweepAt !== undefined ? swept + 0.58 : swept * 1.64 + 0.83);
  const across = step.side * step.radius * Math.sin(lead) * TURN_RATE;
  goal.set(Math.cos(step.start) * across, 0, -Math.sin(step.start) * across);
  return true;
}

// Reserve the length of the single sword before an approaching foe
// crowds the hand. Steer through normal locomotion only while the
// player isn't steering. Unwind the step as the front leg takes weight.
function swordRoom(p: Player, foe: Enemy, goal: Vec3, until: number) {
  if (p.gear.weapon !== 'Sword' || p.weaponStyle !== 'oneHanded'
      || p.rooted || p.dash || goal.lengthSq() > 0.001) return false;
  const angle = bearing(p, foe.pos), x = Math.sin(angle), z = Math.cos(angle);
  const approach = clamp(-foe.vel.x * x - foe.vel.z * z, 0, foe.speed);
  const gap = gapTo(p, foe);
  const short = 1.48 + 0.13 * approach - gap;
  if (short <= 0) return false;
  const load = clamp(Math.abs(until) / 0.13, 0, 1);
  const back = Math.min(3.6, pace(p), short * 8) * (0.38 + 0.62 * load);
  goal.set(-x * back, 0, -z * back);
  return true;
}

/** A thrust held ready at a foe within its length: he gives ground, unless he's told to walk, till letting go has somewhere to
 *  drive the point. (Held where a cut is struck from, a Greatsword's point lay on the foe the whole while, and went nowhere.) */
function roomToThrust(p: Player, brace: Brace, foe: Enemy | undefined, goal: Vec3): void {
  if (!foe || brace.strike !== 'poke' || brace.held > GIVES_GROUND.for || goal.lengthSq() > 0.001 || p.rooted) return;
  const short = thrustsFrom(p, foe) + GIVES_GROUND.by - gapTo(p, foe);
  if (short < 0.03) return;
  const away = bearing(p, foe.pos) + Math.PI;
  goal.set(Math.sin(away), 0, Math.cos(away)).multiplyScalar(Math.min(GIVES_GROUND.pace, short * 8));
}

/** A step is a steering request. The same acceleration, foot prediction, wall and crowd rules
 *  as running apply. Never push into the foe or pull the player out of a retreat. */
function pursue(p: Player, raw: SkillDef, goal: Vec3, continuing: boolean): void {
  const c = p.casting!, def = raw as Def, swing = swings.get(c.target);
  if (!swing) return;
  const aim = bearing(p, p.aim);
  // (held ready he walks as he is told, and only turns with the aim)
  if (c.brace) {
    if (viewMode() === 'top') rotateInto(p, turnTo(p, aim), G.dt);
    roomToThrust(p, c.brace, ahead(p, aim, def.range), goal);
    return;
  }
  let foe = swing.foe;
  const previous = foe;
  // A committed swing carries its current stride and any player input.
  // Don't trade targets, rotate toward the next one or start another
  // assisted step while this edge is still crossing the old line.
  if (swing.line !== undefined && (!c.fired || c.t < c.fireAt + 0.58 * (c.dur - c.fireAt))) {
    if (c.fired) {
      swing.releasing = !continuing;
      rotateInto(p, 0, G.dt);
    }
    return;
  }
  if (c.fired) {
    swing.next = 0;
    swing.releasing = !continuing;
    // Leave on the follow-through if another foe is already being called for.
    const reach = def.range + def.combo.cuts[p.combo ? RETURN : OPEN].step;
    const next = continuing && swing.landed && (stillOn(p, aim, reach) ?? ahead(p, aim, reach));
    if (!next || next === foe) {
      // If the target disappears, finish braking instead of stopping
      // dead. Don't try to reverse the small amount of coast.
      const turn = turns.get(p);
      if (turn) turn.step = undefined;
      if (turn?.speed) rotateInto(p, 0, G.dt);
      if (continuing && foe?.alive && (next === foe || (!swing.landed && angleBetween(aim, bearing(p, foe.pos)) < STEP_CONE))) {
        if (!swing.stroke) swordRoom(p, foe, goal, c.fireAt - c.t);
      }
      return;
    }
    swing.next = turnTo(p, bearing(p, next.pos));
    // A quick link can leave at once, except on a reversal. Leave time for
    // the sidestep to choose a shoulder before committing to a half turn.
    // The speed ramp itself gives a light cut time to plant. An extra
    // pause on a side switch left the back boot planted into the run.
    const plant = Math.abs(swing.next) > 2.25 ? (swing.planted || p.vel.lengthSq() < 0.16 ? 0.045 : 0.06) : p.gear.twoHanded ? 0.045 : 0;
    if (c.t - (swing.landedAt ?? c.fireAt) < plant) return;
    foe = next;
  // (a held strike keeps whom it was let go for as far round as it was meant: over the shoulder one at arm's length is 35 degrees
  // off the crosshair's line, and by a cut's cone it was dropped as he struck, and the weapon went up beside it)
  } else if (!foe?.alive || (!swing.steered && angleBetween(aim, bearing(p, foe.pos)) > (c.motion?.strike ? BRACE.turns : STEP_CONE)
      && foe !== openedBy(p, def.range))) {
    foe = ahead(p, aim, def.range + def.combo.cuts[c.form ?? OPEN].step);
    if (foe !== swing.foe) {
      // Only refit the approach. The two hands are already in this
      // turn, even if the pointer passes between two neighbours.
      swing.track = undefined;
      swing.refit = c.motion?.style === 'dual';
    }
    if (foe !== swing.foe) swing.stroke = undefined;
    swing.foe = foe;
    swing.steered = false;
  }
  if (!c.fired) trimApproach(p, swing, previous !== foe);
  if (!foe) {
    const state = turns.get(p);
    if (state) state.step = undefined;
    return;
  }
  const angle = bearing(p, foe.pos), x = Math.sin(angle), z = Math.cos(angle);
  // A lateral sweep should orbit the pointed target for the duration
  // of the windup. Leave a backward input free to disengage.
  const along = goal.x * x + goal.z * z;
  if (along < 0 && !c.fired && c.form === WHEEL && p.moveHeading !== undefined
      && angleBetween(p.moveHeading, angle) < 2.25) {
    goal.x -= along * x;
    goal.z -= along * z;
  } else if (along < -0.4) {
    const state = turns.get(p);
    if (state) state.step = undefined;
    return;
  }
  if (!c.fired && swing.refit) fitRedirect(p, swing, foe, angle);
  if (viewMode() === 'top' && stepThrough(p, swing, foe, angle, goal)) return;
  if (c.fired) rotateInto(p, turnTo(p, angle), G.dt);
  // Brake on the old line. Launch when the new foot can land on its own side of the hips.
  const next = swing.next ?? 0;
  const release = swing.planted && c.fired && Math.abs(next) < 1.9;
  // On a planted side switch the body is already turning while the
  // new step loads.
  const opening = release ? 0.16 : 0;
  if (angleBetween(angle, p.facing) > pushAngle(p) + opening && viewMode() === 'top') {
    goal.set(0, 0, 0);
    return;
  }
  // If a foe closes all the way to the chest, give the next
  // windup a short settling step. Never counter a movement input.
  const pair = pairCuts(p, foe, c.motion);
  if ((swing.stroke || pair || chains(p, c.motion)) && !c.fired && gapTo(p, foe) <= 1.62 + (c.motion?.strike === 'poke' ? GIVES_GROUND.by + furtherBy(p) : 0)) {
    // A short step carries the edge into him. From where he stood
    // it passed 20 cm in front of the body.
    const poke = c.motion?.strike === 'poke';
    const distance = Math.hypot(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z);
    const step = pair ? distance - PAIR_DROP
      : gapTo(p, foe) - chainReach(foe) - furtherBy(p) - (poke ? POKE_FURTHER : 0);
    // (and back from one at his chest, whose ribs he lunged through)
    const room = (pair ? PAIR_ROOM : ELBOW_ROOM) + bulk(foe) + standsOff(p, foe) + Math.max(0, furtherBy(p));
    const close = (pair ? Math.max(PAIR_DROP, room) : room) - distance;
    if (close > 0 && goal.lengthSq() < 0.001) {
      goal.set(-x, 0, -z).multiplyScalar(Math.min(3, close * 14));
      return;
    }
    if (step > 0.03 && goal.lengthSq() < 0.001) goal.set(x, 0, z).multiplyScalar(Math.min(c.motion?.strike ? LUNGE : 2.4, step * 12));
    return;
  }
  if (!c.fired && swordRoom(p, foe, goal, c.fireAt - c.t)) return;
  const maul = p.gear.weapon === 'Maul';
  const mace = p.gear.weapon === 'Mace' && p.weaponStyle !== 'dual';
  const space = maul ? 1.5 : mace ? 1.08 : p.gear.twoHanded ? 1.26
    : p.gear.weapon === 'Axe' ? (p.weaponStyle === 'dual' ? 1.16 - pairIn(foe) : 0.95) : 0;
  const short = space - gapTo(p, foe);
  // The Brute can walk through the checked head during recovery.
  // Give ground after contact before folding the elbows past it.
  if (short > 0 && (!c.fired || maul || mace) && !p.rooted && !p.dash && goal.lengthSq() < 0.001) {
    const ease = clamp((c.fired ? c.t - c.fireAt : c.fireAt - c.t) / 0.13, 0, 1);
    const back = Math.min(3.6, short * 7) * ease;
    goal.set(-x * back, 0, -z * back);
    return;
  }
  const reach = stopShort(p, foe), brakeAt = reach - 0.15;
  let room = gapTo(p, foe) - brakeAt;
  if (yardBinds()) room = Math.min(room, yardDashLen(p.pos.x, p.pos.z, x, z));
  if (room < 0.28) return;
  // Finish the short Mace step on the windup so the plant can hold
  // for a redirect without carrying the last stride into the victim.
  if (p.gear.weapon === 'Mace' && c.motion?.cut === 'hew' && !c.fired && room < 0.5 && c.fireAt - c.t < 0.125) return;
  const track = !c.fired && swing.track;
  const desired = track ? strideSpeed(track, c.t, room + brakeAt - reach, pace(p)) : pace(p);
  // A short pivot with the free arm trailing can leave the last
  // boot behind the hip. Brake earlier as the new foot takes weight.
  const pivot = p.weaponStyle === 'oneHanded' && p.gear.weapon === 'Sword'
    && (c.motion?.cut === 'wheel' || c.motion?.cut === 'reverse');
  const speed = Math.min(desired, Math.sqrt(2 * BRAKE * room), room * (pivot ? 3.4 : 4));
  if (speed > goal.length()) {
    const way = stepAround(p, foe, angle, room, swing.side);
    goal.set(Math.sin(way) * speed, 0, Math.cos(way) * speed);
  }
}

/** Turn early in a longer run, then track the target as the last foot plants. */
function pivot(p: Player, swing: Swing, dt: number): void {
  const foe = swing.foe;
  const c = p.casting!, run = c.run ?? 0;
  const angle = swing.line ?? bearing(p, foe?.alive ? foe.pos : p.aim);
  // Finish the turn already in progress. Tracking the pointer or the
  // target right up to contact could reverse a cut halfway through.
  if (c.motion?.style === 'single' && p.gear.weapon === 'Sword'
      && c.t >= run + 0.5 * (c.fireAt - run)) swing.line = angle;
  rotateInto(p, turnTo(p, angle), dt);
  swing.next = turnTo(p, angle);
}

/** Sparks where the blade bites. */
export function sparks(x: number, y: number, z: number, color: ColorRepresentation, n = 10): void {
  if (import.meta.env?.FIGHT_SERVER) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rand(3, 8);
    particles.glow.spawn({
      x, y, z, vx: Math.cos(a) * s, vy: rand(1, 5), vz: Math.sin(a) * s,
      life: rand(0.2, 0.45), size: rand(0.05, 0.12), sizeEnd: 0, color: col(color, 3), colorEnd: col(0xff5010, 0.4), gravity: 14, drag: 2,
    });
  }
}

/** How a sweep hits: its knock and type; the way it sweeps (+1 from the right to the left: what it kills goes along
 *  it, and out) and how much of that goes up; or a blow of its own for a blow that isn't a sweep (a chop). */
/** Whether a cut is a side strike held long enough to knock a foe round. */
/** Whether a cut leads on to the combo's next. The one out of the sheath stands before its three: counted as the first of
 *  them, the right cut after it stood for the backhand and the sword went from his left straight up into the overhead. */
const leadsOn = (form: number | undefined, motion?: CleaveMove) => (form === OPEN || form === RETURN) && !motion?.fromDraw;
const strongCut = ({ strike, power = 1 }: CleaveMove) => (strike === 'right' || strike === 'left') && power >= heldPower(OPENED.held);
/** Whether a cut of the chain goes from his left to his right. */
/** how fast a cut goes round past the foe it's aimed at (rad/s), to those beside it */
const SWEPT = { light: 30, great: 20 } as const;
/** how much of a blow's check a pair's weapon takes: its every blow went through what it met as through air */
const PAIR_BITES = 0.8;
/** the hold a pair's cut is given in a body, and both together (s) */
const PAIR_CAUGHT = 0.07, CROSS_CAUGHT = 0.09;
/** How far into a big foe's side, past an ordinary one's, its middle is further from him (m). */
const bulk = (foe: Enemy): number => Math.max(0, foe.radius - 0.4);
const goesRight = (move: CleaveMove) => cutKind(move) === CUT.back || cutKind(move) === CUT.sweep;

interface SweepOpts {
  /** a thrust with the point: from behind it's a backstab */
  stab?: boolean;
  /** ...of this many times the damage (`HitOpts.stabbed`) */
  stabbed?: number;
  knock?: number;
  /** ...or each foe's own, by how far its edge is from his middle (m): Rampage's sets one that has walked inside his arms back */
  knockBy?: (gap: number) => number;
  /** a blade's share of the knock by how fast it met the foe, driven the way it was going (none: straight away from him) */
  drive?: (contact: Contact) => number;
  /** the way a blade's cut goes along the ground, where the cut itself says (none: by the edge's own motion) */
  way?: { x: number; z: number };
  /** ...and the way it rocks what it meets, where that is another (`Blow.rocks`) */
  rocks?: { x: number; z: number };
  type?: 'physical' | 'fire' | 'lightning'; swing?: number; lift?: number; blow?: Blow;
  /** what shows where it lands on a foe, in place of a blade's sparks (a fist's), `k` its damage's share (`scale`) */
  mark?: (e: Enemy, k: number, dealt: number, contact?: Contact, blow?: Blow) => void;
  contacts?: Contact[];
  /** Bodies the cut already reached on this step, without a rendered contact. */
  reached?: Enemy[];
  follow?: boolean;
  /** each foe's share of the damage by how far its edge is from his middle (m): a fist's clean hit */
  scale?: (gap: number, contact?: Contact) => number;
  /** each foe's extra chance of a critical hit by the same gap (points of a hundred) */
  sharp?: (gap: number, e: Enemy) => number;
  /** which foes in reach it strikes, in place of the arc (a punch's: what its fist's line meets) */
  meets?: (e: Enemy) => boolean;
  /** told what each foe it struck took (0: nothing, a foe that can't be hurt now, or a partner's blow) */
  dealt?: (amount: number) => void;
}

/** Hit every enemy within `range` and half of `arc` of `facing` around the player. */
export function sweep(player: Player, def: Needs<'damage' | 'range' | 'arc'>, facing: number, opts: SweepOpts = {}): number {
  let hits = 0;
  const p = player.pos;
  const judged = opts.reached ?? opts.contacts?.map(c => c.foe);
  const foes = judged ?? [];
  if (!judged) queryFoeRadius(p.x, p.z, def.range, foes);
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    if (!e.alive) continue;
    const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz);
    // (whom the weapon met is settled already: one marked that had shifted a little was dropped here, unhurt)
    if (!judged && (d > def.range + e.radius || (opts.meets ? !opts.meets(e) : !blowMeets(def, facing, dx, dz, e.radius)))) continue;
    const contact = opts.contacts?.[i];
    const swing = opts.swing ?? 1;
    const blow: Blow = contact ? bladeBlow(p, contact, swing) : opts.blow ?? {
      dir: swingWay(p, e.pos, swing), lift: opts.lift ?? 0.3, on: swingOn(p, e.pos, swing, e.radius),
    };
    if (judged && opts.way) { blow.dir = opts.way; blow.rocks = opts.rocks; }
    const k = opts.scale ? opts.scale(d - e.radius, contact) : 1;
    if (contact && k <= 0) continue;
    const sharp = opts.sharp?.(d - e.radius, e);
    const drive = contact ? opts.drive?.(contact) : undefined;
    const knock = drive === undefined ? opts.knockBy?.(d - e.radius) ?? opts.knock : (opts.knock ?? 0) * drive;
    const dealt = hitEnemy(e, def.damage * k, { by: player, skill: def, sharp, tags: def.tags, type: opts.type ?? 'physical', knock,
      push: judged ? opts.way : undefined, from: p, blow, stab: opts.stab || (def.combo !== undefined && takeOpenBack(e, player)), stabbed: opts.stabbed });
    opts.dealt?.(dealt);
    if (opts.mark) opts.mark(e, k, dealt, contact, blow);
    else {
      warBurst('steel', e.pos, 0xffcd7e, 1, facing + swing * 0.85, e.height * 0.55);
      sparks(e.pos.x, e.height * 0.55, e.pos.z, 0xffd9a0, 8);
    }
    hits++;
  }
  // and the props in reach take the blow too (a log is several circles, but one prop takes one blow)
  if (!opts.follow && hurtsProps(player)) {
    const struck = new Set<Prop>();
    for (const o of G.arena.obstacles) {
      if (!o.prop || struck.has(o.prop)) continue;
      if (!blowMeets(def, facing, o.x - p.x, o.z - p.z, o.r)) continue;
      struck.add(o.prop);
      if (hurtProp(o, PROP_DAMAGE.swing)) continue;
      sparks(o.x, Math.min(o.h, 1) * 0.6, o.z, 0xffd9a0, 5);
    }
  }
  return hits;
}

/** Use the rig's contact keys. Skip the long gather of a charged chop and let the arm catch briefly on a hit.
 *  The world and input keep running throughout. */
function stroke(k: number, chop: boolean, eyes: boolean, hit: boolean, hold: number): number {
  const contact = chop ? (eyes ? 0.9 : 0.961) : (eyes ? 0.55 : 0.69);
  if (k < 1) {
    if (!chop) return contact * k;
    if (k < 0.45) return 0.3 * k / 0.45;
    if (k < 0.58) return 0.3 + 0.5 * (k - 0.45) / 0.13;
    return 0.8 + (contact - 0.8) * (k - 0.58) / 0.42;
  }
  return contact + (1 - contact) * Math.max(0, k - 1 - (hit ? hold : 0)) / (1 - (hit ? hold : 0));
}

/** From this beat a thrust is on its way in. */
const THRUSTS = 0.66;
/** ...and a pair's, whose points wait ahead of him: read from the first beat, a foe close by was hurt five frames before
 *  the swords had moved. */
const PAIR_THRUSTS = 0.92;
const _point = new Vec3();
/** Whether a weapon's point is in `foe`'s body. */
function isIn(foe: Enemy, blade?: Blade): boolean {
  if (!blade) return false;
  blade.to.getWorldPosition(_point);
  return Math.hypot(_point.x - foe.pos.x, _point.z - foe.pos.z) < foe.radius * 0.8;
}

/** How much of its recovery a blow may still land in, and a chain's across, whose head is slowed in the first it meets. */
const LANDS_FOR = 0.42, CHAIN_LANDS_FOR = 0.72;
/** Whether a cut going round (`sweeps`, its side) has brought the weapon's head as far as `foe`, as others see it. */
function comeTo(player: Player, foe: Enemy, sweeps: number, blade?: Blade, lead = 0, seen?: number): boolean {
  if (!blade) return true;
  if (seen === undefined) blade.from.getWorldPosition(_point).lerp(blade.to.getWorldPosition(new Vec3()), 0.85);
  const near = Math.asin(Math.min(1, foe.radius / Math.max(0.01, gapTo(player, foe) + foe.radius)));
  return sweeps * (seen ?? delta(bearing(player, _point), player.facing)) >= sweeps * delta(bearing(player, foe.pos), player.facing) - near - lead;
}

/** Whether a weapon as drawn is at `foe`'s body, to hurt it in passing: within `BY` of its side, over the ground. */
const BY = 0.4, ALONG_IT = [0.35, 0.6, 0.85, 1] as const;
/** ...or its haft, this far out from him to its end: by its head alone, a maul and an axe went round outside a husk pressed
 *  to his flank and never hurt it. */
const HAFT_IT = [0.45, 0.65] as const;
function isBy(player: Player, foe: Enemy, blade?: Blade): boolean {
  if (!blade) return true;
  const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
  const at = (a: Vec3, share: number): boolean => {
    _point.lerpVectors(a, to, share);
    return Math.hypot(_point.x - foe.pos.x, _point.z - foe.pos.z) < foe.radius + BY;
  };
  return ALONG_IT.some(share => at(from, share)) || HAFT_IT.some(share => at(player.pos, share));
}

/** From this beat a cut is on its way through, no longer raised: a weapon in his foe by then has struck it. */
const CUTS_IN = 0.86;
/** ...and from this one it's fast enough to hurt a foe it goes by on its way to the first. */
const PASSES_FROM = 0.72;
/** How far short of it (rad) it's hurt, and of one after the first, where a cut is at its fastest: the head is that much
 *  further round by the frame the sparks are drawn (an axe had left the last foe by then). */
const PASSES_LEAD = 0.16, ENDS_LEAD = 0.3, SEEN_LEAD = 0.12;
/** How far up the weapon, from its grip, its striking part is read. */
const STRIKING = [0.55, 0.75, 0.95] as const;
/** Whether a weapon's striking part is in `foe`'s body. */
function edgeIn(foe: Enemy, blade?: Blade): boolean {
  if (!blade) return false;
  const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
  return STRIKING.some(share => {
    _point.lerpVectors(from, to, share);
    return _point.y < foe.worldY + foe.height && Math.hypot(_point.x - foe.pos.x, _point.z - foe.pos.z) < foe.radius * 0.9;
  });
}

/** Judge the moving edge after IK. Keep testing after first contact while
 *  the cast owns the hand. A newly queued attack has a fresh BladePass. */
function sampleCut(player: Player): boolean {
  const c = player.casting!, swing = swings.get(c.target);
  if (!swing || c.t < (c.run ?? 0)) return false;
  const chained = chains(player, c.motion), dual = c.motion?.style === 'dual' && !chained;
  if (c.fired && (!(swing.pass || swing.reached) || c.t - c.fireAt > (c.dur - c.fireAt) * (chained ? CHAIN_LANDS_FOR : LANDS_FOR) + G.dt)) return false;
  // (a pair's held strike is made by the side it comes from, or by both)
  const strikes = c.motion?.style === 'dual' && c.motion.strike ? pairStrikes(c.motion.strike) : [0];
  const blades = player.model.swung, hand = dual ? (swing.side < 0 ? 1 : 0) : strikes[0];
  const single = !dual && player.gear.weapon === 'Sword' && (chained || c.motion?.style === 'single');
  const measure = single || (dual && player.gear.weapon === 'Sword' && player.gear.offWeapon === 'Sword') ? G.time : undefined;
  // The server has no posed edge. Follow the same cut clock and targeting rules
  // as a first-person swing before its weapon comes into view.
  const ready = !COMBAT_VIEW || (swing.path ??= new SwingPath()).track(player.obj, blades?.[hand], c.t, dual ? 0.46 : player.gear.twoHanded ? 0.85 : 0.62, measure);
  const crossed = !COMBAT_VIEW || !dual || c.form !== DRIVE
    || (swing.crossing ??= new SwingPath()).track(player.obj, blades?.[1 - hand], c.t, 0.46, measure);
  const pass = COMBAT_VIEW ? swing.pass ??= new BladePass(single, single && chainLink(c.motion!) !== undefined) : undefined;
  const reached = COMBAT_VIEW ? undefined : swing.reached ??= [];
  if (reached) reached.length = 0;
  const beat = c.t < c.fireAt ? (c.t - (c.run ?? 0)) / (c.fireAt - (c.run ?? 0))
    : 1 + (c.t - c.fireAt) / (c.dur - c.fireAt);
  const def = c.skill.def as Def, held = c.motion?.strike;
  const settled = !!c.motion?.peak && (held === 'right' || held === 'left' || held === 'under');
  const arc = arcOf(held) ?? def.combo.cuts[c.form ?? OPEN].arc;
  const mid = player.facing - (c.form === WHEEL ? swing.side * 0.32 : 0);
  const p = player.pos;
  nearby.length = 0;
  if (beat > 0.38) queryFoeRadius(p.x, p.z, def.range, nearby);
  // A nearby witness can cover its face. It keeps its own attack,
  // health and poise until its body actually meets the edge.
  if (beat > 0.5 && beat < 0.88 && !c.fired) {
    for (const e of nearby) {
      if (e === swing.foe || e.ally || e.spawning || e.action || gapTo(player, e) > 1.95) continue;
      if (angleBetween(bearing(player, e.pos), mid) < arc / 2 && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85)) {
        e.anticipate(p.x, p.z, 0.115);
      }
    }
  }
  // (raised over his head, the chain's blade met the Brute's brow and hurt it before it had come down)
  // (a pair's overhead likewise, and its every blow through the eyes: an axe's wide head hurt the foe three frames before
  // it was seen to come down)
  // (and its every blow from outside: close to a Brute the right one hurt it still raised behind his own back)
  const timed = chained || dual;
  const active = ready && crossed && !(timed && beat < 1) ? dual ? c.form === DRIVE ? [hand, 1 - hand] : [hand] : [...strikes] : [];
  // (a cut across takes a foe whose side is in it: by its middle alone, a maul's head went through the ribs of one beside
  // the first and it never moved)
  // (and a pair's: its second cut went through the foe beside the first, and that one stood there)
  const across = (chained || dual) && c.motion!.cut !== 'overhead' && !c.motion!.strike;
  // (and one held from a side: a maul let go went through a husk pressed to his flank, and it never felt it)
  const wide = across || c.motion?.strike === 'right' || c.motion?.strike === 'left';
  const inArc = (e: Enemy) => {
    if (settled) return !!swing.due?.has(e);
    const side = wide ? Math.asin(Math.min(1, e.radius / Math.max(0.01, gapTo(player, e) + e.radius))) : 0;
    return angleBetween(bearing(player, e.pos), mid) <= arc / 2 + side;
  };
  if (settled && !swing.due && c.t >= c.fireAt) swing.due = settle(player, def, held!, swing);
  // A short head can still be closing as the centre key passes, especially
  // while cutting through a crowd. Give it the first part of the existing
  // follow-through to get there. Never hold up an edge already going by.
  const approach = COMBAT_VIEW && !player.eyes && dual && across && beat > PASSES_FROM && beat < 1.3
    && swing.foe && !swing.struck?.has(swing.foe) ? edgeTouch(swing.foe, blades?.[hand]) : undefined;
  const closing = approach && approach.gap > 0.025 && approach.gap < (swing.edgeGap ?? Infinity);
  swing.edgeGap = approach?.gap;
  pass?.advance(blades ?? [], beat, nearby, active, e =>
    !(closing && e === swing.foe) && inArc(e) && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85),
    swing.stroke && swing.foe ? { plan: swing.stroke, foe: swing.foe, time: c.t - (c.run ?? 0) } : undefined);
  // The chain lands on its strike on every foe before him: whether the edge met the body by then turned on the
  // foe's shape and where it leaned, and cut after cut passed a hand's breadth in front of a training dummy.
  // (a pair's likewise on those of ordinary build: two maces went by three skeletons, eight blows of twelve)
  // (each as the weapon comes to it: all at once, a cut read as a burst with a swing drawn over it)
  // (a thrust as its point goes in: at arm's length a golem had the sword right through it for ten frames, unhurt)
  const pointIn = COMBAT_VIEW && c.motion?.strike === 'poke' && beat > (c.motion.style === 'dual' ? PAIR_THRUSTS : THRUSTS) && !!swing.foe && isIn(swing.foe, blades?.[hand]);
  // (a cut likewise as its edge goes in, as others see it: a golem's side is met before its middle, and it stood with the
  // blade across it for three frames, then answered as the blade came back)
  const meets = (foe: Enemy, i: number) => {
    // The haft can already be inside the navigation circle while the head
    // is still high. Conversely a leaning foe can meet the edge outside it.
    if (!held && !player.gear.twoHanded && (dual || chained)) {
      const touch = approach ?? edgeTouch(foe, blades?.[i]);
      if (touch) return c.form === DRIVE ? touch.gap <= 0 && edgeIn(foe, blades?.[i]) : touch.gap <= (dual ? 0.025 : 0);
    }
    return edgeIn(foe, blades?.[i]);
  };
  const cutIn = COMBAT_VIEW && !player.eyes && held !== 'poke' && beat > CUTS_IN && beat < 1 && !!swing.foe
    && meets(swing.foe, hand) && (!dual || c.form !== DRIVE || meets(swing.foe, 1 - hand));
  // (and one the weapon goes by on its way to the first is hurt as it's passed, as others see it: made to wait for the beat,
  // a maul's was two frames gone from it)
  // (through his own eyes by where his weapon is seen: by the clock, those beside the first were hurt a metre from it)
  const seen = COMBAT_VIEW && player.eyes && chained && across && swing.seen !== undefined
    ? headSeen(cutKind(c.motion!), swing.seen, !!player.gear.twoHanded, swing.aside ?? 0) + delta(lookingTo(), player.facing) : undefined;
  if (settled && !swing.due && cutIn) swing.due = settle(player, def, held!, swing);
  const lands = c.t >= c.fireAt || pointIn || cutIn, passes = across && (!player.eyes || seen !== undefined || dual) && beat > PASSES_FROM;
  if (c.motion && (chained || dual || !COMBAT_VIEW) && (lands || passes)) {
    const struck = swing.struck ??= new Set();
    const s = Math.sin(player.facing), k = Math.cos(player.facing), side = cutsRight(c.motion!) ? -1 : 1;
    const way = c.motion!.cut === 'overhead' ? new Vec3(s * 0.4, -1, k * 0.4) : new Vec3(k * side + s * 0.4, 0, -s * side + k * 0.4);
    const sweeps = c.motion!.cut === 'overhead' || c.motion!.strike === 'poke' || c.motion!.strike === 'under' ? 0 : side;
    for (const e of nearby) {
      if (struck.has(e) || (closing && e === swing.foe) || (!COMBAT_VIEW && (!e.alive || e.spawning || e.buried || e.ally))) continue;
      const on = sweeps * delta(bearing(player, e.pos), player.facing);
      // (by the head itself, as others see it: by the clock, a maul held up in the first foe hurt the next a head's swing
      // before it got there. Before his own eyes it's by the clock, his arms not in the view yet)
      // (a pair's too: made to wait for its landing, one it had gone by was hurt with the axe four frames gone)
      const byClock = !COMBAT_VIEW || (player.eyes && seen === undefined);
      const goneBy = byClock || comeTo(player, e, sweeps, blades?.[hand], PASSES_LEAD, seen);
      if (!lands && (e === swing.foe || on >= 0 || !goneBy)) continue;
      const since = c.t - c.fireAt, last = (c.dur - c.fireAt) * CHAIN_LANDS_FOR - 2 * G.dt;
      // (the first too: slowed in the one beside it, a maul was four frames short of the foe it was aimed at as that was hurt)
      // (through his own eyes too: held up in the one on his left, a greatsword was still there as the one ahead was hurt)
      const comes = chained && !!sweeps && !byClock;
      // (one gone by on the way to the first has had it by now: told to wait by the clock too, a maul's went through it unfelt)
      const waits = !lands ? false : (comes && e === swing.foe) || (chained && !byClock && on > 0 && e !== swing.foe)
        ? since < last && !comeTo(player, e, sweeps, blades?.[hand], e === swing.foe ? 0 : seen === undefined ? ENDS_LEAD : SEEN_LEAD, seen)
        : since < on / (player.gear.twoHanded ? SWEPT.great : SWEPT.light);
      if (waits && (e !== swing.foe || comes)) continue;
      // (and only with the weapon at it, whoever stands in the arc: as he turned back, one the axe had left behind came into
      // it and was hurt with the axe two metres off on his other side)
      // (a Power Strike's takes in all that was shown before it was let go, its light reaching past the blade)
      if (COMBAT_VIEW && e !== swing.foe && !player.eyes && !settled && !isBy(player, e, blades?.[hand])) continue;
      // (and wherever it is as the weapon goes through it: a greatsword's return began in one left just out of its arc)
      // (through the eyes too: left to where the blades met the body, one tap in five passed a dummy he stood before)
      if ((settled || gapTo(player, e) <= (held === 'poke' ? POKE_LANDS : CHAIN_LANDS) + furtherBy(player)) && (inArc(e) || (COMBAT_VIEW && passes && !player.eyes && isBy(player, e, blades?.[hand])))
          && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85)) {
        const name = (hand ? player.gear.offWeapon : player.gear.weapon) ?? undefined;
        struck.add(e);
        if (reached) reached.push(e);
        else pass?.land(e, blades?.[hand], way, name, hand, dual ? WHOLE[name ?? ''] ?? 0 : 0);
      }
    }
  }
  nearby.length = 0;
  return !!(reached?.length || pass?.contacts.length) || (!c.fired && c.t >= c.fireAt && (chained || (ready && crossed)));
}

/** Whether a cut goes to his right. (A pair's tapped cuts go to either side by turns, whichever cut of the chain each is.) */
const cutsRight = (move: CleaveMove): boolean => (move.style === 'dual' && !move.strike ? move.side < 0 : goesRight(move));

/** Follow the actual edge's velocity into the reaction. A glancing pass
 *  turns the shoulders, a direct one folds the body over the planted feet. */
function cutWay(move: CleaveMove, facing: number, strong = strongCut(move), aside = strong ? OPENED_ASIDE : ASIDE): { x: number; z: number } {
  const link = cutKind(move), ahead = { x: Math.sin(facing), z: Math.cos(facing) };
  if (link === CUT.drive || deep(move.strike)) return ahead;
  const left = cutsRight(move) ? -aside : aside, on = Math.sqrt(1 - aside * aside);
  return { x: ahead.x * on + ahead.z * left, z: ahead.z * on - ahead.x * left };
}

function bladeBlow(p: Vec3, contact: Contact, side: number): Blow {
  const { point, direction, foe } = contact;
  const x = foe.pos.x - p.x, z = foe.pos.z - p.z;
  const d = Math.max(0.001, Math.hypot(x, z));
  // Blend the local contact tangent with the wider sweep through
  // this foe's lane. A turn round a cap can point almost straight up.
  // During a long draw the material point travels mostly along
  // the sword. Keep the wider sweep in the shoulder's reaction.
  const arc = clamp((contact.draw ?? 0) / Math.max(0.001, contact.slice), 0.75, 1);
  const slide = contact.slice > 0 ? side * arc : contact.name === 'Axe' ? side * 0.36
    : contact.name === 'Mace' ? side * 0.24 : 0;
  const dx = direction.x + (0.35 * x + slide * z) / d;
  const dz = direction.z + (0.35 * z - slide * x) / d;
  const span = Math.max(0.001, Math.hypot(dx, dz));
  return { dir: { x: dx / span, z: dz / span }, lift: 0.22 + direction.y * 0.48,
    on: point, at: clamp((point.y - foe.worldY) / foe.height, 0, 1) };
}

/** The strike a cut of the chain is, held ready. */
const strikeOf = (move: CleaveMove): Strike => move.strike ?? (move.cut === 'overhead' ? 'overhead' : goesRight(move) ? 'left' : 'right');

/** The foe a strike let go is meant for: the one he points at, or else the nearest his line within a turn of him. At
 *  arm's length a foe knocked a step aside is 40 degrees off it, outside the cone a cut steps in along. */
function meant(player: Player, reach: number): Enemy | undefined {
  const aim = bearing(player, player.aim), pointed = openedBy(player, reach) ?? ahead(player, aim, reach);
  if (pointed) return pointed;
  nearby.length = 0;
  queryFoeRadius(player.pos.x, player.pos.z, reach, nearby);
  const off = (e: Enemy) => angleBetween(bearing(player, e.pos), aim) + 0.25 * gapTo(player, e);
  const [foe] = nearby.filter(e => e.alive && !e.ally && !e.spawning && !e.buried && angleBetween(bearing(player, e.pos), aim) < BRACE.turns
    && lineClear(player.pos.x, player.pos.z, e.pos.x, e.pos.z, 0, 0.85)).sort((a, b) => off(a) - off(b));
  nearby.length = 0;
  return foe;
}

/** The strike his step and the foes round him ask for. */
function asked(player: Player): Strike | undefined {
  const foe = ahead(player, bearing(player, player.aim), 3.3), line = foe ? bearing(player, foe.pos) : bearing(player, player.aim);
  return steppedTo(player.moveHeading === undefined ? undefined : delta(player.moveHeading, line));
}

/** The strike the mouse asks for, held down (none: it has not been moved far enough). */
function drawn(player: Player, c: NonNullable<Player['casting']>, brace: Brace): Strike | undefined {
  const pull = c.pull!;
  if (c.clicked) {
    // (from above: the way the cursor went, whichever way the hero stands to it)
    trailed(c.clicked, input.mouse.x, input.mouse.y);
    pull.x = input.mouse.x - c.clicked.x;
    pull.y = input.mouse.y - c.clicked.y;
    const way = onGround(pull.x, pull.y, cameraYaw());
    return draggedTo(pull, delta(Math.atan2(way.x, way.z), bearing(player, player.aim)), brace.pulled) ?? brace.pulled;
  }
  const high = looksHigh(-viewPitch() * 180 / Math.PI, brace.high);
  if (high !== !!brace.high) {
    brace.high = high;
    brace.pulled = undefined;
    pull.x = pull.y = 0;
  }
  const picked = pulledTo(pull, brace.pulled) ?? brace.pulled;
  // (only across: up and down are where he looks)
  return picked === 'right' || picked === 'left' ? picked : undefined;
}
/** The strike held when nothing else is asked for: straight through, or from overhead at a foe he looks up at. */
const waiting = (brace: Brace): Strike => (brace.high ? 'overhead' : 'poke');

/** How far a pair's overhead has gone through the eyes (its swing, `ONE_POWER`, both weapons upright before him at
 *  0.872, landing at 0.9) at `beat` (1 it lands, 2 it's over). It fades straight up from rest into the raise: taken
 *  through the swing's whole lift in a tenth of a second, the hands left the view, came back butt ends first and filled
 *  both its sides. */
function pairChop(beat: number): number {
  // (it stops in the foe, the blades still in view: gone on under the frame, the view stood empty till his next cut)
  if (beat >= 1) return 0.9 + 0.035 * smooth(Math.min(1, (beat - 1) * 3));
  return PAIR_RAISED + (0.9 - PAIR_RAISED) * Math.max(0, (beat - 0.55) / 0.45) ** 1.5;
}
const PAIR_RAISED = 0.872;

/** Whether a pair's press may still turn out a hold: down, and not yet past where its wind-up is stopped for one. */
function undecided(player: Player): boolean {
  const c = player.casting!;
  if (!player.driven || c.motion?.style !== 'dual' || c.motion.strike || c.fired || c.tapped || c.brace?.shown) return false;
  return !!c.brace || (!!c.key && player.keys.down(c.key) && c.t <= readyAt(c.motion, c.run ?? 0, c.fireAt));
}
/** When in a cut (s) it's stopped for a held strike: as its wind-up passes the strike's pose. */
const readyAt = (move: CleaveMove, run: number, fireAt: number): number => STRIKES[strikeOf(move)].takes * (fireAt - run) + run;

/** how far along the weapon its mark is put through his own eyes, and how far from the middle of the body it may be (a share of
 *  its radius), and between which heights on it (shares of its own) */
/** how far up a blow's mark goes from where the blade met the body to its tip's height, as the others see it */
const TIPWARD = 0.55;
/** how far under a foe's neck it goes at most (m) */
const UNDER_NECK = 0.1;
/** how far round to the side the blade came from a wound is opened (shares of its way to the way into the body) */
const CAME_FROM = 0.7;
const MARKED_ALONG = 0.7, MARKED_OFF = 0.26, MARKED_FROM = 0.35, MARKED_TO = 0.86;
const _from = new Vec3(), _to = new Vec3();
/** Where a blow's mark goes through his own eyes: on the body, where his weapon is drawn over it. (Put where the others see the
 *  blade meet it, it hung beside the foe's head or on its belly while the blade crossed its face: his arms have a lens of
 *  their own.) */
function markInView(player: Player, hand: number, middle: Vec3, foe: Enemy): Vec3 {
  const swung = player.model.swung ?? [], blade = swung[hand] ?? swung[0];
  if (!blade) return middle;
  blade.from.getWorldPosition(_from);
  seenFromArms(_from.lerp(blade.to.getWorldPosition(_to), player.casting?.motion?.strike === 'poke' ? 0.97 : MARKED_ALONG), _to);
  const eye = G.camera.getWorldPosition(_from), far = middle.distanceTo(eye);
  const at = _to.sub(eye).normalize().multiplyScalar(far).add(eye).sub(middle), near = eye.clone().sub(middle).setY(0).normalize();
  at.add(middle);
  keepOn(at, middle, foe);
  at.sub(middle);
  // (on the side of it he sees: at its middle it was inside it)
  return at.add(middle).addScaledVector(near, foe.radius * 0.8);
}
/** Keeps a blow's mark on the body: narrower above its shoulders. (Struck through an arm held out, or as it passed over a
 *  shoulder, the mark hung in the air beside it.) */
function keepOn(at: Vec3, middle: Vec3, { worldY, height, radius }: Enemy): void {
  at.y = clamp(at.y, worldY + MARKED_FROM * height, worldY + MARKED_TO * height);
  const x = at.x - middle.x, z = at.z - middle.z, across = Math.hypot(x, z);
  const most = radius * MARKED_OFF * (at.y > worldY + 0.7 * height ? 0.4 : 1);
  if (across <= most) return;
  at.x = middle.x + x * most / across;
  at.z = middle.z + z * most / across;
}

/** A press made while his last cut was still finishing: what its button has been pulled since, and where it was clicked from
 *  above. It's the next cut's. (Put down to the cut finishing, a Maul's slow one lost him the side he pulled to.) */
interface Early { x: number; y: number; clicked?: { x: number; y: number } }
const early = new WeakMap<Player, Early>();

/** This frame of such a press heard. */
function hearEarly(player: Player): void {
  const key = player.casting?.key;
  if (!player.driven || !key) return;
  if (!player.keys.down(key)) { early.delete(player); return; }
  const next: Early = early.get(player) ?? { x: 0, y: 0 };
  early.set(player, next);
  if (viewMode() !== 'top') pullBy(next, input.look.x, input.look.y);
  else if (!input.touchMode) next.clicked ??= { x: input.mouse.x, y: input.mouse.y };
}

const skill: InstantSkill = {
  anim: 'swing',
  over: hearEarly,
  brace(player, _def, dt) {
    const c = player.casting!, brace = c.brace;
    // (a pair's own cut is stopped for a held strike too: from the owner, "any other combination messes it up")
    if (!c.motion || !player.gear.weapon || !(chains(player, c.motion) || c.motion.style === 'dual')) return false;
    // (from the press on: a pull begun with it was lost until the pose was up)
    const pressed = c.pull ? undefined : early.get(player), pull = c.pull ??= { x: pressed?.x ?? 0, y: pressed?.y ?? 0 };
    if (pressed) {
      c.clicked ??= pressed.clicked;
      early.delete(player);
    }
    if (player.driven && !c.brace && !c.clicked && !c.motion.strike && viewMode() === 'top' && !input.touchMode) {
      c.clicked = { x: input.mouse.x, y: input.mouse.y };
    }
    if (player.driven && viewMode() !== 'top') pullBy(pull, input.look.x, input.look.y);
    if (!brace) {
      if (!player.driven || !c.key) return false;
      // (up once, its press was a tap: down again is the next cut's. Taken for this one's, a slow tap in a run of them could
      // hold it up as a thrust, and the tap after call that off as a feint)
      if (!player.keys.down(c.key)) {
        c.tapped = true;
        hearEarly(player);
        return false;
      }
      if (c.tapped && !c.motion.strike) hearEarly(player);
      if (c.motion.strike) {
        // (pressed again before it lands, a feint: back to ready and nobody struck, from the owner: "if I hold, then
        // release , but hold again before strike lands, the strike should not land")
        player.holdReady(c.motion.strike);
        return true;
      }
      const at = readyAt(c.motion, c.run ?? 0, c.fireAt);
      // (only as the wind-up passes the pose: pressed again past it, the sword went back up)
      if (c.tapped || c.t > at || c.t + dt < at) return false;
      player.holdReady(strikeOf(c.motion));
      return true;
    }
    brace.held += dt;
    brace.since += dt;
    if (player.driven && !brace.peak && !brace.let && brace.held >= BRACE.peak && powerReady(player)) player.reachPeak();
    if (!player.driven) return true;
    if (player.local) fightsNow(landsAhead(brace.strike));
    const held = !!c.key && player.keys.down(c.key);
    if (!held) brace.let = true;
    // (let go before it was settled, it's what a hold makes by itself)
    if (!brace.let || (!brace.chosen && !c.motion.strike && brace.held >= BRACE.tap)) {
      if (!brace.let) brace.pulled = drawn(player, c, brace);
      // (told from a tap first: a tap's own cut goes on from where it was stopped)
      const picked = brace.pulled ?? (brace.held < BRACE.unasked && !brace.let ? undefined : asked(player) ?? waiting(brace));
      brace.chosen ||= picked !== undefined;
      const strike = picked === 'poke' ? lowStrike(player.gear.weapon, player.gear.offWeapon) : picked;
      if (strike && strike !== brace.strike) player.holdReady(strike);
    }
    if (brace.let && !brace.changed && !c.motion.strike && brace.held < BRACE.tap) {
      c.brace = undefined;
      return false;
    }
    if (!brace.shown && brace.held >= BRACE.tap) player.showReady(brace.strike);
    let promised: Enemy[] = [];
    if (player.local) {
      const def = c.skill.def as Def;
      promised = showPower(player, brace.strike, player.charge?.peak ?? 0, foe => powerReach(player, def, foe ?? meant(player, seeks(player, def, brace.strike))));
    }
    if (!brace.let || brace.since < settling(brace)) return true;
    // (let go in a charge, it waits for the end of it and lands on what the charge gathered)
    if (player.dash?.open && player.dash.t < player.dash.dur - RUSH_LEAD) return true;
    const { strike } = brace, foe = meant(player, seeks(player, c.skill.def as Def, brace.strike));
    const motion: CleaveMove = { style: c.motion.style, cut: strike === 'overhead' ? 'overhead' : 'hew', side: strike === 'left' ? -1 : 1,
      strike, power: heldPower(brace.held), ...brace.peak ? { peak: true } : {} };
    const target = foe?.pos.clone() ?? player.aim.clone();
    player.letStrike(c.skill, motion, target, strike === 'overhead' ? DRIVE : strike === 'left' ? RETURN : OPEN, foe);
    swings.set(target, { foe, side: motion.side, landed: false,
      ...brace.peak ? { promised } : {} });
    return true;
  },
  hits(rawDef) {
    const { damage, combo } = rawDef as Def;
    return [OPEN, DRIVE, WHEEL].map((i, n) => ({
      per: ['hit', 'finisher', 'sweep'][n], base: damage * combo.cuts[i].damage, type: 'physical',
      // (`scale` in `strikeOnce`: a sword's edge that meets a body with little of its cut behind it)
      ...n ? {} : { least: 0.2, note: `held, up to ${Math.round(BRACE.power * 100)}% more; a cut that only grazes, less` },
    }));
  },
  form(player, def, target) {
    const last = player.combo, { combo, range } = def as Def;
    const linked = last && G.time <= last.until;
    const aim = bearing(player, target), move = player.moveHeading, across = crossStep(player, aim);
    // With the pointer still on the old line, push across it to pick another foe. Back stays an escape.
    const steer = linked && move !== undefined && viewMode() === 'top' && !player.dash
      && angleBetween(aim, last.facing) < combo.turn && angleBetween(move, aim) >= combo.turn
      && angleBetween(move, aim) < 2.25;
    const reach = range + combo.cuts[linked ? RETURN : OPEN].step;
    const chosen = steer ? ahead(player, move, reach, true) : undefined;
    // Bias between nearby foes towards the step, keeping a directly pointed foe first.
    const kept = !across ? stillOn(player, aim, reach) : undefined;
    const foe = openedBy(player, reach) ?? chosen ?? kept ?? ahead(player, aim + (viewMode() === 'top' ? across * 0.32 : 0), reach);
    if (foe) chainedOn.set(player, { foe, aim, at: G.time });
    else chainedOn.delete(player);
    if (chosen) target.copy(chosen.pos);
    const angle = bearing(player, foe?.pos ?? target);
    const remaining = turnTo(player, angle);
    const redirect = linked ? delta(player.facing, last.facing) + remaining : remaining;
    // A turn leads with its new side. On a straight line, strafe to choose the
    // cutting hand and carry the last blow across the target rather than down.
    const strafe = Math.abs(across) >= 0.6;
    const turn = strafe && Math.abs(redirect) < combo.turn ? across : redirect;
    const form = !linked ? OPEN : last.form === OPEN ? RETURN
      : Math.abs(redirect) >= combo.turn || strafe ? WHEEL : DRIVE;
    const cut = combo.cuts[form];
    const wind = def.castTime * cut.time * cut.fireAt / player.haste;
    const pivotTime = !player.dash && viewMode() === 'top' ? turnTime(Math.abs(remaining)) : 0;
    const retreat = move !== undefined && angleBetween(angle, move) > 2.25;
    // Start pushing as soon as the next step is in reach. The last
    // part of the turn decelerates over that step, not before it.
    const load = pivotTime ? Math.max(0, (Math.abs(remaining) - pushAngle(player)) / TURN_RATE) : 0;
    const track = foe && !retreat ? approach(player, foe, load, wind) : undefined;
    const motion = chooseMove(styleOf(player), form, turn, track?.distance ?? 0, retreat, linked ? last.finish : undefined);
    // (one weapon opens its next chain from the side the turning cut left it on: from the other, the blade had to cross
    // him in four frames, and it read as a whip round his own legs)
    if (swords(player) || motion.style !== 'dual') {
      const next = freeHand.get(player);
      if (!linked && next && G.time <= next.until && !strafe && motion.cut !== 'reverse') motion.side = next.side;
      freeHand.delete(player);
    }
    if (motion.style === 'dual' && foe && motion.cut === 'reverse') {
      const step = turnState(player).step;
      motion.tight = step?.foe === foe ? step.tight : tightTurn(player, foe);
      // The loaded foot chooses the turn. If the old edge is already
      // following it round, let the opposite arm come through below it.
      if (step?.foe === foe && step.sweepAt !== undefined && swords(player)) motion.side = passSide(player, step);
    }
    // A closing or crossing pair still needs the travelling attack.
    // Check both marks through the exit before committing the feet.
    let stroke: SwordStroke | undefined;
    if (player.gear.weapon === 'Sword' && (motion.style === 'single' || motion.style === 'shield')
        && !retreat && foe?.def.model === 'brute' && foe.hasRig
        && (linked || (!foe.action && G.time >= (swordRecovery.get(player) ?? -Infinity)))) {
      const gap = gapTo(player, foe), vx = foe.vel.x - player.vel.x, vz = foe.vel.z - player.vel.z;
      const drift = Math.hypot(vx, vz) * (wind + 0.08);
      if (gap - drift >= 0.22 && gap + drift <= 1.62) {
        stroke = new SwordStroke(wind, def.castTime * cut.time / player.haste - wind, gap);
      }
    }
    // (through his eyes the cut from the belt is the chain's first: drawn below the view, its own way is never seen)
    /** (his hand is on its way up already, and needs no wind-up of its own) */
    const drawing = form === OPEN && !!player.sword?.fromDraw && !player.eyes;
    if (drawing) {
      motion.fromDraw = true;
      motion.side = -1;
    }
    // Share the transition out of idle with the final stride.
    // (another weapon stands in its guard, not down at his hip: its first cut leaves from there, and only one that comes
    // round from the last goes by the chain's own way)
    const comesRound = player.sword || G.time < (swordRecovery.get(player) ?? -Infinity);
    const preparation = comesRound && form === OPEN && !drawing
      && (stroke || swordChain(motion)) ? swordPreparation(wind) * (player.gear.twoHanded ? STILL_WOUND : 1) : 0;
    swings.set(target, { foe, steered: !!chosen, side: motion.side, landed: false, track, stroke, preparation });
    // After a missed turn the short head needs a full windup over
    // the approaching step. A linked return already has that lead.
    const gather = foe && !retreat && motion.style !== 'dual' && player.gear.weapon === 'Mace'
      && form === OPEN && motion.cut === 'reverse' ? load : 0;
    // Let the low carry turn first. Only overlap the gather with the
    // last part of the pivot so the rising line clears the planted leg.
    const overlap = motion.cut === 'reverse' ? 0.15 : 0.55;
    const plant = stroke ? pivotTime - wind * overlap : 0;
    const run = Math.max(preparation, plant, gather, Math.max(pivotTime, track?.end ?? 0) - wind);
    return { form, run, turn, motion };
  },
  pursue,
  strike(player) {
    const swing = swings.get(player.casting!.target);
    return !!swing && (swing.confirmed = sampleCut(player));
  },
  followThrough(player) {
    const c = player.casting!, swing = swings.get(c.target);
    if (!swing || !c.motion) return;
    if (c.replay && !c.fired) {
      // The partner's pose may reach the victim just before the fire
      // message. Keep only visual contacts until the swing is confirmed.
      if (sampleCut(player) && swing.pass?.contacts.length) (swing.pending ??= []).push(...swing.pass.contacts);
    } else if ((swing.pass || swing.reached) && c.fired && sampleCut(player)) {
      deliver(player, c.skill.def, c.form, true);
    }
  },
  pose(player, _def, action) {
    const c = player.casting!, swing = swings.get(c.target);
    // Recovery affects the next windup, including when a room drives the hero.
    // A held pair can still become a tap until its brace is shown.
    const unsure = c.motion?.style === 'dual' && !!c.brace && player.driven && !c.brace.shown && !c.motion.strike;
    const chained = !unsure && chains(player, c.motion);
    const recovering = swing && c.motion && (chained || (player.gear.weapon === 'Sword' && c.motion.style === 'single'));
    if (recovering && (!player.eyes || chained)) swordRecovery.set(player, G.time + 0.3);
    if (!COMBAT_VIEW) return;
    const chop = downward(player, c.form);
    const heavy = chop || c.form === WHEEL, great = player.gear.twoHanded;
    if (chop) action.name = 'chop';
    action.form = c.form;
    action.turn = c.turn;
    const run = c.run ?? 0;
    if (c.motion) {
      action.hand = c.motion.side;
      // (hidden once begun, its blade went to the last cut's end and back within a wind-up, 129 degrees in a frame)
      action.undecided = !c.begun && undecided(player);
      if (!action.undecided) c.begun = true;
      // (a pair's press may yet be a tap, whose cut is its own: raised for a few frames and dropped, both arms jumped. Through
      // the eyes it stays where its own cut has it: an overhead pressed in its raise lost its right weapon for three frames)
      if (!player.eyes || chained) {
        action.cleave = cleaveBeat(c.motion, c.t, c.fireAt, c.dur, run, swing?.next ?? 0);
        action.cleave.releasing = swing?.releasing;
        action.cleave.brace = c.brace;
        action.cleave.chained = chained;
        // (its overhead is a cut like the others, with none of Power Strike's end: held there, his arm turned over as it let go)
        if (chained && (player.eyes || !player.sword)) action.name = 'swing';
        // (read once, as the cut begins: his lunge and his foot's place are both set by it)
        if (swing && swing.room === undefined && !c.brace) {
          const foe = swing.foe?.alive ? swing.foe : undefined;
          swing.room = foe ? clamp((Math.hypot(foe.pos.x - player.pos.x, foe.pos.z - player.pos.z) - 0.85 - bulk(foe) - 2 * standsOff(player, foe)) / 0.6, 0, 1) : 1;
        }
        action.cleave.room = swing?.room;
        if (recovering) {
          action.cleave.response = swing.response = {};
          action.cleave.stroke = swing.stroke?.at(c.t - run, false, chainLink(c.motion));
          if (swing.stroke && !chains(player, c.motion) && swing.foe?.alive && swing.foe.hasRig) action.cleave.partner = swing.foe.model.joints;
          // (the chain's arm drives on through: giving at the first graze, it threw the overhead's blade back up as it fell)
          if (swing.stroke && swing.pass?.pressure && !chains(player, c.motion)) {
            const load = Math.min(1, swing.pass.pressure / 0.055);
            const fade = clamp((1.62 - action.cleave.beat) / 0.32, 0, 1);
            action.cleave.resistance = load * fade * 0.48;
          }
        } else if (swing && player.gear.weapon === 'Sword' && player.gear.offWeapon === 'Sword') {
          action.cleave.response = swing.response ??= {};
        }
        // Only the drawn arm fits around its neighbours. The room's hero has a tip and a palm.
        nearby.length = 0;
        queryFoeRadius(player.pos.x, player.pos.z, 3.1, nearby);
        // (one flying is off the blade already: his arm was fitted round it as it rose, and the tip flicked up 20 cm for a frame)
        const witnesses = nearby.filter(e => e.alive && !e.spawning && !e.buried && !e.ally && !e.tossed && !e.carried);
        // (the chain cuts through the foe it's aimed at: held out of its body, the arm lifted the overhead's blade off the
        // Brute's shoulder as it fell, and the blow landed with the point 50 degrees above where it was swung)
        // A pair must clear the same target from the limb solver as from
        // the body solver. Otherwise each hand steers around its own victim.
        const cutsThrough = (e: Enemy) => e === swing?.foe && (chained || pairCuts(player, e, c.motion));
        action.cleave.neighbours = witnesses.filter(e => !cutsThrough(e)).flatMap(e => e.hasRig && e.model.joints ? [e.model.joints] : []);
        // During the close opener resolve against the posed rig. The
        // navigation capsule extends well past the lower chest.
        action.cleave.bodies = witnesses.filter(e => !cutsThrough(e) && (!action.cleave?.stroke || e !== swing?.foe))
          .map(e => ({ ...surface(e), height: (e.duckedTop ?? e.worldY + e.height) - e.worldY }));
        nearby.length = 0;
        const turn = turns.get(player);
        const step = turn?.at === G.time && !(chained && c.motion.style === 'dual') ? turn.step : undefined;
        if (step) action.cleave.pivot = step;
        // A queued cut poses at t=0 in the *same* tick that finished
        // the release. Waiting for its first pursue() lost one frame
        // of the pass and sent both arms back to the ordinary guard.
        if (step?.sweepAt !== undefined && swing) {
          const phase = Math.min(0.48, (G.time - step.sweepAt) / 0.4);
          const side = passSide(player, step);
          if (c.fired) action.cleave.sweep = { side, t: phase, tight: step.tight };
          else if (swing.foe === step.foe && swing.side === side && c.form !== DRIVE) {
            swing.sweep ??= { step, start: c.t, phase };
            action.cleave.next = turnTo(player, bearing(player, step.foe.pos));
          }
        }
        if (!action.cleave.sweep && swing?.sweep) {
          const { step: planted, start, phase } = swing.sweep;
          const { side, tight } = planted;
          const t = sweepTime(c.t, start, phase, c.fireAt, c.dur);
          action.cleave.sweep = { side: swing.side, tight, t };
          if (action.cleave.timing) {
            // Continue the same measured pass across the change of cast.
            action.cleave.timing.pass = sweepTime(c.t + PAIR_PREVIEW, start, phase, c.fireAt, c.dur);
          }
          // Steering can leave this foot behind mid-turn. Carry the pose
          // round with the actual facing, without steering at the old foe.
          if (!step && planted.weight > 0 && t < 1) {
            const angle = (player.facing - planted.start) * side;
            const progress = clamp(angle / planted.arc, planted.phase, 1);
            const weight = Math.sin(Math.PI * progress) ** 2 * (1 - smooth(clamp((t - 0.6) / 0.4, 0, 1)));
            action.cleave.pivot = { side, carry: planted.carry, weight, phase: progress, angle };
          }
        }
        if (!c.fired && !c.replay && c.t >= c.fireAt) {
          // Check the striking hand alone in a pair. Freezing both
          // hands and the chest here makes the trailing blade jump.
          if (!chained && c.motion.style !== 'dual' && (player.gear.weapon === 'Mace' || c.motion.style === 'maul')) action.cleave.beat = 1;
        }
        if (c.motion.style === 'dual') action.name = 'swing';
        action.cleave.landed = !!swing?.landed;
        const goesRound = c.motion.peak && !c.brace && sweepsRound(c.motion.strike) ? c.motion.strike : undefined;
        if (goesRound) {
          action.cleave.across = powerSweep(goesRound, c.t - c.fireAt, c.fireAt * (1 - STRIKES[goesRound].beat), paceOf(player.gear.weapon));
          // (kept off each body and its limbs as an ordinary cut is, the head hung before them, then jumped past)
          action.cleave.bodies = action.cleave.neighbours = [];
        }
        // (nobody it meets checks it: it goes on through them all)
        if (swing?.impact && !goesRound) {
          const { at, hold } = swing.impact;
          const age = c.t - at;
          const contact = checkedBeat(c, swing.impact, run, dragOf(!!player.gear.twoHanded, player.weaponStyle === 'dual'));
          if (chained) bitten(action.cleave, contact, biteOf(player.gear.weapon));
          else if (c.motion.style === 'dual') action.cleave.beat += PAIR_BITES * (contact - action.cleave.beat);
          else if (player.gear.weapon === 'Mace' || c.motion.style === 'maul') action.cleave.beat = contact;
          else action.cleave.beat += 0.18 * (contact - action.cleave.beat);
          // Momentum compresses the shoulder while the hand is checked.
          const yieldTime = Math.max(0.001, Math.min(0.125, (c.dur - at) * 0.68));
          action.cleave.resistance = Math.min(1, hold / 0.045) * Math.sin(Math.PI * Math.min(1, age / yieldTime));
        }
        const e = swing?.foe;
        if (e && !player.eyes && !chained && c.motion.style === 'dual' && c.form !== DRIVE && !e.boss) {
          // Hold the line through recoil. Following the knocked-back target
          // with the hand would turn the edge back into it a second time.
          if (!swing.landed && e.alive) {
            const centre = swing.pairTarget ??= new Vec3();
            const trunk = e.model.joints?.chest, head = e.model.head;
            if (trunk) trunk.getWorldPosition(centre);
            else if (head) head.getWorldPosition(centre).lerp(e.obj.position, 0.25);
            else centre.set(e.pos.x, e.worldY + e.height * 0.67, e.pos.z);
          }
          action.cleave.pairTarget = swing.pairTarget;
        }
        if (e && chained && player.eyes && !swing.landed) swing.aside = delta(Math.atan2(e.pos.x - G.camera.position.x, e.pos.z - G.camera.position.z), lookingTo());
        action.cleave.aside = swing?.aside;
        if (swing) swing.seen = action.cleave.stroke?.beat ?? action.cleave.beat;
        if (!chained && player.gear.weapon === 'Mace' && c.motion.style !== 'dual' && e &&
          (c.fired || angleBetween(bearing(player, e.pos), player.facing) < 0.85) &&
          (swing.landed || (e.alive && !e.invulnerable))) {
          action.cleave.surface = surface(e);
        }
        if (e && player.gear.weapon === 'Sword' && c.motion.side > 0 && c.motion.cut !== 'overhead' && swordChain(c.motion)) {
          action.cleave.close = clamp((1.22 - gapTo(player, e)) / 0.68, 0, 1);
        }
        if (!chained && c.motion.style === 'maul' && swing && e) {
          // Keep the surface through the rebound even if a kill removes
          // the target or steering has already turned to the next one.
          if (!c.fired || swing.contact === undefined) {
            const top = e.worldY + e.height - player.obj.position.y;
            const gap = gapTo(player, e);
            const close = clamp((1.55 - gap) / 0.9, 0, 1);
            const reach = clamp((2.4 - gap) / 0.6, 0, 1);
            swing.contact = reach * clamp((top - 1.35) / 1.45 + 0.22 * close, 0.18, 0.84);
            swing.close = close;
          }
          if (swing.landed || (e.alive && !e.invulnerable)) {
            action.cleave.contact = swing.contact;
            action.cleave.close = swing.close;
          }
        }
        action.t = action.cleave.beat / 2;
        return;
      }
    }
    const out = c.dur - c.fireAt, k = c.t < c.fireAt ? (c.t - run) / (c.fireAt - run) : 1 + (c.t - c.fireAt) / out;
    const hold = chop && player.gear.weapon === 'Greataxe' ? 0 :
      (heavy ? 0.052 : 0.024) + (great ? 0.023 : 0) + (player.gear.weapon === 'Maul' ? 0.025 : 0);
    if (player.eyes && c.motion?.style === 'dual') {
      const held = swing?.impact ? checkedBeat(c, swing.impact, run, dragOf(!!player.gear.twoHanded, player.weaponStyle === 'dual')) : k;
      action.cutBeat = clamp(k + PAIR_BITES * (held - k), 0, 2);
    }
    if (chop && player.eyes && c.motion?.style === 'dual') {
      action.t = pairChop(clamp(k, 0, 2));
      return;
    }
    action.t = stroke(clamp(k, 0, 2), chop && action.name === 'chop', player.eyes, !!swing?.landed, Math.min(0.38, hold / out));
  },
  charging(player, def, _k, dt) {
    const c = player.casting!, form = c.form ?? OPEN;
    let swing = swings.get(c.target);
    if (!swing) {
      swing = { side: c.motion?.side ?? 1, landed: false };
      swings.set(c.target, swing);
    }
    const wind = c.t - (c.run ?? 0);
    const foe = swing.foe;
    if (foe && !swing.stroke && wind > 0 && c.fireAt - c.t < 0.16 && c.fireAt > c.t && gapTo(player, foe) <= (def as Def).range
        && lineClear(player.pos.x, player.pos.z, foe.pos.x, foe.pos.z, 0, 0.85)) {
      foe.anticipate(player.pos.x, player.pos.z);
    }
    // (the lone Sword's is heard once it goes, not as it is raised: a held strike's sounded as he stood waiting)
    const chained = chains(player, c.motion), go = chained ? (c.fireAt - (c.run ?? 0)) * STRIKES[strikeOf(c.motion!)].beat : 0;
    if (!swing.heard && !c.brace && wind > go) {
      swing.heard = true;
      // (he shows his wind-up by the weapon: a swirl round its raised tip hid it, and hung there on a pair like antlers)
      const down = downward(player, form) && player.weaponStyle !== 'dual';
      const pair = player.weaponStyle === 'dual';
      const lead = Math.max(0, c.fireAt - c.t);
      if (c.motion?.strike === 'poke') sfx.cleaveThrust(lead, !!player.gear.twoHanded);
      else sfx.cleave(lead, form >= DRIVE && !pair ? 2 : heftOf(player), down ? 0 : swing.side, pair ? form : undefined);
    }
    if (player.driven && !player.dash) pivot(player, swing, dt);
  },
  cast(player, rawDef, _target, _power, form = OPEN) {
    if (player.local) fightsNow(landsAhead(player.casting?.motion?.strike));
    // The remote cast began with the original run estimate. The owner's
    // fire message ends that approach even when it was cut short.
    const replay = player.casting;
    if (player.driven) {
      const swing = replay && swings.get(replay.target);
      // (a Power Strike that met nobody still breaks the ground, and is paid for)
      if (!swing?.confirmed && !replay?.motion?.peak) return;
      if (!swing) return;
      swing.confirmed = false;
    }
    if (replay?.replay && replay.motion && replay.t < replay.fireAt) replay.t = replay.fireAt;
    deliver(player, rawDef, form);
  },
};

function deliver(player: Player, rawDef: SkillDef, form: number = OPEN, follow = false): void {
  const replay = player.casting, stroke = replay && swings.get(replay.target);
  const def = rawDef as Def, cut = def.combo.cuts[form] ?? def.combo.cuts[OPEN];
  const facing = player.facing, p = player.pos, swing = player.casting?.motion?.side ?? player.model.swing ?? 1;
  const maul = player.gear.weapon === 'Maul';
  const blade = stroke?.pass?.contacts[0]?.name ?? player.gear.weapon;
  const axe = blade === 'Axe' || blade === 'Greataxe';
  const crossed = form === DRIVE && player.weaponStyle === 'dual';
  const mace = player.weaponStyle !== 'dual' ? player.gear.weapon === 'Mace'
    : crossed ? player.gear.weapon === 'Mace' || player.gear.offWeapon === 'Mace'
    : (swing > 0 ? player.gear.weapon : player.gear.offWeapon) === 'Mace';
  const chop = downward(player, form) && !crossed, heavy = chop || crossed || form === WHEEL;
  // The first part of the turning arc crosses the old line, before the weapon reaches the new target.
  const middle = form === WHEEL ? facing - swing * 0.32 : facing;
  const tint = crossed ? 0xffb455 : chop ? 0xff9338 : form === WHEEL ? 0xffce66 : form === RETURN ? 0xffb344 : 0xffe1ad;
  let landed = 0;
  const active = player.casting;
  const paired = player.weaponStyle === 'dual';
  const pause = active && chains(player, active.motion) ? chop ? CROWNED : CAUGHT : paired ? (crossed ? CROSS_CAUGHT : PAIR_CAUGHT) : chop ? 0.055 : 0.033;
  const force = maul ? POISE.maul : mace ? POISE.mace : paired ? POISE.dual : player.gear.twoHanded ? POISE.great : POISE.blade;
  // (the chain's overhead rocks him back off his feet: folded forward, he fell onto a hero standing this near)
  const impact: Impact = { at: G.time, down: chop && !chains(player, player.casting?.motion), hold: 0,
    buckle: chop && chains(player, player.casting?.motion) ? player.gear.twoHanded ? 3 : 1.9 : undefined };
  let material: 'stone' | 'armour' | 'body' = 'body';
  let strongest = -1;
  // A crossing finish may land with either edge. Only that hand spends
  // its momentum. The swing and collision gates above still come first.
  const pathOf = (edge: Contact) => (!paired || edge.hand === (swing < 0 ? 1 : 0) ? stroke?.path : stroke?.crossing)?.momentum;
  const strike = active?.motion?.strike, power = active?.motion?.power ?? 1;
  const strong = !!active?.motion && strongCut(active.motion);
  const peak = !!active?.motion?.peak && !!strike;
  if (peak && player.driven && !follow) payPower(player);
  const blow = peak ? { ...def, damage: powerBlow(player, strike).damage, arc: arcOf(strike) ?? (strike === 'overhead' ? cut.arc : POWER.each.across) }
    : { ...def, damage: def.damage * power, arc: arcOf(strike) ?? cut.arc };
  const struckNow = new Set<Enemy>();
  // (across the line to the middle of all it takes: off the one he turned to, at the end of a row, they all went on from him
  // more than aside. Those fly too: the line is taken once)
  if (active && peak && active.thrownFrom === undefined && stroke?.due?.size) active.thrownFrom = bearing(player, middleOf(stroke.due));
  const thrownFrom = active?.thrownFrom ?? facing;
  const hits = sweep(player, blow, middle, {
    stab: deep(strike), stabbed: peak ? POWER.each.back : undefined,
    contacts: (!player.driven && !follow ? stroke?.pending : stroke?.pass?.contacts) ?? [],
    reached: stroke?.reached,
    follow,
    knock: (peak ? powerBlow(player, strike).knock : (cut.knock ?? 0) * power) * (strong && !maul ? OPENED.push : deep(strike) ? OPENED.stab : 1), swing, lift: strike === 'under' ? 1.1 : heavy ? 0.56 : 0.23,
    scale: (_gap, edge) => {
      if (peak) return 1;
      if (!edge) return cut.damage;
      // (a thrust is driven by his weight: weighed by its swing's speed, it dealt a third)
      if (deep(strike)) return cut.damage;
      // (the chain's blow lands whole, wherever the head met the body)
      if (active && player.gear.weapon !== 'Sword' && chains(player, active.motion)) return cut.damage;
      const motion = pathOf(edge);
      if (!paired && edge.name === 'Sword') {
        return cut.damage * (motion?.single(edge.fraction) ?? 0);
      }
      return cut.damage * contactScale(edge.name, edge, motion?.scale(edge.fraction) ?? 1);
    },
    // (the lone Sword's chain: a slowed blade shoves less, and the foe goes the way the cut does. Read off the edge as
    // it met the body, the overhead threw a husk aside at 4.4 m/s and back at 2.4)
    // (a Power Strike's carries them off with it: shoved straight back, they fell against the way it was shown to go)
    way: active?.motion && (paired || chains(player, active.motion)) ? cutWay(active.motion, facing, strong && !maul && !peak) : undefined,
    // (rocked the way the weapon goes, however strong: shoved straight back, a post struck from the side by a held axe nodded
    // away from him as if from a poke)
    rocks: active?.motion && (paired || chains(player, active.motion)) ? cutWay(active.motion, facing, false) : undefined,
    // (from underneath, by its weight too: by its speed alone the Maul, the slowest, moved what it met the least. And a
    // one-handed poke by his own, driven in behind a point that hardly moves: it pushed a husk 10 cm)
    drive: active && chains(player, active.motion)
      ? edge => pathOf(edge)?.single(edge.fraction, strike === 'under' ? paceOf(player.gear.weapon) ** 2 : strike === 'poke' && !player.gear.twoHanded ? BEHIND_POKE : 1) ?? 1 : undefined,
    dealt(amount) { if (amount > 0) landed++; },
    mark(e, scale, dealt, edge, blow) {
      struckNow.add(e);
      if (edge && player.driven && !dealt) return;
      if (player.driven ? dealt > 0 : !e.invulnerable) {
        e.struckAt = G.time;
        if (edge && !paired && stroke?.response) stroke.response.singleHit = true;
        const motion = replay && swings.get(replay.target);
        if (motion && (!motion.foe || !motion.foe.alive)) motion.foe = e;
        // One weapon has one contact clock, even through a pack. Let
        // the firmest contact drive it, independent of query order.
        const stone = e.def.model === 'brute';
        const armoured = e.hero || e.boss || (e.def.heft ?? 1) > 1;
        const resistance = (stone ? 1.32 : armoured ? 1.1 : 0.72) * (e.alive ? 1 : 0.6);
        // Charge the contact only after damage was accepted. The same
        // impulse checks the striking arm and drives the victim's pose.
        if (edge) pathOf(edge)?.spend(resistance);
        if (edge && paired && active && player.driven && swords(player) && form === WHEEL) {
          freeHand.set(player, { side: edge.hand ? 1 : -1, until: G.time + active.dur - active.t + def.combo.grace });
        }
        if (resistance > strongest) {
          strongest = resistance;
          material = stone ? 'stone' : armoured ? 'armour' : 'body';
          // Leave the overhead enough of its recovery to clear the
          // shoulder before the next cut starts across the chest.
                    const catchTime = active && chains(player, active.motion) ? CATCHES : paired ? 1 : edge && edge.slice >= 0.045 ? (edge.impact ? 0.6 : 0.22) : 1;
          impact.hold = stroke?.stroke && !(active && chains(player, active.motion)) ? 0 : active ? heldFor(active, catchTime * pause, resistance, chop) : 0;
        }
        if (e.alive && !e.meter && !e.standIn && !e.boss && !e.def.dummy) {
          const windup = e.action;
          if (dealt > 0 && deep(strike) && e.dazed > 0) dazeEnemy(e, OPENED.after, player);
          // (the way of the weapon itself: a strong cut's knock goes nearly straight back)
          // (a Power Strike's own: flat on the ground, but off an upswing, which throws it up)
          const downed = dealt > 0 && peak && strike !== 'under' && active?.motion && !(yardBinds() && e.def.dummy)
            && (deep(strike) || strike === 'overhead' ? knockDown(player, e, { x: Math.sin(facing), z: Math.cos(facing) })
              : throwAside(player, e, cutWay(active.motion, thrownFrom, false, THROWN_ASIDE)));
          const pressure = downed ? 1 : dealt > 0 && maul && active?.motion
            ? topple(e, player, cutWay(active.motion, facing, false), (power - 1) / BRACE.power, form === DRIVE || form === WHEEL, force)
            : dealt > 0 && strong && open(e, player, strike === 'left' ? -1 : 1) ? 1 : dealt > 0 ? stagger(e, player, form === DRIVE || form === WHEEL, force) : 0;
          if (peak && dealt > 0) stopWindup(player, e);
          const weight = (deep(strike) ? OPENED.stab : 1) * (heavy ? paired ? 1.6 : player.gear.twoHanded ? 2 : 1.6 : maul || mace ? 1.15 : paired ? 0.9 : 1) * (0.88 + 0.22 * pressure);
          const way = ((edge || stroke?.reached) && (blow?.rocks ?? blow?.dir)) ?? swingWay(p, e.pos, chop ? 0 : swing, 0.85, chop ? 1 : 0.6);
          // The head can already be deflected by the moving arm on
          // the contact frame. Start the check along the incoming arc.
          const incoming = !chop && edge?.posed && edge.name === 'Mace'
            ? swingWay(p, e.pos, swing, 0.94, 0.34) : undefined;
          const response = edge ? { ...impact, incoming, height: blow?.at, rise: edge.direction.y } : impact;
          // On a steep Mace contact the horizontal direction alone can
          // vanish. Let the shoulders absorb the measured downward motion
          // before the slower hip response takes over.
          const drop = chop && edge?.name === 'Mace'
            ? 0.3 * Math.max(0, -edge.direction.y) * Math.min(1, edge.impact / 0.09) : 0;
          e.reel(weight * (1 + drop), way, response, e.action ? null : windup,
            edge?.duration ? G.dt * (1 - edge.fraction) : G.dt);
        }
      }
      // The impact and recoil above affect the fight. The wound and sparks only follow the drawn weapon.
      if (!COMBAT_VIEW) return;
      const met = edge?.point ?? (mace && !paired ? maceContact(p, surface(e), chop ? 0 : swing) : undefined);
      const trunk = e.model.joints?.chest;
      // (through his eyes in the effects' turn: his arms are put in the view only after the blow is dealt, and read before that
      // the weapon was where the others see it)
      // (the way a cut across goes by what it is: a contact's own direction is its slip over the body it met, any way at all)
      const cut = player.casting?.motion, side = cut && cutsRight(cut) ? -1 : 1;
      const told = !cut || cut.cut === 'overhead' || cut.strike === 'poke' || cut.strike === 'under' ? undefined
        : new Vec3(Math.cos(facing) * side, 0, -Math.sin(facing) * side);
      const mark = (hand: number, touch?: Vec3, split = false) => {
        const middle = trunk?.getWorldPosition(new Vec3()) ?? new Vec3(e.pos.x, met?.y ?? e.pos.y, e.pos.z);
        // (a dummy as it leans: struck again while it rocked from the last blow, it was marked where it stands upright)
        const leans = trunk ? undefined : e.model.head?.getWorldPosition(new Vec3());
        if (leans) { middle.x += (leans.x - middle.x) * 0.8; middle.z += (leans.z - middle.z) * 0.8; }
        const contact = touch ?? (!met ? met : player.eyes ? markInView(player, hand, middle, e) : new Vec3(met.x, met.y, met.z));
        // (and up towards the trail its tip drew: at the blade's middle, a greatsword's sparks flew at a hip and its light went
        // by at the chest)
        const tip = contact && !touch && !player.eyes && !chop && !maul && !mace ? player.model.swung?.[hand]?.to : undefined;
        if (contact && tip) {
          // (never over his neck: a long blade's tip is high as it leaves the last of them, and the gash was in the air by his ear)
          const neck = e.model.joints?.head.getWorldPosition(new Vec3()).y ?? e.worldY + e.height * 0.8;
          const raised = contact.y + (tip.getWorldPosition(new Vec3()).y - contact.y) * TIPWARD;
          contact.y = Math.min(raised, Math.max(contact.y, neck - UNDER_NECK));
        }
        if (contact && !touch && !player.eyes) keepOn(contact, middle, e);
        const y = contact?.y ?? e.worldY + e.height * (chop ? maul ? 0.94 : 0.84 : 0.55);
        const flank = chop ? 0 : -swing * 0.74;
        const point = contact ?? (maul || mace ? { x: e.pos.x + (Math.cos(facing) * flank - Math.sin(facing) * 0.6) * e.radius,
          z: e.pos.z - (Math.sin(facing) * flank + Math.cos(facing) * 0.6) * e.radius } : e.pos);
        const colour = hand === 1 ? 0x71deff : tint;
        const angle = edge ? Math.atan2(edge.direction.x, edge.direction.z) : facing + swing * 0.85;
        const size = paired ? split ? 0.64 : heavy ? 1.05 : 0.8 : (heavy ? 1.45 : 0.9) * (player.gear.twoHanded ? 1.45 : 1);
        // (a dummy has no chest to ride on: left where its head was, the mark hung beside it as it rocked away)
        const at = new Vec3(point.x, y, point.z);
        const on = touch && e.model.joints ? woundedPart(e.model.joints, at) : trunk ?? e.model.head ?? e.obj;
        const blunt = touch || split ? (hand ? player.gear.offWeapon : player.gear.weapon) === 'Mace' : !!(maul || mace);
        const way = edge ? edge.direction.clone() : chop ? new Vec3(Math.sin(facing) * 0.3, -1, Math.cos(facing) * 0.3)
          : new Vec3(Math.sin(angle), 0, Math.cos(angle));
        if (way.lengthSq() < 1e-6) way.set(Math.sin(facing), 0, Math.cos(facing));
        way.normalize();
        // (straight on from him: taken from the point struck, a gash on the side of a skull faced him flat, all glow)
        const into = new Vec3(e.pos.x - p.x, 0, e.pos.z - p.z);
        if (into.lengthSq() < 1e-4) into.set(Math.sin(facing), 0, Math.cos(facing));
        into.normalize();
        const blade = player.model.swung?.[hand] ?? player.model.swung?.[0];
        const swept = sweptBy(player.model, blade);
        // (only where it goes the strike's own way: told as a return cut set off, it was the blade's drop into place, down a skull)
        const line = blunt ? undefined : swept && swept.way.dot(told ?? way) > 0.6 ? cutLine(swept.way, into, swept.length) : cutLine(told ?? way, into);
        strikeMark({ form: blunt ? 'crush' : 'cut', at, way, line, colour, on, chips: 0x8f887a,
          size: size * (0.8 + 0.4 * (power - 1)) * (peak ? strike === 'poke' ? 0.6 : 1.25 : 1) * (player.eyes ? player.gear.twoHanded ? 0.75 : 0.6 : 1) });
        if (line && dealt > 0) return { at, line, into, on };
      };
      // The body keeps only its latest wound. Write both descending cuts
      // together so the second hand cannot erase the first. A mace in
      // either hand contributes a flash but no cut.
      type Slash = ReturnType<typeof mark>;
      const leave = (first: Slash, second?: Slash) => {
        const slash = first ?? second;
        if (!slash) return;
        const { into, on } = slash;
        const both = first && second;
        const at = both ? new Vec3().lerpVectors(first.at, second.at, 0.5) : slash.at;
        const gap = both ? Math.abs((first.at.x - second.at.x) * into.z - (first.at.z - second.at.z) * into.x) : undefined;
        const line = both ? new Vec3(0, -1, 0) : slash.line;
        // (the body turns with the blow: opened straight before him, the wound was carried round out of his sight)
        const from = into.clone().addScaledVector(new Vec3(line.x, 0, line.z), CAME_FROM).normalize();
        openWound({ kit: e.model.kit.u, on: e.model.joints ? woundedPart(e.model.joints, at) : on, at, way: line, into: from,
          gap, tall: e.height, clear: e.radius * (player.eyes && !both ? 0.4 : 1),
          hard: (heavy ? 1.15 : 0.9) * (player.gear.twoHanded ? 1.15 : 1) });
      };
      const hand = edge?.hand ?? 0;
      if (player.eyes) addEffect({ update() {
        const pair = crossed && !cut?.strike && !!player.model.swung?.[1 - hand];
        leave(mark(hand, undefined, pair), pair ? mark(1 - hand, undefined, true) : undefined);
        return false;
      } });
      else if (cut && !cut.strike && !player.gear.twoHanded) {
        // Two descending weapons can leave two marks but the cast still
        // spends momentum, knocks back and pays damage only once.
        const atEdge = (i: number) => {
          const touch = edgeTouch(e, player.model.swung?.[i]);
          return touch && touch.gap <= (crossed ? 0.045 : 0.03) ? touch.point : undefined;
        };
        const first = atEdge(hand), second = crossed ? atEdge(1 - hand) : undefined;
        leave(first || !second ? mark(hand, first, !!second) : undefined,
          second ? mark(1 - hand, second, !!first) : undefined);
      } else leave(mark(hand));
    },
  });
  if (peak) for (const foe of landPower(player, def, strike, struckNow, !follow, stroke?.due)) (stroke && (stroke.struck ??= new Set()))?.add(foe);
  const cast = player.casting;
  if (cast && player.driven && !follow && leadsOn(form, cast.motion) && chains(player, cast.motion)) {
    player.combo = { form, facing, until: G.time + (cast.dur - cast.t) + def.combo.grace, finish: cast.motion && finishOf(cast.motion) };
  }
  if (cast?.motion && player.driven && !follow && form === WHEEL && !paired) {
    freeHand.set(player, { side: -cast.motion.side, until: G.time + cast.dur - cast.t + def.combo.grace });
  }
  if (player.driven ? !landed : !hits) return;
  const c = player.casting, motion = c && swings.get(c.target);
  const first = !motion?.landed;
  if (motion && c) {
    if (first) {
      motion.planted = paired && player.vel.lengthSq() < 0.16;
      motion.landedAt = c.t;
    }
    motion.landed = true;
    // The victim recovers in game time. His attacker can be slowed
    // mid-swing, so carry the contact on his own cast clock.
    if (first && strongest >= 0 && impact.hold) motion.impact = { ...impact, at: c.t };
  }
  sfx.cleaveBite(heftOf(player), form, maul ? 'maul' : axe ? 'axe' : mace ? 'mace' : undefined, material);
  if (first && player.local) addShake((chop ? 0.21 : heavy ? 0.17 : 0.065) * (maul ? 1.9 : player.gear.twoHanded ? 1.7 : mace ? 1.28 : 1),
    chop ? facing : facing + swing * 0.98);
  if (first && (form !== OPEN || maul)) {
    const x = p.x + Math.sin(facing) * 1.45, z = p.z + Math.cos(facing) * 1.45;
    // (the light over the blow, clear of both: in among the foe's ribs it burned them out, and at arm's length before him his
    // own collar and fist, brighter than the hit)
    const lit = { x: p.x + Math.sin(facing) * 1.15, z: p.z + Math.cos(facing) * 1.15 };
    flashFree({ pos: { x: lit.x, y: player.obj.position.y + 2.5, z: lit.z }, color: tint, intensity: (heavy ? 5 : 2.4) * (player.eyes ? 0.2 : 1), distance: 4, life: 0.18 });
    // (come down past the foe onto the ground: dust and chips, where a wheel of spokes stood in the floor)
    if (chop && !crossed && (maul || player.gear.twoHanded)) groundStruck(x, z, (maul ? 1.15 : 0.8) * (0.7 + 0.3 * power));
  }
  if (first && player.driven && c && leadsOn(form, c.motion)) {
    player.combo = { form, facing, until: G.time + (c.dur - c.t) + def.combo.grace, finish: c.motion && finishOf(c.motion) };
  }
  if (!player.sandbox) player.energy = Math.min(player.stats.maxEnergy, player.energy + (def.gain ?? 0) * landed);
}

export default skill;
