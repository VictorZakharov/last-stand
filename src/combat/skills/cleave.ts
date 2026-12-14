// Rending Cleave: cut, return, then drive down the same line or turn through a new pack.
import { warBurst, warCharge } from '../../fx/warriorLight';
import { ColorRepresentation } from '../../engine/api/index.ts';
import { G } from '../../state';
import { CLEAVE } from '../../data/balance';
import { hitEnemy } from '../damage';
import { particles, col } from '../../fx/particles';
import { flashFree } from '../../fx/lights';
import { lineClear } from '../../world/navigation';
import { addShake } from '../../core/renderer';
import { sfx, type Heft } from '../../core/audio';
import { rand } from '../../util';
import { angleBetween } from './slash';
import type { InstantSkill, Needs } from './types';
import { hurtProp, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { hurtsProps } from '../../net/role';
import type { Player } from '../../entities/player';
import type { Enemy } from '../../entities/enemy';
import { swingOn, swingWay, type Blow } from '../fling';
import { queryFoeRadius } from '../../world/foeGrid';

type Def = Needs<'damage' | 'range' | 'arc' | 'combo'>;
const { OPEN, RETURN, DRIVE, WHEEL } = CLEAVE;

/** How heavy what the hero swings is, for its sound: a blade in each hand, a one-hander, a great weapon. */
export const heftOf = (player: Player): Heft => (player.weaponStyle === 'twoHanded' ? 2 : player.weaponStyle === 'dual' ? 0 : 1);

/** The foot commits once. The blade still follows live aim and a move away cancels the step. */
interface Swing { foe?: Enemy; landed: boolean }
const swings = new WeakMap<object, Swing>();
const nearby: Enemy[] = [];
const STEP_CONE = 0.46, STAND_OFF = 1.55;

function ahead(player: Player, reach: number): Enemy | undefined {
  const p = player.pos, aim = player.aim;
  const angle = Math.atan2(aim.x - p.x, aim.z - p.z);
  let best = Infinity, target: Enemy | undefined;
  nearby.length = 0;
  queryFoeRadius(p.x, p.z, reach, nearby);
  for (const e of nearby) {
    if (!e.alive || e.ally || e.invulnerable || e.spawning) continue;
    const x = e.pos.x - p.x, z = e.pos.z - p.z, gap = Math.hypot(x, z) - e.radius;
    const off = angleBetween(angle, Math.atan2(x, z));
    if (gap > reach || off > STEP_CONE) continue;
    const score = gap + off * 3;
    if (score < best) { best = score; target = e; }
  }
  nearby.length = 0;
  // Already in striking distance, keep both feet under him. A few centimetres of step started a whole stride.
  if (!target || Math.hypot(target.pos.x - p.x, target.pos.z - p.z) - target.radius < 2.3) return;
  return lineClear(p.x, p.z, target.pos.x, target.pos.z, 0, 0.85) ? target : undefined;
}

function advance(player: Player, foe: Enemy, step: number, k: number, dt: number): void {
  const p = player.pos, aim = player.aim;
  const x = foe.pos.x - p.x, z = foe.pos.z - p.z, d = Math.hypot(x, z);
  const room = d - foe.radius - STAND_OFF;
  if (room <= 0 || angleBetween(Math.atan2(aim.x - p.x, aim.z - p.z), Math.atan2(x, z)) > STEP_CONE) return;
  // Integrate the eased step across the frame, including one that passes the contact frame.
  const ease = (u: number) => u * u * (3 - 2 * u);
  const prev = Math.max(0, k - dt / player.casting!.fireAt);
  const travel = step * (ease(Math.min(1, k)) - ease(prev));
  player.stepInto(x / d, z / d, Math.min(room, travel), dt);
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
  mark?: (e: Enemy, k: number) => void;
  /** each foe's share of the damage by how far its edge is from his middle (m): a fist's clean hit */
  scale?: (gap: number) => number;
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
  const foes: Enemy[] = [];
  queryFoeRadius(p.x, p.z, def.range, foes);
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    if (!e.alive) continue;
    const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz);
    if (d > def.range + e.radius) continue;
    if (opts.meets ? !opts.meets(e) : d > e.radius + 0.6 && angleBetween(Math.atan2(dx, dz), facing) > def.arc / 2) continue;
    const swing = opts.swing ?? 1;
    const blow = opts.blow ?? { dir: swingWay(p, e.pos, swing), lift: opts.lift ?? 0.3, on: swingOn(p, e.pos, swing, e.radius) };
    const k = opts.scale ? opts.scale(d - e.radius) : 1;
    const sharp = opts.sharp?.(d - e.radius, e);
    const dealt = hitEnemy(e, def.damage * k, { by: player, skill: def, sharp, tags: def.tags, type: opts.type ?? 'physical', knock: opts.knock, from: p, blow });
    opts.dealt?.(dealt);
    if (opts.mark) opts.mark(e, k);
    else {
      warBurst('steel', e.pos, 0xffcd7e, 1, facing + swing * 0.85, e.height * 0.55);
      sparks(e.pos.x, e.height * 0.55, e.pos.z, 0xffd9a0, 8);
    }
    hits++;
  }
  // and the props in reach take the blow too (a log is several circles, but one prop takes one blow)
  if (hurtsProps(player)) {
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
  const contact = chop ? (eyes ? 0.9 : 0.946) : (eyes ? 0.55 : 0.69);
  if (k < 1) {
    if (!chop) return contact * k;
    if (k < 0.45) return 0.3 * k / 0.45;
    if (k < 0.58) return 0.3 + 0.5 * (k - 0.45) / 0.13;
    return 0.8 + (contact - 0.8) * (k - 0.58) / 0.42;
  }
  return contact + (1 - contact) * Math.max(0, k - 1 - (hit ? hold : 0)) / (1 - (hit ? hold : 0));
}

const skill: InstantSkill = {
  anim: 'swing',
  hits(rawDef) {
    const { damage, combo } = rawDef as Def;
    return [OPEN, DRIVE, WHEEL].map((i, n) => ({
      per: ['cut', 'overhead', 'sweep'][n], base: damage * combo.cuts[i].damage, type: 'physical',
    }));
  },
  form(player, def, target) {
    const last = player.combo;
    if (!last || G.time > last.until) return OPEN;
    if (last.form === OPEN) return RETURN;
    const angle = Math.atan2(target.x - player.pos.x, target.z - player.pos.z);
    return angleBetween(angle, last.facing) >= (def as Def).combo.turn ? WHEEL : DRIVE;
  },
  pose(player, _def, action) {
    const c = player.casting!, chop = c.form === DRIVE, heavy = chop || c.form === WHEEL;
    if (chop) action.name = 'chop';
    action.form = c.form;
    const out = c.dur - c.fireAt, k = c.t < c.fireAt ? c.t / c.fireAt : 1 + (c.t - c.fireAt) / out;
    action.t = stroke(k, chop, player.eyes, !!swings.get(c)?.landed, Math.min(0.34, (heavy ? 0.052 : 0.024) / out));
  },
  charging(player, rawDef, k, dt) {
    const c = player.casting!, def = rawDef as Def, form = c.form ?? OPEN;
    const cut = def.combo.cuts[form] ?? def.combo.cuts[OPEN];
    let swing = swings.get(c);
    if (!swing) {
      const foe = player.local && !player.dash ? ahead(player, def.range + cut.step) : undefined;
      swing = { foe, landed: false };
      swings.set(c, swing);
      if (form === DRIVE || form === WHEEL) warCharge(player, 0xffb343);
      sfx.cleave(c.fireAt - c.t, form >= DRIVE ? 2 : heftOf(player), form === DRIVE ? 0 : form === RETURN ? -1 : 1);
    }
    if (swing.foe?.alive) advance(player, swing.foe, cut.step, k, dt);
  },
  cast(player, rawDef, _target, _power, form = OPEN) {
    const def = rawDef as Def, cut = def.combo.cuts[form] ?? def.combo.cuts[OPEN];
    const facing = player.facing, p = player.pos, swing = player.model.swing ?? 1;
    const chop = form === DRIVE, heavy = chop || form === WHEEL;
    const tint = chop ? 0xff9338 : form === WHEEL ? 0xffce66 : form === RETURN ? 0xffb344 : 0xffe1ad;
    let landed = 0;
    const hits = sweep(player, { ...def, arc: cut.arc }, facing, {
      knock: cut.knock, swing, lift: heavy ? 0.56 : 0.23,
      blow: chop ? { dir: { x: Math.sin(facing), z: Math.cos(facing) }, lift: -0.42, at: 0.9, force: 1.22 } : undefined,
      meets(e) {
        const x = e.pos.x - p.x, z = e.pos.z - p.z;
        return angleBetween(Math.atan2(x, z), facing) <= cut.arc / 2 && lineClear(p.x, p.z, e.pos.x, e.pos.z, 0, 0.85);
      },
      scale: () => cut.damage,
      dealt(amount) { if (amount > 0) landed++; },
      mark(e) {
        const y = e.worldY + e.height * (chop ? 0.84 : 0.55);
        warBurst('steel', e.pos, tint, heavy ? 1.45 : 0.9, facing + swing * 0.85, y);
        sparks(e.pos.x, y, e.pos.z, tint, heavy ? 13 : 6);
      },
    });
    if (player.local ? !landed : !hits) return;
    const c = player.casting, motion = c && swings.get(c);
    if (motion) motion.landed = true;
    sfx.cleaveBite(heftOf(player), form);
    if (player.local) addShake(chop ? 0.24 : heavy ? 0.17 : 0.065);
    if (form !== OPEN) {
      const x = p.x + Math.sin(facing) * 1.45, z = p.z + Math.cos(facing) * 1.45;
      flashFree({ pos: { x, y: player.obj.position.y + 1, z }, color: tint, intensity: heavy ? 7 : 3, distance: 4, life: 0.18 });
      if (heavy) warBurst(chop ? 'quake' : 'rush', { x, z }, tint, chop ? 1.55 : 1.9, facing);
    }
    if (player.local && c && !heavy) {
      player.combo = { form, facing, until: G.time + (c.dur - c.t) + def.combo.grace };
    }
    if (!player.sandbox) player.energy = Math.min(player.stats.maxEnergy, player.energy + (def.gain ?? 0) * landed);
  },
};

export default skill;
