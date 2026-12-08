// Reaver's Return: the warrior hurls the weapon in his main hand spinning flat in a wide curve. It cuts every foe on
// its way out, curls round at the far end and cuts every foe again on its way back, coming home to his hand wherever
// he has gone meanwhile, and he catches it. Until he does his hand is empty: the skills swung with it wait
// (`SkillDef.blade`, `Player.bladeOut`). What flies is his own weapon's copy (`Model.throwHeld`: its geometry and
// materials, nothing new compiled), with a faint blur round its spin.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { evades } from '../../entities/evade';
import { blastCorpses } from '../../entities/corpse';
import { particles, col } from '../../fx/particles';
import { addEffect } from '../../fx/effects';
import { flash, release } from '../../fx/lights';
import { sfx } from '../../core/audio';
import { reaversReturnSounds as sounds } from '../../core/sounds/reaversReturn';
import { groundHeight } from '../../world/ground';
import { hurtPropsIn, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { yardBinds } from '../../game/yardBounds';
import { yardClamp } from '../../data/village';
import { seenFromArms } from '../../core/renderer';
import { slashMesh } from './slash';
import { heftOf, sparks } from './cleave';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';

type Def = Needs<'damage' | 'range' | 'width' | 'duration'>;

/** The flight's shape: how wide the loop swings out to the side (a share of its reach), which side it goes out on
 *  (+1 his left: a right hand's flat throw leaves sweeping across him), the height it flies at over the floor (m: a
 *  man's chest, a husk's and a brute's), and from what share of it it starts homing on his hand */
export const FLIGHT = { wide: 0.32, side: 1, high: 1.15, homeFrom: 0.4 };
/** how fast it turns (turns a second), and the tilt of its spin's plane (rad) */
const SPIN = 4.5, BANK = 0.22;
/** the hand reaches out for it over its last this many s, and is drawn back in over this many after the catch */
const REACH = 0.35, DRAWN_IN = 0.25;
/** where along the weapon it spins about (a share of its length from the grip: its balance, near the guard's end) */
const BALANCE = 0.42;
/** its light (pooled), and the steel's colour of its blur and sparks */
const LIGHT = 4, STEEL = 0xffe2b8;
/** a foe struck going out is struck again coming back no sooner than this many s after: a small foe at the loop's
 *  far end was struck both ways within a frame or two, one blow in a player's eyes, so it takes one; a boss there is
 *  wide enough to be in its way again by then (`lab reaversreturn`: at 0.35 s the Colossus took one) */
export const BACK_AFTER = 0.25;

const _dir = new Vec3(), _at = new Vec3(), _was = new Vec3();

/** Where the flight is at `u` (0..1) of its time, from `from` along `dir` (on the ground), before it homes. */
export function pathAt(u: number, from: Vec3, dir: Vec3, reach: number, out: Vec3): Vec3 {
  const ahead = reach * Math.sin(Math.PI * u);
  const aside = reach * FLIGHT.wide * FLIGHT.side * Math.sin(2 * Math.PI * u);
  // (his left: the way turned a quarter round, +z ahead and +x left as a body faces)
  out.set(from.x + dir.x * ahead + dir.z * aside, 0, from.z + dir.z * ahead - dir.x * aside);
  // (from the hand's height up to a man's chest at its far end and back down to it, so the homing brings it home to
  // the hand and not a metre over it)
  const fly = groundHeight(out.x, out.z) + FLIGHT.high;
  out.y = from.y + (fly - from.y) * Math.sin(Math.PI * Math.min(1, 2 * Math.min(u, 1 - u)) / 2);
  return out;
}

/** The point `p` kept inside the arena (and the yard's fence) on the ground, in place; whether it was already. */
function keepIn(p: Vec3): boolean {
  const R = G.arena.radius - 0.6, len = Math.hypot(p.x, p.z);
  let inside = true;
  if (len > R) { p.x *= R / len; p.z *= R / len; inside = false; }
  if (yardBinds()) {
    const [x, z] = yardClamp(p.x, p.z, 0.2);
    if (Math.abs(x - p.x) + Math.abs(z - p.z) > 1e-4) inside = false;
    p.x = x; p.z = z;
  }
  return inside;
}

/** How far out the loop can reach from `from` along `dir` with all of it inside the arena and the yard: the
 *  skill's range, shortened by tenths till it fits (thrown at the wall from beside it, it turns short of it rather
 *  than scraping along it). */
export function fitReach(from: Vec3, dir: Vec3, range: number): number {
  const at = new Vec3();
  for (let reach = range; reach > range * 0.15; reach -= range * 0.1) {
    let fits = true;
    for (let i = 1; i <= 24 && fits; i++) fits = keepIn(pathAt(i / 24, from, dir, reach, at));
    if (fits) return reach;
  }
  return range * 0.15;
}

/** Where the weapon comes home to: his right hand (through the eyes, where the arms' own camera draws it). */
export function handOf(player: Player, out: Vec3): Vec3 {
  const hand = player.model.joints?.handR;
  if (!hand) return out.copy(player.castPoint);
  hand.getWorldPosition(out);
  return player.eyes ? seenFromArms(out, out) : out;
}

/** Distance from (x, z) to the segment a → b, on the ground. */
function toSegment(x: number, z: number, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2)) : 0;
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

/** The node that flies: the weapon's copy laid flat about its balance, under a spinner and a blur round it. */
function flyingNode(weapon: Node, len: number): { holder: Node; spinner: Node; blur: ReturnType<typeof slashMesh> } {
  const holder = new Node(), spinner = new Node(), lay = new Node();
  holder.name = 'reaversReturn';
  holder.rotation.z = BANK;
  // (its +y, along the blade, laid out level; the copy's grip at the spin's edge, its balance in its middle)
  lay.rotation.x = Math.PI / 2;
  weapon.position.set(0, -len * BALANCE, 0);
  lay.add(weapon); spinner.add(lay); holder.add(spinner);
  const blur = slashMesh(Math.PI * 2, 0.62, STEEL, true);
  blur.mesh.scale.setScalar(len * (1 - BALANCE) + 0.05);
  blur.mat.uniforms.uFade.value = 0;
  spinner.add(blur.mesh);
  return { holder, spinner, blur };
}

/** One weapon's flight out and home, its cuts both ways, and its catch. */
function fly(player: Player, def: Def, weapon: Node, len: number, from: Vec3, dir: Vec3): void {
  const throwN = player.bladeThrow;
  const reach = fitReach(from, dir, def.range);
  const { holder, spinner, blur } = flyingNode(weapon, len);
  holder.position.copy(from);
  G.scene.add(holder);
  const pos = from.clone(), last = from.clone(), home = new Vec3(), path = new Vec3();
  const light = flash({ color: STEEL, intensity: LIGHT, distance: 6, life: 1, hold: 99, follow: () => pos });
  const whirl = sounds.whirl(def.duration, SPIN * 2);
  const out = new Map<Enemy, number>(), back = new Map<Enemy, number>(), struck = new Set<Prop>(), swept = new Set<object>();
  let t = 0, caughtAt = -1;

  addEffect({
    update(dt) {
      t += dt;
      // (a reset caught it already, or he is gone: ended where it is)
      if (player.bladeThrow !== throwN || !player.bladeOut && caughtAt < 0) return false;
      if (caughtAt >= 0) {
        player.bladeReach = Math.max(0, 1 - (t - caughtAt) / DRAWN_IN);
        return t - caughtAt < DRAWN_IN;
      }
      if (!player.alive || !player.obj.visible) { player.catchBlade(); return false; }
      const u = Math.min(1, t / def.duration);
      // (home is his hand as it is now: through the eyes, where his hand is drawn in the view)
      handOf(player, home);
      pathAt(u, from, dir, reach, path);
      const homing = u <= FLIGHT.homeFrom ? 0 : smooth((u - FLIGHT.homeFrom) / (1 - FLIGHT.homeFrom));
      last.copy(pos);
      pos.copy(path).addScaledVector(_at.subVectors(home, from), homing);
      if (homing < 0.9) keepIn(pos);
      holder.position.copy(pos);
      spinner.rotation.y = (spinner.rotation.y + SPIN * Math.PI * 2 * dt) % (Math.PI * 2);
      blur.mat.uniforms.uFade.value = 0.45 * Math.min(1, t / 0.12);
      holder.updateMatrixWorld(true);
      whirl?.near(Math.max(0, 1 - Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) / def.range));
      player.bladeReach = Math.max(0, Math.min(1, 1 - (def.duration - t) / REACH));
      trail(pos, last);
      cut(player, def, last, pos, t, u < 0.5 ? out : back, u < 0.5 ? null : out, struck, swept);
      if (u >= 1) {
        caughtAt = t;
        whirl?.stop();
        sounds.caught();
        player.catchBlade();
        player.bladeReach = 1;
        G.scene.remove(holder);
      }
      return true;
    },
    dispose() {
      whirl?.stop();
      if (holder.parent) G.scene.remove(holder);
      blur.dispose();
      release(light);
      if (player.bladeThrow === throwN) { if (caughtAt < 0) player.catchBlade(); player.bladeReach = 0; }
    },
  });
}

/** smoothstep's ease on 0..1 */
const smooth = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };

/** A few pale motes shed off its spin as it flies. */
function trail(pos: Vec3, last: Vec3): void {
  const vx = (pos.x - last.x) * 4, vz = (pos.z - last.z) * 4;
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.35 + Math.random() * 0.3;
    particles.glow.spawn({
      x: pos.x + Math.cos(a) * r, y: pos.y + (Math.random() - 0.5) * 0.15, z: pos.z + Math.sin(a) * r,
      vx: -vx * 0.2, vy: 0.2, vz: -vz * 0.2, life: 0.25 + Math.random() * 0.2, size: 0.08, sizeEnd: 0,
      color: col(STEEL, 1.2), colorEnd: col(0x806040, 0.2), gravity: 0, drag: 3,
    });
  }
}

/** The foes (and props, and bodies) the blade's way from `a` to `b` this frame passes, each once a way (`done`:
 *  each foe struck and when), coming back none within `BACK_AFTER` of its cut going out (`outward`). */
function cut(player: Player, def: Def, a: Vec3, b: Vec3, t: number, done: Map<Enemy, number>,
  outward: Map<Enemy, number> | null, struck: Set<Prop>, swept: Set<object>): void {
  _dir.set(b.x - a.x, 0, b.z - a.z);
  const step = _dir.length();
  if (step < 1e-5) return;
  _dir.multiplyScalar(1 / step);
  hurtPropsIn(player, b.x, b.z, def.width, PROP_DAMAGE.swing, struck);
  blastCorpses({ x: b.x, z: b.z }, def.width, 4, { dir: _dir, lift: 0.3, once: swept });
  for (const e of G.enemies) {
    if (!e.alive || done.has(e) || e.spawning > 0) continue;
    const wentOut = outward?.get(e);
    if (wentOut !== undefined && t - wentOut < BACK_AFTER) continue;
    if (toSegment(e.pos.x, e.pos.z, a, b) > def.width + e.radius) continue;
    // (it flies at a man's chest: over a foe sunk into the ground, under none)
    if (e.worldY + e.height < b.y - 0.9) continue;
    done.set(e, t);
    if (evades(e, player, { kind: 'wave', x: a.x, z: a.z, way: _dir, half: def.width })) continue;
    _was.set(e.pos.x, b.y, e.pos.z);
    hitEnemy(e, def.damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock: 1.2, from: a,
      flight: _dir.clone(), blow: { dir: _dir.clone(), lift: 0.3 } });
    if (e.corpse) swept.add(e.corpse);
    sparks(_was.x, _was.y, _was.z, STEEL, 9);
    sfx.cleaveBite(heftOf(player));
  }
}

const skill: InstantSkill = {
  anim: 'hurl',
  hits: (rawDef) => [{ per: 'foe', base: (rawDef as Def).damage, type: 'physical',
    note: 'each foe struck going out and again coming back' }],
  warm: () => [slashMesh(Math.PI * 2, 0.62, STEEL, true).mesh],
  // (no weapon in his hand to throw, or it is already in the air: nothing cast)
  canCast: (player) => !player.bladeOut && !!player.model.throwHeld && !!player.gear.weapon,
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    _dir.set(target.x - player.pos.x, 0, target.z - player.pos.z);
    if (_dir.lengthSq() < 0.01) _dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    const dir = _dir.normalize().clone();
    const len = player.model.tip?.position.y || 1;
    const from = handOf(player, new Vec3());
    const weapon = player.model.throwHeld?.(true);
    if (!weapon) return;
    player.bladeOut = true;
    player.bladeThrow++;
    player.heroAsOne.invalidate();
    sounds.hurl();
    fly(player, def, weapon, len, from, dir);
  },
};

export default skill;
