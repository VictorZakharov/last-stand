// Each wingbeat samples the hero anew. Each burst keeps its original world point, even if the hero turns back.
import { hurtPlayer } from '../../combat/damage';
import { blowMarked, forgetDanger } from '../../combat/dangers';
import { readyMap } from '../../core/textures';
import { lunaveilCue, lunaveilImpact } from '../../core/sounds/lunaveil';
import { ARENA } from '../../data/balance';
import { ECHO, FLOCK, FLOCK_TIME, MOONFALL, SHEAR, STARS } from '../../data/foes/lunaveil';
import { Vec3 } from '../../engine/api/index.ts';
import { heroesJudgedHere, simulates } from '../../net/role';
import { G } from '../../state';
import { hurtPropsNear, PROP_DAMAGE } from '../../world/destructible';
import { bossHooks } from '../bossHooks';
import { openWeak } from '../bossKit';
import type { Enemy } from '../enemy';
import { chase, CORE_ATTACKS, enemyById, fx, strayHit } from '../enemyAI';
import { foeAI, foeFx, foeModels } from '../foeKit';
import { foeFrames, foeMoves, type MoveAim } from '../foeMoves';
import {
  lunaAwaken, lunaBloom, lunaCrash, lunaDust, lunaLock, lunaRelease, lunaScar, lunaSkyfall,
} from '../lunaFall';
import { lunaFlight, lunaImpact, lunaSwarm } from '../lunaFlight';
import { flockBeats, inFlock } from '../lunaFlock';
import { FALL_AT, FALL_TIME, outOfReach, stalk } from '../lunaSky';
import { bossList } from '../models/form/lay';
import { buildLunaveil } from '../models/lunaveil';

declare module '../../types' { interface EnemyAIKinds { lunaveil: true } }

const MOVES = ['echoes', 'moonshear', 'starfall', 'flock', 'moonfall'] as const;
const FLIGHTS = ['echo', 'blade', 'star'] as const;
declare module '../foeKit' {
  interface FoeFx {
    lunaCue(id: number, move: number, x: number, z: number, second: number): void;
    lunaFlight(id: number, move: number, x: number, z: number, aim: number, ...marks: number[]): void;
    lunaStrike(id: number, stars: number, damage: number, ...marks: number[]): void;
    lunaFlock(id: number, ox: number, oz: number, x: number, z: number, count: number): void;
    lunaPoison(id: number, x: number, z: number, damage: number): void;
    lunaBurst(x: number, z: number): void;
    lunaLock(x: number, z: number): void;
    lunaCrash(id: number, x: number, z: number, damage: number): void;
  }
}

/** One blow on all of `points` at once: a large body straddling several discs takes one hit. Each game judges its own
 *  hero, the fight's its other foes. */
function strike(id: number, points: Vec3[], radius: number, damage: number): void {
  const moth = enemyById(id);
  for (const { x, z } of points) hurtPropsNear(x, z, radius, PROP_DAMAGE.swing);
  const touches = (body: { pos: Vec3; radius: number }) =>
    points.find(p => Math.hypot(body.pos.x - p.x, body.pos.z - p.z) < radius + body.radius);
  for (const hero of heroesJudgedHere()) {
    const hit = hero.active && touches(hero);
    if (hit) hurtPlayer(hero, damage, 'vitality', hit, { foe: moth ?? null, attack: 'slam' });
  }
  if (simulates()) for (const foe of G.enemies) {
    const hit = foe.id !== id && touches(foe);
    if (hit) strayHit(foe, damage, 'vitality', hit);
  }
}

foeFx({
  lunaCue(id, move, x, z, second) {
    lunaveilCue(MOVES[move], x, z, !!second);
    if (MOVES[move] === 'moonfall') lunaSkyfall(enemyById(id));
  },
  lunaFlight(id, move, x, z, aim, ...marks) {
    lunaFlight(enemyById(id), FLIGHTS[move], x, z, aim, marks);
  },
  lunaFlock(id, ox, oz, x, z, count) {
    const moth = enemyById(id);
    const danger = blowMarked(x, z, x, z, FLOCK.radius, FLOCK.flight, true, (FLOCK.pulses - 1) * FLOCK.every);
    moth?.onDeath.push(() => forgetDanger(danger));
    moth?.onDazed.push(() => forgetDanger(danger));
    lunaSwarm(moth, ox, oz, x, z, count);
  },
  lunaPoison(id, x, z, damage) {
    const foe = enemyById(id) ?? null;
    for (const hero of heroesJudgedHere()) {
      if (inFlock(hero, x, z)) hurtPlayer(hero, damage, 'vitality', null, { foe, attack: 'poison' });
    }
  },
  lunaStrike(id, stars, damage, ...marks) {
    const { radius, colour } = stars ? STARS : SHEAR;
    const points: Vec3[] = [];
    for (let i = 0; i < marks.length; i += 2) {
      const pos = new Vec3(marks[i], 0, marks[i + 1]);
      points.push(pos);
      lunaImpact(pos, !!stars);
      lunaScar(pos, radius, colour);
    }
    strike(id, points, radius, damage);
    const x = stars ? marks[0] : (marks[0] + marks[2]) / 2;
    const z = stars ? marks[1] : (marks[1] + marks[3]) / 2;
    lunaveilImpact(stars ? 'starfall' : 'moonshear', x, z);
  },
  lunaBurst(x, z) {
    lunaBloom(new Vec3(x, 0, z), ECHO.radius, ECHO.colour);
  },
  lunaLock(x, z) {
    lunaveilCue('dive', x, z, false);
    lunaLock(x, z);
  },
  lunaCrash(id, x, z, damage) {
    strike(id, [new Vec3(x, 0, z)], MOONFALL.radius, damage);
    lunaCrash(x, z);
    lunaveilImpact('moonfall', x, z);
  },
});

function echoes(e: Enemy, aim?: MoveAim): number {
  const count = e.bossPhase ? 3 : 2;
  const last = ECHO.warn + (count - 1) * ECHO.delay;
  const duration = last + ECHO.weak;
  const beats: [number, () => void][] = [];
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0;
    const mark = () => {
      ({ x, z } = aim ? aim.hero?.pos ?? aim : (e.target ?? e).pos);
      CORE_ATTACKS.slamRing(e, x, z, ECHO.radius, ECHO.warn, ECHO.colour);
      fx('lunaFlight', e.id, 0, e.pos.x, e.pos.z, e.brain.lunaAim, x, z);
    };
    if (i === 0) mark();
    else beats.push([i * ECHO.delay / duration, mark]);
    beats.push([(i * ECHO.delay + ECHO.warn) / duration, () => {
      CORE_ATTACKS.slamAt(e, x, z, ECHO.radius);
      fx('lunaBurst', x, z);
      if (i === count - 1) openWeak(e, ECHO.weak);
    }]);
  }
  e.startAction('echoes', duration, beats.sort(([a], [b]) => a - b));
  return duration;
}

// Aim once. The two swept wings leave a lane straight at her, the stars leave exits across it.
function constellation(e: Enemy, stars: boolean, aim?: MoveAim): number {
  const { x, z } = aim ?? e.target!.pos;
  const dx = Math.sin(e.targetFacing), dz = Math.cos(e.targetFacing);
  const point = (along: number, across: number) =>
    [x + along * dx - across * dz, z + along * dz + across * dx];
  const groups: number[][] = [];
  if (stars) {
    const d = STARS.orbit / Math.SQRT2;
    const marks = [x, z, ...point(d, d), ...point(d, -d), ...point(-d, d), ...point(-d, -d)];
    if (e.bossPhase) marks.push(...point(STARS.orbit, 0), ...point(-STARS.orbit, 0));
    groups.push(marks);
  } else {
    const count = e.bossPhase ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) / 2) * SHEAR.stride;
      const across = SHEAR.offset + SHEAR.bow * (2 * i / (count - 1) - 1) ** 2;
      groups.push([...point(along, across), ...point(along, -across)]);
    }
  }
  const { warn, radius, colour, recover } = stars ? STARS : SHEAR;
  const duration = (groups.length - 1) * SHEAR.delay + warn + recover;
  const beats: [number, () => void][] = [];
  groups.forEach((marks, i) => {
    const mark = () => {
      fx('lunaFlight', e.id, stars ? 2 : 1, e.pos.x, e.pos.z, e.brain.lunaAim, ...marks);
      for (let j = 0; j < marks.length; j += 2) {
        CORE_ATTACKS.slamRing(e, marks[j], marks[j + 1], radius, warn, colour);
      }
    };
    const at = i * SHEAR.delay;
    if (i === 0) mark();
    else beats.push([at / duration, mark]);
    beats.push([(at + warn) / duration, () => fx('lunaStrike', e.id, +stars, e.damage, ...marks)]);
  });
  e.startAction(stars ? 'starfall' : 'moonshear', duration, beats.sort(([a], [b]) => a - b));
  return duration;
}

export const ready = Promise.all([bossList('lunaveil'), readyMap('moonWing')]).then(() => undefined);
foeModels({ lunaveil: buildLunaveil });

function flock(e: Enemy, aim?: MoveAim): number {
  const target = aim ? aim.hero : e.target;
  const point = aim ?? target?.pos ?? e.pos;
  const count = FLOCK.count + (e.bossPhase ? FLOCK.extra : 0);
  e.startAction('flock', FLOCK_TIME, flockBeats(
    () => target?.active ? target.pos : point,
    (x, z) => fx('lunaFlock', e.id, e.pos.x, e.pos.z, x, z, count),
    (x, z) => fx('lunaPoison', e.id, x, z, e.damage * FLOCK.hurt),
  ));
  return FLOCK_TIME;
}

/** whom her shadow hunts (a Versus player's aim, else whoever she fights), kept for its flight */
const quarry = new WeakMap<Enemy, () => { x: number; z: number }>();

// She's moved only while nothing can reach her: her shadow is her place on the floor, on every game.
function moonfall(e: Enemy, aim?: MoveAim): number {
  quarry.set(e, () => (aim ? aim.hero?.active ? aim.hero.pos : aim : e.target?.pos ?? e.pos));
  const at = (time: number, step: () => void): [number, () => void] => [time / FALL_TIME, step];
  const beats = [
    at(FALL_AT.marked, () => {
      CORE_ATTACKS.slamRing(e, e.pos.x, e.pos.z, MOONFALL.radius, MOONFALL.lock, MOONFALL.colour);
      fx('lunaLock', e.pos.x, e.pos.z);
    }),
    at(FALL_AT.lands, () => {
      const { x, z } = e.pos;
      fx('lunaCrash', e.id, x, z, e.damage * MOONFALL.hurt);
      openWeak(e, MOONFALL.stuck);
      if (!e.bossPhase) return;
      // (a ring of stars round her: whoever goes in to strike her heart, or well away, is out of them all)
      for (let i = 0; i < MOONFALL.shards; i++) {
        const a = e.facing + (i + 0.5) / MOONFALL.shards * Math.PI * 2;
        shards.push(x + Math.sin(a) * MOONFALL.orbit, z + Math.cos(a) * MOONFALL.orbit);
      }
      for (let i = 0; i < shards.length; i += 2) {
        CORE_ATTACKS.slamRing(e, shards[i], shards[i + 1], STARS.radius, STARS.warn, STARS.colour);
      }
      fx('lunaFlight', e.id, 2, x, z, e.facing, ...shards);
    }),
    at(FALL_AT.lands + STARS.warn, () => {
      if (shards.length) fx('lunaStrike', e.id, 1, e.damage, ...shards);
    }),
  ];
  const shards: number[] = [];
  e.startAction('moonfall', FALL_TIME, beats);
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

function cast(e: Enemy, move: number, aim?: MoveAim): void {
  e.brain.lunaAim = e.targetFacing;
  fx('lunaCue', e.id, move, e.pos.x, e.pos.z, e.bossPhase);
  const name = MOVES[move];
  const duration = name === 'echoes' ? echoes(e, aim) : name === 'flock' ? flock(e, aim)
    : name === 'moonfall' ? moonfall(e, aim) : constellation(e, name === 'starfall', aim);
  e.cd = e.def.cooldown + duration;
}

function holding(e: Enemy, dt: number): boolean {
  if (!e.action) return false;
  if (e.action.name === 'moonfall') hunt(e, dt);
  else if (MOVES.some(name => name === e.action?.name)) e.targetFacing = e.brain.lunaAim ?? e.facing;
  return true;
}

// In Versus the driver chooses the order. Keep each move on the same full rotation as the AI.
function rotation(e: Enemy): number {
  const extra = e.bossPhase ? 1 : 0;
  return ECHO.warn + (1 + extra) * ECHO.delay + ECHO.weak
    + SHEAR.warn + (2 + extra) * SHEAR.delay + SHEAR.recover
    + STARS.warn + STARS.recover + FLOCK_TIME + FALL_TIME + MOVES.length * e.def.cooldown;
}

foeFrames({ lunaveil: holding });
foeMoves({
  lunaveil: [
    { name: 'Wing Echoes', about: 'Mark a hero on each wingbeat. Your heart opens after the last burst.' },
    { name: 'Moonshear', about: 'Sweep crescents down both sides of the line to your aim.' },
    { name: 'Starfall', about: 'Call down stars on the point you aim at and around it.' },
    { name: 'Venom Flock', about: 'Send butterflies to circle your target and poison the ground where they arrive.' },
    { name: 'Moonfall', about: 'Climb out of reach, hunt a hero with your shadow, then dive onto the marked spot. You lie stunned after it.' },
  ].map(({ name, about }, move) => ({
    name, about, every: rotation,
    go(e: Enemy, aim: MoveAim) {
      const target = (move === 0 || move >= 3) && aim.hero ? aim.hero.pos : aim;
      if (Math.hypot(target.x - e.pos.x, target.z - e.pos.z) > ECHO.reach) return false;
      e.faceTo(target.x, target.z);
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
    if (dist > ECHO.reach || e.cd > 0) {
      if (dist > e.def.range) chase(e);
      return;
    }
    const move = e.brain.lunaMove ?? 0;
    e.brain.lunaMove = (move + 1) % MOVES.length;
    cast(e, move);
  },
});
