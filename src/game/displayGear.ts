// Only the shapes and colours on the furniture travel to visitors. No item ids, names, rolls or storage.
import { CLASS_IDS, CLASSES } from '../data/classes/index';
import type { Layout } from '../data/furniture';
import { heroColour, type HeroColourId } from '../data/heroColours';
import { RARITIES, SLOT_INFO } from '../data/items';
import { SCHOOLS } from '../data/schools';
import { gearOf } from '../loot/items';
import { peekProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import { G } from '../state';
import type { Gear, Profile } from '../types';

export const BAYS = ['mage', 'warrior', 'ranger'];
export interface Outfit { hero: string; gear: Gear; dye: HeroColourId | null }
export interface Exhibits { active: string; outfits: Outfit[] }

const fabrics = ['Runed', 'Scholarly', 'Timeless', 'Warded', 'Keen', 'Swift', 'Ruinous', 'Savage', 'Vampiric'];
const slots = ['weapon', 'head', 'chest', 'hands'] as const;
function visibleParts(hero: string, source: Gear, dye: HeroColourId | null, weapon: boolean, suit: boolean): Outfit {
  const cls = CLASSES[hero];
  const bases: NonNullable<Gear['bases']> = {}, rarity: Gear['rarity'] = {};
  for (const slot of slots) {
    if (slot === 'weapon' ? !weapon : !suit) continue;
    const base = source.bases?.[slot], grade = source.rarity?.[slot];
    if (base && (cls.bases?.[slot] ?? SLOT_INFO[slot].bases).includes(base)) {
      bases[slot] = base;
      if (grade && RARITIES.some(r => r.id === grade)) rarity[slot] = grade;
    }
  }
  const school = source.school;
  return { hero, dye: suit ? heroColour(dye)?.id ?? null : null, gear: {
    weapon: bases.weapon ?? null, twoHanded: !!bases.weapon && !!cls.twoHanded?.includes(bases.weapon),
    shield: false, offWeapon: null, helm: !!bases.head, chest: !!bases.chest, hands: !!bases.hands, bases, rarity,
    chestName: bases.chest && fabrics.find(word => source.chestName === word || source.chestName?.startsWith(word + ' ')),
    school: bases.weapon && cls.schools && typeof school === 'string' && Object.hasOwn(SCHOOLS, school) ? school : null,
  } };
}

let last: Exhibits | undefined;
let lastProfile: Profile | undefined;
let previous: Profile['equipped'] = {};
let previousDye: HeroColourId | null;
let lastSlot = 0;

export function ownExhibits(): Exhibits {
  const p = G.profile, dye = G.player.colour;
  if (last && lastSlot === saveSlot() && lastProfile === p && previousDye === dye
    && slots.every(slot => previous[slot] === p.equipped[slot])) return last;
  previous = { ...p.equipped };
  previousDye = dye;
  lastProfile = p;
  lastSlot = saveSlot();
  const outfits: Outfit[] = [];
  for (const hero of BAYS) {
    const profile = hero === p.classId ? p : peekProfile(hero, lastSlot);
    if (profile) outfits.push(visibleParts(hero, gearOf(CLASSES[hero], profile.equipped), dye, true, hero === p.classId));
  }
  return last = { active: p.classId, outfits };
}

export function exhibitsForGuests(layout: Layout, source: Exhibits): Exhibits {
  const placed = (id: 'rack' | 'weaponCase' | 'armour') => !!layout[id] && !layout[id].stored;
  const rack = placed('rack'), glass = placed('weaponCase'), stand = placed('armour');
  const outfits: Outfit[] = [];
  for (const outfit of source.outfits) {
    const active = outfit.hero === source.active;
    if (rack || active && (glass || stand)) {
      outfits.push(visibleParts(outfit.hero, outfit.gear, outfit.dye, rack || active && glass, active && stand));
    }
  }
  return { active: source.active, outfits };
}

export function readExhibits(input: unknown): Exhibits | null {
  const shown = input as Exhibits;
  if (!shown || !CLASS_IDS.includes(shown.active) || !Array.isArray(shown.outfits) || shown.outfits.length > BAYS.length) return null;
  const outfits: Outfit[] = [];
  for (const look of shown.outfits) {
    if (!look || !BAYS.includes(look.hero) || outfits.some(o => o.hero === look.hero) || !look.gear
      || look.gear.chestName !== undefined && typeof look.gear.chestName !== 'string') return null;
    outfits.push(visibleParts(look.hero, look.gear, look.dye, true, look.hero === shown.active));
  }
  return { active: shown.active, outfits };
}
