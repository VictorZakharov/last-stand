// Colossus Form (the warrior's, combat/skills/colossusForm.ts; docs/agents/colossus-form.md): for its seconds he is a giant of
// stone and iron about twice his size. The form is a state on the player (`Player.colossus`) that an effect steps
// each frame on every game, as each game runs every hero's casts for their look: his model grows (its root's scale,
// eased over `COLOSSUS.grow`) and the shell grows over him (`models/colossusShell.ts`); every step he takes shakes the
// floor and throws the foes round his feet off it; his blows become slams (`formed`, `slamAfter`); blows hurt him
// less and nothing throws or stuns him (read by `Player`); the camera pulls back with him on his own screen. It ends
// with the shell falling off him in dust as he shrinks back, and every number is put back as it was (`endForm`).
// Damage goes through `hitEnemy`, which deals it only where `dealsDamage(by)` (a partner's copy shows the steps and
// slams, its own game deals them).
import { Vec3 } from '../engine/api/index.ts';
import { COLOSSUS, SLAMS } from '../data/colossusForm';
import { tunable } from '../core/tuning';
import { addShake, setBoomScale } from '../core/renderer';
import { addEffect, crackDecal, shockwave } from '../fx/effects';
import { debris, smokePuff } from '../fx/particles';
import { colossusSounds } from '../core/sounds/colossusForm';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import { queryFoeRadius } from '../world/foeGrid';
import { blastCorpses } from '../entities/corpse';
import { ColossusShell, COLOSSUS_GLOW } from '../entities/models/colossusShell';
import { hitEnemy } from './damage';
import type { Enemy } from '../entities/enemy';
import type { KnownSkill, Player } from '../entities/player';
import type { SkillDef } from '../types';

/** the tuning, live in a dev build (`lab --tune colossusForm.scale=2.4`) */
export const FORM = tunable('colossusForm', COLOSSUS);

/** One hero's form while it lasts. */
export interface ColossusForm {
  /** when it began and when it ends (game time, s) */
  from: number;
  until: number;
  /** the skill it was cast as (its step's damage and reach) */
  def: SkillDef;
  /** his model's own scale before it (the heroes are built a little over life size) */
  base: number;
  /** how far grown now (0..1: 1 at his full size), and how far crumbled once it ends (0..1) */
  grown: number;
  crumbled: number;
  /** ending: the shell falling off him */
  ending: boolean;
  /** the metres walked since his last step, where he was last frame, when his last step shook the floor, and which
   *  foot it was (+1 his left) */
  walked: number;
  last: { x: number; z: number };
  stepAt: number;
  foot: number;
}

const shells = new WeakMap<object, ColossusShell>();
const shellOf = (p: Player): ColossusShell => {
  let s = shells.get(p.model);
  if (!s) { s = new ColossusShell(p.model); shells.set(p.model, s); }
  return s;
};

/** Meshes of the shell for the skill's warm-up (`warm`): its pipelines made at load, never at the first cast. */
export const formSamples = ColossusShell.samples;

const ease = (t: number): number => t * t * (3 - 2 * t);
/** How far he's grown into the form now (0..1), with its crumbling at the end. */
export const formGrowth = (p: Player): number => {
  const f = p.colossus;
  return f ? ease(f.grown) * (1 - ease(f.crumbled)) : 0;
};
/** His size now, times his own: 1 out of the form. Through his own eyes only `FORM.eyes` of it, so the view rises with
 *  him a little and the arms in it are a little larger, never twice. */
export const formSize = (p: Player): number => 1 + (FORM.scale - 1) * formGrowth(p) * (p.eyes ? FORM.eyes : 1);
/** Whether he's in the form (from its first frame to its last): nothing stuns, roots, seizes or throws him. */
export const unshaken = (p: Player): boolean => !!p.colossus && !p.colossus.ending;
/** The share of a blow he takes now (1 out of the form). */
export const formTaken = (p: Player): number => unshaken(p) ? FORM.taken : 1;
/** The share of his pace he walks at now. */
export const formPace = (p: Player): number => 1 - (1 - FORM.pace) * formGrowth(p);

/** `def` as the form swings it: further, wider, harder and slower (made once a definition, and again once tuned). */
const formedDefs = new WeakMap<SkillDef, { key: string; def: SkillDef }>();
function formedDef(def: SkillDef): SkillDef {
  const key = `${FORM.slamReach},${FORM.slamArc},${FORM.slamDamage},${FORM.slamTime}`;
  const had = formedDefs.get(def);
  if (had?.key === key) return had.def;
  const d: SkillDef = { ...def };
  if (def.range !== undefined) d.range = def.range * FORM.slamReach;
  if (def.radius !== undefined) d.radius = def.radius * FORM.slamReach;
  if (def.arc !== undefined) d.arc = Math.min(Math.PI, def.arc * FORM.slamArc);
  if (def.damage !== undefined) d.damage = def.damage * FORM.slamDamage;
  if (def.perStack !== undefined) d.perStack = def.perStack * FORM.slamDamage;
  d.castTime = def.castTime * FORM.slamTime;
  formedDefs.set(def, { key, def: d });
  return d;
}

const formedSkills = new WeakMap<SkillDef, KnownSkill>();
/** `s` as he casts it now: under the form a slam of his (`SLAMS`), else itself. */
export function formed<S extends KnownSkill | null | undefined>(p: Player, s: S): S {
  if (!s || !unshaken(p) || !SLAMS.includes(s.def.impl)) return s;
  const def = formedDef(s.def);
  let k = formedSkills.get(def);
  if (!k) { k = { def, impl: s.impl }; formedSkills.set(def, k); }
  return k as S;
}

const _foes: Enemy[] = [];
/** Strikes every foe within `radius` of `at` once for `damage`, thrown `knock` out from it. */
function strikeRound(p: Player, def: SkillDef, at: { x: number; z: number }, radius: number, damage: number, knock: number): void {
  queryFoeRadius(at.x, at.z, radius, _foes);
  for (const e of _foes) {
    if (!e.alive || Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > radius + e.radius) continue;
    hitEnemy(e, damage, { by: p, skill: def, tags: ['physical'], type: 'physical', knock, from: at, blow: { lift: 0.3, force: 1 } });
  }
}

/** After a blow of his under the form lands (`Player.fire`): a slam's ring through the floor where it struck. A
 *  channel among the slams sends none (its ticks would ring the floor many times a second). */
export function slamAfter(p: Player, s: KnownSkill, target: Vec3): void {
  if (!unshaken(p) || s.impl.channel || !SLAMS.includes(s.def.impl)) return;
  const reach = Math.min(Math.hypot(target.x - p.pos.x, target.z - p.pos.z), (s.def.range ?? s.def.radius ?? 2) * 0.6);
  const at = { x: p.pos.x + Math.sin(p.facing) * reach, y: 0, z: p.pos.z + Math.cos(p.facing) * reach };
  at.y = groundHeight(at.x, at.z);
  shockwave(at, { color: COLOSSUS_GLOW, intensity: 1.1, from: 0.4, to: FORM.slamRadius, life: 0.45 });
  crackDecal(at, { size: FORM.slamRadius * 0.8, color: COLOSSUS_GLOW, intensity: 0.5, life: 1.6 });
  debris(at, { count: 14, color: 0x4a443c, speed: 6 });
  smokePuff(at, { count: 6, color: 0x5a5248, alpha: 0.4, size: 1, sizeEnd: 2.6, life: 1, speed: 1.4 });
  if (p.local) addShake(0.25);
  colossusSounds.slam();
  strikeRound(p, s.def, at, FORM.slamRadius, (s.def.damage ?? 0) * FORM.slamShare, 3);
  blastCorpses(at, FORM.slamRadius, 5, { lift: 0.3 });
}

/** A step of his under the form: the floor shaken round his foot, the foes there thrown off it. */
function step(p: Player, f: ColossusForm): void {
  f.foot = -f.foot;
  const side = f.foot * 0.25 * formSize(p);
  const at = { x: p.pos.x + Math.cos(p.facing) * side, y: 0, z: p.pos.z - Math.sin(p.facing) * side };
  at.y = groundHeight(at.x, at.z);
  // (dust and grit, a faint dark ring: no flash, as a step can come 1.4 times a second)
  shockwave(at, { color: 0x6a5a48, intensity: 0.5, from: 0.3, to: FORM.stepRadius, life: 0.5 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    smokePuff({ x: at.x + Math.cos(a) * 0.6, y: at.y, z: at.z + Math.sin(a) * 0.6 }, { count: 1, color: 0x5a5046, alpha: 0.35, size: 0.7, sizeEnd: 1.8, life: 0.8, speed: 0.5 });
  }
  debris(at, { count: 5, color: 0x4a443c, speed: 3.5, size: 0.12 });
  if (p.local) addShake(0.12);
  colossusSounds.step();
  strikeRound(p, f.def, at, FORM.stepRadius, FORM.stepDamage, FORM.stepKnock);
}

/** Into the form for `seconds` (a cast's whole duration, or what's left of one a partner's state tells a game that
 *  missed its cast). Cast again while it lasts, it lasts on from now. */
export function startForm(p: Player, def: SkillDef, seconds: number): void {
  if (p.colossus && !p.colossus.ending) { p.colossus.until = G.time + seconds; return; }
  if (p.colossus) finish(p);
  const f: ColossusForm = {
    from: G.time, until: G.time + seconds, def, base: p.model.root.scale.x, grown: 0, crumbled: 0, ending: false,
    walked: 0, last: { x: p.pos.x, z: p.pos.z }, stepAt: -Infinity, foot: 1,
  };
  p.colossus = f;
  const shell = shellOf(p);
  colossusSounds.rise();
  const eff = addEffect({
    update(dt) {
      if (p.colossus !== f) return false;
      const t = G.time;
      if (!f.ending && (t >= f.until || !p.alive)) {
        f.ending = true;
        crumbleDust(p, shell);
        colossusSounds.crumble();
      }
      // (his hits held to the slams' bound while it lasts, on a host and wherever his copy steps it: combat/hitMost.ts)
      if (!f.ending) p.slamsUntil = t + COLOSSUS.heardFor;
      if (f.ending) f.crumbled = Math.min(1, f.crumbled + dt / FORM.shrink);
      else f.grown = Math.min(1, f.grown + dt / FORM.grow);
      const helm = !p.eyes;
      if (f.ending) shell.crumble(f.crumbled, helm);
      else shell.grow(ease(f.grown), 0.85 + 0.15 * Math.sin(t * 2.4), helm);
      p.model.root.scale.setScalar(f.base * formSize(p));
      if (p.local) setBoomScale(1 + (FORM.boom - 1) * formGrowth(p));
      // (his steps: a stride's ground covered, and never two closer than the flash rule lets a ring come)
      if (!f.ending && f.grown >= 1) {
        f.walked += Math.hypot(p.pos.x - f.last.x, p.pos.z - f.last.z);
        if (f.walked >= FORM.stride && t - f.stepAt >= FORM.stepEvery) { f.walked = 0; f.stepAt = t; step(p, f); }
      }
      f.last.x = p.pos.x; f.last.z = p.pos.z;
      if (f.crumbled >= 1) { finish(p); return false; }
      return true;
    },
    dispose() { if (p.colossus === f) finish(p); },
  });
  void eff;
}

/** The dust and stones of the shell falling off him, from each slab of it. */
const _at: Vec3[] = [];
function crumbleDust(p: Player, shell: ColossusShell): void {
  for (const at of shell.shownAt(_at)) {
    smokePuff(at, { count: 2, color: 0x6a6258, alpha: 0.45, size: 0.5, sizeEnd: 1.6, life: 1.2, speed: 0.6, rise: 0.3 });
    debris(at, { count: 3, color: 0x5a544c, speed: 2.5, size: 0.1 });
  }
  smokePuff({ x: p.pos.x, y: p.obj.position.y, z: p.pos.z }, { count: 10, color: 0x5a5248, alpha: 0.4, size: 1.2, sizeEnd: 3, life: 1.4, speed: 1.2 });
}

/** Out of the form at once: his size, the shell and the camera as they were before it. */
function finish(p: Player): void {
  const f = p.colossus;
  if (!f) return;
  p.colossus = null;
  p.model.root.scale.setScalar(f.base);
  shells.get(p.model)?.hide();
  if (p.local) setBoomScale(1);
}

/** Out of the form at once (a reset, a change of gear's style, his model thrown away): nothing of it left. */
export function endForm(p: Player): void { finish(p); }

/** The seconds his form has left, for his partners' games (`StateMsg.cs`); none out of it. */
export const formLeft = (p: Player): number => (p.colossus && !p.colossus.ending ? Math.max(0, p.colossus.until - G.time) : 0);

/** A partner's copy told his form's seconds left (`StateMsg.cs`): taken into it where this game missed the cast (it
 *  joined mid-form, or the cast's action was lost), nothing where it's in it already. */
export function formOfPartner(p: Player, left: number): void {
  if (left <= 0 || p.colossus) return;
  const def = p.skillOf('colossusForm')?.def;
  if (def) startForm(p, def, left);
}
