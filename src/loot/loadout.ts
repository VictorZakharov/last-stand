// Spell loadout: which skill is bound to which key. Any skill may be bound to
// any key, including the same skill on several keys. Persisted in a cookie, per save slot.
// A class whose skills depend on the gear held (the warrior's shield and two-handed skills) keeps
// one loadout per weapon style, so each style comes back as the player left it; one whose weapons have
// schools (the mage's staffs) one per school, and one for no weapon. Its rules are `loadoutFit.ts`.
import { readCookie, writeCookie, removeCookie } from '../core/cookies';
import { CLASS_IDS } from '../data/classes/index';
import { saveKey, saveSlot } from './saveSlots';
import { cloudTouched } from './cloud';
import { seedPr1322Loadout } from './pr1322Loadout'; // PR 1322's test loadout: to remove, unbind these lines only
import { SKILL_KEYS, defaultLoadout, fit, keepAttack, weaponStyle, type Loadout } from './loadoutFit';
import type { ClassDef, Gear, HeldStyle, SkillKey, WeaponStyle } from '../types';

export type { WeaponStyle };
export {
  SKILL_KEYS, defaultLoadout, emptyHanded, forStyle, keepAttack, resolveFor, schoolHeld, usableFirst, usableWith,
  weaponStyle, type Loadout,
} from './loadoutFit';

const STYLES: HeldStyle[] = ['shield', 'twoHanded', 'dual', 'oneHanded', 'arcane', 'fire', 'lightning', 'healing', 'bare'];

const COOKIE = (classId: string, style: HeldStyle | null, slot?: number) =>
  saveKey(`last-stand-loadout-${classId}${style ? '-' + style : ''}`, slot);

/** What a saved key bound to `id` loads: itself if the class has it, its successor if it was replaced
 *  (`ClassDef.replaced`), else nothing (`undefined`: the key keeps its default). */
function savedSkill(id: string, known: Set<string>, replaced: Record<string, string> | undefined): string | undefined {
  if (known.has(id)) return id;
  const next = replaced?.[id];
  return next && known.has(next) ? next : undefined;
}

function read(name: string, into: Loadout, known: Set<string>, replaced?: Record<string, string>): boolean {
  try {
    const raw = readCookie(name);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Partial<Record<SkillKey, string | null>>;
    for (const k of SKILL_KEYS) {
      const v = saved[k];
      const skill = typeof v === 'string' ? savedSkill(v, known, replaced) : undefined;
      if (v === null || skill) into[k] = skill ?? null;
    }
    return true;
  } catch { return false; /* corrupt cookie: keep defaults */ }
}

/**
 * Load the saved loadout for the gear held (in the save slot in use, by default), falling back to
 * defaults for missing / unknown entries. A style never set up yet starts from the loadout saved
 * before there were styles, if any.
 */
export function loadLoadout(cls: ClassDef, gear: Gear, slot?: number): Loadout {
  const style = weaponStyle(cls, gear);
  const known = new Set(cls.skills.map((s) => s.impl));
  const loadout = defaultLoadout(cls);
  const saved = (name: string) => read(name, loadout, known, cls.replaced);
  if (!saved(COOKIE(cls.id, style, slot)) && style) saved(COOKIE(cls.id, null, slot));
  if (seedPr1322Loadout(cls.id, style, loadout, slot)) writeCookie(COOKIE(cls.id, style, slot), JSON.stringify(loadout)); // PR 1322
  return keepAttack(cls, fit(cls, loadout, gear), gear);
}

export function saveLoadout(cls: ClassDef, gear: Gear, loadout: Loadout): void {
  writeCookie(COOKIE(cls.id, weaponStyle(cls, gear)), JSON.stringify(loadout));
  if (saveSlot() === 1) cloudTouched();
}

/** Erase a save slot's loadouts (every class and weapon style). */
export function eraseLoadouts(slot: number): void {
  for (const id of CLASS_IDS) for (const style of [null, ...STYLES]) removeCookie(COOKIE(id, style, slot));
}
