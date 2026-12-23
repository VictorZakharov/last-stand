// The gear a set-up puts in a hero's hands: a way of holding his weapons, or his staff's school, as equipping them from
// the stash would show it.
import { basesFor } from '../../../src/loot/items';
import { weaponStyle, type WeaponStyle } from '../../../src/loot/loadout';
import type { ClassDef, Gear, HeldStyle, School } from '../../../src/types';

/** The gear of a hero of `cls` holding `style`: a way of holding weapons (`gearFor`), a weapon's school, or none. */
export function gearAs(cls: ClassDef, worn: Gear, style: HeldStyle, base?: string): Gear {
  return schooled(style) ? schoolGear(cls, worn, style, base) : gearFor(cls, worn, style, base);
}

/** Whether `style` is a weapon's school, or none held, and not a way of holding weapons. */
const schooled = (style: HeldStyle): style is School | 'bare' =>
  style === 'bare' || style === 'arcane' || style === 'fire' || style === 'lightning' || style === 'healing';

/** nothing in either hand: no weapon, no shield */
const EMPTY_HANDS = { weapon: null, twoHanded: false, shield: false, offWeapon: null } as Gear;

/** What a hero of `cls` wearing `worn` holds with a weapon of `school` in hand (`base`, his first by default), or
 *  with none (`bare`). */
function schoolGear(cls: ClassDef, worn: Gear, school: School | 'bare', base?: string): Gear {
  // (a class whose skills go by the gear held has a style of its own for both hands empty)
  if (!cls.schools && school === 'bare' && weaponStyle(cls, EMPTY_HANDS) === 'bare') return { ...worn, ...EMPTY_HANDS };
  if (!cls.schools) throw new Error(`lab: --gear ${school}: the ${cls.id}'s weapons have no schools`);
  const held = school === 'bare' ? null : base ?? basesFor('weapon', cls)[0];
  return { ...worn, weapon: held, school: school === 'bare' ? null : school };
}

/**
 * The gear of a hero of `cls` holding his weapons `style`'s way, his armour as `worn` has it: `base` in hand, or the
 * class's first one-hander (or two-hander), with a shield or a second one-hander (of the same base) as the style
 * says. Throws for a style the class can't hold, or a base that isn't of it.
 */
export function gearFor(cls: ClassDef, worn: Gear, style: WeaponStyle | 'crossbow', base?: string): Gear {
  if (style === 'crossbow') return gearFor(cls, worn, 'twoHanded', 'Crossbow');
  const { twoHanders, oneHanders } = handedBases(cls);
  const ofStyle = style === 'twoHanded' ? twoHanders : oneHanders;
  if (base && !ofStyle.includes(base)) {
    throw new Error(`lab: --weapon ${base}: not a ${style} weapon of the ${cls.id}'s (${ofStyle.join(', ')})`);
  }
  const oneHander = oneHanders[0] ?? null;
  const weapon = base ?? ofStyle[0] ?? null;
  const gear: Gear = {
    ...worn,
    weapon,
    twoHanded: style === 'twoHanded',
    shield: style === 'shield',
    offWeapon: style === 'dual' ? (base ?? oneHander) : null,
  };
  const holdsOff = style !== 'shield' || Boolean(cls.bases?.offhand?.length);
  const can = weapon !== null && (style !== 'dual' || cls.dualWield) && holdsOff;
  // (a class of one loadout has no style, whatever it holds: the ranger's bows are two-handers, and `lab weapons
  // --class ranger` stopped at its first bow)
  const held = weaponStyle(cls, gear);
  const holds = held === null || held === style || (held === 'crossbow' && style === 'twoHanded');
  if (!can || !holds) throw new Error(`lab: --gear ${style}: the ${cls.id} can't hold that`);
  return gear;
}

/** A class's weapon bases, its two-handers and the rest. */
function handedBases(cls: ClassDef): { twoHanders: string[]; oneHanders: string[] } {
  const twoHanders = cls.twoHanded ?? [];
  const oneHanders = cls.bases?.weapon?.filter((each) => !twoHanders.includes(each)) ?? [];
  return { twoHanders, oneHanders };
}

/** The bases a hero of `cls` holds his weapons `style`'s way with (as `gearFor` gives them): none for a way he can't
 *  hold them. */
export function basesHeld(cls: ClassDef, style: WeaponStyle): string[] {
  if (style === 'dual' && !cls.dualWield) return [];
  if (style === 'shield' && !cls.bases?.offhand?.length) return [];
  const { twoHanders, oneHanders } = handedBases(cls);
  return style === 'twoHanded' ? twoHanders : oneHanders;
}
