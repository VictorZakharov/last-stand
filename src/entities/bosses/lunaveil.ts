// Every attack is something only a moth does: she opens the eyes on her wings, circles you as she would a flame, spins a
// cocoon at half her Health, climbs and dives. Each is shown before it hurts, and keeps to what it showed.
import { hurtPlayer } from '../../combat/damage';
import { blowMarked, forgetDanger } from '../../combat/dangers';
import { forgetStare, stareComes } from '../../combat/stares';
import { readyMap } from '../../core/textures';
import { lunaveilCue, lunaveilImpact } from '../../core/sounds/lunaveil';
import { ARENA } from '../../data/balance';
import { COCOON, EYES, MOONFALL, REACH, RING } from '../../data/foes/lunaveil';
import { Vec3 } from '../../engine/api/index.ts';
import { addEffect, glowTelegraph } from '../../fx/effects';
import { heroesJudgedHere, simulates } from '../../net/role';
import { G } from '../../state';
import type { XZ } from '../../types';
import { hurtPropsNear, PROP_DAMAGE } from '../../world/destructible';
import { lineClear } from '../../world/navigation';
import { bossHooks } from '../bossHooks';
import { openWeak } from '../bossKit';
import type { Enemy } from '../enemy';
import { chase, CORE_ATTACKS, enemyById, fx, strayHit } from '../enemyAI';
import { foeAI, foeFx, foeModels } from '../foeKit';
import { foeFrames, foeMoves, type MoveAim } from '../foeMoves';
import { COCOON_AT, COCOON_TIME } from '../lunaCocoon';
import { eyesTime, meetsEyes, staresOf } from '../lunaEyes';
import { lunaAwaken, lunaCrash, lunaDust, lunaLock, lunaRelease, lunaSkyfall } from '../lunaFall';
import { lunaDance, lunaFlash, lunaGaze, lunaThreads, lunaTorn } from '../lunaFlight';
import { flownTo, inRing, type Ring, RING_AT, RING_TIME } from '../lunaRing';
import { FALL_AT, FALL_TIME, outOfReach, stalk } from '../lunaSky';
import { bossList } from '../models/form/lay';
import { buildLunaveil } from '../models/lunaveil';

declare module '../../types' { interface EnemyAIKinds { lunaveil: true } }

const MOVES = ['eyes', 'ring', 'moonfall'] as const;
declare module '../foeKit' {
  interface FoeFx {
    /** the eyes on her wings opening, turned along `aim`, and their flash */
    lunaEyes(id: number, x: number, z: number, aim: number): void;
    lunaStare(id: number, x: number, z: number, aim: number, damage: number): void;
    /** her ring flown and shut round (x, z), its gap the way `from`, wandering at `wander` rad/s */
    lunaRing(id: number, x: number, z: number, from: number, wander: number, damage: number): void;
    /** her cocoon spun, about to give, torn open by the heroes, burst by her */
    lunaWrap(id: number, x: number, z: number): void;
    lunaStir(id: number, x: number, z: number): void;
    lunaTear(id: number, x: number, z: number): void;
    lunaBurst(id: number, x: number, z: number, damage: number): void;
    lunaClimb(id: number, x: number, z: number): void;
    lunaLock(x: number, z: number): void;
    lunaCrash(id: number, x: number, z: number, damage: number): void;
  }
}

interface Body { pos: XZ; radius: number }

/** What she has going on this game that ends with her fall, her daze or her cocoon. */
const going = new WeakMap<Enemy, Set<() => void>>();
function until(moth: Enemy | undefined, gone: () => void): void {
  if (!moth) return;
  let all = going.get(moth);
  if (!all) going.set(moth, all = new Set());
  all.add(gone);
  moth.onDeath.push(gone);
  moth.onDazed.push(gone);
}
function breakOff(moth: Enemy | undefined): void {
  if (!moth) return;
  going.get(moth)?.forEach(gone => gone());
  going.delete(moth);
}

/** A blow round (x, z) at once: each game hurts its own hero, the fight's the other foes. */
function struckRound(id: number, x: number, z: number, radius: number, damage: number, shove = 0): void {
  const from = new Vec3(x, 0, z), foe = enemyById(id) ?? null;
  const under = (body: Body) => Math.hypot(body.pos.x - x, body.pos.z - z) < radius + body.radius;
  hurtPropsNear(x, z, radius, PROP_DAMAGE.swing);
  for (const hero of heroesJudgedHere()) {
    if (!hero.active || !under(hero)) continue;
    if (hurtPlayer(hero, damage, 'vitality', from, { foe, attack: 'slam' }) <= 0 || !shove) continue;
    const dx = hero.pos.x - x, dz = hero.pos.z - z, off = Math.hypot(dx, dz) || 1;
    hero.knock.set(dx / off * shove, 0, dz / off * shove);
  }
  if (simulates()) for (const other of G.enemies) {
    if (other.id !== id && under(other)) strayHit(other, damage, 'vitality', from);
  }
}

/** The ring's dust stinging this game's own hero as it touches him, a sting every `RING.every` s, then as it shuts. */
function stings(moth: Enemy | undefined, ring: Ring, damage: number): { cancel(): void } {
  const next = new Map<object, number>(), foe = moth ?? null;
  let time = 0, off = false;
  return addEffect({
    cancel() { off = true; },
    update(dt: number) {
      if (off) return false;
      if (moth?.frozen) return true;
      time += dt;
      const shut = time >= RING_AT.shut;
      for (const hero of heroesJudgedHere()) {
        if (!hero.active || hero.airborne) continue;
        const gripped = shut && Math.hypot(hero.pos.x - ring.x, hero.pos.z - ring.z) < RING.grip + hero.radius * 0.5;
        if (gripped) hurtPlayer(hero, damage * RING.clench, 'vitality', null, { foe, attack: 'poison' });
        else if (time >= (next.get(hero) ?? 0) && inRing(hero, ring, time)) {
          next.set(hero, time + RING.every);
          hurtPlayer(hero, damage * RING.hurt, 'vitality', null, { foe, attack: 'poison' });
        }
      }
      return !shut;
    },
  });
}

foeFx({
  lunaEyes(id, x, z, aim) {
    const moth = enemyById(id);
    // (a trunk or a pillar between them hides her eyes from him, a stump or a mushroom doesn't)
    const takes = (pos: XZ, facing: number) => meetsEyes(pos, facing, x, z, aim) && lineClear(x, z, pos.x, pos.z, 0.05, EYES.over);
    const stare = stareComes(x, z, EYES.warn, takes), drawn = lunaGaze(moth, x, z, aim, takes);
    until(moth, () => {
      forgetStare(stare);
      drawn.cancel();
    });
    lunaveilCue('eyes', x, z);
  },
  lunaStare(id, x, z, aim, damage) {
    const from = new Vec3(x, 0, z), foe = enemyById(id) ?? null;
    for (const hero of heroesJudgedHere()) {
      if (!hero.active || !meetsEyes(hero.pos, hero.facing, x, z, aim)) continue;
      if (!lineClear(x, z, hero.pos.x, hero.pos.z, 0.05, EYES.over)) continue;
      // (a raised shield covers his eyes as it covers the rest of him)
      if (hurtPlayer(hero, damage, 'vitality', from, { foe, attack: 'slam' }) > 0) hero.stunAfterGrace(EYES.daze);
    }
    lunaFlash(x, z, aim);
    lunaveilImpact('eyes', x, z);
  },
  lunaRing(id, x, z, from, wander, damage) {
    const moth = enemyById(id), ring = { x, z, from, wander };
    const danger = blowMarked(x, z, x, z, RING.radius, RING_AT.whole, true, RING.close);
    const dust = stings(moth, ring, damage), drawn = lunaDance(moth, ring);
    until(moth, () => {
      forgetDanger(danger);
      dust.cancel();
      drawn.cancel();
    });
    lunaveilCue('ring', x, z);
  },
  lunaWrap(id, x, z) {
    const moth = enemyById(id);
    breakOff(moth);
    lunaThreads(moth);
    lunaveilCue('cocoon', x, z);
  },
  lunaStir(id, x, z) {
    const { radius, stir, colour } = COCOON;
    const danger = blowMarked(x, z, x, z, radius, stir, true), drawn = glowTelegraph({ x, y: 0, z }, radius, stir, colour);
    until(enemyById(id), () => {
      forgetDanger(danger);
      drawn.cancel();
    });
    lunaveilCue('stir', x, z);
  },
  lunaTear(id, x, z) {
    breakOff(enemyById(id));
    lunaTorn(x, z, false);
    lunaveilImpact('tear', x, z);
  },
  lunaBurst(id, x, z, damage) {
    const moth = enemyById(id);
    struckRound(id, x, z, COCOON.radius, damage, COCOON.shove);
    lunaTorn(x, z, true);
    if (moth) lunaAwaken(moth, true);
    lunaveilImpact('burst', x, z);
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
    struckRound(id, x, z, MOONFALL.radius, damage);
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

// Each stare is aimed afresh, and turns no more once her eyes begin to open.
function eyes(e: Enemy, aim: Aim): number {
  const count = staresOf(e.bossPhase), duration = eyesTime(e.bossPhase);
  const beats: [number, () => void][] = [];
  for (let i = 0; i < count; i++) {
    let way = 0;
    beats.push([i * EYES.every / duration, () => {
      way = turnTo(e, aim());
      fx('lunaEyes', e.id, e.pos.x, e.pos.z, way);
    }], [(i * EYES.every + EYES.warn) / duration, () => {
      fx('lunaStare', e.id, e.pos.x, e.pos.z, way, e.damage * EYES.hurt);
      if (i === count - 1) openWeak(e, EYES.weak);
    }]);
  }
  e.startAction('eyes', duration, beats);
  return duration;
}

/** The ring she is flying, where the fight is simulated, and where she came to it from. */
const flying = new WeakMap<Enemy, { ring: Ring; x: number; z: number }>();

/** She circles the spot he stood on, the gap on the side she came from: her way in is the first way out. */
function ring(e: Enemy, aim: Aim): number {
  const to = aim(), out = Math.hypot(to.x, to.z), most = ARENA.radius + MOONFALL.past - RING.radius;
  // (drawn in further, a hero with his back to the wall stood outside it)
  const held = out > most ? Math.max(most, out - RING.inward) / out : 1, x = to.x * held, z = to.z * held;
  const from = Math.atan2(e.pos.x - x, e.pos.z - z), wander = e.bossPhase ? RING.wander : 0;
  flying.set(e, { ring: { x, z, from, wander }, x: e.pos.x, z: e.pos.z });
  fx('lunaRing', e.id, x, z, from, wander, e.damage);
  e.startAction('ring', RING_TIME, [], () => flying.delete(e));
  return RING_TIME;
}

/** Where the fight is simulated, each frame of it: over to her circle, round it, then beating the dust in from its edge. */
function circle(e: Enemy): void {
  const flight = flying.get(e);
  e.vel.set(0, 0, 0);
  if (!flight) return;
  const time = e.action!.t, at = flownTo(flight.ring, time);
  if (time >= RING_AT.whole) {
    turnTo(e, flight.ring);
    return;
  }
  const k = Math.min(1, time / RING.come), come = k * k * (3 - 2 * k);
  // (nose along her way round, a little inward)
  e.brain.lunaAim = k < 1 ? turnTo(e, at) : at.angle + Math.PI / 2 + 0.3;
  e.pos.x = flight.x + (at.x - flight.x) * come;
  e.pos.z = flight.z + (at.z - flight.z) * come;
}

/** She winds herself in, whatever she was at. */
function spin(e: Enemy): void {
  e.cancelAction();
  e.vel.set(0, 0, 0);
  e.brain.lunaShell = e.maxLife * COCOON.shell;
  fx('lunaWrap', e.id, e.pos.x, e.pos.z);
  e.startAction('cocoon', COCOON_TIME, [
    [COCOON_AT.stirs / COCOON_TIME, () => fx('lunaStir', e.id, e.pos.x, e.pos.z)],
    [COCOON_AT.bursts / COCOON_TIME, () => {
      e.brain.lunaShell = 0;
      fx('lunaBurst', e.id, e.pos.x, e.pos.z, e.damage * COCOON.hurt);
    }],
  ]);
  e.cd = e.def.cooldown + COCOON_TIME;
}

/** The heroes have torn it open: she falls out of it, her heart bare. */
function tear(e: Enemy): void {
  fx('lunaTear', e.id, e.pos.x, e.pos.z);
  e.cancelAction();
  e.startAction('torn', COCOON.torn, []);
  openWeak(e, COCOON.torn);
  e.cd = e.def.cooldown + COCOON.torn;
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
  // (begun in her own turn, not inside the blow that brought her to it)
  enter(e) { e.brain.lunaSpin = 1; },
  hurt(e, amount) { if (e.brain.lunaShell > 0) e.brain.lunaShell = Math.max(0, e.brain.lunaShell - amount); },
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

const CASTS = { eyes, ring, moonfall };

function cast(e: Enemy, move: number, aim?: MoveAim): void {
  e.cd = e.def.cooldown + CASTS[MOVES[move]](e, aimOf(e, aim));
}

function holding(e: Enemy, dt: number): boolean {
  const { action } = e;
  if (e.brain.lunaSpin && !(action?.name === 'moonfall' && action.t < FALL_AT.lands)) {
    e.brain.lunaSpin = 0;
    spin(e);
    return true;
  }
  if (!action) return false;
  if (action.name === 'moonfall') hunt(e, dt);
  else if (action.name === 'ring') circle(e);
  else if (action.name === 'cocoon' || action.name === 'torn') e.vel.set(0, 0, 0);
  if (action.name === 'cocoon' && !e.brain.lunaShell && action.t < COCOON_AT.bursts) tear(e);
  if (action.name === 'eyes' || action.name === 'ring') e.targetFacing = e.brain.lunaAim ?? e.facing;
  return true;
}

// In Versus the driver chooses the order. Keep each move on the same full rotation as the AI.
const rotation = (e: Enemy): number => eyesTime(e.bossPhase) + RING_TIME + FALL_TIME + MOVES.length * e.def.cooldown;

foeFrames({ lunaveil: holding });
foeMoves({
  lunaveil: [
    { name: 'Wing Eyes', about: 'Open the eyes on your wings. Their flash hurts and dazes every hero before you who is looking at you. Your heart opens after it.' },
    { name: 'Flame Dance', about: 'Circle your target shedding a ring of stinging dust, then fan it shut. It has one gap to leave by.' },
    { name: 'Moonfall', about: 'Climb out of reach, hunt a hero with your shadow, then dive onto the marked spot. You lie stunned after it.' },
  ].map(({ name, about }, move) => ({
    name, about, every: rotation,
    go(e: Enemy, aim: MoveAim) {
      const target = aim.hero ? aim.hero.pos : aim;
      if (Math.hypot(target.x - e.pos.x, target.z - e.pos.z) > REACH) return false;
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
    const move = (e.brain.lunaMove ?? 0) % MOVES.length;
    e.brain.lunaMove = (move + 1) % MOVES.length;
    cast(e, move);
  },
});
