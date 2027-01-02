// Seeker. The Ranger looses one arrow and can act again while it hunts.
// One continuous path, even when a foe dies before contact. Keep the outgoing tangent
// at each strike so the arrow flies through the body before banking into its next pass.
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { sfx } from '../../core/audio';
import { hitEnemy } from '../damage';
import { addEffect } from '../../fx/effects';
import { burst } from '../../fx/particles';
import { crimsonArrow, crimsonSamples } from '../../fx/crimsonArrow';
import { yardAimBlocked } from '../../game/yardBounds';
import { lineClear } from '../../world/navigation';
import { groundHeight } from '../../world/arena';
import { arrowBlow, loosedFrom, reloadSound, shotFrom } from './ranger';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { InstantSkill, Needs } from './types';
import { outlineTargets } from './targetOutline';

type Def = Needs<'damage' | 'range' | 'duration' | 'speed'>;
const PASSES = 8;
const STEP = 1 / 90;
// Keep the start of a shot on the reticle. Give a nearby victim one metre of aim assist
// beyond its silhouette. A larger miss still gets the full banking turn.
const LAUNCH = { share: 0.55, metres: 4, assist: 1 };

function available(player: Player, e: Enemy, range: number): boolean {
  return e.alive && !e.spawning && !e.invulnerable && e.foeOf(player)
    && (e.pos.x - player.pos.x) ** 2 + (e.pos.z - player.pos.z) ** 2 <= range * range
    && !yardAimBlocked(e.pos.x, e.pos.z);
}

const chest = (e: Enemy) => e.worldY + e.height * 0.61;

/** Prefer a fresh target, then the nearest. Revisit the last foe only if alone. */
function seek(player: Player, range: number, from: Vec3, hits?: Map<Enemy, number>, last?: Enemy, aim?: Vec3): Enemy | null {
  let best: Enemy | null = null, score = Infinity;
  for (const e of G.enemies) {
    if (!available(player, e, range)) continue;
    // Both taps and holds pick at release. Only later passes rank by distance from the arrow.
    const distance = aim ? (player.aimFoe === e ? -1 :
      Math.max(0, Math.hypot(e.pos.x - aim.x, e.pos.z - aim.z) - e.radius))
      : Math.hypot(e.pos.x - from.x, e.pos.z - from.z);
    const rank = (e === last ? PASSES : hits?.get(e) ?? 0) * (2 * range + 1) + distance;
    if (rank >= score || !lineClear(from.x, from.z, e.pos.x, e.pos.z, 0, Math.min(from.y, chest(e)))) continue;
    best = e;
    score = rank;
  }
  return best;
}

function fly(player: Player, def: Def, origin: Vec3, aim: Vec3) {
  const hits = new Map<Enemy, number>();
  const pos = origin.clone(), previous = pos.clone(), start = pos.clone(), exit = new Vec3();
  const bank = new Vec3(), end = new Vec3(), velocity = new Vec3();
  // Start along the actual release line, including a tap aimed into open space. The
  // input point is relative to the floor. Let the skill turn before it reaches the floor.
  const dir = aim.clone();
  dir.y += groundHeight(aim.x, aim.z);
  dir.sub(origin);
  const distance = dir.length();
  if (distance > 0.001) dir.divideScalar(distance);
  else dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  const arrow = crimsonArrow(pos);
  let foe: Enemy | null = null, last: Enemy | undefined;
  let strikes = 0, elapsed = 0, leg = 0, duration = 0, remainder = 0;
  let finished = false;
  let first = seek(player, def.range, pos, undefined, undefined, aim);
  const aimed = first && (first === player.aimFoe || Math.hypot(aim.x - first.pos.x, aim.z - first.pos.z) <= first.radius + LAUNCH.assist);
  let lead = Math.min(distance * LAUNCH.share, LAUNCH.metres);
  let direct = false;

  function point(t: number, out: Vec3) {
    const u = 1 - t;
    if (direct) {
      // Ease from the release tangent into the moving target without a sharp corner.
      out.copy(start).multiplyScalar(u * u).addScaledVector(exit, 2 * u * t).addScaledVector(end, t * t);
      return;
    }
    out.copy(start).multiplyScalar(u ** 3).addScaledVector(exit, 3 * u * u * t)
      .addScaledVector(end, (3 * u + t) * t * t).addScaledVector(bank, 3 * u * t * t);
    out.y += (strikes % 2 ? 0.5 : 1.25) * Math.sin(Math.PI * t) ** 2;
  }

  function clear(a: Vec3, b: Vec3) {
    return lineClear(a.x, a.z, b.x, b.z, 0, Math.min(a.y, b.y)) && !yardAimBlocked(b.x, b.z);
  }

  // An exit can swing into a column even with the next foe in sight. Try banking
  // the other way and tightening the turn before falling back to the direct path.
  const a = new Vec3(), b = new Vec3();
  function clearTurn() {
    a.copy(start);
    for (let i = 1; i <= 8; i++) {
      point(i / 8, b);
      if (!clear(a, b)) return false;
      a.copy(b);
    }
    return true;
  }

  function turn(next: Enemy, straight = false) {
    foe = next;
    start.copy(pos);
    leg = 0;
    const dx = next.pos.x - pos.x, dz = next.pos.z - pos.z;
    const span = Math.hypot(dx, dz);
    direct = straight;
    if (direct) {
      const reach = Math.hypot(span, chest(next) - pos.y);
      exit.copy(pos).addScaledVector(dir, reach / 2);
      duration = Math.max(STEP, reach / def.speed);
      return;
    }
    // A close target needs room for a full loop. A distant one gets a shallower bend.
    const loop = span < 2;
    const side = strikes % 2 ? -1 : 1;
    const scale = loop ? 4 : Math.min(4, 1.3 + span * 0.25);
    end.set(next.pos.x, chest(next), next.pos.z);
    const axis = loop ? Math.atan2(dir.x, dir.z) : Math.atan2(dx, dz);
    const across = side * (loop ? 4.2 : scale * 0.8), along = loop ? 0 : -scale * 0.6;
    duration = Math.max(loop ? 0.34 : 0.23, (span + scale) / def.speed);
    for (const width of [1, -1, 0.45, -0.45]) {
      exit.copy(pos).addScaledVector(dir, scale * Math.abs(width));
      exit.y = Math.max(0.45, exit.y);
      bank.set(Math.cos(axis) * across * width + Math.sin(axis) * along, 0,
        -Math.sin(axis) * across * width + Math.cos(axis) * along);
      if (clearTurn()) return;
    }
    exit.lerpVectors(start, end, 0.33);
    bank.subVectors(start, end).multiplyScalar(0.33);
  }

  function advance(): boolean {
    if (!player.alive || elapsed >= def.duration) return false;
    if (lead > 0) {
      const step = Math.min(lead, def.speed * STEP);
      previous.copy(pos);
      pos.addScaledVector(dir, step);
      if (!clear(previous, pos)) {
        pos.copy(previous);
        sfx.ricochet();
        return false;
      }
      arrow.sample(pos);
      lead -= step;
      return true;
    }
    if (first) {
      if (available(player, first, def.range)) turn(first, !!aimed);
      first = null;
    }
    if (!foe || !available(player, foe, def.range)) {
      const next = seek(player, def.range, pos, hits, last);
      if (!next) return false;
      turn(next);
    }
    const target = foe!;
    // Let the end of the curve follow the live target.
    leg += STEP;
    const t = Math.min(1, leg / duration);
    end.set(target.pos.x, chest(target), target.pos.z);
    previous.copy(pos);
    point(t, pos);
    if (!clear(previous, pos)) {
      pos.copy(previous);
      sfx.ricochet();
      return false;
    }
    velocity.subVectors(pos, previous).divideScalar(STEP);
    if (velocity.lengthSq() > 0.0001) dir.copy(velocity).normalize();
    arrow.sample(pos);
    if (t < 1) return true;
    hitEnemy(target, def.damage, {
      by: player, skill: def, tags: def.tags, type: 'physical', at: pos, from: previous,
      flight: velocity, blow: arrowBlow(target, pos, velocity, 0.85),
    });
    sfx.arrowHit(0.85, true);
    burst(pos, { count: 8, color: 0xffd896, colorEnd: 0xff1027, speed: 3.4, life: 0.23, size: 0.072, gravity: 1 });
    hits.set(target, (hits.get(target) ?? 0) + 1);
    last = target;
    foe = null;
    return ++strikes < PASSES;
  }

  addEffect({
    update(dt) {
      remainder += dt;
      // Uniform samples keep a smooth trail on slower devices and preserve the contact
      // frame at each bend even when several steps land in one rendered frame.
      while (!finished && remainder >= STEP) {
        remainder -= STEP;
        elapsed += STEP;
        finished = !advance();
      }
      return arrow.show(pos, dir, finished, dt);
    },
    dispose: arrow.dispose,
  });
}

const skill: InstantSkill = {
  anim: 'bow',
  warm: crimsonSamples,
  pitch(player, _def, _power, target) {
    const from = shotFrom(player);
    return Math.atan2(groundHeight(target.x, target.z) + target.y - from.y,
      Math.max(0.5, Math.hypot(target.x - from.x, target.z - from.z)));
  },
  hits: (def) => [{ per: 'hit', type: 'physical', base: def.damage!, note: `up to ${PASSES} hits` }],
  canCast: (player, def) => !!seek(player, def.range!, shotFrom(player)),
  // Preview the same first foe for a tap and a held release, from the start of the draw.
  charging(player, def) {
    if (!player.local) return;
    const first = seek(player, def.range!, shotFrom(player), undefined, undefined, player.shotAim);
    outlineTargets(first ? [first] : []);
  },
  cast(player, raw, target) {
    const def = raw as Def;
    sfx.lancewood();
    reloadSound(player, def.castTime);
    fly(player, def, loosedFrom(player, target), target);
  },
};

export default skill;
