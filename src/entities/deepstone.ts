// The Deepstone Guardian's fight and its Stone Sentinels' (data/foes/deepstone.ts, data/foes/sentinel.ts; the trial that
// sends them, game/trialFight.ts; their model, models/deepstone.ts). Its attacks are the boss toolkit's telegraphed ones
// (entities/bossKit.ts), each warned and each judged by every game for its own hero as its own screen shows it
// (enemyAI's `fx`, which co-op guests replay):
//
// - **Swipe**: up close, its gauntlet swept through a wide arc before it, a blade of cold light trailing it.
// - **Smite**: every other close blow, both fists locked over its helm as its carvings burn gold and its
//   lantern blazes, runes ringing the floor before it, then hammered down: the floor cracking open, crystals bursting
//   up in a ring, a hero in the ring struck hard and thrown off it. Its warning is its longest up close.
// - **Shard fan**: its carvings traced in gold as both fists rise, five lanes burning onto the floor before it in the
//   cave's two crystals' colours, then the fists driven down (the floor cracking under them) and crystals erupting
//   along each lane from it outward, sparks and stone thrown up, a pillar of light at each lane's end; a hero in a
//   lane as the eruption passes is struck. Step between the lanes.
// - **Lantern beam**: light drawn in from all round into the lantern in its chest, which swells, an aim line following
//   the hero until it locks `DEEPSTONE.beam.lock` s before it fires, then a beam from the lantern down through where he
//   stood, burning for `life` s: a white core in a cold glow and a haze, two ribbons of light spiralling round it,
//   rings running down it, a flare at the lantern and the floor bursting where it lands. It stops at what stands in
//   its way (the ruined pillars), so a pillar between him and it keeps him out of it. As it burns it swings after him
//   at `turn` rad/s, the Guardian turned with it: slower than he runs across it, so moving gets him out.
// - **Lantern lights** (past `lights.far` m): its gauntlet raised to the roof, then bolts of light struck down one
//   after another where he's running to, each warned by runes on the floor; a stop or a turn as they're warned slips
//   them.
// - **Rune stamp** (from its second phase): runes ringing its feet as its foot rises, then a ring rolling out over the
//   floor as it stamps, throwing up stone as it goes; a hero it reaches is struck, unless he's in the air or dashing.
//   In its last phase, a second ring after the first.
// - **Its plates**: cracked off its chest as its phases come (its model, by `AnimState.boss.phase`), its lantern lit
//   brighter; from its second phase each great attack leaves the lantern open (`openWeak`), and its beam does in the
//   first.
//
// A guardian kneels asleep (`dormant`, invulnerable) until it wakes (a Sentinel at its `brain.wakeAt`, the Guardian as
// the trial calls it): its slit kindling, the stone shuddering and dust falling off it, then rising off its knee and
// planting its feet with a stamp (`guardianWakeAt`, timed with the model's `WAKE`). From then on it has an aura, on
// every game: cold motes rising off it and a soft glow round its feet, its footfalls thudding (`auraOf`). A Sentinel
// then walks at the hero: up close it slams as a brute does (enemyAI's `slam`) and every other blow sweeps its
// gauntlet through an arc warned on the floor (`slash`); further off it tears a stone from the floor and throws it at
// where he stands, its landing ringed while it flies (`hurl`).
import { Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { mergeGeometries } from '../engine/api/geometry/index.ts';
import { slashMesh } from '../combat/skills/slash';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { heroJudgedNear, heroesJudgedHere } from '../net/role';
import { BLOCK } from '../data/balance';
import { SENTINEL } from '../data/foes/sentinel';
import { SHARD_COLOURS, DEEPSTONE, DEEPSTONE_GOLD, DEEPSTONE_LIGHT } from '../data/foes/deepstone';
import { hurtPlayer } from '../combat/damage';
import type { Player } from './player';
import { additive } from '../core/materials';
import {
  addEffect, telegraph, crackDecal, crystalBurst, driftGlow, glyphMarker, groundFlash, laneMark, lightPillar, shockwave, soundRing,
} from '../fx/effects';
import { burst, col, debris, particles, smokePuff } from '../fx/particles';
import { flash } from '../fx/lights';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { deepstoneSounds } from '../core/sounds/deepstone';
import { guardianSounds } from '../core/sounds/guardian';
import { propTopAt } from '../world/collision';
import { rand } from '../util';
import { openWeak, telegraphShare, telegraphTime, telegraphed } from './bossKit';
import { meetHero, readHeroes } from './bossReads';
import { bossHooks } from './bossHooks';
import { AI, chase, fx } from './enemyAI';
import { releaseFrom } from './throws';
import { groundHeight } from '../world/ground';
import { taperTube } from './models/shapes';
import type { Enemy } from './enemy';
import { CORE_MOVES, type FoeMove } from './foeMoves';

const COMBAT_VIEW = !import.meta.env?.FIGHT_SERVER;

const W = DEEPSTONE;
const angleOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const foeById = (id: number): Enemy | null => G.enemies.find((e) => e.id === id) ?? null;
/** where its lantern is: a share of its height, and how far before its middle (m) */
const LANTERN = { up: 0.66, ahead: 0.95 };
/** the share of its beam's life it fades over (the core first, then its glow) */
const BEAM_FADE = 0.3;
/** the wake's beats, as shares of it (the model's `WAKE`: its helm lifting, the shudder, up off its knee) */
const WAKE_BEATS = { lift: 0.3, shudder: 0.45, rise: 0.82 };
/** its aura: how many motes rise off it a second, the Guardian's and a Sentinel's, and the glow round its feet */
const AURA = { motes: [34, 10], glow: [2.8, 1.25], strength: 0.5 };
const STONE_DUST = 0x5a6070;
/** how much wider than warned the guardians' new blows strike (the slash, the stone, the smite): 1, as warned; the
 *  lab's canary (`lab trialfight --canary`) widens them, and a hero stood just outside a warning must then be hurt;
 *  `met` counts this game's hero met by each, which the lab reads (a counter, nothing kept) */
export const GUARDIAN_HITS = { wider: 1, met: { slash: 0, stone: 0, smite: 0, shards: 0 } };
/** a thrown stone's fall (m/s²): heavier than the world's, as the Cinder Brute's chunk's, so its arc reads as a throw */
const STONE_FALL = 22;

/** Its lantern's place in the world, facing `facing`. */
function lanternOf(e: Enemy | null, x: number, z: number, facing: number): Vec3 {
  const h = e ? e.height : 5.87;
  return new Vec3(x + Math.sin(facing) * LANTERN.ahead, h * LANTERN.up, z + Math.cos(facing) * LANTERN.ahead);
}

// --- where the fight is simulated ---------------------------------------------------------------

/** The Guardian's AI: up close its swipe, further off its great attacks in turn, walking at the hero between. */
export function deepstoneAI(e: Enemy, dt: number): void {
  // (kneeling till the trial wakes it, game/trialFight.ts: a daze or a freeze cut its kneel short, and it walked)
  if (e.brain.dormant === 1) {
    if (!e.action) e.startAction('dormant', 3600);
    return;
  }
  readHeroes(e, dt);
  if (e.action?.name === 'beam') { aimBeam(e); return; }
  if (e.action) return;
  // (held turned along its beam as it burns: the beam turns it, `beamAt`)
  if (G.time < (e.brain.burning ?? 0)) return;
  const p = e.target;
  if (!p) return;
  const { dist } = e.toPlayer(), b = e.brain;
  e.faceTo(p.pos.x, p.pos.z);
  if (e.cd > 0) {
    // (round what stands between by the foes' paths: steered straight at him it wedged between the altar's boulders)
    if (dist > W.swipe.reach * 0.75) chase(e, 0.75);
    return;
  }
  const phase = Math.min(2, e.bossPhase), rest = W.rest[phase] * rand(0.9, 1.1);
  // (up close it swipes, but never more than twice running: then a great attack, so standing at its feet isn't safe)
  if (dist < W.swipe.reach + p.radius - 0.4 && (b.close ?? 0) < 2) {
    b.close = (b.close ?? 0) + 1;
    // (every `smite.every`th blow up close its smite, the others its swipe)
    b.blows = (b.blows ?? 0) + 1;
    const name = b.blows % W.smite.every === 0 ? 'smite' : 'swipe';
    if (name === 'smite') smite(e);
    else swipe(e);
    e.cd = telegraphTime(e, name) + rest * W.closeRest;
    return;
  }
  b.close = 0;
  const bag = phase >= 1 ? ['shards', 'beam', 'lights', 'quake'] : ['shards', 'beam', 'lights'];
  b.turn = (b.turn ?? -1) + 1;
  let name = bag[b.turn % bag.length];
  // (far off, its lights rather than a fan or a stamp that wouldn't reach him)
  if (dist > W.lights.far && (name === 'shards' || name === 'quake')) name = 'lights';
  if (name === 'shards') shardsAt(e, p);
  else if (name === 'beam') beam(e);
  else if (name === 'lights') lights(e);
  else quake(e);
  e.cd = telegraphTime(e, name) + rest;
}

function swipe(e: Enemy): void {
  const { x, z } = e.pos, way = e.facing;
  fx('sentinelSlashWarn', e.id, x, z, way, telegraphTime(e, 'swipe') * telegraphShare(e, 'swipe')!);
  telegraphed(e, 'swipe', () => fx('deepstoneSwipe', e.id, x, z, way, e.damage));
}

/** Its smite: the spot `smite.ahead` m before it, warned by runes and a ring there, its fists brought down on it. */
function smite(e: Enemy): void {
  const f = e.facing, x = e.pos.x + Math.sin(f) * W.smite.ahead, z = e.pos.z + Math.cos(f) * W.smite.ahead;
  fx('smiteWarn', e.id, x, z, telegraphTime(e, 'smite') * telegraphShare(e, 'smite')!);
  telegraphed(e, 'smite', () => {
    fx('smite', e.id, x, z, e.damage);
    if (e.bossPhase >= 1) openWeak(e, W.opens.after * 0.6);
  }, { x, z, radius: W.smite.radius, color: DEEPSTONE_GOLD });
}

/** Its fan of shards at hero `p`: its middle lane along where he'll be as it erupts to him, its body turned there. */
function shardsAt(e: Enemy, p: Player): void {
  const warn = telegraphTime(e, 'shards') * telegraphShare(e, 'shards')!;
  const at = meetHero(e, p, warn + e.toPlayer().dist / W.shards.speed, W.leadMost);
  e.faceTo(at.x, at.z);
  shards(e, Math.atan2(at.x - e.pos.x, at.z - e.pos.z));
}

function shards(e: Enemy, f: number): void {
  const x = e.pos.x, z = e.pos.z;
  fx('shardWarn', e.id, x, z, f, telegraphTime(e, 'shards') * telegraphShare(e, 'shards')!);
  telegraphed(e, 'shards', () => {
    fx('shardFan', e.id, x, z, f, e.damage);
    if (e.bossPhase >= 2) openWeak(e, W.opens.after);
  });
}

function beam(e: Enemy): void {
  const warn = telegraphTime(e, 'beam') * telegraphShare(e, 'beam')!;
  aimAhead(e, e.target!);
  fx('beamAim', e.id, warn);
  telegraphed(e, 'beam', () => {
    fx('beam', e.id, e.pos.x, e.pos.z, e.brain.aimX, e.brain.aimZ, e.damage);
    e.brain.burning = G.time + W.beam.life;
    openWeak(e, e.bossPhase >= 2 ? W.opens.after : W.opens.beam);
  });
}

/** Through its beam's warning: turned onto the hero and its aim on him until the lock, held from then on. */
function aimBeam(e: Enemy): void {
  const a = e.action!, p = e.target;
  const share = telegraphShare(e, 'beam')!, whole = telegraphTime(e, 'beam');
  if (!p || a.t * whole > share * whole - W.beam.lock) return;
  aimAhead(e, p);
  e.faceTo(e.brain.aimX, e.brain.aimZ);
}

/** Its beam's aim put just ahead of hero `p` on his way: one who keeps on runs into it, one who turns back is clear. */
function aimAhead(e: Enemy, p: Player): void {
  const at = meetHero(e, p, W.beam.ahead, W.leadMost);
  e.brain.aimX = at.x;
  e.brain.aimZ = at.z;
}

/** Its lantern's lights: its gauntlet raised through the warning, the bolts struck ahead of the hero as he runs now. */
function lights(e: Enemy): void {
  // (his way over the time to its second bolt, round its turn, for all three)
  const p = e.target!, warn = telegraphTime(e, 'lights') * telegraphShare(e, 'lights')!, over = warn + W.lights.gap;
  const at = meetHero(e, p, over, Infinity);
  fx('deepstoneLights', e.id, p.pos.x, p.pos.z, (at.x - p.pos.x) / over, (at.z - p.pos.z) / over, warn, e.damage);
  telegraphed(e, 'lights', () => {});
}

function quake(e: Enemy): void {
  const x = e.pos.x, z = e.pos.z;
  fx('quakeWarn', e.id, x, z, telegraphTime(e, 'quake') * telegraphShare(e, 'quake')!);
  telegraphed(e, 'quake', () => {
    fx('quake', e.id, x, z, e.damage, e.bossPhase >= 2 ? 1 : 0);
    if (e.bossPhase >= 2) openWeak(e, W.opens.after);
  });
}

/** A Sentinel's AI: kneeling asleep till its time to wake comes, rising as it wakes, then a brute's slams on a heavy,
 *  steady walk (its feet planted by the leg IK: a pace that rose and fell with each step slid them, which read as a
 *  glitch). */
export function sentinelAI(e: Enemy, dt: number): void {
  const b = e.brain;
  if (b.dormant === 1) {
    e.invulnerable = true;
    if (!e.action) e.startAction('dormant', 3600);
    if (G.time < (b.wakeAt ?? Infinity)) return;
    b.dormant = 0;
    e.cancelAction();
    e.startAction('wake', SENTINEL.wake, [], () => { e.invulnerable = false; });
    fx('guardianWake', e.id, e.pos.x, e.pos.z);
    return;
  }
  if (e.action?.name === 'wake') return;
  e.invulnerable = false;
  const p = e.target;
  if (!e.action && p && e.cd <= 0) {
    const { dist } = e.toPlayer(), S = SENTINEL;
    // (up close, every other blow its slash; the slam's the brute's, counted as it begins)
    if (dist < S.slash.reach + p.radius - 0.5 && (b.blows ?? 0) % 2 === 1) {
      b.blows = (b.blows ?? 0) + 1;
      e.faceTo(p.pos.x, p.pos.z);
      slash(e);
      return;
    }
    if (dist > S.hurl.from && dist < S.hurl.reach && G.time >= (b.hurlAt ?? 0)) {
      e.faceTo(p.pos.x, p.pos.z);
      hurl(e);
      return;
    }
  }
  const before = e.action;
  AI.slam(e, dt);
  if (!before && e.action?.name === 'slam') b.blows = (b.blows ?? 0) + 1;
}

/** A Sentinel's slash: its arc burnt onto the floor before it through the warning, its gauntlet swept as it ends,
 *  along the way it was warned (its body turns after the hero meanwhile: swept along that, a hero who stepped out of
 *  the arc was met), so a hero who steps out of the arc is clear. */
function slash(e: Enemy): void {
  const S = SENTINEL.slash, whole = S.warn + S.recover, way = e.facing, x = e.pos.x, z = e.pos.z;
  e.cd = whole + e.def.cooldown * 0.5;
  fx('sentinelSlashWarn', e.id, x, z, way, S.warn);
  e.startAction('slash', whole, [[S.warn / whole, () => fx('sentinelSlash', e.id, x, z, way, e.damage)]]);
}

/** A Sentinel's hurl: a stone torn from the floor and drawn back over its shoulder through its windup, thrown at where
 *  the hero stands as it leaves its hand, its flight by its distance. */
function hurl(e: Enemy): void {
  const H = SENTINEL.hurl, whole = H.windup + H.recover;
  e.cd = whole + 0.5;
  e.brain.hurlAt = G.time + H.every * rand(0.85, 1.15);
  e.startAction('hurl', whole, [[H.windup / whole, () => {
    const p = e.target;
    if (!p) return;
    const held = e.model.root.userData.stone as Node | undefined;
    const from = held ? held.getWorldPosition(_from) : releaseFrom(e, _from);
    const far = Math.hypot(p.pos.x - from.x, p.pos.z - from.z);
    const flight = H.flight[0] + H.flight[1] * far;
    fx('sentinelHurl', e.id, from.x, from.y, from.z, p.pos.x, p.pos.z, flight, e.damage);
  }]]);
}
const _from = new Vec3();

// --- what every game plays (enemyAI's fx) -----------------------------------------------------------

/** A glow mote rising off a guardian: born in its body's column, drifting up and fading. */
function mote(x: number, z: number, reach: number, high: number, big: boolean): void {
  const a = Math.random() * Math.PI * 2, r = reach * Math.sqrt(Math.random());
  particles.glow.spawn({
    x: x + Math.cos(a) * r, y: 0.2 + Math.random() * high, z: z + Math.sin(a) * r,
    vx: Math.cos(a) * 0.15, vy: 0.5 + Math.random() * 0.7, vz: Math.sin(a) * 0.15,
    life: 1.4 + Math.random() * 0.8, size: big ? 0.14 : 0.08, sizeEnd: 0.01,
    color: col(DEEPSTONE_LIGHT, 2.4), colorEnd: col(0x2a6cff, 0.6), gravity: -0.35, drag: 0.6,
  });
}

/** A guardian's aura, every game's, from its wake till it falls or goes: cold motes rising off it, a soft glow round
 *  its feet that breathes slowly, and its footfalls heard and seen (dust where each foot lands; the Guardian's shake
 *  the ground near it). */
function auraOf(id: number): void {
  if (import.meta.env?.FIGHT_SERVER) return;
  const foe = foeById(id);
  if (!foe) return;
  const big = foe.type === 'deepstone', k = big ? 0 : 1;
  const gone = () => !foe.alive || !G.enemies.includes(foe);
  driftGlow((_t, out) => {
    if (gone()) return false;
    out.set(foe.pos.x, foe.pos.y, foe.pos.z);
    return true;
  }, AURA.glow[k], 3600, { color: DEEPSTONE_LIGHT, intensity: AURA.strength });
  let owed = 0, side = Math.sign(Math.sin(foe.phase));
  addEffect({
    update(dt: number) {
      if (gone()) return false;
      owed += dt * AURA.motes[k];
      for (; owed >= 1; owed--) mote(foe.pos.x, foe.pos.z, foe.radius * 0.9, foe.height * 0.85, big);
      // (a footfall where the walk's cycle crosses a stride's end, while it walks)
      const now = Math.sign(Math.sin(foe.phase)), moving = foe.vel.x * foe.vel.x + foe.vel.z * foe.vel.z > 0.2;
      if (now !== side && moving && !foe.action) {
        const out = foe.facing + Math.PI / 2, wide = foe.radius * 0.45 * now;
        const at = { x: foe.pos.x + Math.sin(out) * wide, y: 0.05, z: foe.pos.z + Math.cos(out) * wide };
        smokePuff(at, { count: big ? 4 : 2, color: STONE_DUST, alpha: 0.28, size: big ? 0.7 : 0.35, sizeEnd: big ? 1.8 : 0.9, speed: 1.2, life: 0.9 });
        if (big) {
          debris(at, { count: 3, color: 0x3a3f46, speed: 2.5, size: 0.08, life: 0.7 });
          const d = Math.hypot(G.player.pos.x - foe.pos.x, G.player.pos.z - foe.pos.z);
          if (d < 14) addShake(0.12 * (1 - d / 14));
        }
        guardianSounds.step(big ? 1 : 0);
      }
      side = now;
      return true;
    },
    dispose() {},
  });
}

/**
 * A guardian waking at (x, z), over its wake action (the model's `WAKE`): its slit kindling and a ring of runes at its
 * knee, then dust trickling off it as its helm lifts, the stone shuddering and cracking with sparks of its light, and
 * as it stands a stamp: a ring of light, a burst of dust and stone, a flare. Its aura starts as its helm lifts.
 */
export function guardianWakeAt(id: number, x: number, z: number): void {
  const foe = foeById(id);
  const big = foe?.type === 'deepstone', dur = foe?.action?.dur ?? SENTINEL.wake, h = foe?.height ?? 2.85;
  const size = big ? 2 : 1;
  glyphMarker({ x, z }, { radius: 1.7 * size, color: DEEPSTONE_GOLD, intensity: 1.3, life: dur });
  groundFlash({ x, z }, { color: DEEPSTONE_LIGHT, intensity: 1.1, radius: 1.8 * size, life: 0.8 });
  flash({ color: DEEPSTONE_LIGHT, intensity: 8 * size, distance: 6 * size, life: 1, pos: { x, y: h * 0.75, z } });
  guardianSounds.rise(big ? 1 : 0);
  const beats = [
    // (its helm lifting: dust trickling off its shoulders, its aura kindling)
    [WAKE_BEATS.lift, () => {
      smokePuff({ x, y: h * 0.6, z }, { count: 4 * size, color: STONE_DUST, alpha: 0.3, size: 0.3 * size, sizeEnd: 1 * size, speed: 0.4, rise: -0.3, life: 1.4 });
      auraOf(id);
    }],
    // (the shudder: its stone skin cracking, chips and sparks of its light thrown off)
    [WAKE_BEATS.shudder, () => {
      debris({ x, y: h * 0.45, z }, { count: 8 * size, color: 0x4a5058, speed: 3 * size, size: 0.1 * size, life: 1 });
      burst({ x, y: h * 0.55, z }, { count: 14 * size, color: DEEPSTONE_LIGHT, intensity: 3, speed: 3 * size, up: 2, life: 0.7, size: 0.1 * size, gravity: 3 });
      crackDecal({ x, z }, { size: 2.2 * size, color: DEEPSTONE_LIGHT, intensity: 1.6, life: 3.5 });
      sfx.crumble();
      addShake(0.15 * size);
    }],
    // (stood: its feet planted with a stamp)
    [WAKE_BEATS.rise, () => {
      shockwave({ x, z }, { color: DEEPSTONE_LIGHT, intensity: 2.2, from: 0.4, to: 3.5 * size, life: 0.6 });
      groundFlash({ x, z }, { color: DEEPSTONE_LIGHT, intensity: 1.6, radius: 2.4 * size, life: 0.5 });
      smokePuff({ x, y: 0.1, z }, { count: 8 * size, color: STONE_DUST, alpha: 0.35, size: 0.6 * size, sizeEnd: 2 * size, speed: 2.5 * size, life: 1.2 });
      flash({ color: DEEPSTONE_LIGHT, intensity: 14 * size, distance: 8 * size, life: 0.8, pos: { x, y: h * 0.7, z } });
      addShake(0.25 * size);
      if (big) sfx.slam();
    }],
  ] as const;
  let t = 0, next = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      while (next < beats.length && t >= beats[next][0] * dur) beats[next++][1]();
      return next < beats.length;
    },
    dispose() {},
  });
}

/** Its swipe from (x, z) facing `facing`: a blade of cold light sweeping round before it from its right to its left at
 *  its gauntlet's height, sparks along its edge, this game's hero struck within its reach and arc. */
export function swipeAt(id: number, x: number, z: number, facing: number, damage: number): void {
  const foe = foeById(id), s = W.swipe;
  if (COMBAT_VIEW) bladeAt(x, z, facing, s, (foe?.height ?? 5.87) * 0.32, 'deepstone swipe');
  for (const p of heroesJudgedHere()) {
    if (!p.active) continue;
    const dx = p.pos.x - x, dz = p.pos.z - z;
    if (Math.hypot(dx, dz) > s.reach + p.radius || angleOff(Math.atan2(dx, dz), facing) > s.arc) continue;
    hurtPlayer(p, damage * s.hurt, 'physical', new Vec3(x, 0, z), { foe, attack: 'swipe' });
  }
}

/** A diagonal cut across the warned fan. The edge, the wake inside it and the thinner trailing thread
 *  share the warrior's sweeping arc shader. Tilt in the guardian's frame so sparks follow the cut at any heading. */
function bladeAt(x: number, z: number, facing: number, { reach, arc }: { reach: number; arc: number }, high: number, name: string): void {
  sfx.swing();
  groundFlash({ x: x + Math.sin(facing) * reach * 0.55, z: z + Math.cos(facing) * reach * 0.55 },
    { color: DEEPSTONE_LIGHT, intensity: 1.2, radius: reach * 0.7, life: 0.3 });
  const holder = new Node();
  holder.name = name;
  holder.position.set(x, high, z);
  holder.rotation.y = facing;
  holder.scale.setScalar(reach);
  const boss = name === 'deepstone swipe', slope = boss ? 0.2 : 0.12;
  function ribbon(inner: number, radius: number, lift: number, color: number, strength: number, lag: number) {
    const blade = slashMesh(arc * 2, inner, color);
    const p = blade.mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, lift - slope * p.getX(i) * radius);
    blade.mesh.scale.set(radius, 1, radius);
    const u = blade.mat.uniforms;
    u.uTrail.value = 2.2;
    u.uProg.value = 0;
    holder.add(blade.mesh);
    return { u, strength, lag, dispose: blade.dispose };
  }
  const blades = [
    ribbon(0.38, 1, 0, boss ? 0xb875ff : 0x279aff, 0.8, 0),
    ribbon(0.91, 1, 0, 0xbaffff, 1.45, 0),
    ribbon(0.94, 0.87, 0.055, boss ? DEEPSTONE_GOLD : DEEPSTONE_LIGHT, 0.85, 0.09),
  ];
  G.scene.add(holder);
  const sweep = boss ? 0.2 : 0.14, fade = 0.3, sparks = boss ? 22 : 16;
  let t = 0, sparked = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      const progress = t / sweep, tail = Math.max(0, 1 - Math.max(0, t - sweep) / fade);
      for (const { u, strength, lag } of blades) {
        u.uProg.value = Math.min(1, progress - lag);
        u.uFade.value = strength * tail;
      }
      const reached = Math.min(sparks, Math.floor(progress * sparks));
      for (; sparked < reached; sparked++) {
        const local = ((sparked + 0.5) / sparks * 2 - 1) * arc, a = facing + local;
        burst({ x: x + Math.sin(a) * reach, y: high - Math.sin(local) * reach * slope, z: z + Math.cos(a) * reach },
          { count: 2, color: sparked % 4 ? 0xd8fbff : DEEPSTONE_GOLD, intensity: 3, speed: 3, up: 1.5, life: 0.4, size: 0.09 });
      }
      return t < sweep + fade;
    },
    dispose() {
      G.scene.remove(holder);
      for (const blade of blades) blade.dispose();
    },
  });
}

/** The fixed border shows the whole danger area from the start. The inner fan fills to it at impact. */
function arcShape(arc: number) {
  const band = (inner: number, outer: number, start = -arc, span = arc * 2, steps = 48) =>
    shapes.ring(inner, outer, steps, 1, start - Math.PI / 2, span).rotateX(-Math.PI / 2);
  const border = [band(0.973, 1), band(0.12, 0.973, -arc, 0.018, 3), band(0.12, 0.973, arc - 0.018, 0.018, 3)];
  for (let i = -4; i <= 4; i++) border.push(band(i === 0 ? 0.81 : 0.9, 0.973, arc * i / 5 - 0.014, 0.028, 3));
  return { fill: band(0.12, 1), rim: mergeGeometries(border) };
}
const slashFan = /* @__PURE__ */ arcShape(SENTINEL.slash.arc);
const swipeFan = /* @__PURE__ */ arcShape(W.swipe.arc);


/** Both guardians commit to the position and direction of this warning. */
export function slashWarnAt(id: number, x: number, z: number, facing: number, warn: number): void {
  if (!COMBAT_VIEW) return;
  const foe = foeById(id), boss = foe?.type === 'deepstone';
  const S = boss ? W.swipe : SENTINEL.slash, shape = boss ? swipeFan : slashFan;
  const fillMat = additive(DEEPSTONE_LIGHT, 0.8, 0.34), rimMat = additive(boss ? DEEPSTONE_GOLD : DEEPSTONE_LIGHT, 1.6, 0.9);
  const fill = new Mesh(shape.fill, fillMat), rim = new Mesh(shape.rim, rimMat);
  fill.name = 'guardian slash warning';
  rim.name = 'guardian slash warning';
  const y = groundHeight(x, z) + 0.07;
  for (const m of [fill, rim]) {
    m.position.set(x, y, z);
    m.rotation.y = facing;
  }
  rim.scale.setScalar(S.reach);
  G.scene.add(fill, rim);
  let t = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      if (foe && (!foe.alive || foe.action?.name !== (boss ? 'swipe' : 'slash'))) return false;
      const k = Math.min(1, t / warn);
      fill.scale.setScalar(S.reach * (0.25 + 0.75 * k));
      rimMat.opacity = 0.55 + 0.45 * k;
      return t < warn;
    },
    dispose() {
      G.scene.remove(fill, rim);
      fillMat.dispose();
      rimMat.dispose();
    },
  });
}

/** A Sentinel's slash from (x, z) along `facing`: the swipe's blade at its reach, this game's hero struck within its
 *  reach and arc. */
export function slashAt(id: number, x: number, z: number, facing: number, damage: number): void {
  const foe = foeById(id), S = SENTINEL.slash, wider = GUARDIAN_HITS.wider;
  if (COMBAT_VIEW) bladeAt(x, z, facing, S, (foe?.height ?? 2.85) * 0.4, 'guardian slash');
  for (const p of heroesJudgedHere()) {
    if (!p.active) continue;
    const dx = p.pos.x - x, dz = p.pos.z - z;
    if (Math.hypot(dx, dz) > S.reach * wider + p.radius) continue;
    if (angleOff(Math.atan2(dx, dz), facing) > S.arc * wider + p.radius / Math.max(1, Math.hypot(dx, dz))) continue;
    GUARDIAN_HITS.met.slash++;
    hurtPlayer(p, damage * S.hurt, 'physical', new Vec3(x, 0, z), { foe, attack: 'slash' });
  }
}

/**
 * A Sentinel's stone from its hand at (ox, oy, oz) to land at (tx, tz) after `flight` s: the stone it held, tumbling
 * on a high arc with dust shed off it, its landing ringed on the floor all the while; bursting there in stone and its
 * light, this game's hero struck within `hurl.radius`.
 */
export function stoneAt(id: number, ox: number, oy: number, oz: number, tx: number, tz: number, flight: number,
  damage: number): void {
  const foe = foeById(id), H = SENTINEL.hurl, ty = groundHeight(tx, tz);
  // Only the landing circle deals damage. The page spins the stone on
  // its way there. Both use the same clock and order in the effects queue.
  const view = COMBAT_VIEW ? hurlView(foe, ox, oy, oz, tx, ty, tz, flight, H.radius) : undefined;
  let t = 0;
  addEffect({
    update(dt) {
      t = Math.min(flight, t + dt);
      view?.move(t, dt);
      if (t < flight) return true;
      stoneLands(foe, tx, ty, tz, damage);
      return false;
    },
    dispose: view?.dispose,
  });
}

function hurlView(foe: Enemy | null, ox: number, oy: number, oz: number, tx: number, ty: number, tz: number,
  flight: number, radius: number) {
  const vel = new Vec3((tx - ox) / flight, (ty - oy + 0.5 * STONE_FALL * flight * flight) / flight, (tz - oz) / flight);
  const stone = thrownStone(foe);
  stone.position.set(ox, oy, oz);
  G.scene.add(stone);
  const ring = telegraph({ x: tx, z: tz }, radius, flight, DEEPSTONE_LIGHT);
  ring.group.name = 'guardian stone warning';
  glyphMarker({ x: tx, z: tz }, { radius: radius * 0.78, color: DEEPSTONE_LIGHT, intensity: 1, life: flight });
  sfx.swing();
  let shed = 0, trail = 0;
  // Sample the arc in game time so the cold tail stays connected on slow frames.
  const ice = col(0xbafaff, 2.2), dusk = col(0x384ad0, 0.5);
  return {
    move(t: number, dt: number) {
      stone.position.set(ox + vel.x * t, oy + vel.y * t - 0.5 * STONE_FALL * t * t, oz + vel.z * t);
      stone.rotation.set(t * 7, t * 4, t * 2);
      for (; trail <= t; trail += 1 / 55) {
        particles.glow.spawn({
          x: ox + vel.x * trail, y: oy + (vel.y - 0.5 * STONE_FALL * trail) * trail, z: oz + vel.z * trail,
          vx: 0, vy: 0.12, vz: 0, life: 0.22, size: 0.32, sizeEnd: 0.035, color: ice, colorEnd: dusk, gravity: 0, drag: 0,
        });
      }
      shed += dt;
      if (shed > 0.05) {
        shed = 0;
        smokePuff(stone.position, { count: 1, color: STONE_DUST, alpha: 0.25, size: 0.2, sizeEnd: 0.6, speed: 0.3, life: 0.5 });
      }
    },
    dispose() {
      ring.cancel();
      G.scene.remove(stone);
    },
  };
}

/** What flies: the stone its model held (its own meshes, the model's materials: nothing to compile), or, its model
 *  gone, a ball of its light. */
function thrownStone(foe: Enemy | null): Node {
  const out = new Node();
  out.name = 'guardian stone';
  const held = foe?.model.root.userData.stone as Node | undefined;
  for (const child of held?.children ?? []) {
    if (child instanceof Mesh) out.add(new Mesh(child.geometry, child.material));
  }
  if (out.children.length) out.scale.setScalar(foe!.model.root.scale.x);
  else {
    const ball = new Mesh(ballShape(), additive(DEEPSTONE_LIGHT, 2, 0.9));
    ball.scale.setScalar(0.4);
    out.add(ball);
  }
  return out;
}

/** The stone bursting at (x, y, z): shards of slate and its light thrown up, the floor cracked, and this game's hero
 *  struck within the burst. */
function stoneLands(foe: Enemy | null, x: number, y: number, z: number, damage: number): void {
  const H = SENTINEL.hurl, at = { x, y, z };
  shockwave(at, { color: DEEPSTONE_LIGHT, intensity: 2, from: 0.3, to: H.radius, life: 0.4 });
  crystalBurst(at, { count: 7, radius: H.radius * 0.68, color: DEEPSTONE_LIGHT, life: 0.55, scale: 0.92 });
  crackDecal(at, { size: H.radius * 1.4, color: DEEPSTONE_LIGHT, intensity: 1.8, life: 2.5 });
  debris(at, { count: 14, color: 0x4a5058, speed: 5, size: 0.12, life: 1 });
  burst({ x, y: y + 0.2, z }, { count: 16, color: 0xd8fbff, colorEnd: DEEPSTONE_LIGHT, intensity: 3, speed: 5, up: 4, life: 0.5, size: 0.09, gravity: 9 });
  smokePuff(at, { count: 5, color: STONE_DUST, alpha: 0.35, size: 0.6, sizeEnd: 1.8, speed: 2, life: 1 });
  flash({ color: DEEPSTONE_LIGHT, intensity: 10, distance: 7, life: 0.3, pos: { x, y: y + 1, z } });
  addShake(0.2);
  sfx.crumble();
  sfx.shatter();
  for (const p of heroesJudgedHere()) {
    if (!p.active || Math.hypot(p.pos.x - x, p.pos.z - z) > H.radius * GUARDIAN_HITS.wider + p.radius) continue;
    GUARDIAN_HITS.met.stone++;
    hurtPlayer(p, damage * H.hurt, 'physical', new Vec3(x, 0, z), { foe, attack: 'stone' });
  }
}

/** Its smite's warning at (x, z) over `warn` s: gold runes ringing the spot its fists will land on, grit and gold
 *  motes rising off the floor there faster as it comes, its lantern's charge heard. */
export function smiteWarnAt(_id: number, x: number, z: number, warn: number): void {
  if (import.meta.env?.FIGHT_SERVER) return;
  const R = W.smite.radius;
  glyphMarker({ x, z }, { radius: R, color: DEEPSTONE_GOLD, intensity: 1.5, life: warn });
  glyphMarker({ x, z }, { radius: R * 0.5, color: DEEPSTONE_LIGHT, intensity: 1.2, life: warn });
  const hush = deepstoneSounds.charge(warn);
  let t = 0, owed = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      owed += dt * 40 * Math.min(1, t / warn + 0.2);
      for (; owed >= 1; owed--) {
        const a = Math.random() * Math.PI * 2, d = R * Math.sqrt(Math.random());
        particles.glow.spawn({
          x: x + Math.cos(a) * d, y: 0.05, z: z + Math.sin(a) * d, vx: 0, vy: 1 + Math.random() * 1.2, vz: 0,
          life: 0.7, size: 0.08, sizeEnd: 0.02, color: col(DEEPSTONE_GOLD, 2.2), colorEnd: col(DEEPSTONE_LIGHT, 0.5), gravity: 0.4, drag: 0.4,
        });
      }
      return t < warn;
    },
    dispose() { hush?.(); },
  });
}

/**
 * Its smite landing at (x, z): the floor cracking open in a crater round it, a pillar of gold, two rings thrown out,
 * crystals bursting up round the crater's rim, stone and dust flung up, the cave shaking; this game's hero within
 * `smite.radius` struck hard and thrown off it.
 */
export function smiteAt(id: number, x: number, z: number, damage: number): void {
  const foe = foeById(id), M = W.smite, at = { x, y: groundHeight(x, z), z };
  sfx.slam();
  sfx.starfallImpact();
  addShake(0.85);
  flash({ color: DEEPSTONE_GOLD, intensity: 26, distance: 16, life: 0.7, pos: { x, y: at.y + 1.5, z } });
  shockwave(at, { color: DEEPSTONE_GOLD, intensity: 2.6, from: 0.5, to: M.radius * 1.3, life: 0.45 });
  shockwave(at, { color: DEEPSTONE_LIGHT, intensity: 1.8, from: 1, to: M.radius * 2.2, life: 0.75 });
  lightPillar(at, { color: DEEPSTONE_GOLD, intensity: 2, radius: 1.1, height: 6, life: 0.4 });
  crackDecal(at, { size: M.radius * 1.9, color: DEEPSTONE_GOLD, intensity: 2.4, life: 3.5 });
  debris(at, { count: 22, color: 0x3a3f46, speed: 8, size: 0.15, life: 1.3 });
  smokePuff(at, { count: 10, color: STONE_DUST, alpha: 0.4, size: 1.2, sizeEnd: 3.6, speed: 3.5, life: 1.4 });
  burst({ x, y: at.y + 0.2, z }, { count: 30, color: 0xffe2a0, colorEnd: DEEPSTONE_GOLD, intensity: 3, speed: 9, up: 7, life: 0.6, size: 0.12, gravity: 9 });
  // (crystals up round the crater's rim, in the cave's two colours)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, d = M.radius * 0.8;
    crystalBurst({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d },
      { count: 3, radius: 0.5, color: SHARD_COLOURS[i % 2], life: 1, scale: 1.1 });
  }
  for (const p of heroesJudgedHere()) {
    if (!p.active) continue;
    const dx = p.pos.x - x, dz = p.pos.z - z, d = Math.hypot(dx, dz);
    if (d > M.radius * GUARDIAN_HITS.wider + p.radius) continue;
    GUARDIAN_HITS.met.smite++;
    const taken = hurtPlayer(p, damage * M.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'smite' });
    if (taken > 0) p.knock.set((dx / Math.max(0.3, d)) * M.throw, 0, (dz / Math.max(0.3, d)) * M.throw);
  }
}

/** The middle lane breaks first, then the pair on either side. Use the same clock for the floor and the hit. */
function shardLanes(facing: number) {
  const s = W.shards;
  return Array.from({ length: s.lanes }, (_, i) => {
    const offset = i - (s.lanes - 1) / 2, a = facing + offset * s.spread;
    return { a, dx: Math.sin(a), dz: Math.cos(a), delay: Math.abs(offset) * s.gap,
      color: SHARD_COLOURS[i % 2], bursts: 0, ended: false };
  });
}

export function shardWarnAt(_id: number, x: number, z: number, facing: number, warn: number): void {
  const s = W.shards;
  for (const lane of shardLanes(facing)) {
    laneMark(x + lane.dx * s.start, z + lane.dz * s.start, lane.a, s.length, s.width, warn + lane.delay, lane.color);
  }
}

/**
 * Its shard fan from (x, z) facing `facing`: the floor cracking where its fists land, crystals erupting along each
 * lane from it outward at `speed` with sparks and stone thrown up, a burst every `step` m and a pillar of light at
 * each lane's end, and this game's hero struck once if a lane's eruption passes where he stands.
 */
export function shardFanAt(id: number, x: number, z: number, facing: number, damage: number): void {
  const s = W.shards, foe = foeById(id), lanes = shardLanes(facing);
  const fists = { x: x + Math.sin(facing) * 2.2, y: 0.1, z: z + Math.cos(facing) * 2.2 };
  sfx.slam();
  addShake(0.55);
  groundFlash(fists, { color: DEEPSTONE_GOLD, intensity: 1.8, radius: 3.6, life: 0.5 });
  shockwave(fists, { color: DEEPSTONE_GOLD, intensity: 2.4, from: 0.5, to: 4.5, life: 0.5 });
  crackDecal(fists, { size: 4.5, color: DEEPSTONE_GOLD, intensity: 2.2, life: 3 });
  debris(fists, { count: 14, color: 0x3a3f46, speed: 6, size: 0.14, life: 1.2 });
  smokePuff(fists, { count: 8, color: STONE_DUST, alpha: 0.35, size: 1, sizeEnd: 3, speed: 3, life: 1.3 });
  flash({ color: SHARD_COLOURS[0], intensity: 18, distance: 14, life: 0.7, pos: { x: fists.x, y: 1.5, z: fists.z } });
  let t = 0;
  const struck = new Set<Player>();
  addEffect({
    update(dt: number) {
      t += dt;
      const last = s.start + s.length;
      let sound = false, active = false;
      for (const lane of lanes) {
        if (lane.ended) continue;
        const age = t - lane.delay;
        if (age < 0) { active = true; continue; }
        const reach = Math.min(last, s.start + age * s.speed);
        const { dx, dz, color } = lane;
        while (s.start + 0.4 + lane.bursts * s.step <= reach) {
          const d = s.start + 0.4 + lane.bursts * s.step;
          const at = { x: x + dx * d, y: 0.1, z: z + dz * d };
          crystalBurst(at, { count: 4, radius: s.width * 0.5, color, life: 0.82, scale: 1.05 + d * 0.055 });
          burst(at, { count: 5, color, intensity: 3, speed: 2.5, up: 4, life: 0.6, size: 0.1, gravity: 5 });
          if (lane.bursts % 2 === 0) debris(at, { count: 2, color: 0x3a3f46, speed: 2.5, size: 0.1, life: 0.8 });
          if (lane.bursts === 0) sound = true;
          lane.bursts++;
        }
        if (reach >= last) {
          lane.ended = true;
          lightPillar({ x: x + dx * last, z: z + dz * last }, { color, intensity: 1.8, radius: s.width / 2, height: 5, life: 0.5 });
        } else active = true;
        for (const p of heroesJudgedHere()) {
          if (struck.has(p) || !p.active || p.airborne) continue;
          const rx = p.pos.x - x, rz = p.pos.z - z, along = rx * dx + rz * dz;
          if (along < s.start || along > reach || along < reach - s.speed * Math.max(dt, 0.15)) continue;
          if (Math.abs(rx * dz - rz * dx) > s.width / 2 + p.radius) continue;
          struck.add(p);
          GUARDIAN_HITS.met.shards++;
          hurtPlayer(p, damage * s.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'shards' });
        }
      }
      if (sound) sfx.shatter();
      return active;
    },
    dispose() {},
  });
}

/** its beam's round, a metre long along +z: stretched to the beam's length and width */
let beamGeo: ReturnType<typeof shapes.cylinder> | null = null;
const beamShape = () => (beamGeo ??= shapes.cylinder(0.5, 0.5, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5));
let ringGeo: ReturnType<typeof shapes.torus> | null = null;
const ringShape = () => (ringGeo ??= shapes.torus(0.5, 0.06, 6, 28));
let ballGeo: ReturnType<typeof shapes.sphere> | null = null;
const ballShape = () => (ballGeo ??= shapes.sphere(0.5, 18, 12));

/**
 * How its beam is drawn, as shares of its width (`DEEPSTONE.beam.width`, the width it hurts): its glow and its warning's
 * lane exactly that wide, its core and haze inside and just past it, its ribbons round its edge; and how bright each
 * layer burns (round 18, Kenneth: narrower and dimmer, the warning as wide as the hit). `old` draws it as it was (the
 * lab's canary, `holdOldBeam`): the warning a thin line, the haze half as wide again as the hit.
 */
export const BEAM_LOOK = {
  core: 0.3, glow: 1, haze: 1.08, ribbon: 0.5, rings: [0.8, 1] as const,
  bright: { core: 1.5, glow: 0.9, haze: 0.6, ribbon: 1.2, rings: 1.4, flare: 1.8, light: 9 },
  /** where it lands as it fires: the ring thrown out (m, and its brightness) and the cracked floor's size (m): the ring
   *  ran 5 m out at 2.6, over the whole of the view from above */
  lands: { ring: 2.6, ringBright: 1.6, crack: 2.2, crackBright: 1.6, pillar: 0.8, pillarBright: 1.1 },
  lane: { following: 0.08, locked: 0.22 },
  old: false,
};

/** The beam drawn as before round 18 (the lab's canary), or as it is. */
export function holdOldBeam(on: boolean): void {
  BEAM_LOOK.old = on;
}

/** Its beam's warning (`warn` s): light drawn in from all round into its lantern, which swells and brightens, an
 *  aim line from it along its facing over the floor, faint while it follows the hero, bright and steady once it locks,
 *  and round it a lane of faint light as wide as the beam will hurt. */
export function beamAimAt(id: number, warn: number): void {
  const foe = foeById(id);
  if (!foe) return;
  if (!COMBAT_VIEW) return;
  const view = beamWarning(foe, warn);
  let t = 0, owed = 0;
  addEffect({
    update(dt) {
      t += dt;
      if (!foe.alive || foe.action?.name !== 'beam') return false;
      const k = Math.min(1, t / warn);
      owed += dt * (20 + 70 * k);
      const motes = Math.floor(owed);
      owed -= motes;
      view.draw(t, k, motes);
      return t < warn;
    },
    dispose: view.dispose,
  });
}

function beamWarning(foe: Enemy, warn: number) {
  const hush = deepstoneSounds.charge(warn);
  const mat = additive(DEEPSTONE_LIGHT, 1.4, 0.5);
  const line = new Mesh(beamShape(), mat);
  line.name = 'deepstone aim';
  // (the lane its beam will burn along, exactly as wide as it hurts: the thin line alone read narrower than the hit)
  const laneMat = additive(DEEPSTONE_LIGHT, 0.8, 0), lane = new Mesh(beamShape(), laneMat);
  lane.name = 'deepstone aim lane';
  // (where it will land: a small glow on the floor at the path's end)
  const markMat = additive(DEEPSTONE_LIGHT, 2, 0.6), mark = new Mesh(ringShape(), markMat);
  mark.name = 'deepstone aim';
  const path = beamPath();
  const orbMat = additive(DEEPSTONE_LIGHT, 2.6, 0), coreMat = additive(0xffffff, 3, 0);
  const orb = new Mesh(ballShape(), orbMat), core = new Mesh(ballShape(), coreMat);
  orb.name = 'deepstone charge';
  core.name = 'deepstone charge';
  G.scene.add(line, lane, orb, core, mark);
  return {
    draw(t: number, k: number, motes: number) {
      const locked = t > warn - W.beam.lock;
      // (laid as its beam will be: from its lantern through where it aims, as long as the beam will burn)
      const aimX = foe.brain.aimX ?? foe.pos.x + Math.sin(foe.facing), aimZ = foe.brain.aimZ ?? foe.pos.z + Math.cos(foe.facing);
      beamPathOf(path, foe, foe.pos.x, foe.pos.z, foe.facing, Math.hypot(aimX - foe.pos.x, aimZ - foe.pos.z));
      line.position.copy(path.from);
      line.lookAt(path.end);
      const thick = locked ? 0.12 : 0.05;
      line.scale.set(thick, thick, path.len);
      const wide = BEAM_LOOK.old ? thick : W.beam.width;
      lane.position.copy(path.from);
      lane.lookAt(path.end);
      lane.scale.set(wide, wide, path.len);
      laneMat.opacity = BEAM_LOOK.old ? 0 : locked ? BEAM_LOOK.lane.locked : BEAM_LOOK.lane.following;
      mark.position.set(path.end.x, path.end.y + 0.05, path.end.z);
      mark.rotation.set(Math.PI / 2, 0, 0);
      // (its ring as wide as the beam where it lands)
      mark.scale.setScalar(BEAM_LOOK.old ? (locked ? 1.3 : 0.8) : W.beam.width * (locked ? 1 : 0.7));
      markMat.opacity = locked ? 0.9 : 0.4;
      // (a slow swell as it follows, steady once locked: nothing large flashes)
      mat.opacity = locked ? 0.95 : 0.35 + 0.2 * Math.sin(t * 5);
      // (the lantern swelling as the light gathers into it)
      const at = lanternOf(foe, foe.pos.x, foe.pos.z, foe.facing);
      orb.position.copy(at);
      core.position.copy(at);
      orb.scale.setScalar(0.4 + 1.3 * k ** 1.5);
      core.scale.setScalar(0.2 + 0.55 * k ** 1.5);
      orbMat.opacity = 0.25 + 0.45 * k;
      coreMat.opacity = 0.4 + 0.6 * k;
      // (motes drawn in towards it from all round, quicker as it fills)
      for (let i = 0; i < motes; i++) {
        const a = Math.random() * Math.PI * 2, up = (Math.random() - 0.3) * 2.2, r = 3 + Math.random() * 2.5, life = 0.45;
        const from = { x: at.x + Math.cos(a) * r, y: at.y + up, z: at.z + Math.sin(a) * r };
        particles.glow.spawn({
          ...from, vx: (at.x - from.x) / life, vy: (at.y - from.y) / life, vz: (at.z - from.z) / life, life,
          size: 0.05, sizeEnd: 0.16, color: col(0x9ff4ff, 1.6), colorEnd: col(0xffffff, 3), gravity: 0, drag: 0,
        });
      }
    },
    dispose() {
      hush?.();
      G.scene.remove(line, lane, orb, core, mark);
      mat.dispose();
      laneMat.dispose();
      markMat.dispose();
      orbMat.dispose();
      coreMat.dispose();
    },
  };
}

/** how high over the floor its beam passes where it aims (m: through a hero's chest), and the least way out it aims
 *  (m: a hero under its lantern isn't aimed at its own feet) */
const BEAM_AIM = { high: 1.0, nearest: 3 };

/** Where its beam goes, its warning's and its burn's alike: from its lantern at its turn `facing` stood at (x, z),
 *  through `off` m out at a chest's height, and on till it meets the floor, a pillar or its reach. */
interface BeamPath { from: Vec3; way: Vec3; end: Vec3; len: number }

/** A path to fill (`beamPathOf`). */
const beamPath = (): BeamPath => ({ from: new Vec3(), way: new Vec3(), end: new Vec3(), len: 0 });

/** `path` filled for its beam from (x, z) at `facing`, aimed `off` m out (the one way its warning and its burn are
 *  laid, and what hurts: drawn apart, the warning's line lay flat on the floor its whole reach from its feet while
 *  the beam dived from the lantern into the floor a step past him, round 17). */
function beamPathOf(path: BeamPath, foe: Enemy | null, x: number, z: number, facing: number, off: number): BeamPath {
  const out = Math.max(BEAM_AIM.nearest, off);
  path.from.copy(lanternOf(foe, x, z, facing));
  path.way.set(x + Math.sin(facing) * out, BEAM_AIM.high, z + Math.cos(facing) * out).sub(path.from).normalize();
  path.len = beamLength(path.from, path.way);
  path.end.copy(path.from).addScaledVector(path.way, path.len);
  return path;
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

/** A ribbon of light spiralling round a beam `len` m long along +z, `turns` turns a metre, at `round` m off its middle
 *  starting at angle `a0`. */
function helix(len: number, round: number, a0: number): ReturnType<typeof taperTube> {
  const pts: Vec3[] = [], n = Math.max(12, Math.round(len * 5));
  for (let i = 0; i <= n; i++) {
    const z = (i / n) * len, a = a0 + z * 2.4;
    pts.push(new Vec3(Math.cos(a) * round, Math.sin(a) * round, z));
  }
  return taperTube(pts, (t) => 0.06 * Math.min(1, t * 8, (1 - t) * 8), n * 2, 5);
}

/**
 * Its beam from its lantern, from (x, z) through where the hero stood at its lock (ax, az): burning `life` s, stopped by
 * what stands in its way, this game's hero struck every `every` s he's in it. Drawn as a white core in a cold glow and
 * a wider haze, two ribbons of light spiralling round it, rings running down it from the lantern, a flare at the
 * lantern and, where it lands, the floor cracked and bursting with sparks and smoke under a pillar of light.
 */
export function beamAt(id: number, x: number, z: number, ax: number, az: number, damage: number): void {
  const foe = foeById(id), b = W.beam;
  // (where it aims: its turn and how far off, swung after the hero judged here nearest it (this game's own while he's up)
  // as it burns)
  let facing = Math.atan2(ax - x, az - z), off = Math.hypot(ax - x, az - z);
  const path = beamPath(), { from, way, end } = path;
  const p = heroJudgedNear(x, z), chest = new Vec3(), source = new Vec3();
  let len = 0, hit = false, blocked = false;
  /** the other heroes judged here its line meets (the one it's swung after is `hit`) */
  const others = (): Player[] => heroesJudgedHere().filter((o) => {
    if (o === p || !o.active) return false;
    chest.set(o.pos.x, BEAM_AIM.high, o.pos.z).sub(from);
    const along = chest.dot(way);
    return along > 0 && along < len && chest.addScaledVector(way, -along).length() < b.width / 2 + o.radius;
  });
  const aim = (): void => {
    source.set(foe?.alive ? foe.pos.x : x, 0, foe?.alive ? foe.pos.z : z);
    len = beamPathOf(path, foe, source.x, source.z, facing, off).len;
    // Test cover before shortening the visible beam. Keep the hit for the normal
    // shield block, including its sparks, sound and combat log.
    chest.set(p.pos.x, BEAM_AIM.high, p.pos.z).sub(from);
    const along = chest.dot(way);
    hit = p.active && along > 0 && along < len && chest.addScaledVector(way, -along).length() < b.width / 2 + p.radius;
    blocked = hit && p.shieldRaised && angleOff(Math.atan2(source.x - p.pos.x, source.z - p.pos.z), p.facing) < BLOCK.arc;
    if (blocked) {
      len = Math.max(0, along - p.radius);
      end.copy(from).addScaledVector(way, len);
    }
  };
  aim();
  sfx.starfallImpact();
  sfx.nova();
  addShake(0.4);
  // The shield takes the sparks. Only a hit on the scenery tears up the floor.
  burst(from, { count: 26, color: 0xffffff, colorEnd: DEEPSTONE_LIGHT, intensity: 3, speed: 7, up: 1, life: 0.35, size: 0.12, gravity: 0 });
  const view = COMBAT_VIEW ? beamView(from, end, blocked) : undefined;
  if (!blocked && !view) Math.random(); // initial crack orientation
  let t = 0, tick = 0, spark = 0;
  const cracked = end.clone();
  addEffect({
    update(dt: number) {
      t += dt;
      // (swung after that hero, no faster than its turn, the Guardian turned along it)
      if (p.active && foe?.alive) {
        const want = Math.atan2(p.pos.x - foe.pos.x, p.pos.z - foe.pos.z);
        const d = Math.atan2(Math.sin(want - facing), Math.cos(want - facing));
        facing += Math.sign(d) * Math.min(Math.abs(d), b.turn * dt);
        off += (Math.hypot(p.pos.x - foe.pos.x, p.pos.z - foe.pos.z) - off) * Math.min(1, dt * 2);
        foe.facing = facing;
      }
      aim();
      const crack = !blocked && cracked.distanceTo(end) > 1.4;
      if (crack) cracked.copy(end);
      const k = t / b.life;
      if (view) view.draw(t, k, len, crack);
      else if (crack) Math.random();
      spark -= dt;
      if (spark <= 0) {
        spark = 0.07;
        burst({ x: end.x, y: end.y + 0.1, z: end.z }, { count: 8, color: 0xd8fbff, colorEnd: DEEPSTONE_LIGHT, intensity: 3, speed: 5, up: 5, life: 0.5, size: 0.1, gravity: 9 });
        if (!blocked) {
          if (Math.random() < 0.5) debris(end, { count: 1, color: 0x3a3f46, speed: 3, size: 0.09, life: 0.7 });
          if (view) groundFlash(end, { color: DEEPSTONE_LIGHT, intensity: 1.1, radius: view.lands.crack * 0.6, life: 0.2 });
        }
      }
      if (Math.random() < 0.3) smokePuff({ x: end.x, y: end.y, z: end.z }, { count: 1, color: 0x9adfff, alpha: 0.25, size: 0.6, sizeEnd: 1.8, speed: 1.4, life: 0.8 });
      tick -= dt;
      const met = others();
      if (tick <= 0 && (hit || met.length)) {
        tick = b.every;
        if (hit) hurtPlayer(p, damage * b.hurt, 'arcane', source, { foe, attack: 'beam' });
        for (const o of met) hurtPlayer(o, damage * b.hurt, 'arcane', source, { foe, attack: 'beam' });
      }
      return k < 1;
    },
    dispose() { view?.dispose(blocked); },
  });
}

// The beam simulation owns steering, cover and hits. Drawing follows its
// endpoints, including the shortened beam when a shield catches it.
function beamView(from: Vec3, end: Vec3, blocked: boolean) {
  const b = W.beam;
  const lands = BEAM_LOOK.old ? { ring: 5, ringBright: 2.6, crack: 3.2, crackBright: 2.4, pillar: 1.3, pillarBright: 1.6 }
    : BEAM_LOOK.lands;
  burst({ x: end.x, y: end.y + 0.1, z: end.z }, { count: 30, color: 0xd8fbff, colorEnd: DEEPSTONE_LIGHT, intensity: 3, speed: 8, up: 7, life: 0.7, size: 0.13, gravity: 9 });
  // (its layers kept faint: looked down from over his shoulder they lie over each other the beam's whole length, and
  // brighter they blew him out white where it struck)
  const L = BEAM_LOOK, lit = L.old ? { core: 2.4, glow: 1.5, haze: 1, ribbon: 2, rings: 2.4, flare: 3, light: 18 } : L.bright;
  const core = additive(0xffffff, lit.core, 1), glow = additive(DEEPSTONE_LIGHT, lit.glow, 0.4);
  const haze = additive(DEEPSTONE_LIGHT, lit.haze, 0.08);
  const share = L.old ? { core: 0.32, glow: 1, haze: 1.45, ribbon: 0.55, rings: [0.85, 1.15] } : L;
  const width = L.old ? 1.3 : b.width;
  // (the core alone is named the beam: what the lab measures its length by)
  const coreMesh = new Mesh(beamShape(), core);
  coreMesh.name = 'deepstone beam';
  coreMesh.position.copy(from);
  coreMesh.lookAt(end);
  G.scene.add(coreMesh);
  const holder = new Node();
  holder.name = 'deepstone beam parts';
  holder.position.copy(from);
  holder.lookAt(end);
  const glowMesh = new Mesh(beamShape(), glow), hazeMesh = new Mesh(beamShape(), haze);
  // (the glow alone is named its width: what the lab holds to the width it hurts)
  glowMesh.name = 'deepstone beam width';
  const spin = new Node(), ribbon = additive(0xc8fbff, lit.ribbon, 0.7);
  // (its ribbons made at its whole reach and squeezed to its length each frame)
  const helices = [helix(b.reach, width * share.ribbon, 0), helix(b.reach, width * share.ribbon, Math.PI)];
  for (const g of helices) spin.add(new Mesh(g, ribbon));
  const ringMat = additive(0xe0fdff, lit.rings, 0.8);
  const rings = [0, 1, 2, 3].map(() => new Mesh(ringShape(), ringMat));
  const flareMat = additive(DEEPSTONE_LIGHT, lit.flare, 0.9), flare = new Mesh(ballShape(), flareMat);
  holder.add(glowMesh, hazeMesh, spin, flare, ...rings);
  G.scene.add(holder);
  for (const m of [hazeMesh, spin, flare, ...rings]) m.name = 'deepstone beam glow';
  // (where it lands: the floor cracked, a pillar of light, a light of its own)
  if (!blocked) {
    shockwave(end, { color: DEEPSTONE_LIGHT, intensity: lands.ringBright, from: 0.4, to: lands.ring, life: 0.55 });
    debris(end, { count: 8, color: 0x3a3f46, speed: 5, size: 0.12, life: 0.9 });
    crackDecal(end, { size: lands.crack, color: DEEPSTONE_LIGHT, intensity: lands.crackBright, life: 3 });
    lightPillar(end, { color: 0xd8fbff, intensity: lands.pillarBright, radius: lands.pillar, height: 5, life: 0.5 });
  }
  const light = flash({ color: DEEPSTONE_LIGHT, intensity: lit.light, distance: 13, life: b.life, pos: { x: end.x, y: end.y + 0.6, z: end.z } });
  return {
    lands,
    draw(t: number, k: number, len: number, crack: boolean) {
      coreMesh.position.copy(from);
      coreMesh.lookAt(end);
      holder.position.copy(from);
      holder.lookAt(end);
      light.light.position.set(end.x, end.y + 0.6, end.z);
      // (the floor cracked along the way it burns)
      if (crack) {
        crackDecal(end, { size: lands.crack * 0.7, color: DEEPSTONE_LIGHT, intensity: lands.crackBright * 0.8, life: 2.2 });
        // (the floor scorched where it burned: dark smoke left rising off the line)
        smokePuff({ x: end.x, y: end.y, z: end.z }, { count: 2, color: 0x23272d, alpha: 0.45, size: 0.7, sizeEnd: 2.2, speed: 0.8, life: 1.6 });
      }
      // (its fade over its last `BEAM_FADE` of its life: the core thins first, the glow after it)
      const gone = Math.max(0, (k - (1 - BEAM_FADE)) / BEAM_FADE);
      const swell = Math.min(1, t / 0.08) * (1 - gone);
      core.opacity = 1 - Math.min(1, gone * 1.6);
      // (its haze breathes slowly, under a beat a second: nothing large flashes)
      const breathe = 1 + 0.08 * Math.sin(t * Math.PI * 2 * 0.9);
      coreMesh.scale.set(width * share.core * swell, width * share.core * swell, len);
      glowMesh.scale.set(width * share.glow * swell, width * share.glow * swell, len);
      hazeMesh.scale.set(width * share.haze * swell * breathe, width * share.haze * swell * breathe, len);
      spin.rotation.z = t * 7;
      spin.scale.set(swell, swell, len / b.reach);
      flare.scale.setScalar((1.2 + 0.15 * Math.sin(t * 5)) * swell);
      rings.forEach((r, i) => {
        const along = ((t * 1.6 + i / rings.length) % 1);
        r.position.set(0, 0, along * len);
        r.scale.setScalar(width * (share.rings[0] + (share.rings[1] - share.rings[0]) * along) * swell);
      });
      ringMat.opacity = 0.6 * swell * (1 - 0.6 * Math.max(0, 1 - len / 6));
      ribbon.opacity = 0.7 * swell;
    },
    dispose(blocked: boolean) {
      // (what it leaves: the last of its light on the floor, smoke rising off it)
      if (!blocked) groundFlash(end, { color: DEEPSTONE_LIGHT, intensity: 1.2, radius: 2.2, life: 0.8 });
      smokePuff({ x: end.x, y: end.y, z: end.z }, { count: 4, color: 0x23272d, alpha: 0.4, size: 0.8, sizeEnd: 2.6, speed: 1, life: 2 });
      G.scene.remove(coreMesh, holder);
      for (const g of helices) g.dispose();
      for (const m of [core, glow, haze, ribbon, ringMat, flareMat]) m.dispose();
      light.life = 0;
    },
  };
}

/**
 * Its lantern's lights: `strikes` bolts struck down one after another, the first `warn` s on, each where the hero at
 * (px, pz) running at (vx, vz) m/s will be as it lands (`lead` of his way, at most `most` m ahead): runes on the floor
 * `mark` s before, then a pillar of light falling, the floor cracked and bursting; this game's hero hurt within
 * `radius` m of one as it lands.
 */
export function lightsAt(id: number, px: number, pz: number, vx: number, vz: number, warn: number, damage: number): void {
  const foe = foeById(id), L = W.lights;
  const ahead = (s: number): { x: number; z: number } => {
    const k = Math.min(1, L.most / Math.max(1e-3, Math.hypot(vx, vz) * s * L.lead));
    return { x: px + vx * s * L.lead * k, z: pz + vz * s * L.lead * k };
  };
  const spots = Array.from({ length: L.strikes }, (_, i) => {
    const at = warn + i * L.gap;
    return { ...ahead(at), at, marked: false, struck: false };
  });
  const hush = deepstoneSounds.charge(warn);
  let t = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      for (const s of spots) {
        if (!s.marked && t >= s.at - L.mark) {
          s.marked = true;
          glyphMarker(s, { radius: L.radius, color: DEEPSTONE_LIGHT, intensity: 1.4, life: L.mark });
          glyphMarker(s, { radius: L.radius * 0.55, color: DEEPSTONE_GOLD, intensity: 1.1, life: L.mark });
        }
        if (s.struck || t < s.at) continue;
        s.struck = true;
        const at = new Vec3(s.x, 0, s.z);
        lightPillar(at, { color: 0xd8fbff, intensity: 2.2, radius: 0.9, height: 14, life: 0.45 });
        groundFlash(at, { color: DEEPSTONE_LIGHT, intensity: 1.8, radius: L.radius * 1.1, life: 0.35 });
        crackDecal(at, { size: L.radius * 1.5, color: DEEPSTONE_LIGHT, intensity: 2.2, life: 2.5 });
        burst({ x: s.x, y: 0.2, z: s.z }, { count: 22, color: 0xd8fbff, colorEnd: DEEPSTONE_LIGHT, intensity: 3, speed: 6, up: 6, life: 0.6, size: 0.1, gravity: 9 });
        debris(at, { count: 6, color: 0x3a3f46, speed: 4, size: 0.12, life: 0.9 });
        smokePuff({ x: s.x, y: 0.1, z: s.z }, { count: 3, color: 0x9adfff, alpha: 0.25, size: 0.8, sizeEnd: 2.2, speed: 1.6, life: 0.9 });
        flash({ color: DEEPSTONE_LIGHT, intensity: 14, distance: 9, life: 0.35, pos: { x: s.x, y: 1.2, z: s.z } });
        sfx.starfallImpact();
        addShake(0.25);
        for (const p of heroesJudgedHere()) {
          if (p.active && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < L.radius + p.radius) {
            hurtPlayer(p, damage * L.hurt, 'arcane', at, { foe, attack: 'lights' });
          }
        }
      }
      if (t >= warn) hush?.();
      return spots.some((s) => !s.struck);
    },
    dispose() { hush?.(); },
  });
}

/** Its stamp's runes ringing its feet at (x, z) over its `warn` s, grit rising off the floor round it. */
export function quakeWarnAt(_id: number, x: number, z: number, warn: number): void {
  if (import.meta.env?.FIGHT_SERVER) return;
  glyphMarker({ x, z }, { radius: 4.6, color: DEEPSTONE_GOLD, intensity: 1.6, life: warn });
  glyphMarker({ x, z }, { radius: 2.6, color: DEEPSTONE_LIGHT, intensity: 1.2, life: warn });
  let t = 0, owed = 0;
  addEffect({
    update(dt: number) {
      t += dt;
      owed += dt * 24 * Math.min(1, t / warn + 0.3);
      for (; owed >= 1; owed--) {
        const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3;
        particles.glow.spawn({
          x: x + Math.cos(a) * r, y: 0.05, z: z + Math.sin(a) * r, vx: 0, vy: 0.8 + Math.random() * 0.8, vz: 0,
          life: 0.8, size: 0.07, sizeEnd: 0.02, color: col(DEEPSTONE_GOLD, 2), colorEnd: col(DEEPSTONE_GOLD, 0.4), gravity: 0.5, drag: 0.4,
        });
      }
      return t < warn;
    },
    dispose() {},
  });
}

/**
 * Its stamp at (x, z): the floor cracking round its foot, a pillar of gold, then a ring of runes rolling out over the
 * floor throwing up stone as it goes; this game's hero struck as it reaches him unless he's in the air or dashing;
 * `twice`, a second ring after `again` s.
 */
export function quakeAt(id: number, x: number, z: number, damage: number, twice: number): void {
  const foe = foeById(id), q = W.quake;
  sfx.slam();
  addShake(0.65);
  flash({ color: DEEPSTONE_GOLD, intensity: 20, distance: 15, life: 0.8, pos: { x, y: 1, z } });
  shockwave({ x, z }, { color: DEEPSTONE_GOLD, intensity: 2.4, from: 0.5, to: 4.5, life: 0.5 });
  lightPillar({ x, z }, { color: DEEPSTONE_GOLD, intensity: 2.2, radius: 1.6, height: 7, life: 0.55 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.random();
    crackDecal({ x: x + Math.cos(a) * 1.8, z: z + Math.sin(a) * 1.8 }, { size: 3.4, color: DEEPSTONE_GOLD, intensity: 2, life: 3 });
  }
  smokePuff({ x, y: 0, z }, { count: 10, color: 0x3a3a44, alpha: 0.35, size: 1.2, sizeEnd: 3.5, speed: 3, life: 1.2 });
  const ring = (delay: number): void => {
    const judged = new Set<Player>();
    let thrown = 1.5;
    soundRing({ x, z }, {
      color: DEEPSTONE_GOLD, intensity: 1.3, speed: q.speed, from: 1.5, reach: q.reach, delay,
      onStep: (r0, r1) => {
        // (stone thrown up along the ring's front as it rolls, a ring of it every 1.2 m)
        for (; thrown < r1; thrown += 1.2) {
          const n = Math.round(thrown * 1.1);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const at = { x: x + Math.cos(a) * thrown, y: 0.05, z: z + Math.sin(a) * thrown };
            debris(at, { count: 1, color: 0x3a3f46, speed: 1.5, size: 0.12, life: 0.8 });
            if (i % 3 === 0) smokePuff(at, { count: 1, color: STONE_DUST, alpha: 0.25, size: 0.5, sizeEnd: 1.3, speed: 0.6, life: 0.7 });
          }
        }
        for (const p of heroesJudgedHere()) {
          if (judged.has(p) || !p.active) continue;
          const d = Math.hypot(p.pos.x - x, p.pos.z - z);
          if (d + p.radius < r0 || d - p.radius > r1) continue;
          judged.add(p);
          if (p.airborne || p.dash) continue;
          hurtPlayer(p, damage * q.hurt, 'arcane', new Vec3(x, 0, z), { foe, attack: 'quake' });
        }
      },
    });
  };
  ring(0);
  if (twice) ring(q.again);
}

// (every game, as its phases come: a chest plate cracking off, its lantern flaring)
bossHooks('deepstone', {
  cue(e, phase) {
    const at = lanternOf(e, e.pos.x, e.pos.z, e.facing);
    sfx.crumble();
    sfx.shatter();
    addShake(0.5);
    flash({ color: DEEPSTONE_LIGHT, intensity: 24, distance: 12, life: 1.2, pos: at });
    smokePuff(at, { count: 10, color: 0x2a3039, alpha: 0.5, size: 0.4, sizeEnd: 1.6, speed: 3.5, life: 1.1 });
    debris(at, { count: 10, color: 0x4a5058, speed: 5, size: 0.14, life: 1.2 });
    crystalBurst({ x: at.x, z: at.z }, { count: 6, radius: 1.4, color: DEEPSTONE_LIGHT, life: 0.8, scale: 0.8 });
    if (phase >= 2) shockwave({ x: e.pos.x, z: e.pos.z }, { color: DEEPSTONE_LIGHT, intensity: 2, from: 1, to: 6, life: 0.7 });
  },
});

// --- a Versus player's moves (entities/foeMoves.ts) --------------------------------------------------------------

/** A great attack's cooldown as its AI keeps it: its warning and the phase's rest. */
const greatEvery = (e: Enemy, name: string): number => telegraphTime(e, name) + W.rest[Math.min(2, e.bossPhase)];
/** A close blow's: its warning and a share of the phase's rest. */
const closeEvery = (e: Enemy, name: string): number => telegraphTime(e, name) + W.rest[Math.min(2, e.bossPhase)] * W.closeRest;
/** Nothing while it kneels asleep: the trial wakes it. */
const awake = (e: Enemy): boolean => e.brain.dormant !== 1;

/** The Guardian's moves for a Versus player who plays it: every attack it has, aimed where he aims. */
export const GUARDIAN_MOVES: FoeMove[] = [
  { name: 'Swipe', about: 'Sweep your gauntlet through a wide arc before you.', every: (e) => closeEvery(e, 'swipe'), can: awake,
    go: (e) => { swipe(e); return true; } },
  { name: 'Smite', about: 'Lock your fists over your helm and smite the floor before you, throwing heroes back.',
    every: (e) => closeEvery(e, 'smite') * W.smite.every, can: awake, go: (e) => { smite(e); return true; } },
  { name: 'Beam', about: 'Gather light in your lantern and burn a beam at where you aim, 44 metres long.',
    every: (e) => greatEvery(e, 'beam'), can: awake,
    go(e, aim) {
      fx('beamAim', e.id, telegraphTime(e, 'beam') * telegraphShare(e, 'beam')!);
      e.brain.aimX = aim.x;
      e.brain.aimZ = aim.z;
      telegraphed(e, 'beam', () => {
        fx('beam', e.id, e.pos.x, e.pos.z, e.brain.aimX, e.brain.aimZ, e.damage);
        e.brain.burning = G.time + W.beam.life;
        openWeak(e, e.bossPhase >= 2 ? W.opens.after : W.opens.beam);
      });
      return true;
    } },
  { name: 'Shards', about: 'Slam the floor: a fan of crystals erupts along the ground before you.',
    every: (e) => greatEvery(e, 'shards'), can: awake, go: (e) => { shards(e, e.facing); return true; } },
  { name: 'Lights', about: 'Strike bolts of light down where you aim, led ahead of a hero who runs.',
    every: (e) => greatEvery(e, 'lights'), can: awake,
    go(e, aim) {
      const v = aim.hero?.vel;
      fx('deepstoneLights', e.id, aim.x, aim.z, v?.x ?? 0, v?.z ?? 0,
        telegraphTime(e, 'lights') * telegraphShare(e, 'lights')!, e.damage);
      telegraphed(e, 'lights', () => {});
      return true;
    } },
  { name: 'Quake', about: 'Stamp out a ring of runes that throws up the floor as it rolls. From its second phase.',
    every: (e) => greatEvery(e, 'quake'), can: (e) => awake(e) && e.bossPhase >= 1, go: (e) => { quake(e); return true; } },
];

/** A Sentinel's moves: its brute's slam, its slash and its hurled stone at where he aims. */
export const SENTINEL_MOVES: FoeMove[] = [
  { ...CORE_MOVES.slam, can: awake },
  { name: 'Slash', about: 'Sweep your gauntlet through an arc burnt onto the floor before you.',
    every: (e) => SENTINEL.slash.warn + SENTINEL.slash.recover + e.def.cooldown * 0.5, can: awake,
    go: (e) => { slash(e); return true; } },
  { name: 'Hurl', about: 'Tear a stone from the floor and hurl it at where you aim; it bursts where it lands.',
    every: () => SENTINEL.hurl.every, can: awake,
    go(e, aim) {
      const H = SENTINEL.hurl, whole = H.windup + H.recover;
      const dx = aim.x - e.pos.x, dz = aim.z - e.pos.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, H.reach);
      const tx = e.pos.x + (dx / d) * r, tz = e.pos.z + (dz / d) * r;
      e.startAction('hurl', whole, [[H.windup / whole, () => {
        const held = e.model.root.userData.stone as Node | undefined;
        const from = held ? held.getWorldPosition(_from) : releaseFrom(e, _from);
        const flight = H.flight[0] + H.flight[1] * Math.hypot(tx - from.x, tz - from.z);
        fx('sentinelHurl', e.id, from.x, from.y, from.z, tx, tz, flight, e.damage);
      }]]);
      return true;
    } },
];
