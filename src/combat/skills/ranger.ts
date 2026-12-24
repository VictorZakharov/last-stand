// Bow shots; damage follows the usual co-op authority checks. An arrow flies as one does: as fast as the draw sent it
// (a bow's string drives it about in proportion to how far it was drawn), on the lower ballistic arc that crosses its
// target at a man's chest, turning to follow its path, and where it ends it stays (fx/stuckArrows): in the ground, a
// wooden prop, the thicket, a tree beyond it or a foe's body, or off stone onto the floor. The wall is met where it's
// drawn (world/wall.ts): an arrow over it flies on. The ranger's
// other skills: arrowRain.ts, quarryMark.ts, snarebloom.ts (an arrow of these that blooms into vines), strawman.ts.
import {
  Mesh, Node, Vec3,
} from '../../engine/api/index.ts';
import { G } from '../../state';
import { borrowProjectileMesh, spawnProjectile, type Projectile, type TrailOpts } from '../projectiles';
import { BURN_TICK, igniteEnemy } from '../burn';
import { hitEnemy } from '../damage';
import { SHOT_POWER, stopFoe } from '../stopping';
import { shotAloft } from '../aloft';
import type { Blow } from '../fling';
import { addEffect } from '../../fx/effects';
import { flight, windLight as streakOf, scatter } from '../../fx/rangerWind';
import { boltGust, boltStreak, boltStruck, warmBoltFire } from '../../fx/boltFire';
import { burst, debris } from '../../fx/particles';
import { sfx } from '../../core/audio';
import { groundHeight } from '../../world/arena';
import { arrowGeometry, ARROW, pullAt } from '../../entities/models/bow';
import { glintMotes, warmGlintMotes } from '../../fx/glintMotes';
import { showLaser, warmLaser, LASER_POINTS } from '../../fx/aimLaser';
import { entry, projectileCircle, strikesWithPoint } from '../strikes';
import { arrowMat, stickAt, stickIn, glance, floorIsStone, propIsStone, propSurface, warmStuck, keepingBodies, SINK } from '../../fx/stuckArrows';
import { pastWall } from '../../world/edge';
import { FOUNTAIN, inBasin } from '../../world/fountain';
import { wallHit } from '../../world/wall';
import { WOOD_NEAR, meetsFenceWood } from '../../world/yardFence';
import { clamp, smooth } from '../../util';
import { tunable } from '../../core/tuning';
import { FULL_DRAW } from '../../data/balance';
import type { Obstacle } from '../../types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { FENCE_IN, yardBinds, yardClearance } from '../../game/yardBounds';
import type { InstantSkill, Needs } from './types';
import { foeGridMaxReach, queryFoeBox } from '../../world/foeGrid';
import { foesWithin, outlineTargets } from './targetOutline';

const COMBAT_VIEW = !import.meta.env?.FIGHT_SERVER;

const _loosedFoes: Enemy[] = [];
/** Blend to the safe origin over the last half metre of horizontal clearance. */
const LOOSE_CLEARANCE = 0.5;
const CLOSE_SWING = 1.35;
const SWING_REACH_MARGIN = 0.29;

export const GRAVITY = 9.81;
/** The drawn pose uses a stable reference and has a finite downward range. The flying arrow can go straight down. */
const POSE_NEAR = 0.5, POSE_DOWN = -1.35;
export const MAX_PITCH = 0.6;
export const FWD = new Vec3(0, 0, 1);
const _v = new Vec3(), _p = new Vec3(), _d = new Vec3(), _e = new Vec3(), _n = new Vec3();
export { arrowMat };
// Keep the same midpoint from the held mesh through the sight, flight and landing.
const halfLength = (player: Player): number => player.gear.weapon === 'Crossbow' ? ARROW / 4 : ARROW / 2;
export const arrowMesh = (): Mesh => new Mesh(arrowGeometry(), arrowMat);
/** an arrow out through a gate, under its arch, is gone this far past the wall (m) */
const GATE_DEPTH = 2, GATE_TOP = 4.5;
/** an arrow's flight ends this far out whatever happens (m): past the furthest trees round the Thornwood */
export const ARROW_EDGE = 62;

export const streakGeo = flight;
export const streakMat = streakOf(0xb7ecdf, 1.64);

/** The angle above level (the lower of the two arcs) that takes an arrow at `v` from `from` through `target`, the point
 *  aimed at (`y` its height over the floor under it): the floor, a log, a foe's head, whatever was under the aim (aimed at
 *  a man's chest over the floor, a log was shot over and a shot at the floor flew on). No steeper than MAX_PITCH (out of
 *  the draw's reach it falls short). The pose supplies its own distance and downward limits. */
export function launchPitch(from: Vec3, target: Vec3, v: number, minPitch = -Math.PI / 2, near = 0.001): number {
  const d = Math.max(near, Math.hypot(target.x - from.x, target.z - from.z)), h = groundHeight(target.x, target.z) + target.y - from.y;
  const v2 = v * v, disc = v2 * v2 - GRAVITY * (GRAVITY * d * d + 2 * h * v2);
  return disc < 0 ? MAX_PITCH : clamp(Math.atan((v2 - Math.sqrt(disc)) / (GRAVITY * d)), minPitch, MAX_PITCH);
}

/** The preview and arrow share the ballistic aim, including a steep shot at the floor. */
function releaseAngles(origin: Vec3, target: Vec3, speed: number): { yaw: number; pitch: number } {
  return { yaw: Math.atan2(target.x - origin.x, target.z - origin.z), pitch: launchPitch(origin, target, speed) };
}

/**
 * Where the pose's shot is aimed from: the nocked arrow's middle as it stands at full draw aimed level, in the hero's
 * frame (m: `ahead` of him, to his `side` as +x is to a hero facing +z, `up` from his feet), not the arrow as posed.
 * The pose tips the arrow by the angle it's given, its middle swinging about a metre between the least and the most, so
 * aimed from the arrow as posed at a point on a prop within a metre of it, each frame's angle moved the arrow to where
 * the next frame's turned it back, and the bow and the trunk flickered between two poses (#317; `lab bowprop`, which
 * holds these to the arrow at a level draw). The preview and the arrow loosed still aim from the arrow itself: read
 * once a frame, they move nothing. `steady` 0 aims the pose from the arrow as posed again (the lab's canary).
 */
const SHOT_FROM = tunable('shotFrom', { ahead: 0.55, side: -0.1, up: 1.58, steady: 1 });

/** The point the pose's shot is aimed from (`SHOT_FROM`). */
export function shotFrom(player: Player): Vec3 {
  if (!SHOT_FROM.steady) return player.castPoint;
  const facing = player.facing, sin = Math.sin(facing), cos = Math.cos(facing);
  const { ahead, side, up } = SHOT_FROM;
  return new Vec3(player.pos.x + ahead * sin + side * cos, player.obj.position.y + up, player.pos.z + ahead * cos - side * sin);
}

/**
 * Where a shot is loosed from: the nocked arrow (`castPoint`), or, where a prop or a foe stands between his body and the
 * arrow (he's pressed against it, the arrow's middle at or past its near face), the point over his feet at the arrow's height,
 * so the flight starts outside the prop and meets it. Loosed from inside it, the drawn-surface test (`propSurface`,
 * cast from the arrow) found no face before it, and the arrow and its aim preview went on through the prop (from
 * Victor on #640: "laser goes through, it should not"; `lab bowprop`).
 */
export function loosedFrom(player: Player, target?: Vec3): Vec3 {
  const arrow = railOf(player, target), bx = player.pos.x, bz = player.pos.z, dx = arrow.x - bx, dz = arrow.z - bz;
  for (const o of G.arena.obstacles) {
    if (o.h <= arrow.y) continue;
    if (entry(bx, bz, dx, dz, o.x, o.z, o.r) >= 0) return _loosed.set(bx, arrow.y, bz);
  }
  // (a foe he stands against as well: a training dummy close by, from Victor and play, "should not go through when
  // standing close"; a short one too, as an arrow aimed down at it from inside its body passed it: a thornling, 1.1 m
  // tall under the arrow's 1.3, pressed against him. Loosed at the arrow's height, a shot aimed past it still goes over)
  // (from his back, not his middle: a foe's arms reach past its circle into his middle, which the shot then met from
  // inside and passed: `lab shots --close`)
  const waySq = dx * dx + dz * dz;
  const minX = Math.min(bx, arrow.x), maxX = Math.max(bx, arrow.x);
  const minZ = Math.min(bz, arrow.z), maxZ = Math.max(bz, arrow.z);
  queryFoeBox(minX - LOOSE_CLEARANCE, minZ - LOOSE_CLEARANCE,
    maxX + LOOSE_CLEARANCE, maxZ + LOOSE_CLEARANCE, _loosedFoes);
  let clearance = LOOSE_CLEARANCE;
  for (let i = 0; i < _loosedFoes.length; i++) {
    const e = _loosedFoes[i];
    if (!e.alive || !e.struckBy(player)) continue;
    const ex = e.pos.x - bx, ez = e.pos.z - bz;
    const along = waySq > 0 ? clamp((ex * dx + ez * dz) / waySq, 0, 1) : 0;
    clearance = Math.min(clearance, Math.hypot(ex - dx * along, ez - dz * along) - e.radius);
  }
  _loosedFoes.length = 0;
  if (target) {
    const tx = target.x - bx, tz = target.z - bz;
    // The nocked arrow can already be beyond a ground point at the ranger's feet.
    const range = Math.hypot(tx, tz);
    clearance = Math.min(clearance, range > 1e-6 ? range - (dx * tx + dz * tz) / range : 0);
  }
  if (clearance >= LOOSE_CLEARANCE) return arrow;
  const backX = Math.sin(player.facing) * player.radius, backZ = Math.cos(player.facing) * player.radius;
  const safe = 1 - smooth(clamp(clearance / LOOSE_CLEARANCE, 0, 1));
  return _loosed.set(arrow.x - (dx + backX) * safe, arrow.y, arrow.z - (dz + backZ) * safe);
}
const _loosed = new Vec3();

/** how near the way to the aim the bolt on a crossbow's rail lies for the shot to leave from it (the cosine between) */
const ON_THE_WAY = 0.7;
/** Where the bolt on the string stands, or, for a crossbow loosed before he has turned to the aim (from above a click
 *  behind him goes at once), a point over his feet the aim's way at its height: from the rail it flew back through him. */
function railOf(player: Player, target?: Vec3): Vec3 {
  const at = player.castPoint;
  if (!target || player.eyes || player.gear.weapon !== 'Crossbow') return at;
  const ax = at.x - player.pos.x, az = at.z - player.pos.z, tx = target.x - player.pos.x, tz = target.z - player.pos.z;
  const a = Math.hypot(ax, az), t = Math.hypot(tx, tz);
  if (a < 0.2 || t < 0.2 || (ax * tx + az * tz) / (a * t) >= ON_THE_WAY) return at;
  return at.set(player.pos.x + tx / t * 0.3, at.y, player.pos.z + tz / t * 0.3);
}

/** An arrow coming down at `tip` going `dir` at `vel`: into the ground, or off it if it's stone. */
export function intoGround(tip: Vec3, vel: Vec3, half = ARROW / 2): void {
  tip.y = groundHeight(tip.x, tip.z);
  if (floorIsStone(tip.x, tip.z)) { glance(tip, vel, _n.set(0, 1, 0), half); return; }
  stickAt(tip, _d.copy(vel).normalize(), SINK.ground, undefined, half);
  sfx.arrowLand('earth');
}

/** Whether an arrow's point at `at` is in the village fountain's water. */
export const inWater = (at: Vec3): boolean => G.arena.place === 'village' && at.y <= FOUNTAIN.water && inBasin(at.x, at.z);

/** how steep an arrow rests on the basin's floor, a share straight down: the water takes its speed and it settles leaning,
 *  all of it under the surface (standing, half of it rose out of the water and read as drawn over it, a review); how far it
 *  stays off the pedestal and the basin's wall (m), and how far its point goes into the floor */
const RESTS_AT = -0.4;
const OFF_PEDESTAL = 0.62;
const OFF_RIM = 0.1;
const INTO_BASIN = 0.02;
const _down = new Vec3();
const _floor = new Vec3();

/** An arrow into the water at `at` going `vel`: a splash, and it rests on the basin's floor there, under the water (from
 *  play, "arrow rain should cause some arrows underwater"). */
export function intoWater(at: Vec3, vel: Vec3, half = ARROW / 2): void {
  debris(_floor.set(at.x, FOUNTAIN.water, at.z), { count: 6, color: 0xcfe4e8, speed: 1.6, size: 0.06, life: 0.4 });
  _down.copy(vel).setY(0).normalize().multiplyScalar(Math.sqrt(1 - RESTS_AT * RESTS_AT)).setY(RESTS_AT);
  _floor.copy(at).setY(FOUNTAIN.floor);
  const out = Math.hypot(_floor.x, _floor.z) || 1;
  const kept = clamp(out, OFF_PEDESTAL, (FOUNTAIN.r - FOUNTAIN.rim) * Math.cos(Math.PI / 8) - OFF_RIM) / out;
  _floor.x *= kept;
  _floor.z *= kept;
  stickAt(_floor, _down, INTO_BASIN, undefined, half);
  sfx.arrowLand('water');
}

/** An arrow into a prop met on its circle at `at`, going `vel`: off it if it's stone, else into it (and down with it when it
 *  breaks), where it draws its surface. False if the arrow's line misses what it draws (past a log's end, between a
 *  cluster's caps): it flies on (dropped there, it lay on the floor short of the log). */
export function intoProp(o: Obstacle, at: Vec3, vel: Vec3, half = ARROW / 2): boolean {
  // (where it really meets the prop: met on its circle, an arrow went most of its length into a stump wider than that)
  const dir = _d.copy(vel).normalize(), hit = propSurface(o, at, dir, _n);
  if (!hit) return false;
  if (propIsStone(o)) { glance(hit, vel, _n, half); return true; }
  stickAt(hit, dir, SINK.prop, o, half);
  sfx.arrowLand('wood');
  return true;
}

/** An arrow into a foe, struck at `at` going `vel`: it lodges in the body where it meets it, riding it until the body
 *  dissolves; if the line misses the body's surface (the foe's circle is rounder than it), aimed in at its middle. */
/** An arrow's blow on what it kills: carried on along its flight, rising or falling as it flew (one coming down from
 *  high hardly throws it at all: it drops where it stood), where it struck. */
export function arrowBlow(e: Enemy, at: Vec3, vel: Vec3, force: number): Blow {
  const flat = Math.hypot(vel.x, vel.z) || 1e-3;
  return {
    dir: { x: vel.x, z: vel.z }, lift: clamp(vel.y / flat, -0.8, 0.4) + 0.12, force: force * Math.max(0.25, flat / (vel.length() || 1)),
    at: clamp((at.y - e.obj.position.y) / e.height, 0, 1), on: { x: at.x, z: at.z },
  };
}

export function intoFoe(e: Enemy, at: Vec3, vel: Vec3, half = ARROW / 2): void {
  if (!e.hasRig) return;
  // (it rides the body as it falls, until the body dissolves)
  const dir = _d.copy(vel).normalize(), gone = () => !e.obj.parent || (!e.alive && e.model.kit.u.uDissolve.value > 0.25);
  if (stickIn(e.obj, _e.copy(at).addScaledVector(dir, -2), dir, gone, half)) return;
  const y = clamp(at.y, e.obj.position.y + e.height * 0.2, e.obj.position.y + e.height * 0.85);
  _v.set(e.pos.x - at.x, 0, e.pos.z - at.z);
  if (_v.lengthSq() < 1e-6) _v.set(-dir.x, 0, -dir.z);
  _v.normalize();
  stickIn(e.obj, _e.set(e.pos.x - _v.x * (e.radius + 1), y, e.pos.z - _v.z * (e.radius + 1)), _v, gone, half);
}

const _hit = wallHit();
/** Whether a flight's step from `a` to `b` goes out through a gate, under its arch, into the portal: it's gone. */
function throughGate(a: Vec3, b: Vec3): boolean {
  const w1 = pastWall(G.arena.biome, b.x, b.z, _n);
  if (!w1.gate || w1.by <= GATE_DEPTH || b.y > GATE_TOP) return false;
  return pastWall(G.arena.biome, a.x, a.z, _n).by <= GATE_DEPTH;
}

export type BowDef = Needs<'damage' | 'missiles' | 'spread' | 'speed' | 'range'>;
/** an arrow's speed at a draw `k` (0..1 of its time) */
const arrowSpeed = (def: BowDef, k: number): number => def.speed * pullAt(k);

/** The yard's fence holds arrows: a step from `a` to `b` that crosses it is cut short where it does (`b` moved there),
 *  true if it was. Stopped by the step's end alone, a frame's metre of flight took an arrow past the straw target
 *  standing before the fence with nothing met. */
function cutAtFence(a: Vec3, b: Vec3): boolean {
  if (!yardBinds()) return false;
  const past = FENCE_IN - yardClearance(b.x, b.z);
  if (past <= 0) return false;
  const before = yardClearance(a.x, a.z) - FENCE_IN;
  b.lerpVectors(a, b, before > 0 ? before / (before + past) : 0);
  return true;
}

/** Where an arrow's step from `a` to `b` going `dir` meets the yard's fence as it's drawn (its posts, rails and the
 *  shields hung on it), into `out`; false away from it, or between its rails (`cut`: `cutAtFence` stopped it there). */
function intoFence(a: Vec3, b: Vec3, dir: Vec3, cut: boolean, out: Vec3): boolean {
  return yardBinds() && yardClearance(b.x, b.z) < WOOD_NEAR && meetsFenceWood(a, b, dir, cut, out);
}

/** Where on the step from `a` to `b` an arrow's point goes under the floor, or the fountain's water, `b` lying under it. */
function whereItGoesUnder(a: Vec3, b: Vec3, water: boolean, out: Vec3): Vec3 {
  const g0 = a.y - (water ? FOUNTAIN.water : groundHeight(a.x, a.z));
  const g1 = b.y - (water ? FOUNTAIN.water : groundHeight(b.x, b.z));
  return out.lerpVectors(a, b, g0 > 0 ? g0 / (g0 - g1) : 0);
}

const _prev = new Vec3(), _under = new Vec3();
/** An arrow's flight each frame: falling, turning to follow its path (its vanes keep it so), into the ground point first
 *  (off it on stone), and into the wall where it's drawn (off it if it's stone, into the thicket or a tree beyond it)
 *  or out through a gate. */
function fly(proj: Projectile, dt: number): void {
  _prev.copy(proj.pos).addScaledVector(proj.vel, -dt);
  // (the parabola it was aimed along, whatever a frame's length: moved and only then slowed, it flew long)
  proj.pos.y -= GRAVITY * dt * dt / 2;
  proj.vel.y -= GRAVITY * dt;
  _v.copy(proj.vel).normalize();
  proj.mesh?.quaternion.setFromUnitVectors(FWD, _v);
  _p.copy(proj.pos).addScaledVector(_v, proj.tip);
  _prev.addScaledVector(_v, proj.tip);
  // (the yard's fence holds arrows: they stick in its wood, and between its rails dissipate, never sticking outside it)
  const fenced = cutAtFence(_prev, _p);
  if (fenced) proj.pos.copy(_p).addScaledVector(_v, -proj.tip);
  // (where it crossed the ground, as its line has it: at the step's end, it stood up to a metre past the line's dot)
  if (_p.y <= groundHeight(_p.x, _p.z)) { intoGround(whereItGoesUnder(_prev, _p, false, _under), proj.vel, proj.tip); proj.kill(); return; }
  if (inWater(_p)) { intoWater(whereItGoesUnder(_prev, _p, true, _under), proj.vel, proj.tip); proj.kill(); return; }
  if (intoFence(_prev, _p, _v, fenced, _under)) { stickAt(_under, _v, SINK.prop, undefined, proj.tip); sfx.arrowLand('wood'); proj.kill(); return; }
  if (throughGate(_prev, _p)) { proj.kill(); return; }
  if (!G.arena.wall.cast(_prev, _p, _hit)) { if (fenced) proj.kill(); return; }
  if (_hit.stone) glance(_hit.point, proj.vel, _hit.normal, proj.tip);
  else { stickAt(_hit.point, _v, SINK.prop, undefined, proj.tip); sfx.arrowLand('wood'); }
  proj.kill();
}

/** How far along its step (0..1) an arrow `wide` m thick came to a prop's circle: the circle's own edge, or its reach to
 *  the arrow's side where the step ends or passes between the two. (Taken as the step's start there, the prop's surface
 *  lay past `propSurface`'s reach, and a fast arrow flew on through it: Lancewood Shot, 1.3 m a frame.) */
function cameTo(o: Obstacle, from: Vec3, to: Vec3, wide: number): number {
  const dx = to.x - from.x, dz = to.z - from.z;
  const t = entry(from.x, from.z, dx, dz, o.x, o.z, o.r);
  return t >= 0 ? t : Math.max(0, entry(from.x, from.z, dx, dz, o.x, o.z, o.r + wide));
}

/** An arrow meeting a prop: where its point crossed into the prop's circle on its step from `from` to `to`. */
function arrowProp(o: Obstacle, proj: Projectile, from: Vec3, to: Vec3): boolean {
  return intoProp(o, _p.lerpVectors(from, to, cameTo(o, from, to, proj.radius * 0.5)), proj.vel, proj.tip);
}

/** An arrow's way off the bow: heading `yaw`, `pitch` above level. */
const shotDir = (yaw: number, pitch: number): Vec3 => new Vec3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

const warmArrows = (): Node[] => [arrowMesh(), ...warmStuck(), new Mesh(streakGeo, streakOf(GLINT, 1)), ...warmBoltFire(), ...warmLaser(), ...warmGlintMotes()];

/** the aim preview's flight is stepped as the arrow's is, a frame at 60 fps (swept, as its collisions are) */
const PREVIEW_DT = 1 / 60;
const _a = new Vec3(), _b = new Vec3(), _w = new Vec3(), _c = new Vec3(), _wn = new Vec3();
const _tip = new Vec3();
/** Lancewood's width for both the real projectile and its preview. */
const LANCEWOOD_RADIUS = 0.24;
/** the foes near a step of the preview, the only ones its arrow can meet there */
const _stepFoes: Enemy[] = [];
/** how many foes the previews have tested against their steps (tools/lab's `targets --crowd` reads it a frame), and
 *  whether they ask the grid (its canary tests every foe, as the previews did) */
export const PREVIEW_TESTS = { foes: 0, whole: 0, grid: true };

/** The foes whose bodies could reach the step from (ax, az) to (bx, bz), widened by `pad`, into `_stepFoes`
 *  (the foes' grid: tested against every foe in the arena, each step of each path cost a thousand foes' tests). */
function foesNearStep(ax: number, az: number, bx: number, bz: number, pad: number): Enemy[] {
  if (!PREVIEW_TESTS.grid) {
    PREVIEW_TESTS.foes += G.enemies.length;
    return G.enemies;
  }
  const reach = pad + foeGridMaxReach();
  queryFoeBox(Math.min(ax, bx) - reach, Math.min(az, bz) - reach, Math.max(ax, bx) + reach, Math.max(az, bz) + reach,
    _stepFoes);
  PREVIEW_TESTS.foes += _stepFoes.length;
  return _stepFoes;
}


/**
 * The path an arrow loosed now would fly (as `fly` and the projectile's own collisions have it): from `origin` along
 * `dir` at `v`, falling, until it sticks in the ground, meets a prop it doesn't clear or the arena's edge, or (unless it
 * goes on through them) a foe. Returns its points and where it strikes (null if it only runs out); the foes it would
 * strike are added to `struck` (the one it ends in, or every one a shot through foes passes).
 */
function flightPath(
  origin: Vec3, dir: Vec3, v: number, radius: number, pierce: boolean, half: number, struck: Set<Enemy>,
): { pts: Vec3[]; end: Vec3 | null } {
  const pts = [origin.clone()], pos = _a.copy(origin), vel = _w.copy(dir).multiplyScalar(v), passed = new Set<Obstacle>();
  const contact = (end: Vec3) => {
    pts.push(end);
    return { pts, end };
  };
  while (pts.length < LASER_POINTS) {
    const px = pos.x, py = pos.y, pz = pos.z;
    pos.addScaledVector(vel, PREVIEW_DT);
    // Ordinary arrows meet bodies with the tip before gravity turns the arrow this frame.
    const ahead = _e.copy(vel).setLength(half);
    _c.set(px, py, pz).add(ahead);
    _b.copy(pos).add(ahead);
    let first = Infinity;
    if (!pierce) {
      let firstFoe: Enemy | null = null;
      const from = _tip.set(px, py, pz);
      for (const en of foesNearStep(px, pz, _b.x, _b.z, ARROW + radius)) {
        if (!en.alive || en.invulnerable || !en.struckBy(G.player)) continue;
        if (en.hasRig) PREVIEW_TESTS.whole++;
        const hit = strikesWithPoint(en, from, pos, half, radius * 0.5);
        if (hit >= 0 && hit <= 1 && hit < first) { first = hit; firstFoe = en; }
      }
      if (PREVIEW_TESTS.grid) _stepFoes.length = 0;
      if (firstFoe) {
        struck.add(firstFoe);
        return contact(new Vec3().lerpVectors(_c, _b, first));
      }
    }
    const low = _b.y - radius * 0.5, tx = _b.x - _c.x, tz = _b.z - _c.z;
    let propEnd: Vec3 | null = null;
    for (const o of G.arena.obstacles) {
      if (o.h <= low || passed.has(o)) continue;
      const k = entry(_c.x, _c.z, tx, tz, o.x, o.z, o.r + radius * 0.5);
      if (k < 0 || k >= first) continue;
      const surface = propSurface(o, _tip.lerpVectors(_c, _b, cameTo(o, _c, _b, radius * 0.5)), _e.copy(vel).normalize(), _wn);
      if (!surface) { passed.add(o); continue; }
      first = k;
      propEnd = surface;
    }
    if (propEnd) return contact(propEnd);

    // Ground, water and walls follow the flight update, as they do in fly().
    pos.y -= GRAVITY * PREVIEW_DT * PREVIEW_DT / 2;
    vel.y -= GRAVITY * PREVIEW_DT;
    // Like Projectile.strikes, Lancewood tests the shaft's centre after the prop check and gravity.
    // Its line takes short foes too. A limb outside that line can still be struck.
    if (pierce) {
      const from = _tip.set(px, py, pz);
      for (const en of foesNearStep(px, pz, pos.x, pos.z, radius)) {
        if (!en.alive || en.invulnerable || struck.has(en) || !en.struckBy(G.player)) continue;
        if (projectileCircle(en, from, pos, radius, true) >= 0) {
          struck.add(en);
          continue;
        }
        if (en.hasRig) PREVIEW_TESTS.whole++;
        if (strikesWithPoint(en, from, pos, 0, radius * 0.5) >= 0) struck.add(en);
      }
      if (PREVIEW_TESTS.grid) _stepFoes.length = 0;
    }
    ahead.copy(vel).setLength(half);
    _c.set(px, py, pz).add(ahead);
    _b.copy(pos).add(ahead);
    const fenced = cutAtFence(_c, _b);
    const floor = groundHeight(_b.x, _b.z);
    if (_b.y <= floor || inWater(_b)) {
      return contact(whereItGoesUnder(_c, _b, _b.y > floor, new Vec3()));
    }
    if (intoFence(_c, _b, _e.copy(vel).normalize(), fenced, _tip)) return contact(_tip.clone());
    if (throughGate(_c, _b)) return { pts, end: null };
    if (G.arena.wall.cast(_c, _b, _hit)) return contact(_hit.point.clone());
    if (fenced) return contact(_b.clone());
    pts.push(_b.clone());
  }
  return { pts, end: null };
}

/** A close, incoming melee swing can abruptly bring its arm across the shot. Fade the preview in front of
 *  that reach during the swing, while the arrow and its collision check still use the full trace. */
function swingPreviewCeiling(player: Player, origin: Vec3, target: Vec3): number {
  if (!player.bowAtContact) return Infinity;
  const { x, z } = player.pos;
  queryFoeBox(x - CLOSE_SWING, z - CLOSE_SWING, x + CLOSE_SWING, z + CLOSE_SWING, _loosedFoes);
  let limit = Infinity;
  for (const foe of _loosedFoes) {
    if (foe.target !== player || foe.action?.name !== 'attack') continue;
    const dx = foe.pos.x - x, dz = foe.pos.z - z;
    if (Math.hypot(dx, dz) > CLOSE_SWING || dx * (target.x - x) + dz * (target.z - z) <= 0) continue;
    const height = foe.worldY + foe.height * 0.5;
    const distance = Math.hypot(foe.pos.x - origin.x, height - origin.y, foe.pos.z - origin.z);
    limit = Math.min(limit, Math.max(0.4, distance - foe.radius - SWING_REACH_MARGIN));
  }
  _loosedFoes.length = 0;
  return limit;
}

/** the foes a drawn shot's preview would strike, and those its bloom would take */
const _struck = new Set<Enemy>(), _bloomed: Enemy[] = [];
/** a foe a bloom takes (snarebloom.ts's `bloom`: the stand-ins of partners and heroes aside) */
const bloomTakes = (foe: Enemy): boolean => foe.alive && !foe.ally && !foe.standIn && foe.spawning <= 0 && !foe.buried;

/** The aim preview of a drawn shot on the local hero's own screen: each arrow's path if it were loosed now
 *  (no weaker than the least draw, as it would leave), shown through `fx/aimLaser`, and the foes it would strike
 *  outlined in red (`bloom`: those within that radius of where the first arrow ends too, Snarebloom's vines). */
export function previewShot(player: Player, def: BowDef, k: number, radius: number, pierce: boolean, bloom = 0): void {
  if (!player.local) return;
  const target = player.shotAim, origin = loosedFrom(player, target).clone();
  const v = arrowSpeed(def, Math.max(k, def.minDraw ?? 0));
  const { yaw, pitch } = releaseAngles(origin, target, v);
  const paths: ReturnType<typeof flightPath>[] = [];
  _struck.clear();
  // (nothing moves while the paths are traced: each foe's body is gathered and posed once for all their rays)
  keepingBodies(() => {
    for (let i = 0; i < def.missiles; i++) {
      const dir = shotDir(yaw + (i - (def.missiles - 1) / 2) * def.spread, pitch);
      paths.push(flightPath(origin, dir, v, radius, pierce, halfLength(player), _struck));
    }
  });
  const end = paths[0]?.end;
  if (bloom > 0 && end) for (const foe of foesWithin(end.x, end.z, bloom, bloomTakes, _bloomed)) _struck.add(foe);
  outlineTargets(_struck);
  showLaser(paths, player.bowAimHandoff || player.bowAtContact, swingPreviewCeiling(player, origin, target));
}

/** a piercing shot's tracer: its longest (m), and how long it fades once the arrow's gone (s) */
const TRACE = 14, TRACE_FADE = 0.3;
const GLINT = 0xf3dc9a, EMBER = 0xff6721;

/** how far each hero's shot was drawn last frame (its ready sound as it reaches full) */
const drawnTo = new WeakMap<Player, number>();
/**
 * Every drawn shot's arrowhead once the bow is drawn to full, the sign the shot strikes hardest (Lancewood Shot
 * harder still): motes of light drawn in onto it until it's loosed (fx/glintMotes.ts, seen in every view), and the
 * bow's ready sound as it comes to full. Nothing while it's drawn: shown then too, the light didn't say when it was
 * full. (Glow particles fade out within 3.5 m of the camera, so through the eyes they showed nothing; a star of light
 * on the head and bursts of glints as it came to full read as a bright spark.)
 */
function drawGlint(player: Player, k: number, color: number, fire = false): void {
  const was = drawnTo.get(player) ?? 0;
  drawnTo.set(player, k);
  if (k < FULL_DRAW) return;
  glintMotes(player, color, fire);
  if (was < FULL_DRAW && player.local) sfx.bowReady();
}

/** the casts whose arrows' taking from the quiver, and whose draw, have been heard */
const fetched = new WeakSet<object>(), drawing = new WeakSet<object>();
/** the share of a fetch, and of a shot's follow-through, at which the arrow is heard onto the string */
const NOCKED_AT = 0.9, RELOADED_AT = 0.7;

/**
 * A drawn shot's own sounds, for the archer's ears alone (the hero on this screen): its arrows taken from the quiver,
 * if the string had too few, and the bow creaking as it bends, until the shot is loosed or let down. Watched, as
 * nothing says a cast ended.
 */
function drawSound(player: Player, def: BowDef, k: number): void {
  const cast = player.casting;
  if (!cast || !player.local || player.quiet) return;
  if (cast.nockT && !fetched.has(cast)) { fetched.add(cast); fetchSound(player, cast.nockT, def.missiles); }
  if (player.gear.weapon === 'Crossbow' || k <= 0 || drawing.has(cast)) return;
  drawing.add(cast);
  const hush = sfx.bowDraw((cast.drawT ?? def.draw ?? 1) * (1 - k), def.missiles > 1 || def.falloff ? 1 : 0);
  if (hush) addEffect({ update: () => { if (!cast.fired && player.casting === cast) return true; hush(); return false; }, dispose: hush });
}

/** `n` arrows heard out of the quiver and onto the string over the `fetch` s it takes (the archer's ears alone). */
export function fetchSound(player: Player, fetch: number, n: number): void {
  if (player.local && !player.quiet) sfx.nock(fetch * NOCKED_AT, n);
}

/** The next arrow heard onto the string in the `after` s that follow a shot (the archer's ears alone). */
export function reloadSound(player: Player, after: number): void {
  if (!player.local || player.quiet) return;
  const duration = after / (1 + player.stats.castSpeed / 100);
  if (player.gear.weapon === 'Crossbow') sfx.boltReload(duration);
  else sfx.nock(duration * RELOADED_AT);
}

/** a drawn shot's damage drawn less than full: the square of the draw, or in step with it (`cast`, `drawCurve`) */
export const SHORT_DRAW = 'less drawn short';

/** A drawn shot as it's held: where it would fly, its arrowhead's glint at full draw and the bow's sounds (`radius`
 *  the arrow's, `pierce` a shot through foes). */
export function chargingShot(player: Player, def: BowDef, k: number, radius = 0.22, pierce = false, bloom = 0): void {
  if (!COMBAT_VIEW) return;
  previewShot(player, def, k, radius, pierce, bloom);
  drawGlint(player, k, def.burn ? EMBER : def.impl === 'snarebloom' ? 0xb4ff68 : def.impl === 'powderhead' ? 0xb06bff : def.missiles > 1 ? 0x60ffcd : GLINT, !!def.burn);
  drawSound(player, def, k);
}

/** A drawn shot's way off the bow at `target` for a draw of `power`: where from, how fast, and its heading and pitch;
 *  its glint let go. */
export function loosing(player: Player, def: BowDef, target: Vec3, power: number): {
  origin: Vec3; v: number; pull: number; yaw: number; pitch: number;
} {
  const origin = loosedFrom(player, target).clone(), pull = pullAt(power), v = arrowSpeed(def, power);
  drawnTo.delete(player);
  return { origin, v, pull, ...releaseAngles(origin, target, v) };
}

/** What an arrow loosed by `looseArrow` does besides its own strike. */
export interface ArrowHooks { onHit?(enemy: Enemy, proj: Projectile): void; /** (null: none) */ trail?: TrailOpts | null; tint?: number; /** how large a crossbow's gust and its strike's sparks are (1: a single shot's) */ fire?: number;
  /** its stopping power (combat/stopping.ts; none: a shot short of its full draw) */ stops?: number }

/** A single shot's stopping power at full draw: a crossbow's bolt more than an arrow, each of a fan's less. */
export const shotPower = (player: Player, def: BowDef): number =>
  def.missiles > 1 ? SHOT_POWER.fan : player.gear.weapon === 'Crossbow' ? SHOT_POWER.bolt : SHOT_POWER.arrow;

function borrowArrow(player: Player, dir: Vec3) {
  const mesh = borrowProjectileMesh(arrowGeometry(), arrowMat, 'projectile');
  if (player.gear.weapon === 'Crossbow') mesh.scale.set(1.1, 1.1, 0.5);
  else mesh.scale.setScalar(1);
  mesh.quaternion.setFromUnitVectors(FWD, dir);
  return mesh;
}

/**
 * One arrow off the bow from `origin` along heading `yaw` and `pitch` at `v`, as Nockshot's flies: striking the
 * first foe it meets for `damage` (a headshot always critical), sticking where it ends. `judged`: the volley its
 * foes see coming as one (entities/evade.ts).
 */
export function looseArrow(
  player: Player, def: BowDef, from: { origin: Vec3; v: number; yaw: number; pitch: number },
  damage: number, knock: number, pull: number, judged: Set<Enemy>, hooks: ArrowHooks = {},
): Projectile {
  const dir = shotDir(from.yaw, from.pitch);
  const mesh = COMBAT_VIEW ? borrowArrow(player, dir) : undefined;
  const fan = def.missiles > 1;
  const tint = hooks.tint ?? (hooks.trail ? 0xb4ff68 : fan ? 0x60ffcd : GLINT);
  const cross = player.gear.weapon === 'Crossbow', fire = hooks.fire ?? 1;
  if (cross) boltGust(from.origin, dir, tint, fire);
  const shot = spawnProjectile({
    pos: from.origin, dir, speed: from.v, radius: 0.22, life: 4, mesh, pooledMesh: true, color: 0xd3bf8d, swept: true, level: true, point: halfLength(player), tip: halfLength(player), tick: fly, edge: ARROW_EDGE, onProp: arrowProp, by: player, judged,
    trail: hooks.trail === null ? undefined : hooks.trail ?? { color: tint, colorEnd: fan ? 0x297268 : 0x9b6030, intensity: 0.8,
      size: fan ? 0.066 : 0.092, rate: fan ? 22 : 48, life: 0.19 },
    onHit(enemy, proj) {
      intoFoe(enemy as Enemy, proj.pos, proj.vel, proj.tip);
      // (one that strikes the head is a headshot, always a critical hit: #750)
      hitEnemy(enemy as Enemy, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock, head: proj.onHead,
      at: proj.pos,
        from: { x: proj.pos.x - proj.vel.x, z: proj.pos.z - proj.vel.z }, flight: proj.vel,
        blow: arrowBlow(enemy as Enemy, proj.pos, proj.vel, 0.9) });
      if (cross) boltStruck(proj.pos, proj.vel, tint, fire);
      else {
        scatter('strike', proj.pos, tint, fan ? 0.47 : 0.69);
        burst(proj.pos, { count: 4, color: tint, speed: 2, life: 0.2, size: 0.07 });
      }
      if (hooks.stops) stopFoe(enemy as Enemy, player, hooks.stops, proj.vel, proj.met);
      sfx.arrowHit(0.6 + 0.4 * pull);
      hooks.onHit?.(enemy as Enemy, proj);
    },
  });
  // (a crossbow's bolt is half an arrow: a streak of its own, or at 78 m/s it's gone unseen)
  if (cross) boltStreak(shot, from.origin, tint, 1.6 + 1.8 * fire, 0.05 + 0.04 * fire, 1 + 0.6 * fire);
  else wake(shot, from.origin, tint, fan ? 0.58 : 0.84, fan ? 3.7 : 2.65, 0.115);
  return shot;
}

/** Follow the live flight, then fade in place without following a recycled mesh. */
function wake(pr: Projectile, origin: Vec3, tint: number, width: number, length: number, fade: number) {
  const mat = streakOf(tint, width > 1 ? 1.8 : 1.25), trace = new Mesh(streakGeo, mat), from = origin.clone();
  trace.visible = false;
  trace.frustumCulled = false;
  G.scene.add(trace);
  let gone = 0;
  addEffect({
    update(dt) {
      if (pr.alive) {
        _d.copy(pr.pos).addScaledVector(_e.copy(pr.vel).normalize(), pr.tip);
        trace.position.copy(_d); trace.quaternion.setFromUnitVectors(FWD, _e);
        trace.scale.set(width, width, Math.min(length, _d.distanceTo(from)));
        trace.visible = true;
      } else gone += dt;
      mat.opacity = Math.max(0, 1 - gone / fade);
      return gone < fade;
    },
    dispose() { G.scene.remove(trace); mat.dispose(); },
  });
}

export const bowShot: InstantSkill = {
  anim: 'bow', warm: warmArrows, cutsVines: true,
  pitch: (player, def, k, target) => launchPitch(shotFrom(player), target, arrowSpeed(def as BowDef, k), POSE_DOWN, POSE_NEAR),
  hits(rawDef) {
    const def = rawDef as BowDef;
    if (def.minDraw === 1) return [{ per: 'bolt', base: def.damage, type: 'physical', note: 'full power on a tap' }];
    if (def.burn) return [
      { per: 'arrow', base: def.damage, least: 0, type: 'physical', note: `at full draw, ${SHORT_DRAW}` },
      { per: 'burn tick', base: def.burn.perSecond * BURN_TICK, rate: 1 / BURN_TICK, type: 'fire', tags: ['fire'], note: `at full draw, for ${def.burn.seconds} s` },
    ];
    const arrows = def.missiles > 1 ? `${def.missiles} arrows, ` : '';
    return [{ per: 'arrow', base: def.damage, least: 0, type: 'physical', note: `${arrows}at full draw, ${SHORT_DRAW}` }];
  },
  charging(player, def, k) { chargingShot(player, def as BowDef, k); },
  cast(player, rawDef, target, power) {
    // (aloft on Moonleap, a Nockshot at a foe is a moon arrow: combat/skills/moonleap.ts)
    if (shotAloft(player, rawDef, target, power)) return;
    const def = rawDef as BowDef, from = loosing(player, def, target, power), pull = from.pull;
    // (the string gives the arrow the energy the bow stored, which goes with the square of the draw: that is its blow;
    // a skill may take it in step with the draw instead, `drawCurve`, so a quick shot is worth loosing)
    const damage = def.damage * pull ** (def.drawCurve ?? 2), knock = (def.knock ?? 0) * pull;
    const burn = power >= FULL_DRAW && def.burn;
    const stops = power >= FULL_DRAW ? shotPower(player, def) : 0;
    const lit: ArrowHooks = burn ? {
      stops,
      tint: EMBER,
      trail: { color: 0xffad36, colorEnd: 0xce2405, intensity: 1.6, size: 0.14, rate: 105, life: 0.27 },
      onHit: (enemy) => igniteEnemy(enemy, burn.perSecond, burn.seconds, player, def),
    } : { stops };
    // (a volley seen coming as one: entities/evade.ts)
    const judged = new Set<Enemy>();
    for (let i = 0; i < def.missiles; i++) {
      const yaw = from.yaw + (i - (def.missiles - 1) / 2) * def.spread;
      looseArrow(player, def, { ...from, yaw }, damage, knock, pull, judged, lit);
    }
    if (def.missiles > 1) sfx.fan(pull);
    else if (player.gear.weapon === 'Crossbow') sfx.crossbow();
    else sfx.bow(pull);
    reloadSound(player, def.castTime);
  },
};

/**
 * Lancewood Shot: drawn while held like any shot, and driven through every foe in its line, each one it passes
 * through taking less (`falloff`); loosed at full draw it strikes harder (`fullBonus`), its arrowhead glinting there
 * as every drawn shot's does. Props and walls still stop it.
 */
export const piercingShot: InstantSkill = {
  anim: 'bow', warm: warmArrows, pitch: bowShot.pitch, cutsVines: true,
  hits(rawDef) {
    const def = rawDef as BowDef & Needs<'falloff'>;
    const bonus = def.fullBonus ?? 0;
    const shares = def.falloff.map((share) => `${Math.round(share * 100)}%`).join(', ');
    const tap = def.minDraw === 1;
    const note = `${tap ? 'full power on a tap' : `at full draw (+${Math.round(bonus * 100)}%), ${SHORT_DRAW}`}; each foe it passes through takes less: ${shares}`;
    return [{ per: 'foe', base: def.damage * (1 + bonus), least: 0, type: 'physical', note }];
  },
  charging(player, def, k) {
    if (!COMBAT_VIEW) return;
    previewShot(player, def as BowDef, k, LANCEWOOD_RADIUS, true);
    drawGlint(player, k, 0xff8c41);
    drawSound(player, def as BowDef, k);
  },
  cast(player, rawDef, target, power) {
    const def = rawDef as BowDef & Needs<'falloff'>, origin = loosedFrom(player, target).clone(), pull = pullAt(power), v = arrowSpeed(def, power);
    const full = power >= FULL_DRAW;
    drawnTo.delete(player);
    const damage = def.damage * pull * pull * (full ? 1 + (def.fullBonus ?? 0) : 1), knock = (def.knock ?? 0) * pull;
    const { yaw, pitch } = releaseAngles(origin, target, v);
    const dir = shotDir(yaw, pitch), cross = player.gear.weapon === 'Crossbow';
    if (cross) boltGust(origin, dir, 0xffac5e, 1.25);
    const mesh = COMBAT_VIEW ? borrowArrow(player, dir) : undefined;
    let through = 0;
    const pr = spawnProjectile({
      // (through everything on its line, short foes too: it flies near level, and over the nearest heads a line shot missed them)
      pos: origin, dir, speed: v, radius: LANCEWOOD_RADIUS, life: 3, mesh, pooledMesh: true, color: 0xd3bf8d, swept: true, pierce: true, tip: halfLength(player), tick: fly, edge: ARROW_EDGE, onProp: arrowProp, by: player,
      trail: { color: GLINT, colorEnd: 0x5a4020, intensity: full ? 1.3 : 0.55, size: full ? 0.13 : 0.08, rate: full ? 90 : 40, life: 0.28 },
      onHit(enemy, proj) {
        const share = def.falloff[Math.min(through++, def.falloff.length - 1)];
        hitEnemy(enemy as Enemy, damage * share, { by: player, skill: def, tags: def.tags, type: 'physical', knock: knock * share,
          head: proj.onHead, at: proj.pos,
          from: { x: proj.pos.x - proj.vel.x, z: proj.pos.z - proj.vel.z }, flight: proj.vel,
          blow: arrowBlow(enemy as Enemy, proj.pos, proj.vel, full ? 1.3 : 1) });
        if (full) stopFoe(enemy as Enemy, player, SHOT_POWER.lance * share, proj.vel, proj.met);
        scatter('strike', proj.pos, 0xff924b, full ? 1.16 : 0.66);
        burst(proj.pos, { count: 8, color: 0xffcb8d, speed: 2.4, life: 0.22, size: 0.07 });
        if (cross) boltStruck(proj.pos, proj.vel, 0xffac5e, 1.2);
        else debris(proj.pos, { count: 3, color: 0x6a4a2a, speed: 2, size: 0.05, life: 0.5 });
        sfx.arrowHit(full ? 1.3 : 0.7 + 0.4 * pull, true);
      },
    });
    // its line through the pack, a streak behind the arrow from the bow, fading once it's down
    wake(pr, origin, 0xffac5e, full ? 1.54 : 1, TRACE, TRACE_FADE);
    sfx.lancewood(pull, full);
    reloadSound(player, def.castTime);
  },
};
