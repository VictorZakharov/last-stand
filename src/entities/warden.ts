// The Lantern Warden's fight and its Stone Sentinels' (data/foes/warden.ts, data/foes/sentinel.ts; the trial that
// sends them, game/trialFight.ts; their model, models/warden.ts). Its attacks are the boss toolkit's telegraphed ones
// (entities/bossKit.ts), each warned and each judged by every game for its own hero as its own screen shows it
// (enemyAI's `fx`, which co-op guests replay):
//
// - **Swipe**: up close, its gauntlet swept through a wide arc before it.
// - **Shard fan**: its carvings traced in gold as both fists rise, five lanes burning onto the floor before it in the
//   cave's two crystals' colours, then the fists driven down and crystals erupting along each lane from it outward;
//   a hero in a lane as the eruption passes is struck. Step between the lanes.
// - **Slit beam**: its helm's slit kindling, an aim line from it following the hero until it locks `WARDEN.beam.lock`
//   s before it fires, then a beam from the slit down through where he stood, burning for `life` s. It stops at what
//   stands in its way (the ruined pillars), so a pillar between him and the helm keeps him out of it.
// - **Rune stamp** (from its second phase): runes ringing its feet as its foot rises, then a ring rolling out over the
//   floor as it stamps; a hero it reaches is struck, unless he's in the air or dashing. In its last phase, a second
//   ring after the first.
// - **Its plates**: cracked off its chest as its phases come (its model, by `AnimState.boss.phase`), its lantern lit
//   brighter; from its second phase each great attack leaves the lantern open (`openWeak`), and its beam does in the
//   first.
//
// A Sentinel stands as a statue (`dormant`, invulnerable) until the trial wakes it (`brain.wakeAt`), kindles over
// `SENTINEL.wake` s, then walks at the hero in lurching steps and slams as a brute does (enemyAI's `slam`).
import { Mesh, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { SENTINEL } from '../data/foes/sentinel';
import { SHARD_COLOURS, WARDEN, WARDEN_GOLD, WARDEN_LIGHT } from '../data/foes/warden';
import { hurtPlayer } from '../combat/damage';
import { additive } from '../core/materials';
import { addEffect, crystalBurst, glyphMarker, groundFlash, laneMark, shockwave, soundRing } from '../fx/effects';
import { smokePuff } from '../fx/particles';
import { flash } from '../fx/lights';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { propTopAt } from '../world/collision';
import { rand } from '../util';
import { openWeak, telegraphShare, telegraphTime, telegraphed } from './bossKit';
import { bossHooks } from './bossHooks';
import { AI, fx, seek } from './enemyAI';
import type { Enemy } from './enemy';

const W = WARDEN;
const angleOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const foeById = (id: number): Enemy | null => G.enemies.find((e) => e.id === id) ?? null;
/** how high its helm's slit is (m over its feet), its beam leaving from there */
const slitY = (e: Enemy | null): number => (e ? e.height * 0.9 : 3.9);

// --- where the fight is simulated ---------------------------------------------------------------

/** The Warden's AI: up close its swipe, further off its great attacks in turn, walking at the hero between. */
export function wardenAI(e: Enemy): void {
  if (e.action?.name === 'beam') { aimBeam(e); return; }
  if (e.action) return;
  const p = e.target;
  if (!p) return;
  const { dx, dz, dist } = e.toPlayer(), b = e.brain;
  e.faceTo(p.pos.x, p.pos.z);
  if (e.cd > 0) {
    if (dist > W.swipe.reach * 0.75) seek(e, dx, dz, dist, 0.75);
    return;
  }
  const phase = Math.min(2, e.bossPhase), rest = W.rest[phase] * rand(0.9, 1.1);
  // (up close it swipes, but never more than twice running: then a great attack, so standing at its feet isn't safe)
  if (dist < W.swipe.reach + p.radius - 0.4 && (b.close ?? 0) < 2) {
    b.close = (b.close ?? 0) + 1;
    swipe(e);
    e.cd = telegraphTime(e, 'swipe') + rest * 0.6;
    return;
  }
  b.close = 0;
  const bag = phase >= 1 ? ['shards', 'beam', 'quake'] : ['shards', 'beam'];
  b.turn = (b.turn ?? -1) + 1;
  const name = bag[b.turn % bag.length];
  if (name === 'shards') shards(e);
  else if (name === 'beam') beam(e);
  else quake(e);
  e.cd = telegraphTime(e, name) + rest;
}

function swipe(e: Enemy): void {
  const f = e.facing, at = W.swipe.reach * 0.55;
  telegraphed(e, 'swipe', () => fx('wardenSwipe', e.id, e.pos.x, e.pos.z, e.facing, e.damage),
    { x: e.pos.x + Math.sin(f) * at, z: e.pos.z + Math.cos(f) * at, radius: W.swipe.reach * 0.6, color: WARDEN_LIGHT });
}

function shards(e: Enemy): void {
  const x = e.pos.x, z = e.pos.z, f = e.facing;
  fx('shardWarn', e.id, x, z, f, telegraphTime(e, 'shards') * telegraphShare(e, 'shards')!);
  telegraphed(e, 'shards', () => {
    fx('shardFan', e.id, x, z, f, e.damage);
    if (e.bossPhase >= 2) openWeak(e, W.opens.after);
  });
}

function beam(e: Enemy): void {
  const warn = telegraphTime(e, 'beam') * telegraphShare(e, 'beam')!;
  const p = e.target!;
  e.brain.aimX = p.pos.x;
  e.brain.aimZ = p.pos.z;
  fx('beamAim', e.id, warn);
  telegraphed(e, 'beam', () => {
    fx('beam', e.id, e.pos.x, e.pos.z, e.brain.aimX, e.brain.aimZ, e.damage);
    openWeak(e, e.bossPhase >= 2 ? W.opens.after : W.opens.beam);
  });
}

/** Through its beam's warning: turned onto the hero and its aim on him until the lock, held from then on. */
function aimBeam(e: Enemy): void {
  const a = e.action!, p = e.target;
  const share = telegraphShare(e, 'beam')!, whole = telegraphTime(e, 'beam');
  if (!p || a.t * whole > share * whole - W.beam.lock) return;
  e.faceTo(p.pos.x, p.pos.z);
  e.brain.aimX = p.pos.x;
  e.brain.aimZ = p.pos.z;
}

function quake(e: Enemy): void {
  const x = e.pos.x, z = e.pos.z;
  fx('quakeWarn', e.id, x, z, telegraphTime(e, 'quake') * telegraphShare(e, 'quake')!);
  telegraphed(e, 'quake', () => {
    fx('quake', e.id, x, z, e.damage, e.bossPhase >= 2 ? 1 : 0);
    if (e.bossPhase >= 2) openWeak(e, W.opens.after);
  });
}

/** A Sentinel's AI: a statue till its time to wake comes, kindling as it wakes, then a brute's slams on a lurching
 *  walk (its speed rising and falling with each step: a machine's). */
export function sentinelAI(e: Enemy, dt: number): void {
  const b = e.brain;
  if (b.dormant === 1) {
    e.invulnerable = true;
    if (!e.action) e.startAction('dormant', 3600);
    if (G.time < (b.wakeAt ?? Infinity)) return;
    b.dormant = 0;
    e.cancelAction();
    e.startAction('wake', SENTINEL.wake, [[0.2, () => fx('sentinelWake', e.id, e.pos.x, e.pos.z)]], () => { e.invulnerable = false; });
    return;
  }
  if (e.action?.name === 'wake') return;
  e.invulnerable = false;
  const step = 0.5 + 0.5 * Math.sin(G.time * Math.PI * 2 * SENTINEL.beat + e.id);
  AI.slam(e, dt);
  e.desired.multiplyScalar(SENTINEL.least + (1 - SENTINEL.least) * step * step);
}

// --- what every game plays (enemyAI's fx) -----------------------------------------------------------

/** Its swipe from (x, z) facing `facing`: this game's hero struck within its reach and arc. */
export function swipeAt(id: number, x: number, z: number, facing: number, damage: number): void {
  const foe = foeById(id), p = G.player, s = W.swipe;
  sfx.swing();
  groundFlash({ x: x + Math.sin(facing) * s.reach * 0.55, z: z + Math.cos(facing) * s.reach * 0.55 },
    { color: WARDEN_LIGHT, intensity: 1.2, radius: s.reach * 0.7, life: 0.3 });
  if (!p.active) return;
  const dx = p.pos.x - x, dz = p.pos.z - z;
  if (Math.hypot(dx, dz) > s.reach + p.radius || angleOff(Math.atan2(dx, dz), facing) > s.arc) return;
  hurtPlayer(p, damage * s.hurt, 'physical', new Vec3(x, 0, z), { foe, attack: 'swipe' });
}

/** the lanes' ways out of a fan from `facing` */
const laneWays = (facing: number): number[] =>
  Array.from({ length: W.shards.lanes }, (_, i) => facing + (i - (W.shards.lanes - 1) / 2) * W.shards.spread);

/** Its shard fan's lanes burning onto the floor from (x, z) over its `warn` s. */
export function shardWarnAt(_id: number, x: number, z: number, facing: number, warn: number): void {
  const s = W.shards;
  laneWays(facing).forEach((a, i) => laneMark(x + Math.sin(a) * 1.2, z + Math.cos(a) * 1.2, a, s.length, s.width, warn,
    SHARD_COLOURS[i % 2]));
}

/**
 * Its shard fan from (x, z) facing `facing`: crystals erupting along each lane from it outward at `speed`, a burst
 * every `step` m, and this game's hero struck once if a lane's eruption passes where he stands.
 */
export function shardFanAt(id: number, x: number, z: number, facing: number, damage: number): void {
  const s = W.shards, foe = foeById(id), ways = laneWays(facing);
  sfx.slam();
  addShake(0.45);
  groundFlash({ x, z }, { color: WARDEN_GOLD, intensity: 1.6, radius: 3.2, life: 0.45 });
  flash({ color: SHARD_COLOURS[0], intensity: 16, distance: 12, life: 0.6, pos: { x, y: 1.5, z } });
  let t = 0, done = 0, struck = false;
  addEffect({
    update(dt: number) {
      t += dt;
      const reach = Math.min(s.length + 1.2, 1.2 + t * s.speed);
      while (done * s.step + 1.6 <= reach) {
        const d = done * s.step + 1.6;
        ways.forEach((a, i) => crystalBurst({ x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }, {
          count: 4, radius: s.width * 0.45, color: SHARD_COLOURS[i % 2], life: 0.9, scale: 1.1 + d * 0.03,
        }));
        if (done % 2 === 0) sfx.shatter();
        done++;
      }
      const p = G.player;
      if (!struck && p.active && !p.airborne) {
        for (const a of ways) {
          const dx = p.pos.x - x, dz = p.pos.z - z, along = dx * Math.sin(a) + dz * Math.cos(a);
          const across = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
          if (along < 1 || along > reach || along < reach - s.speed * 0.15) continue;
          if (across > s.width / 2 + p.radius) continue;
          struck = true;
          hurtPlayer(p, damage * s.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'shards' });
          break;
        }
      }
      return reach < s.length + 1.2;
    },
    dispose() {},
  });
}

/** its beam's round, a metre long along +z: stretched to the beam's length and width */
let beamGeo: ReturnType<typeof shapes.cylinder> | null = null;
const beamShape = () => (beamGeo ??= shapes.cylinder(0.5, 0.5, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5));

/** Its aim line through the beam's warning (`warn` s): a thin line from it along its facing over the floor, faint
 *  while it follows the hero, bright and steady once it locks. */
export function beamAimAt(id: number, warn: number): void {
  const foe = foeById(id);
  if (!foe) return;
  sfx.lanceCharge(warn);
  const mat = additive(WARDEN_LIGHT, 1.4, 0.5);
  const line = new Mesh(beamShape(), mat);
  line.name = 'warden aim';
  G.scene.add(line);
  let t = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      if (!foe.alive || foe.action?.name !== 'beam') return false;
      const locked = t > warn - W.beam.lock;
      const y = 0.15, len = W.beam.reach;
      line.position.set(foe.pos.x + Math.sin(foe.facing) * 1.2, y, foe.pos.z + Math.cos(foe.facing) * 1.2);
      line.rotation.set(0, foe.facing, 0);
      line.scale.set(locked ? 0.16 : 0.07, 0.03, len);
      // (a slow swell as it follows, steady once locked: nothing large flashes)
      mat.opacity = locked ? 0.95 : 0.35 + 0.2 * Math.sin(t * 5);
      return t < warn;
    },
    dispose() { G.scene.remove(line); mat.dispose(); },
  });
}

/** How far its beam goes from `from` along `way` (unit, 3D) before it meets the floor, what stands on it (a pillar),
 *  or its reach (m). */
function beamLength(from: Vec3, way: Vec3): number {
  const step = 0.25, at = new Vec3();
  for (let d = 1.2; d < W.beam.reach; d += step) {
    at.copy(way).multiplyScalar(d).add(from);
    if (at.y <= 0) return d;
    if (propTopAt(at.x, at.z) > at.y) return d;
  }
  return W.beam.reach;
}

/**
 * Its beam from its helm at (x, z) through where the hero stood at its lock (ax, az): burning `life` s, stopped by what
 * stands in its way, this game's hero struck every `every` s he's in it.
 */
export function beamAt(id: number, x: number, z: number, ax: number, az: number, damage: number): void {
  const foe = foeById(id), b = W.beam;
  const from = new Vec3(x, slitY(foe), z), to = new Vec3(ax, 1.0, az);
  const way = to.clone().sub(from).normalize();
  from.addScaledVector(way, 0.8);
  const len = beamLength(from, way), end = from.clone().addScaledVector(way, len);
  sfx.starfallImpact();
  sfx.nova();
  addShake(0.3);
  const core = additive(0xffffff, 3, 1), glow = additive(WARDEN_LIGHT, 2.2, 0.7);
  const parts = [new Mesh(beamShape(), core), new Mesh(beamShape(), glow)];
  for (const m of parts) {
    m.name = 'warden beam';
    m.position.copy(from);
    m.lookAt(end);
    G.scene.add(m);
  }
  const light = flash({ color: WARDEN_LIGHT, intensity: 26, distance: 12, life: b.life, pos: { x: end.x, y: end.y + 0.6, z: end.z } });
  let t = 0, tick = 0;
  const p = G.player, chest = new Vec3();
  addEffect({
    update(dt: number) {
      t += dt;
      const k = t / b.life, swell = Math.min(1, t / 0.08) * (1 - Math.max(0, (k - 0.8) / 0.2));
      parts[0].scale.set(b.width * 0.35 * swell, b.width * 0.35 * swell, len);
      parts[1].scale.set(b.width * swell, b.width * swell, len);
      if (Math.random() < 0.5) groundFlash(end, { color: WARDEN_LIGHT, intensity: 1.4, radius: 1.4, life: 0.2 });
      if (Math.random() < 0.3) smokePuff({ x: end.x, y: end.y, z: end.z }, { count: 1, color: 0x9adfff, alpha: 0.25, size: 0.5, sizeEnd: 1.4, speed: 1.2, life: 0.7 });
      tick -= dt;
      if (tick <= 0 && p.active) {
        chest.set(p.pos.x, 1.0, p.pos.z).sub(from);
        const along = chest.dot(way);
        if (along > 0 && along < len && chest.addScaledVector(way, -along).length() < b.width / 2 + p.radius) {
          tick = b.every;
          hurtPlayer(p, damage * b.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'beam' });
        }
      }
      return k < 1;
    },
    dispose() {
      for (const m of parts) G.scene.remove(m);
      core.dispose();
      glow.dispose();
      light.life = 0;
    },
  });
}

/** Its stamp's runes ringing its feet at (x, z) over its `warn` s. */
export function quakeWarnAt(_id: number, x: number, z: number, warn: number): void {
  glyphMarker({ x, z }, { radius: 4.2, color: WARDEN_GOLD, intensity: 1.6, life: warn });
  glyphMarker({ x, z }, { radius: 2.4, color: WARDEN_LIGHT, intensity: 1.2, life: warn });
}

/**
 * Its stamp at (x, z): a ring of runes rolling out over the floor, this game's hero struck as it reaches him unless
 * he's in the air or dashing; `twice`, a second ring after `again` s.
 */
export function quakeAt(id: number, x: number, z: number, damage: number, twice: number): void {
  const foe = foeById(id), q = W.quake;
  sfx.slam();
  addShake(0.55);
  flash({ color: WARDEN_GOLD, intensity: 18, distance: 14, life: 0.8, pos: { x, y: 1, z } });
  shockwave({ x, z }, { color: WARDEN_GOLD, intensity: 2.2, from: 0.5, to: 4, life: 0.5 });
  smokePuff({ x, y: 0, z }, { count: 8, color: 0x3a3a44, alpha: 0.35, size: 1.2, sizeEnd: 3.5, speed: 3, life: 1.2 });
  const ring = (delay: number): void => {
    let judged = false;
    soundRing({ x, z }, {
      color: WARDEN_GOLD, intensity: 1.2, speed: q.speed, from: 1.5, reach: q.reach, delay,
      onStep: (r0, r1) => {
        const p = G.player;
        if (judged || !p.active) return;
        const d = Math.hypot(p.pos.x - x, p.pos.z - z);
        if (d + p.radius < r0 || d - p.radius > r1) return;
        judged = true;
        if (p.airborne || p.dash) return;
        hurtPlayer(p, damage * q.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'quake' });
      },
    });
  };
  ring(0);
  if (twice) ring(q.again);
}

/** A Sentinel waking at (x, z): a breath of cold light at its feet as its slit kindles. */
export function sentinelWakeAt(_id: number, x: number, z: number): void {
  groundFlash({ x, z }, { color: WARDEN_LIGHT, intensity: 1.3, radius: 1.8, life: 0.8 });
  flash({ color: WARDEN_LIGHT, intensity: 10, distance: 7, life: 1.2, pos: { x, y: 2, z } });
  smokePuff({ x, y: 0.2, z }, { count: 5, color: 0x5a6070, alpha: 0.3, size: 0.4, sizeEnd: 1.2, speed: 1, life: 1 });
  sfx.crumble();
}

// (every game, as its phases come: a chest plate cracking off, its lantern flaring)
bossHooks('warden', {
  cue(e, phase) {
    const y = e.height * 0.62;
    const at = { x: e.pos.x + Math.sin(e.facing) * 0.6, y, z: e.pos.z + Math.cos(e.facing) * 0.6 };
    sfx.crumble();
    sfx.shatter();
    addShake(0.5);
    flash({ color: WARDEN_LIGHT, intensity: 24, distance: 12, life: 1.2, pos: at });
    smokePuff(at, { count: 10, color: 0x2a3039, alpha: 0.5, size: 0.4, sizeEnd: 1.6, speed: 3.5, life: 1.1 });
    crystalBurst({ x: at.x, z: at.z }, { count: 6, radius: 1.4, color: WARDEN_LIGHT, life: 0.8, scale: 0.8 });
    if (phase >= 2) shockwave({ x: e.pos.x, z: e.pos.z }, { color: WARDEN_LIGHT, intensity: 2, from: 1, to: 6, life: 0.7 });
  },
});
