// Hollow Star: the mage hurls a collapsing star at a spot, where it tears open a black hole for a few seconds. It
// drags in every foe in its reach, swallows whole the nearest until its weight is full (each falls in stretched long
// and thin, feet first: entities/swallow.ts) and tears at the rest; bosses are never moved or taken, only harmed the
// more. Then it collapses, and what it swallowed is gone with it. Its look is `HoleLook` (fx/hollowStar.ts).
// Held, the reach it pulls from is shown on the floor where it would open (red while letting go would cast nothing).
import { Color, Geometry, Mesh, UnlitMaterial, Vec3 } from '../../engine/api/index.ts';
import { additive } from '../../core/materials';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { simulates } from '../../net/role';
import { fx } from '../../entities/enemyAI';
import '../../entities/swallow';
import { addField, blastCorpses } from '../../entities/corpse';
import { GRAVITY, type Field } from '../../entities/ragdoll';
import { addEffect } from '../../fx/effects';
import { HoleLook, StarFlight, warmHole } from '../../fx/hollowStar';
import { flash, release } from '../../fx/lights';
import { hollowStarSounds as sounds } from '../../core/sounds/hollowStar';
import { groundHeight } from '../../world/ground';
import { queryFoeRadius } from '../../world/foeGrid';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { floorPatch, lay } from '../../fx/floorPatch';
import { Readiness } from './readiness';
import { yardAimBlocked, yardBinds, yardHarmAt } from '../../game/yardBounds';
import { yardClamp } from '../../data/village';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';

type Def = Needs<'damage' | 'radius' | 'duration' | 'pull' | 'swallow'>;

const COLOR = 0xb48cff;
/** the star's flight to the spot (s), the hole's opening and collapse (s), and its core's height over the floor (m) */
const FLIGHT = 0.35, OPEN = 0.45, COLLAPSE = 0.5, CORE_Y = 1.7;
/** its damage's ticks (s) */
const TICK = 0.25;
/** the swallowing: from this far in (a share of its reach), one foe at a time this often (s), from this long after it
 *  opens, and none after this long before its end (s: a fall in takes up to 1.6 s, done before it collapses) */
const CATCH = 0.62, CATCH_EVERY = 0.12, CATCH_FROM = 0.35, CATCH_UNTIL = 1.5;
/** its light: its peak (eased in and out, never a flicker), and its collapse's one flash */
const LIGHT = 10, BANG = 26;
/** the fallen round it: drawn in towards this ring (m) no faster than `IN` (m/s), this fast round (m/s), held this
 *  hard (/s), and floated up at most `RISE` (m/s) */
const RING = 1.4, IN = 3.5, WHIRL = 4, GRIP = 3, RISE = 0.7;

const _foes: Enemy[] = [];

/** a foe it may take: none of a boss, a guard, a dummy, a partner's or a duel's stand-in, or one still rising */
const takeable = (e: Enemy): boolean =>
  e.alive && !e.boss && !e.guard && !e.standIn && !e.ally && !e.def.dummy && !e.meter && e.spawning <= 0 && !e.buried && !e.swallowed;

/** what `e` weighs against its weight (`SkillDef.swallow`) */
const weightOf = (e: Enemy, def: Def): number => e.hero ? def.swallow.elite : (e.def.heft ?? 1) > 1 ? def.swallow.large : 1;

/** The fallen drawn round the core as it holds, by `strength` (its open share). Each joint of a body is driven nearly
 *  alike (the inward pull capped, no height to reach), so a body drifts in and up keeping its shape: each joint lifted
 *  to the core's height and pulled in by its own distance, a ragdoll lay long and flat in the air metres from the hole
 *  (from Kenneth: "mobs stretching while still far from it look flat and odd"). */
function drawIn(cx: number, cy: number, cz: number, reach: number, strength: () => number): Field {
  return {
    accel(p, v, out) {
      const k = strength(), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (k <= 0.01 || d > reach) return false;
      const ox = d > 1e-3 ? dx / d : 1, oz = d > 1e-3 ? dz / d : 0;
      const inward = Math.min(IN, Math.max(-IN, (d - RING) * 1.5)), round = WHIRL * Math.min(1, d / RING);
      const wantX = oz * round - ox * inward, wantZ = -ox * round - oz * inward;
      out.x += (wantX - v.x) * GRIP * k;
      out.z += (wantZ - v.z) * GRIP * k;
      // (floated up no higher than the core's foot, a whole body alike)
      const rise = p.y < cy - 0.6 ? RISE * (1 - d / reach) : 0;
      out.y += (GRAVITY * 0.95 + (rise - v.y) * GRIP) * k;
      return true;
    },
  };
}

/** The hole open at `at`: its pull, its ticks, its catches, its look, its sound and its end. */
function openHole(player: Player, def: Def, at: Vec3): void {
  const ground = groundHeight(at.x, at.z), cy = ground + CORE_Y;
  const look = new HoleLook(at.x, ground, at.z, def.radius);
  const light = flash({ color: COLOR, intensity: 0, distance: 12, life: 1, hold: def.duration + COLLAPSE, pos: { x: at.x, y: cy + 0.5, z: at.z } });
  const spin = Math.random() < 0.5 ? 1 : -1;
  sounds.open();
  const hush = sounds.hold(def.duration);
  let t = 0, tick = 0, catchIn = 0, room = def.swallow.most, strength = 0, collapsed = false;
  const calm = addField(drawIn(at.x, cy, at.z, def.radius, () => strength));
  addEffect({
    update(dt) {
      t += dt;
      const open = Math.min(1, t / OPEN), left = def.duration - t;
      strength = left > 0 ? open : 0;
      look.update(dt, t, def.duration, COLLAPSE);
      light.peak = LIGHT * open * Math.max(0, Math.min(1, (left + COLLAPSE) / COLLAPSE));
      if (left > 0) {
        pull(def, at, dt, open);
        tick += dt;
        if (tick >= TICK) { tick -= TICK; strike(player, def, at); }
        // (what it takes is decided where the fight is: told to every game, slain there)
        catchIn -= dt;
        if (simulates() && t > CATCH_FROM && left > CATCH_UNTIL && room > 0 && catchIn <= 0) {
          const e = nextCatch(def, at, room);
          if (e) {
            room -= weightOf(e, def);
            catchIn = CATCH_EVERY;
            fx('swallow', e.id, at.x, cy, at.z, spin);
            e.takeDamage(e.life + 1, { by: player, type: 'arcane', from: at });
          }
        }
      } else if (!collapsed) {
        collapsed = true;
        hush?.();
        calm();
        sounds.collapse();
        look.collapse();
        flash({ color: COLOR, intensity: BANG, distance: 14, life: 0.45, pos: { x: at.x, y: cy, z: at.z } });
        // (the bodies it held thrown out as it goes)
        blastCorpses(at, def.radius, 7, { lift: 0.8 });
      }
      return t < def.duration + COLLAPSE;
    },
    dispose() {
      hush?.();
      if (!collapsed) calm();
      look.dispose();
      release(light);
    },
  });
}

/** The foes in its reach drawn in and round (all but bosses), harder nearer the core. */
function pull(def: Def, at: Vec3, dt: number, open: number): void {
  queryFoeRadius(at.x, at.z, def.radius, _foes);
  for (let i = 0; i < _foes.length; i++) {
    const e = _foes[i];
    if (!e.alive || e.boss || e.guard || e.swallowed) continue;
    if (yardBinds() && !yardHarmAt(e.pos.x, e.pos.z)) continue;
    const dx = at.x - e.pos.x, dz = at.z - e.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.4 || d > def.radius) continue;
    const k = def.pull * dt * 4 * open * (1 - (e.def.knockbackResist || 0)) * (0.5 + 0.5 * (1 - d / def.radius));
    e.knock.x += (dx / d + (dz / d) * 0.6) * k;
    e.knock.z += (dz / d - (dx / d) * 0.6) * k;
  }
  _foes.length = 0;
}

/** A tick of its harm on every foe in its reach it hasn't taken (a boss the more), and the props. */
function strike(player: Player, def: Def, at: Vec3): void {
  queryFoeRadius(at.x, at.z, def.radius, _foes);
  hurtPropsIn(player, at.x, at.z, def.radius * 0.5, PROP_DAMAGE.zone * TICK);
  for (let i = 0; i < _foes.length; i++) {
    const e = _foes[i];
    if (!e.alive || e.swallowed) continue;
    if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > def.radius + e.radius) continue;
    const boss = e.boss || e.guard ? def.swallow.boss : 1;
    hitEnemy(e, def.damage * TICK * boss, { by: player, skill: def, tags: def.tags, type: 'arcane', silent: true, from: at,
      blow: { dir: new Vec3(at.x - e.pos.x, 0.3, at.z - e.pos.z), lift: 0.4 } });
  }
  _foes.length = 0;
}

/** The nearest foe within its catch it has room for, if any. */
function nextCatch(def: Def, at: Vec3, room: number): Enemy | null {
  queryFoeRadius(at.x, at.z, def.radius * CATCH, _foes);
  let best: Enemy | null = null, bestD = Infinity;
  for (let i = 0; i < _foes.length; i++) {
    const e = _foes[i];
    if (!takeable(e) || weightOf(e, def) > room) continue;
    if (yardBinds() && !yardHarmAt(e.pos.x, e.pos.z)) continue;
    const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z);
    if (d < bestD) { bestD = d; best = e; }
  }
  _foes.length = 0;
  return best;
}

/** The point `p` kept inside the arena (and the yard's fence), in `out`. */
function inArena(p: { x: number; z: number }, out: Vec3): Vec3 {
  const R = G.arena.radius - 1.5, len = Math.hypot(p.x, p.z);
  out.set(p.x, 0, p.z);
  if (len > R) out.multiplyScalar(R / len);
  if (yardBinds()) { const [cx, cz] = yardClamp(out.x, out.z, 0); out.x = cx; out.z = cz; }
  return out;
}

/** the preview: a ring round its reach, a faint disc in it, and a ring round where it swallows; and how high over
 *  the floor its cooldown counts down (m) */
const ringGeo = () => floorPatch(0.97, 1, 1, 96);
const discGeo = () => floorPatch(0, 1, 1, 96);
const COUNT_Y = 1.1;
interface Preview { meshes: [Mesh, Geometry, number][]; glows: [UnlitMaterial, number][]; ready: Readiness }
let preview: Preview | null = null;
const _colour = new Color(COLOR), _at = new Vec3();

function previewFor(): Preview {
  if (preview) return preview;
  const reachG = ringGeo(), discG = discGeo(), catchG = ringGeo();
  const reachM = additive(COLOR, 1.5, 0.8), discM = additive(COLOR, 1, 0.1), catchM = additive(COLOR, 1.1, 0.5);
  const meshes: [Mesh, Geometry, number][] = [[new Mesh(reachG, reachM), reachG, 1], [new Mesh(discG, discM), discG, 1], [new Mesh(catchG, catchM), catchG, CATCH]];
  for (const [m] of meshes) { m.frustumCulled = false; m.name = 'hollowStar-preview'; G.scene.add(m); }
  preview = { meshes, glows: [[reachM, 1.5], [discM, 1], [catchM, 1.1]], ready: new Readiness('hollowStar') };
  return preview;
}

function showArea(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) {
    if (!preview) return;
    for (const [m] of preview.meshes) m.visible = false;
    preview.ready.hide(dt);
    return;
  }
  const p = previewFor(), at = inArena(target, _at);
  p.ready.show(player, def, { x: at.x, y: groundHeight(at.x, at.z) + COUNT_Y, z: at.z }, dt, yardAimBlocked(target.x, target.z));
  for (const [glow, bright] of p.glows) p.ready.tint(glow.color, _colour, bright);
  for (const [mesh, g, share] of p.meshes) {
    const r = def.radius * share;
    mesh.visible = true;
    mesh.position.set(at.x, 0, at.z);
    mesh.scale.set(r, 1, r);
    lay(g, at.x, at.z, 0.05, r);
  }
}

const skill: InstantSkill = {
  anim: 'summon',
  hits(rawDef) {
    const def = rawDef as Def;
    return [{ per: 'tick', base: def.damage * TICK, rate: 1 / TICK, type: 'arcane',
      note: `for ${def.duration} s on what it doesn't swallow, bosses ×${def.swallow.boss}; swallows up to ${def.swallow.most} weight whole` }];
  },
  warm: () => [...warmHole(), new Mesh(ringGeo(), additive(COLOR, 1.5, 0.8))],
  aim: (player, def, target, dt) => showArea(player, def as Def, target, dt),
  // (the yard's fence holds it: aimed outside it, nothing casts, red as any invalid aim)
  canCast: (_player, _def, target) => !yardAimBlocked(target.x, target.z),
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const at = inArena(target, new Vec3());
    at.y = groundHeight(at.x, at.z);
    sounds.hurl(FLIGHT);
    new StarFlight(player.castPoint.clone(), new Vec3(at.x, at.y + CORE_Y, at.z), FLIGHT, () => openHole(player, def, at));
  },
};

export default skill;
