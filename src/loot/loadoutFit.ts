// A loadout's rules, pure (no storage, so the lab's unit tests load them): the keys, the weapon style a hero holds,
// which skill a key fires with the gear held, the class's defaults and a saved loadout fitted to the gear.
// `loadout.ts` keeps and loads them.
import type { ClassDef, Gear, HeldStyle, School, SkillDef, SkillKey } from '../types';

export const SKILL_KEYS: SkillKey[] = ['mouse0', 'mouse2', '1', '2', '3', '4', 'q'];

/** key -> skill id (the skill's `impl` name), or null for an empty slot */
export type Loadout = Record<SkillKey, string | null>;

export function weaponStyle(cls: ClassDef, gear: Gear): HeldStyle | null {
  if (cls.schools) return gear.school ?? 'bare';
  if (gear.weapon === 'Crossbow' && cls.skills.some((s) => s.holds)) return 'crossbow';   // every bow shares the one kept before
  if (!cls.skills.some((s) => s.needs)) return null;   // one loadout, whatever is held
  return gear.shield ? 'shield' : gear.twoHanded ? 'twoHanded' : gear.offWeapon ? 'dual' : gear.weapon ? 'oneHanded' : 'bare';
}

/** Whether both hands are empty: no weapon in either, no shield. */
export const emptyHanded = (gear: Gear): boolean => !gear.weapon && !gear.offWeapon && !gear.shield;

/** The school of the weapon a hero of `cls` holds (none: no weapon, or no schools). */
export const schoolHeld = (cls: ClassDef, weapon: { school?: School } | undefined): School | null =>
  (cls.schools && weapon ? weapon.school ?? cls.schools.roll[0] : null);

/** A skill as it is with the weapons held `style`'s way: its own tuning, with that style's over it. */
export function forStyle(def: SkillDef, style: HeldStyle | null, weapon?: string | null): SkillDef {
  const tuned = style ? def.styles?.[style] : undefined;
  const base = weapon ? def.weapons?.[weapon] : undefined;
  return tuned || base ? { ...def, ...tuned, ...base } : def;
}

/** Whether the gear held allows a skill (some need a shield, a two-handed weapon or two weapons). */
export function usableWith(def: SkillDef, gear: Gear): boolean {
  if (def.school) return gear.school === def.school;
  if (def.holds) return (gear.weapon === 'Crossbow') === (def.holds === 'crossbow');
  if (def.needs === 'bare') return emptyHanded(gear);
  if (def.needs === 'armed') return !emptyHanded(gear);
  if (def.needs === 'weapon') return !!gear.weapon;
  if (def.needs === 'fist') return !gear.weapon;
  if (def.needs === 'oneHanded') return !!gear.weapon && !gear.twoHanded && !gear.shield && !gear.offWeapon;
  return def.needs === 'shield' ? gear.shield : def.needs === 'twoHanded' ? gear.twoHanded : def.needs === 'dual' ? !!gear.offWeapon : true;
}

/** `defs` with those the gear held doesn't allow last, each group in its own order: a list of a hero's skills shows
 *  what he can cast first (from play: "unavailable spells should be pushed to the right side"). */
export function usableFirst(defs: readonly SkillDef[], gear: Gear): SkillDef[] {
  return [...defs.filter((def) => usableWith(def, gear)), ...defs.filter((def) => !usableWith(def, gear))];
}

/** The skill a key bound to `def` fires with this gear: itself, its fallback for the gear, or none. A school's
 *  spell gives way to the spell of the school held, or with no weapon to the class's `schools.bare`. */
export function resolveFor(def: SkillDef, gear: Gear, cls?: ClassDef): string | null {
  if (usableWith(def, gear)) return def.impl;
  if (def.school) return (gear.school ? cls?.skills.find((s) => s.school === gear.school)?.impl : cls?.schools?.bare) ?? null;
  if (def.holds) return def.swap ?? null;
  const fb = def.fallback;
  // (the main hand empty, the fists' skill where the gear allows it: a shield on the other arm too)
  const fists = !gear.weapon && fb?.bare ? cls?.skills.find((s) => s.impl === fb.bare) : undefined;
  if (fists && usableWith(fists, gear)) return fists.impl;
  return (gear.shield ? fb?.shield : gear.twoHanded ? fb?.twoHanded : gear.offWeapon ? fb?.dual : gear.weapon ? fb?.oneHanded : fb?.bare) ?? null;
}

/** The class's defaults (a key gets the last skill listing it), fitted to the gear held. */
export function defaultLoadout(cls: ClassDef, gear?: Gear): Loadout {
  const l = Object.fromEntries(SKILL_KEYS.map((k) => [k, null])) as Loadout;
  for (const s of cls.skills) l[s.key] = s.impl;
  return gear ? fit(cls, l, gear) : l;
}

/** Swap skills the gear doesn't allow for their fallback (or nothing). */
export function fit(cls: ClassDef, l: Loadout, gear: Gear): Loadout {
  for (const k of SKILL_KEYS) {
    const def = cls.skills.find((s) => s.impl === l[k]);
    if (def) l[k] = resolveFor(def, gear, cls);
  }
  return l;
}

/** The keys a crossbow's bar is saved by now: 2 since Full Auto and Powderhead changed places (#1685). */
export const CROSSBOW_KEYS = 2;

/** A crossbow's bar saved by its first keys (`of` none), its two skills still where they first stood: each moved to its
 *  new key. A bar saved since, or one the player set out otherwise, stays. */
export function rekeyed(l: Loadout, of: unknown): Loadout {
  if (of !== CROSSBOW_KEYS && l.mouse2 === 'powderhead' && l['2'] === 'rattlebox') { l.mouse2 = 'rattlebox'; l['2'] = 'powderhead'; }
  return l;
}

/** The basic attack back on the left button if that key is empty and the attack is on no other key (#999): a key
 *  whose skill the gear held didn't allow was saved empty with the style's next binding, so a warrior's sword and
 *  shield came back with no attack after a two-hander. */
export function keepAttack(cls: ClassDef, l: Loadout, gear: Gear): Loadout {
  const own = defaultLoadout(cls, gear);
  // (and a lone one-hander's free hand on the right one: every bar saved before it had a skill has that key empty)
  for (const key of weaponStyle(cls, gear) === 'oneHanded' ? ['mouse0', 'mouse2'] as const : ['mouse0'] as const) {
    if (l[key] === null && own[key] && !SKILL_KEYS.some((k) => l[k] === own[key])) l[key] = own[key];
  }
  return l;
}
