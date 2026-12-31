// Wrath: the warrior with both hands empty (#400). Every stack of Frenzy spent in one blow (combat/frenzy.ts), `damage`
// and `perStack` a stack, and the damage he takes back to normal with them. What the blow is goes by the stacks he
// has as he begins it (`ActionState.form`): under `FRENZY.slam` a single hook into the foe before him; from it both
// fists brought down together in a slam that strikes everything within `radius` of where they land too; from
// `FRENZY.quake` the slam cracks the ground and throws the foes round it back. Cast only with a stack or more.
import { blownOut, floorBreaks, rageRises, wrathSamples } from '../../fx/wrathBreaks';
import { Vec3 } from '../../engine/api/index.ts';
import { carryEnemy, hitEnemy } from '../damage';
import { isLight } from '../powerStrike';
import { glowRing, groundFlash } from '../../fx/effects';
import { scorchMark } from '../../fx/marks';
import { particles, col, debris, smokePuff } from '../../fx/particles';
import { rand } from '../../util';
import { flash } from '../../fx/lights';
import { addShake, kickFov } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { FRENZY, POUNCE } from '../../data/balance';
import { leapSpeed } from './pounce';
import { spendFrenzy } from '../frenzy';
import { fistFells, fistMark, heatOf } from '../fistMark';
import { groundSamples, roundGround, showGround } from '../../fx/strikeGround';
import { groundStruck, strikeMark } from '../../fx/strikeMark';
import { outlineTargets } from './targetOutline';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { queryFoeRadius } from '../../world/foeGrid';
import { groundHeight } from '../../world/ground';

type Def = Needs<'damage' | 'perStack' | 'range' | 'arc' | 'radius' | 'knock'>;

/** each cast's form, chosen as it begins: 0 a hook, 1 a slam, 2 a quake */
const forms = new WeakMap<object, number>();
/** where the slam's fists land ahead of him (m) */
const LANDS = 1.2;
/** the colour of the ground it will break, and of its light */
const RAGE = 0xff5424;
/** each cast's build-up (`gather`): the time to its next dust */
const gathers = new WeakMap<object, { dust: number }>();

/**
 * The blow gathering through its wind-up, `k` of the way, at `form` (from play: "3 needs more visuals during an
 * attack, to indicate power, in all views": nothing showed until it landed). Dust dragged in to his feet and motes of his heat streaming in to his fists, more of each the greater the
 * blow; through his own eyes the view widens and motes stream in to the crosshair from ahead (what's round his body
 * is inside the camera there).
 */
function gather(player: Player, k: number, dt: number, form: number): void {
  const c = player.casting;
  if (!c) return;
  let state = gathers.get(c);
  if (!state) {
    gathers.set(c, state = { dust: 0 });
    rageRises(player, form, () => (player.casting !== c || c.fired ? null : Math.min(1, c.t / Math.max(0.001, c.fireAt))));
  }
  const p = player.pos, hot = heatOf(player.frenzy), reach = 1.4 + 0.7 * form;
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
  if ((state.dust -= dt) <= 0) {
    state.dust = 0.05;
    const a = Math.random() * Math.PI * 2, r = reach * (1 - 0.6 * k);
    smokePuff({ x: p.x + Math.cos(a) * r, y: 0, z: p.z + Math.sin(a) * r }, {
      count: 1, color: 0x2a241c, alpha: 0.4, size: 0.4, sizeEnd: 1.2, life: 0.5, speed: 0.4, rise: 0.6 + form * 0.4,
    });
  }
  const fists = { x: p.x + fx * 0.4, y: 1.35 + 0.5 * k * Math.min(1, form), z: p.z + fz * 0.4 };
  for (let i = 0; i < 2 + form * 2; i++) {
    const a = Math.random() * Math.PI * 2, r = rand(0.9, reach), up = rand(-0.9, 0.9), life = rand(0.14, 0.24);
    const from = { x: fists.x + Math.cos(a) * r, y: Math.max(0.1, fists.y + up), z: fists.z + Math.sin(a) * r };
    particles.glow.spawn({
      x: from.x, y: from.y, z: from.z,
      vx: (fists.x - from.x) / life, vy: (fists.y - from.y) / life, vz: (fists.z - from.z) / life,
      life, size: rand(0.05, 0.09) * (1 + 0.3 * form), sizeEnd: 0.01, color: col(hot, 0.8 + 0.5 * k), colorEnd: col(hot, 1.6),
    });
  }
  if (!player.local) return;
  kickFov(3 + 3 * form * k);
  if (!player.eyes) return;
  const to = { x: p.x + fx * 4.2, y: 1.5, z: p.z + fz * 4.2 };
  for (let i = 0; i < 1 + form; i++) {
    const a = Math.random() * Math.PI * 2, r = rand(1.2, 2.4), life = rand(0.18, 0.28);
    const from = { x: to.x - fz * Math.cos(a) * r, y: to.y + Math.sin(a) * r, z: to.z + fx * Math.cos(a) * r };
    particles.glow.spawn({
      x: from.x, y: from.y, z: from.z,
      vx: (to.x - from.x) / life, vy: (to.y - from.y) / life, vz: (to.z - from.z) / life,
      life, size: rand(0.04, 0.07), sizeEnd: 0.01, color: col(hot, 0.7 + 0.5 * k), colorEnd: col(hot, 1.4),
    });
  }
}

/** The form a blow of `stacks` takes. */
export const wrathForm = (stacks: number): number => (stacks >= FRENZY.quake ? 2 : stacks >= FRENZY.slam ? 1 : 0);

function formOf(player: Player): number {
  const c = player.casting;
  if (!c) return wrathForm(player.frenzy);
  let form = forms.get(c);
  if (form === undefined) { form = wrathForm(player.frenzy); forms.set(c, form); }
  return form;
}

/** The foe the hook goes into: the nearest within its reach and arc before him. */
function before(player: Player, def: Def): Enemy | null {
  let best: Enemy | null = null, bd = Infinity;
  const foes: Enemy[] = [];
  queryFoeRadius(player.pos.x, player.pos.z, def.range, foes);
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    // In a practice duel the attacking hero has his own stand-in at distance zero.
    if (!e.alive || e.spawning || !e.struckBy(player)) continue;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > def.range + e.radius || d >= bd) continue;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - player.facing), Math.cos(Math.atan2(dx, dz) - player.facing)));
    if (off > def.arc / 2 && d > e.radius + player.radius) continue;
    best = e; bd = d;
  }
  return best;
}

/** Where its two fists will come down. */
const landsAt = ({ pos, facing }: Player): Vec3 => new Vec3(pos.x + Math.sin(facing) * LANDS, 0, pos.z + Math.cos(facing) * LANDS);

/** Everyone the slam takes in round `at`. */
function foesRound(player: Player, at: Vec3, radius: number): Enemy[] {
  const near: Enemy[] = [];
  queryFoeRadius(at.x, at.z, radius, near);
  return near.filter((foe) => foe.alive && foe.struckBy(player)
    && Math.hypot(foe.pos.x - at.x, foe.pos.z - at.z) <= radius + foe.radius);
}

/** Those it will strike outlined as it gathers, and a slam's round on the ground, as a Power Strike shows its own. */
function showLanding(player: Player, def: Def, form: number): void {
  const first = before(player, def), at = landsAt(player), round = form ? foesRound(player, at, def.radius) : [];
  const struck = first && !round.includes(first) ? [first, ...round] : round;
  if (struck.length) outlineTargets(struck, 1);
  if (form) showGround({ ground: roundGround(at, def.radius), targets: struck, tint: RAGE }, 1, () => null);
}

const skill: InstantSkill = {
  anim: 'wrath',
  hits: (def) => {
    const d = def as Def;
    return [{ per: 'foe', base: d.damage + d.perStack, type: 'physical', note: `${d.damage} and ${d.perStack} for each stack of Frenzy spent` }];
  },
  canCast: (player) => !player.driven || player.frenzy >= 1,
  pose(player, _def, action) { action.form = formOf(player); },
  warm: () => [...groundSamples(), ...wrathSamples()],
  charging(player, def, k, dt) {
    gather(player, k, dt, formOf(player));
    if (player.local) showLanding(player, def as Def, formOf(player));
  },
  cast(player, rawDef) {
    const def = rawDef as Def;
    const form = formOf(player), heat = player.frenzy;
    const stacks = Math.max(1, spendFrenzy(player));
    // (harder with a leap's speed behind it: cast in a Pounce's air or as it lands)
    const damage = (def.damage + def.perStack * stacks) * (1 + POUNCE.slam * leapSpeed(player));
    const facing = player.facing, dir = new Vec3(Math.sin(facing), 0, Math.cos(facing));
    const p = player.pos, at = landsAt(player);
    const struck = new Set<Enemy>();
    const strike = (e: Enemy, knock: number, lift: number) => {
      if (struck.has(e)) return;
      struck.add(e);
      hitEnemy(e, damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock, from: p, blow: { dir, lift, force: 1 + form * 0.3 } });
      fistMark(player, e, Math.max(heat, FRENZY.slam), form === 0 ? 1.6 : 1.5 + 0.3 * form, form === 0 ? 1 : 0);
      // (a hook throws a small one off its feet to the side the fist went, out from behind his back where it can be seen)
      if (form === 0 && isLight(player, e) && e.alive) {
        carryEnemy(e, player, { x: dir.x * 0.5 + dir.z * 0.87, z: dir.z * 0.5 - dir.x * 0.87 }, 0.01, 'lift');
        return;
      }
      // (a quake throws the small ones off the ground, out from where it broke)
      if (form === 2 && isLight(player, e) && e.alive) {
        const x = e.pos.x - at.x, z = e.pos.z - at.z, far = Math.hypot(x, z);
        carryEnemy(e, player, far > 0.2 ? { x: x / far, z: z / far } : dir, 0.01, 'lift');
        return;
      }
      // (a hook takes it off to the side the fist went)
      fistFells(player, e, form === 0 ? { x: dir.x * 0.4 + dir.z, z: dir.z * 0.4 - dir.x } : dir);
    };
    const first = before(player, def);
    if (form === 0) {
      if (first) strike(first, def.knock * 0.5, 0.35);
      sfx.punchLand(1, heat / FRENZY.cap + 0.5); sfx.grunt(heat / FRENZY.cap);
      addShake(0.25);
      if (first) {
        groundStruck(first.pos.x, first.pos.z, 0.5);
        flash({ color: 0xffa060, intensity: player.eyes ? 3 : 11, distance: 7, life: 0.3, pos: { x: first.pos.x, y: 1.3, z: first.pos.z } });
        const side = { x: dir.x * 0.75 + dir.z * 0.66, z: dir.z * 0.75 - dir.x * 0.66 };
        blownOut(new Vec3(first.pos.x, first.worldY + Math.min(1.45, first.height * 0.66), first.pos.z), side, 0.7, player.eyes ? 0.4 : 1);
        // (the hook lands: dust and grit driven on the way the foe was; its burst is the fist's own mark)
        debris({ x: first.pos.x + dir.x * 0.4, y: 0, z: first.pos.z + dir.z * 0.4 }, { count: 8, speed: 5 });
        smokePuff(first.pos, { count: 5, color: 0x2a241c, alpha: 0.5, size: 0.6, sizeEnd: 1.8, speed: 2 });
      }
      return;
    }
    if (first) strike(first, def.knock, -0.2);
    for (const foe of foesRound(player, at, def.radius)) {
      strike(foe, form === 2 ? def.knock * 1.5 : def.knock * 0.6, form === 2 ? 0.6 : -0.2);
    }
    hurtPropsIn(player, at.x, at.z, def.radius, PROP_DAMAGE.zone);
    const hot = heatOf(heat);
    floorBreaks(player, at, def.radius * (form === 2 ? 1.25 : 0.95), form === 2);
    strikeMark({ form: 'crush', at: new Vec3(at.x, groundHeight(at.x, at.z) + 0.3, at.z), way: new Vec3(0, 1, 0), colour: hot, size: form === 2 ? 2.6 : 1.9, dust: 0 });
    groundStruck(at.x, at.z, 1 + 0.4 * form);
    groundFlash(at, { color: RAGE, intensity: 1, radius: def.radius * 0.7, life: 0.3 });
    glowRing(at, { color: 0xff8a40, intensity: player.eyes ? 0.8 : 1.6, from: 0.5, to: def.radius * (form === 2 ? 1.7 : 1.15), life: 0.42 });
    scorchMark(at, { size: form === 2 ? 6 : 4.4, life: 7 });
    smokePuff(at, { count: 10, color: 0x2a241c, size: 1, sizeEnd: 2.8, speed: 3 });
    debris(at, { count: form === 2 ? 26 : 12, speed: form === 2 ? 8 : 5 });
    flash({ color: RAGE, intensity: (form === 2 ? 20 : 12) * (player.eyes ? 0.5 : 1), distance: 8, life: 0.75, pos: { x: at.x, y: 0.7, z: at.z } });
    addShake(form === 2 ? 0.7 : 0.4);
    sfx.pound(0); sfx.grunt(1.2);
  },
};

export default skill;
