// Every attack is something she is seen to do with her body: beat her wings, fly at you, shake them out, climb and dive.
// Each is marked where it will pass before it comes, and keeps to that mark even if the hero turns back.
import { hurtPlayer } from '../../combat/damage';
import { blowMarked, forgetDanger } from '../../combat/dangers';
import { readyMap } from '../../core/textures';
import { lunaveilCue, lunaveilImpact } from '../../core/sounds/lunaveil';
import { ARENA } from '../../data/balance';
import { DUST, GUST, MOONFALL, REACH, SWOOP } from '../../data/foes/lunaveil';
import { Vec3 } from '../../engine/api/index.ts';
import { addEffect, laneMark } from '../../fx/effects';
import { heroesJudgedHere, simulates } from '../../net/role';
import { G } from '../../state';
import { inObstacle } from '../../world/collision';
import { hurtPropsNear, PROP_DAMAGE } from '../../world/destructible';
import { lineClear } from '../../world/navigation';
import { bossHooks } from '../bossHooks';
import { openWeak } from '../bossKit';
import type { Enemy } from '../enemy';
import { chase, CORE_ATTACKS, enemyById, fx, strayHit } from '../enemyAI';
import { foeAI, foeFx, foeModels } from '../foeKit';
import { foeFrames, foeMoves, type MoveAim } from '../foeMoves';
import { lunaAwaken, lunaCrash, lunaDust, lunaLock, lunaRelease, lunaSkyfall } from '../lunaFall';
import { lunaCloud, lunaFan, lunaGale, lunaWake } from '../lunaFlight';
import { DUST_TIME, dustBeats, dustRadius, inDust } from '../lunaPowder';
import { FALL_AT, FALL_TIME, outOfReach, stalk } from '../lunaSky';
import { flown, gustMeets, gustsOf, gustTime, type InTheWay, RUN, swoopMeets, swoopsOf, swoopTime } from '../lunaWind';
import { bossList } from '../models/form/lay';
import { buildLunaveil } from '../models/lunaveil';
import type { Player } from '../player';

declare module '../../types' { interface EnemyAIKinds { lunaveil: true } }

const MOVES = ['gust', 'swoop', 'dust', 'moonfall'] as const;
declare module '../foeKit' {
  interface FoeFx {
    /** her wings reared over a fan along `aim`, and the wind let go down it */
    lunaRear(id: number, x: number, z: number, aim: number): void;
    lunaGust(id: number, x: number, z: number, aim: number, damage: number): void;
    /** the lane she will fly marked, and her setting off along it */
    lunaLane(id: number, x: number, z: number, aim: number, length: number): void;
    lunaSwoop(id: number, x: number, z: number, aim: number, length: number, damage: number): void;
    /** dust off her wings at (ox, oz) on its way to (x, z), and a tick of its poison there */
    lunaShake(id: number, ox: number, oz: number, x: number, z: number, radius: number): void;
    lunaPoison(id: number, x: number, z: number, radius: number, damage: number): void;
    lunaClimb(id: number, x: number, z: number): void;
    lunaLock(x: number, z: number): void;
    lunaCrash(id: number, x: number, z: number, damage: number): void;
  }
}

/** Something crossing the floor, met by each body once: how far it is `time` s in (m; its end: null after it), whom it
 *  met between two frames, and what it does to a hero past hurting him. Each game judges its own hero, the fight's the
 *  other foes. */
interface Crossing {
  id: number;
  damage: number;
  at: (time: number) => number;
  lasts: number;
  meets: (body: InTheWay, from: number, to: number) => boolean;
  struck?: (hero: Player) => void;
}

function cross({ id, damage, at, lasts, meets, struck }: Crossing, from: Vec3): void {
  const met = new Set<object>();
  let time = 0, reached = 0;
  addEffect({
    update(dt) {
      time = Math.min(lasts, time + dt);
      const last = reached, foe = enemyById(id) ?? null;
      reached = at(time);
      for (const hero of heroesJudgedHere()) {
        if (!hero.active || met.has(hero) || !meets(hero, last, reached)) continue;
        met.add(hero);
        if (hurtPlayer(hero, damage, 'vitality', from, { foe, attack: 'slam' }) > 0) struck?.(hero);
      }
      if (simulates()) for (const other of G.enemies) {
        if (other.id === id || met.has(other) || !meets(other, last, reached)) continue;
        met.add(other);
        strayHit(other, damage, 'vitality', from);
      }
      return time < lasts;
    },
  });
}

/** A mark's danger to the AI heroes, and what draws it, gone with her fall or her daze. */
function marked(moth: Enemy | undefined, danger: ReturnType<typeof blowMarked>, drawn?: { cancel(): void }): void {
  const gone = () => {
    forgetDanger(danger);
    drawn?.cancel();
  };
  moth?.onDeath.push(gone);
  moth?.onDazed.push(gone);
}

foeFx({
  lunaRear(id, x, z, aim) {
    const moth = enemyById(id), far = GUST.reach * 0.75;
    const danger = blowMarked(x, z, x + Math.sin(aim) * far, z + Math.cos(aim) * far, GUST.reach * Math.sin(GUST.half) * 0.75,
      GUST.warn, true, GUST.reach / GUST.speed);
    marked(moth, danger, lunaFan(moth, x, z, aim));
    lunaveilCue('gust', x, z);
  },
  lunaGust(id, x, z, aim, damage) {
    lunaGale(x, z, aim);
    lunaveilImpact('gust', x, z);
    const from = new Vec3(x, 0, z);
    cross({
      id, damage, lasts: GUST.reach / GUST.speed, at: time => time * GUST.speed,
      // (a trunk or a pillar breaks the wind for whoever stands behind it)
      meets: (body, near, far) => gustMeets(body, x, z, aim, near, far) && lineClear(x, z, body.pos.x, body.pos.z, 0.05),
      struck(hero) {
        const dx = hero.pos.x - x, dz = hero.pos.z - z, off = Math.hypot(dx, dz) || 1;
        hero.knock.set(dx / off * GUST.shove, 0, dz / off * GUST.shove);
      },
    }, from);
  },
  lunaLane(id, x, z, aim, length) {
    const far = length + SWOOP.nose;
    const danger = blowMarked(x, z, x + Math.sin(aim) * far, z + Math.cos(aim) * far, SWOOP.wide, SWOOP.warn, true, SWOOP.fly);
    marked(enemyById(id), danger, laneMark(x, z, aim, far, SWOOP.wide * 2, SWOOP.warn, SWOOP.colour));
    lunaveilCue('swoop', x, z);
  },
  lunaSwoop(id, x, z, aim, length, damage) {
    lunaWake(x, z, aim, length);
    lunaveilImpact('swoop', x, z);
    cross({
      id, damage, lasts: SWOOP.fly, at: time => flown(time) * length,
      meets: (body, near, far) => swoopMeets(body, x, z, aim, near, far),
    }, new Vec3(x, 0, z));
  },
  lunaShake(id, ox, oz, x, z, radius) {
    const moth = enemyById(id);
    marked(moth, blowMarked(x, z, x, z, radius, DUST.flight, true, (DUST.pulses - 1) * DUST.every));
    lunaCloud(moth, ox, oz, x, z, radius);
    lunaveilCue('dust', ox, oz);
  },
  lunaPoison(id, x, z, radius, damage) {
    const foe = enemyById(id) ?? null;
    for (const hero of heroesJudgedHere()) {
      if (inDust(hero, x, z, radius)) hurtPlayer(hero, damage, 'vitality', null, { foe, attack: 'poison' });
    }
  },
  lunaClimb(id, x, z) {
    lunaveilCue('moonfall', x, z);
    lunaSkyfall(enemyById(id));
  },
  lunaLock(x, z) {
    lunaveilCue('dive', x, z);
    lunaLock(x, z);
  },
  lunaCrash(id, x, z, damage) {
    const from = new Vec3(x, 0, z), foe = enemyById(id) ?? null;
    const under = (body: InTheWay) => Math.hypot(body.pos.x - x, body.pos.z - z) < MOONFALL.radius + body.radius;
    hurtPropsNear(x, z, MOONFALL.radius, PROP_DAMAGE.swing);
    for (const hero of heroesJudgedHere()) {
      if (hero.active && under(hero)) hurtPlayer(hero, damage, 'vitality', from, { foe, attack: 'slam' });
    }
    if (simulates()) for (const other of G.enemies) {
      if (other.id !== id && under(other)) strayHit(other, damage, 'vitality', from);
    }
    lunaCrash(x, z);
    lunaveilImpact('moonfall', x, z);
  },
});

export const ready = Promise.all([bossList('lunaveil'), readyMap('moonWing')]).then(() => undefined);
foeModels({ lunaveil: buildLunaveil });

/** Where a move is aimed as it's asked: a Versus player's hero or point, else whoever she fights. */
type Aim = () => { x: number; z: number };
const aimOf = (e: Enemy, aim?: MoveAim): Aim =>
  () => (aim ? aim.hero?.active ? aim.hero.pos : aim : e.target?.pos ?? e.pos);

/** She turns on `to`, and is held to that way until she next turns. */
function turnTo(e: Enemy, to: { x: number; z: number }): number {
  e.faceTo(to.x, to.z);
  return e.brain.lunaAim = e.targetFacing;
}

// Each beat is a gust of its own, aimed afresh as she rears.
function gust(e: Enemy, aim: Aim): number {
  const count = gustsOf(e.bossPhase), duration = gustTime(e.bossPhase);
  const beats: [number, () => void][] = [];
  for (let i = 0; i < count; i++) {
    let way = 0, x = 0, z = 0;
    beats.push([i * GUST.every / duration, () => {
      way = turnTo(e, aim());
      ({ x, z } = e.pos);
      fx('lunaRear', e.id, x, z, way);
    }], [(i * GUST.every + GUST.warn) / duration, () => {
      fx('lunaGust', e.id, x, z, way, e.damage * GUST.hurt);
      if (i === count - 1) openWeak(e, GUST.weak);
    }]);
  }
  e.startAction('gust', duration, beats);
  return duration;
}

/** A lane being flown, where the fight is simulated: where from, its way, its length and when she left (s into it). */
interface Lane { x: number; z: number; aim: number; length: number; from: number }
const lanes = new WeakMap<Enemy, Lane>();
/** the room her body needs in the air (m), and how much of a lane is worth flying */
const ROOM = SWOOP.nose, SHORT = 4;

/** How far she can fly along `aim`, up to `most` m: she pulls up short of a trunk, a pillar and the wall. */
function clearWay(e: Enemy, aim: number, most: number): number {
  const at = { x: 0, z: 0 };
  for (let far = 0.5; far <= most; far += 0.5) {
    at.x = e.pos.x + Math.sin(aim) * far;
    at.z = e.pos.z + Math.cos(aim) * far;
    if (Math.hypot(at.x, at.z) > ARENA.radius - ROOM || inObstacle(at, ROOM)) return far - 0.5;
  }
  return most;
}

/** The lane at `to`: on past them by `SWOOP.past`. */
function laneAt(e: Enemy, to: { x: number; z: number }): { aim: number; length: number } {
  const dx = to.x - e.pos.x, dz = to.z - e.pos.z;
  const aim = Math.atan2(dx, dz);
  return { aim, length: clearWay(e, aim, Math.max(SWOOP.least, Math.min(SWOOP.most, Math.hypot(dx, dz) + SWOOP.past))) };
}

function swoop(e: Enemy, aim: Aim): number {
  const duration = swoopTime(e.bossPhase);
  const beats: [number, () => void][] = [];
  lanes.delete(e);
  for (let i = 0; i < swoopsOf(e.bossPhase); i++) {
    let lane: Lane | null = null;
    beats.push([i * RUN / duration, () => {
      const to = aim(), way = laneAt(e, to);
      turnTo(e, to);
      if (way.length < SHORT) return;
      lane = { x: e.pos.x, z: e.pos.z, ...way, from: i * RUN + SWOOP.warn };
      fx('lunaLane', e.id, lane.x, lane.z, lane.aim, lane.length);
    }], [(i * RUN + SWOOP.warn) / duration, () => {
      if (!lane) return;
      lanes.set(e, lane);
      fx('lunaSwoop', e.id, lane.x, lane.z, lane.aim, lane.length, e.damage * SWOOP.hurt);
    }]);
  }
  e.startAction('swoop', duration, beats, () => lanes.delete(e));
  return duration;
}

/** Where the fight is simulated, each frame of a swoop: along her lane, by its clock alone. */
function fly(e: Enemy): void {
  const lane = lanes.get(e);
  e.vel.set(0, 0, 0);
  if (!lane) return;
  const time = e.action!.t - lane.from, far = flown(time) * lane.length;
  e.pos.x = lane.x + Math.sin(lane.aim) * far;
  e.pos.z = lane.z + Math.cos(lane.aim) * far;
  if (time >= SWOOP.fly) lanes.delete(e);
}

function dust(e: Enemy, aim: Aim): number {
  const radius = dustRadius(e.bossPhase);
  turnTo(e, aim());
  e.startAction('dust', DUST_TIME, dustBeats(aim,
    (x, z) => {
      turnTo(e, { x, z });
      fx('lunaShake', e.id, e.pos.x, e.pos.z, x, z, radius);
    },
    (x, z) => fx('lunaPoison', e.id, x, z, radius, e.damage * DUST.hurt),
  ));
  return DUST_TIME;
}

/** whom her shadow hunts, kept for its flight */
const quarry = new WeakMap<Enemy, Aim>();

// She's moved only while nothing can reach her: her shadow is her place on the floor, on every game.
function moonfall(e: Enemy, aim: Aim): number {
  quarry.set(e, aim);
  fx('lunaClimb', e.id, e.pos.x, e.pos.z);
  e.startAction('moonfall', FALL_TIME, [
    [FALL_AT.marked / FALL_TIME, () => {
      CORE_ATTACKS.slamRing(e, e.pos.x, e.pos.z, MOONFALL.radius, MOONFALL.lock, MOONFALL.colour);
      fx('lunaLock', e.pos.x, e.pos.z);
    }],
    [FALL_AT.lands / FALL_TIME, () => {
      fx('lunaCrash', e.id, e.pos.x, e.pos.z, e.damage * MOONFALL.hurt);
      openWeak(e, MOONFALL.stuck);
    }],
  ]);
  return FALL_TIME;
}

/** Where the fight is simulated, each frame of her flight: after her quarry till the spot is marked, then still. */
function hunt(e: Enemy, dt: number): void {
  const time = e.action!.t;
  e.vel.set(0, 0, 0);
  if (time >= FALL_AT.marked) return;
  const to = quarry.get(e)?.() ?? e.pos;
  if (Math.hypot(to.x - e.pos.x, to.z - e.pos.z) > 0.3) e.faceTo(to.x, to.z);
  if (!outOfReach(time)) return;
  const { x, z } = stalk(e.pos, to, dt, ARENA.radius + MOONFALL.past);
  e.pos.x = x;
  e.pos.z = z;
}

// Read off her action each frame on every game, never switched on by one message and off by another: however her flight
// ends, she can be reached again the frame after.
bossHooks('lunaveil', {
  cue: e => lunaAwaken(e, true),
  frame(e, dt) {
    if (!e.brain.lunaCame) {
      e.brain.lunaCame = 1;
      lunaAwaken(e, false);
      e.onDeath.push(() => lunaRelease(e));
    }
    const away = e.action?.name === 'moonfall' && outOfReach(e.action.t);
    if (away || e.brain.lunaAway) e.invulnerable = e.buried = away;
    e.brain.lunaAway = +away;
    if (e.aura) e.aura.visible = !away;
    lunaDust(e, dt);
  },
});

const CASTS = { gust, swoop, dust, moonfall };

function cast(e: Enemy, move: number, aim?: MoveAim): void {
  e.cd = e.def.cooldown + CASTS[MOVES[move]](e, aimOf(e, aim));
}

function holding(e: Enemy, dt: number): boolean {
  if (!e.action) return false;
  if (e.action.name === 'moonfall') hunt(e, dt);
  else if (MOVES.some(name => name === e.action?.name)) {
    e.targetFacing = e.brain.lunaAim ?? e.facing;
    if (e.action.name === 'swoop') fly(e);
  }
  return true;
}

// In Versus the driver chooses the order. Keep each move on the same full rotation as the AI.
const rotation = (e: Enemy): number =>
  gustTime(e.bossPhase) + swoopTime(e.bossPhase) + DUST_TIME + FALL_TIME + MOVES.length * e.def.cooldown;

foeFrames({ lunaveil: holding });
foeMoves({
  lunaveil: [
    { name: 'Wing Gust', about: 'Beat gusts of wind down a fan at your aim, throwing back whoever they meet. Your heart opens after the last.' },
    { name: 'Swoop', about: 'Fly low along a marked lane, through your aim and past it. Below half Health you turn and come back.' },
    { name: 'Poison Dust', about: 'Shake poisonous dust off your wings and fan it over to your target. It hurts whoever stays in it.' },
    { name: 'Moonfall', about: 'Climb out of reach, hunt a hero with your shadow, then dive onto the marked spot. You lie stunned after it.' },
  ].map(({ name, about }, move) => ({
    name, about, every: rotation,
    go(e: Enemy, aim: MoveAim) {
      const target = aim.hero ? aim.hero.pos : aim;
      if (Math.hypot(target.x - e.pos.x, target.z - e.pos.z) > REACH) return false;
      if (MOVES[move] === 'swoop' && laneAt(e, target).length < SHORT) return false;
      cast(e, move, aim);
      return true;
    },
  })),
});

foeAI({
  lunaveil(e, dt) {
    if (holding(e, dt) || !e.target) return;
    const { dist } = e.toPlayer();
    e.faceTo(e.target.pos.x, e.target.pos.z);
    if (dist > REACH || e.cd > 0) {
      if (dist > e.def.range) chase(e);
      return;
    }
    const move = e.brain.lunaMove ?? 0;
    e.brain.lunaMove = (move + 1) % MOVES.length;
    // (no room to fly at him, a tree between them: her dust goes over it)
    const boxedIn = MOVES[move] === 'swoop' && laneAt(e, e.target.pos).length < Math.max(SHORT, Math.min(dist, SWOOP.least));
    cast(e, boxedIn ? MOVES.indexOf('dust') : move);
  },
});
