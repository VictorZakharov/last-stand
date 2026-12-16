// Rending Cleave: cut, return, then drive down the same line or turn through a new pack.
import { warBurst, warCharge } from '../../fx/warriorLight';
import type { ColorRepresentation, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { SwordStroke } from '../swordStroke';
import { CLEAVE, CLEAVE_STAGGER, POISE, PVP } from '../../data/balance';
import { BRAKE, stepVelocity } from '../../entities/movement';
import { chooseMove, swordChain, cleaveBeat, finishOf, maceContact, stride, strideSpeed, sweepTime, PAIR_PREVIEW, type CleaveBeat, type CleavePivot, type Stride, type Style } from '../cleaveMotion';
import { yardBinds, yardDashLen } from '../../game/yardBounds';
import { dazeEnemy, hitEnemy } from '../damage';
import { particles, col } from '../../fx/particles';
import { flashFree } from '../../fx/lights';
import { lineClear } from '../../world/navigation';
import { addShake, viewMode } from '../../core/renderer';
import { sfx, type Heft } from '../../core/audio';
import { clamp, rand, smooth } from '../../util';
import { angleBetween } from './slash';
import type { InstantSkill, Needs } from './types';
import { hurtProp, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { hurtsProps } from '../../net/role';
import type { Player } from '../../entities/player';
import type { SkillDef } from '../../types';
import type { Enemy } from '../../entities/enemy';
import { Poise, release, type Impact } from '../../entities/impact';
import { swingOn, swingWay, type Blow } from '../fling';
import { queryFoeRadius } from '../../world/foeGrid';
import { contactScale } from '../cleaveSlice';
import { BladePass, type Contact } from '../bladeContact';
import { SwingPath } from '../swingPath';

type Def = Needs<'damage' | 'range' | 'arc' | 'combo'>;
const { OPEN, RETURN, DRIVE, WHEEL } = CLEAVE;
const surface = (e: Enemy) => ({ x: e.pos.x, y: e.worldY, z: e.pos.z, r: e.radius, height: e.height });

/** How heavy what the hero swings is, for its sound: a blade in each hand, a one-hander, a great weapon. */
export const heftOf = (player: Player): Heft => (player.weaponStyle === 'twoHanded' ? 2 : player.weaponStyle === 'dual' ? 0 : 1);

/** The target vector belongs to just this cast, including one buffered during recovery. */
interface Swing {
  foe?: Enemy; steered?: boolean; landed: boolean; side: number; track?: Stride; next?: number; blocked?: number;
  contact?: number; close?: number;
  impact?: Impact;
  releasing?: boolean;
  response?: CleaveBeat['response'];
  stroke?: SwordStroke;
  /** Bearing chosen as the single Sword leaves the windup. */
  line?: number;
  yielding?: boolean;
  path?: SwingPath;
  crossing?: SwingPath;
  confirmed?: boolean;
  pass?: BladePass;
  pending?: Contact[];
  planted?: boolean;
  landedAt?: number;
  refit?: boolean;
  sweep?: { step: Step; start: number; phase: number };
}
const swings = new WeakMap<object, Swing>();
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
function stagger(e: Enemy, player: Player, finish: boolean, force: number): number {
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
const nearby: Enemy[] = [];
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
const downward = (p: Player, form?: number) => form === DRIVE || (p.gear.weapon === 'Maul' && form === OPEN);
const bearing = (p: Player, to: { x: number; z: number }) => Math.atan2(to.x - p.pos.x, to.z - p.pos.z);
const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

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

const gapTo = (p: Player, foe: Enemy) => Math.hypot(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z) - foe.radius;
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

/** Fit the step to the target's near edge at contact. A charging foe covers
 *  part of the distance itself. Shorten the same trajectory to intercept it. */
function stopShort(p: Player) {
  if (p.weaponStyle === 'dual') return p.gear.weapon === 'Sword' && p.gear.offWeapon === 'Sword' ? 1.65 : 1.38;
  switch (p.gear.weapon) {
    case 'Sword': return 1.49;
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
  const distance = gapTo(p, foe) - stopShort(p);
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
  const run = p.weaponStyle === 'oneHanded' && !p.eyes ? clamp((distance - 1.8) / 1.6, 0, 1) : 1;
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
  let gap = gapTo(p, foe) - stopShort(p), time = 0;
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
  if (!changed && !blocked && foe && gapTo(p, foe) > stopShort(p) + 0.28) return;
  const wind = c.fireAt - run;
  const load = Math.max(0, (turn - pushAngle(p)) / TURN_RATE);
  const track = changed && foe && !blocked ? approach(p, foe, load, wind) : undefined;
  const need = Math.max(wind, turnTime(turn), track?.end ?? 0);
  const saved = c.fireAt - c.t - need;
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
  return gap - 0.3 * Math.max(0, closing) < stopShort(p) + 0.14 || crowded(foe);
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
  if (p.eyes || p.gear.weapon !== 'Sword' || p.weaponStyle !== 'oneHanded'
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

/** A step is a steering request. The same acceleration, foot prediction, wall and crowd rules
 *  as running apply. Never push into the foe or pull the player out of a retreat. */
function pursue(p: Player, raw: SkillDef, goal: Vec3, continuing: boolean): void {
  const c = p.casting!, def = raw as Def, swing = swings.get(c.target);
  if (!swing) return;
  const aim = bearing(p, p.aim);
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
    const next = continuing && swing.landed && ahead(p, aim, def.range + def.combo.cuts[p.combo ? RETURN : OPEN].step);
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
  } else if (!foe?.alive || (!swing.steered && angleBetween(aim, bearing(p, foe.pos)) > STEP_CONE)) {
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
  // new step loads. Predict the facing at push-off using the same lead
  // as the paired pose. A pointer reversal cannot borrow the old turn.
  const turn = turns.get(p);
  const opening = !release ? 0 : swing.response?.pair && turn && !turn.step
    ? Math.max(0, Math.sign(next) * turn.speed * PAIR_PREVIEW) : 0.16;
  if (angleBetween(angle, p.facing) > pushAngle(p) + opening && viewMode() === 'top') {
    goal.set(0, 0, 0);
    return;
  }
  // If a foe closes all the way to the chest, give the next
  // windup a short settling step. Never counter a movement input.
  if (swing.stroke && !c.fired && gapTo(p, foe) <= 1.62) return;
  if (!c.fired && swordRoom(p, foe, goal, c.fireAt - c.t)) return;
  const maul = p.gear.weapon === 'Maul';
  const mace = p.gear.weapon === 'Mace' && p.weaponStyle !== 'dual';
  const space = maul ? 1.5 : mace ? 1.08 : p.gear.twoHanded ? 1.26
    : p.gear.weapon === 'Axe' ? (p.weaponStyle === 'dual' ? 1.16 : 0.95) : 0;
  const short = space - gapTo(p, foe);
  // The Brute can walk through the checked head during recovery.
  // Give ground after contact before folding the elbows past it.
  if (short > 0 && (!c.fired || maul || mace) && !p.rooted && !p.dash && goal.lengthSq() < 0.001) {
    const ease = clamp((c.fired ? c.t - c.fireAt : c.fireAt - c.t) / 0.13, 0, 1);
    const back = Math.min(3.6, short * 7) * ease;
    goal.set(-x * back, 0, -z * back);
    return;
  }
  const reach = stopShort(p), brakeAt = reach - 0.15;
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
  const pivot = !p.eyes && p.weaponStyle === 'oneHanded' && p.gear.weapon === 'Sword'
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
  if (!p.eyes && c.motion?.style === 'single' && p.gear.weapon === 'Sword'
      && c.t >= run + 0.5 * (c.fireAt - run)) swing.line = angle;
  rotateInto(p, turnTo(p, angle), dt);
  swing.next = turnTo(p, angle);
}

/** Sparks where the blade bites. */
export function sparks(x: number, y: number, z: number, color: ColorRepresentation, n = 10): void {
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
interface SweepOpts {
  knock?: number; type?: 'physical' | 'fire' | 'lightning'; swing?: number; lift?: number; blow?: Blow;
  /** what shows where it lands on a foe, in place of a blade's sparks (a fist's), `k` its damage's share (`scale`) */
  mark?: (e: Enemy, k: number, dealt: number, contact?: Contact, blow?: Blow) => void;
  contacts?: Contact[];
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
  const foes = opts.contacts?.map(c => c.foe) ?? [];
  if (!opts.contacts) queryFoeRadius(p.x, p.z, def.range, foes);
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    if (!e.alive) continue;
    const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz);
    if (d > def.range + e.radius) continue;
    if (!opts.contacts && (opts.meets ? !opts.meets(e) : d > e.radius + 0.6 && angleBetween(Math.atan2(dx, dz), facing) > def.arc / 2)) continue;
    const contact = opts.contacts?.[i];
    const swing = opts.swing ?? 1;
    const blow = contact ? bladeBlow(p, contact, swing) : opts.blow ?? { dir: swingWay(p, e.pos, swing), lift: opts.lift ?? 0.3, on: swingOn(p, e.pos, swing, e.radius) };
    const k = opts.scale ? opts.scale(d - e.radius, contact) : 1;
    const sharp = opts.sharp?.(d - e.radius, e);
    const dealt = hitEnemy(e, def.damage * k, { by: player, skill: def, sharp, tags: def.tags, type: opts.type ?? 'physical', knock: opts.knock, from: p, blow });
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
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (d > def.range + o.r || (d > o.r + 0.6 && angleBetween(Math.atan2(dx, dz), facing) > def.arc / 2)) continue;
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

/** Judge the moving edge after IK. Keep testing after first contact while
 *  the cast owns the hand. A newly queued attack has a fresh BladePass. */
function sampleCut(player: Player): boolean {
  const c = player.casting!, swing = swings.get(c.target);
  if (!swing || c.t < (c.run ?? 0)) return false;
  const dual = c.motion?.style === 'dual';
  if (c.fired && (!swing.pass || c.t - c.fireAt > (c.dur - c.fireAt) * 0.42 + G.dt)) return false;
  const blades = player.model.swung, hand = dual && swing.side < 0 ? 1 : 0;
  const path = swing.path ??= new SwingPath();
  const single = c.motion?.style === 'single' && player.gear.weapon === 'Sword' && !player.eyes;
  const measure = single || (dual && player.gear.weapon === 'Sword' && player.gear.offWeapon === 'Sword'
    && (player.eyes || swing.response?.pair)) ? G.time : undefined;
  const ready = path.track(player.obj, blades?.[hand], c.t, dual ? 0.46 : player.gear.twoHanded ? 0.85 : 0.62, measure);
  const crossed = !dual || c.form !== DRIVE
    || (swing.crossing ??= new SwingPath()).track(player.obj, blades?.[1 - hand], c.t, 0.46, measure);
  const pass = swing.pass ??= new BladePass(single && !!c.motion && swordChain(c.motion));
  const beat = c.t < c.fireAt ? (c.t - (c.run ?? 0)) / (c.fireAt - (c.run ?? 0))
    : 1 + (c.t - c.fireAt) / (c.dur - c.fireAt);
  const def = c.skill.def as Def, cut = def.combo.cuts[c.form ?? OPEN];
  const mid = player.facing - (c.form === WHEEL ? swing.side * 0.32 : 0);
  const p = player.pos;
  nearby.length = 0;
  if (beat > 0.38) queryFoeRadius(p.x, p.z, def.range, nearby);
  // A nearby witness can cover its face. It keeps its own attack,
  // health and poise until its body actually meets the edge.
  if (beat > 0.5 && beat < 0.88 && !c.fired) {
    for (const e of nearby) {
      if (e === swing.foe || e.ally || e.spawning || e.action || gapTo(player, e) > 1.95) continue;
      if (angleBetween(bearing(player, e.pos), mid) < cut.arc / 2 && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85)) {
        e.anticipate(p.x, p.z, 0.115);
      }
    }
  }
  const active = ready && crossed ? dual && c.form === DRIVE ? [hand, 1 - hand] : [hand] : [];
  pass.advance(blades ?? [], beat, nearby, active, e =>
    angleBetween(bearing(player, e.pos), mid) <= cut.arc / 2 && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85),
    swing.stroke && swing.foe ? { plan: swing.stroke, foe: swing.foe, time: c.t - (c.run ?? 0) } : undefined);
  // The planted defender begins to give under the moving edge.
  // This first shoulder response spends neither health nor poise.
  const body = swing.foe;
  if (swing.stroke && !swing.yielding && pass.pressure >= 0.012 && body?.alive && !body.invulnerable && !body.frozen) {
    swing.yielding = true;
    body.reel(0.14, swingWay(p, body.pos, swing.side, 0.85, 0.6),
      { at: G.time, hold: 0, down: false, rise: 0.55 }, null, Math.min(G.dt, pass.pressure - 0.012));
  }
  nearby.length = 0;
  return pass.contacts.length > 0 || (!c.fired && c.t >= c.fireAt && ready && crossed);
}

/** Follow the actual edge's velocity into the reaction. A glancing pass
 *  turns the shoulders, a direct one folds the body over the planted feet. */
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

const skill: InstantSkill = {
  anim: 'swing',
  hits(rawDef) {
    const { damage, combo } = rawDef as Def;
    return [OPEN, DRIVE, WHEEL].map((i, n) => ({
      per: ['hit', 'finisher', 'sweep'][n], base: damage * combo.cuts[i].damage, type: 'physical',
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
    const foe = chosen ?? ahead(player, aim + (viewMode() === 'top' ? across * 0.32 : 0), reach);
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
    if (swords(player)) {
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
    if (!player.eyes && player.gear.weapon === 'Sword' && motion.style === 'single'
        && form === OPEN && !retreat && foe?.def.model === 'brute' && foe.hasRig
        && !foe.action && G.time >= (swordRecovery.get(player) ?? -Infinity)) {
      const gap = gapTo(player, foe), vx = foe.vel.x - player.vel.x, vz = foe.vel.z - player.vel.z;
      const drift = Math.hypot(vx, vz) * (wind + 0.08);
      if (gap - drift >= 0.22 && gap + drift <= 1.62) {
        stroke = new SwordStroke(wind, def.castTime * cut.time / player.haste - wind, gap, player.sword?.lead);
      }
    }
    swings.set(target, { foe, steered: !!chosen, side: motion.side, landed: false, track, stroke });
    // After a missed turn the short head needs a full windup over
    // the approaching step. A linked return already has that lead.
    const gather = foe && !retreat && motion.style !== 'dual' && player.gear.weapon === 'Mace'
      && form === OPEN && motion.cut === 'reverse' ? load : 0;
    // Let the low carry turn first. Only overlap the gather with the
    // last part of the pivot so the rising line clears the planted leg.
    const overlap = motion.cut === 'reverse' ? 0.15 : 0.55;
    const plant = stroke ? pivotTime - wind * overlap : 0;
    const run = Math.max(plant, gather, Math.max(pivotTime, track?.end ?? 0) - wind);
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
    } else if (swing.pass && c.fired && sampleCut(player)) {
      deliver(player, c.skill.def, c.form, true);
    }
  },
  pose(player, _def, action) {
    const c = player.casting!, swing = swings.get(c.target);
    const chop = downward(player, c.form);
    const heavy = chop || c.form === WHEEL, great = player.gear.twoHanded;
    if (chop) action.name = 'chop';
    action.form = c.form;
    action.turn = c.turn;
    const run = c.run ?? 0;
    if (c.motion) {
      action.hand = c.motion.side;
      if (!player.eyes) {
        action.cleave = cleaveBeat(c.motion, c.t, c.fireAt, c.dur, run, swing?.next ?? 0);
        action.cleave.releasing = swing?.releasing;
        if (swing && player.gear.weapon === 'Sword' && c.motion.style === 'single') {
          swordRecovery.set(player, G.time + 0.3);
          action.cleave.response = swing.response = {};
          action.cleave.stroke = swing.stroke?.at(c.t - run);
          if (swing.stroke && swing.foe?.alive && swing.foe.hasRig) action.cleave.partner = swing.foe.model.joints;
          if (swing.stroke && swing.pass?.pressure) {
            const load = Math.min(1, swing.pass.pressure / 0.055);
            const fade = clamp((1.62 - action.cleave.beat) / 0.32, 0, 1);
            action.cleave.resistance = load * fade * 0.48;
          }
        } else if (swing && player.gear.weapon === 'Sword' && player.gear.offWeapon === 'Sword') {
          action.cleave.response = swing.response ??= {};
        }
        nearby.length = 0;
        queryFoeRadius(player.pos.x, player.pos.z, 3.1, nearby);
        const witnesses = nearby.filter(e => e.alive && !e.spawning && !e.buried && !e.ally);
        action.cleave.neighbours = witnesses.flatMap(e => e.hasRig && e.model.joints ? [e.model.joints] : []);
        // During the close opener resolve against the posed rig. The
        // navigation capsule extends well past the lower chest.
        action.cleave.bodies = witnesses.filter(e => !action.cleave?.stroke || e !== swing?.foe)
          .map(e => ({ ...surface(e), height: (e.duckedTop ?? e.worldY + e.height) - e.worldY }));
        nearby.length = 0;
        const turn = turns.get(player);
        const step = turn?.at === G.time ? turn.step : undefined;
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
          if (c.motion.style !== 'dual' && (player.gear.weapon === 'Mace' || c.motion.style === 'maul')) action.cleave.beat = 1;
        }
        if (c.motion.style === 'dual') action.name = 'swing';
        action.cleave.landed = !!swing?.landed;
        if (swing?.impact) {
          const { at, hold } = swing.impact;
          const age = c.t - at;
          const checked = 1 + release(age, c.dur - c.t + age, hold);
          // Check from the actual meeting point, even if the first
          // body in a pack was reached before the authored centre key.
          const k = at < c.fireAt ? (at - run) / (c.fireAt - run) : 1 + (at - c.fireAt) / (c.dur - c.fireAt);
          const contact = k + (2 - k) * (checked - 1);
          if (c.motion.style === 'dual') action.cleave.contactBeat = contact;
          else if (player.gear.weapon === 'Mace' || c.motion.style === 'maul') action.cleave.beat = contact;
          else action.cleave.beat += 0.18 * (contact - action.cleave.beat);
          // Momentum compresses the shoulder while the hand is checked.
          const yieldTime = Math.max(0.001, Math.min(0.125, (c.dur - at) * 0.68));
          action.cleave.resistance = Math.min(1, hold / 0.045) * Math.sin(Math.PI * Math.min(1, age / yieldTime));
        }
        const e = swing?.foe;
        if (player.gear.weapon === 'Mace' && c.motion.style !== 'dual' && e &&
          (c.fired || angleBetween(bearing(player, e.pos), player.facing) < 0.85) &&
          (swing.landed || (e.alive && !e.invulnerable))) {
          action.cleave.surface = surface(e);
        }
        if (e && player.gear.weapon === 'Sword' && c.motion.side > 0 && c.motion.cut !== 'overhead' && swordChain(c.motion)) {
          action.cleave.close = clamp((1.22 - gapTo(player, e)) / 0.68, 0, 1);
        }
        if (c.motion.style === 'maul' && swing && e) {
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
    if (wind > 0 && wind <= dt) {
      if (form === DRIVE || form === WHEEL) warCharge(player, 0xffb343);
      const down = downward(player, form) && player.weaponStyle !== 'dual';
      const pair = player.weaponStyle === 'dual';
      sfx.cleave(Math.max(0, c.fireAt - c.t), form >= DRIVE && !pair ? 2 : heftOf(player),
        down ? 0 : swing.side, pair ? form : undefined);
    }
    if (player.local && !player.dash) pivot(player, swing, dt);
  },
  cast(player, rawDef, _target, _power, form = OPEN) {
    // The remote cast began with the original run estimate. The owner's
    // fire message ends that approach even when it was cut short.
    const replay = player.casting;
    if (player.local) {
      const swing = replay && swings.get(replay.target);
      if (!swing?.confirmed) return;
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
  const pause = paired ? (crossed ? 0.027 : 0.014) : chop ? 0.055 : 0.033;
  const force = maul ? POISE.maul : mace ? POISE.mace : paired ? POISE.dual : player.gear.twoHanded ? POISE.great : POISE.blade;
  const impact: Impact = { at: G.time, down: chop, hold: 0 };
  let material: 'stone' | 'armour' | 'body' = 'body';
  let strongest = -1;
  // A crossing finish may land with either edge. Only that hand spends
  // its momentum. The swing and collision gates above still come first.
  const pathOf = (edge: Contact) => (!paired || edge.hand === (swing < 0 ? 1 : 0) ? stroke?.path : stroke?.crossing)?.momentum;
  const hits = sweep(player, { ...def, arc: cut.arc }, middle, {
    contacts: (!player.local && !follow ? stroke?.pending : stroke?.pass?.contacts) ?? [],
    follow,
    knock: cut.knock, swing, lift: heavy ? 0.56 : 0.23,
    scale: (_gap, edge) => cut.damage * (edge ? contactScale(edge.name, edge, pathOf(edge)?.scale(edge.fraction) ?? 1) : 1),
    dealt(amount) { if (amount > 0) landed++; },
    mark(e, scale, dealt, edge, blow) {
      if (edge && player.local && !dealt) return;
      if (player.local ? dealt > 0 : !e.invulnerable) {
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
        if (edge && paired && active && player.local && swords(player) && (form === WHEEL || form === DRIVE)) {
          freeHand.set(player, { side: edge.hand ? 1 : -1, until: G.time + active.dur - active.t + def.combo.grace });
        }
        const loss = edge ? motion?.response?.pair?.contact(edge.hand, resistance, scale / cut.damage) : undefined;
        const give = loss === undefined ? 1 : 0.8 + 0.45 * clamp(loss / (105 * resistance), 0, 1);
        if (resistance > strongest) {
          strongest = resistance;
          material = stone ? 'stone' : armoured ? 'armour' : 'body';
          // Leave the overhead enough of its recovery to clear the
          // shoulder before the next cut starts across the chest.
          const budget = active ? Math.max(0, active.dur - active.t) * (chop ? 0.24 : 0.28) : 0;
          const catchTime = edge && edge.slice >= 0.045 ? (edge.impact ? 0.6 : 0.22) : 1;
          impact.hold = stroke?.stroke ? 0 : Math.min(budget, catchTime * pause * (chop ? Math.min(1, resistance) : resistance));
        }
        if (e.alive && !e.meter && !e.standIn && !e.boss && !e.def.dummy) {
          const windup = e.action;
          const pressure = dealt > 0 ? stagger(e, player, form === DRIVE || form === WHEEL, force) : 0;
          const weight = (heavy ? 1 : maul || mace ? 0.87 : paired ? 0.68 : 0.76) * (0.88 + 0.22 * pressure);
          const way = (edge && blow?.dir) ?? swingWay(p, e.pos, chop ? 0 : swing, 0.85, chop ? 1 : 0.6);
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
          const giveLeft = stroke?.yielding && stroke.foe === e ? 0.14 : 0;
          e.reel(weight * (give + drop) - giveLeft, way, response, e.action ? null : windup,
            edge?.duration ? G.dt * (1 - edge.fraction) : G.dt);
        }
      }
      const contact = edge?.point ?? (mace && !paired ? maceContact(p, surface(e), chop ? 0 : swing) : undefined);
      const y = contact?.y ?? e.worldY + e.height * (chop ? maul ? 0.94 : 0.84 : 0.55);
      const flank = chop ? 0 : -swing * 0.74;
      const point = contact ?? (maul || mace ? { x: e.pos.x + (Math.cos(facing) * flank - Math.sin(facing) * 0.6) * e.radius,
        z: e.pos.z - (Math.sin(facing) * flank + Math.cos(facing) * 0.6) * e.radius } : e.pos);
      const colour = edge?.hand === 1 ? 0x71deff : tint;
      const angle = edge ? Math.atan2(edge.direction.x, edge.direction.z) : facing + swing * 0.85;
      warBurst('steel', point, colour, paired ? heavy ? 0.92 : 0.65 : heavy ? 1.45 : 0.9, angle, y);
      sparks(point.x, y, point.z, colour, paired ? heavy ? 7 : 4 : heavy ? 13 : 6);
    },
  });
  if (player.local ? !landed : !hits) return;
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
  if (first && player.local) addShake((chop ? 0.21 : heavy ? 0.17 : 0.065) * (maul ? 1.6 : player.gear.twoHanded || mace ? 1.28 : 1),
    chop ? facing : facing + swing * 0.98);
  if (first && (form !== OPEN || maul)) {
    const x = p.x + Math.sin(facing) * 1.45, z = p.z + Math.cos(facing) * 1.45;
    flashFree({ pos: { x, y: player.obj.position.y + 1, z }, color: tint, intensity: heavy ? 7 : 3, distance: 4, life: 0.18 });
    if (heavy && !crossed && !mace) warBurst(chop ? 'quake' : 'rush', { x, z }, tint, chop ? 1.55 : 1.9, facing);
  }
  if (first && player.local && c && (form === OPEN || form === RETURN)) {
    player.combo = { form, facing, until: G.time + (c.dur - c.t) + def.combo.grace, finish: c.motion && finishOf(c.motion) };
  }
  if (!player.sandbox) player.energy = Math.min(player.stats.maxEnergy, player.energy + (def.gain ?? 0) * landed);
}

export default skill;
