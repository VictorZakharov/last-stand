// Each class's looks a player picks between (the hall of heroes' Look page, ui/heroLook.ts): a face and its hair,
// the first the hero as he was before there were looks, every player's until he picks another; and the hair colours
// a player may give any look's hair, brows and beard instead of its own. Kept in each class's profile per save slot
// (`Profile.look`), sent to a co-op room with the hero (net/session.ts `Look.hl`).
import type { HeroWho } from '../entities/models/person/who';

/** a colour (sRGB, 0 to 1) */
type Shade = readonly [number, number, number];

export interface HeroLookDef {
  id: string;
  name: string;
  /** a line saying what sets him apart */
  blurb: string;
  /** whose head is grown for him (models/person/people) */
  face: HeroWho;
  /** his skin, which his bare hands take theirs from (models/head.ts `handSkin`) */
  skin: Shade;
  /** his own hair's colour, as his swatch shows it (ui/heroLook.ts) */
  hair: Shade;
}

/** each class's looks, by its model, the first his own */
export const HERO_LOOKS: Record<'warrior' | 'mage' | 'ranger', readonly HeroLookDef[]> = {
  warrior: [
    { id: 'sellsword', name: 'Sellsword', blurb: 'Long dark hair, a week of stubble', face: 'warrior',
      skin: [0.822, 0.628, 0.572], hair: [0.155, 0.112, 0.07] },
    { id: 'veteran', name: 'Veteran', blurb: 'Cropped hair, a hard stare, an old scar', face: 'warrior-veteran',
      skin: [0.76, 0.54, 0.44], hair: [0.12, 0.09, 0.06] },
    { id: 'northman', name: 'Northman', blurb: 'A long mane and a full red beard', face: 'warrior-northman',
      skin: [0.8, 0.6, 0.52], hair: [0.2, 0.1, 0.045] },
    { id: 'old-soldier', name: 'Old Soldier', blurb: 'Greying, lined, his hair swept back', face: 'warrior-elder',
      skin: [0.74, 0.55, 0.45], hair: [0.2, 0.17, 0.14] },
  ],
  mage: [
    { id: 'scholar', name: 'Scholar', blurb: 'Clean-shaven, his hair kept short', face: 'mage',
      skin: [0.66, 0.495, 0.405], hair: [0.15, 0.085, 0.055] },
    { id: 'wanderer', name: 'Wanderer', blurb: 'A short dark beard, his hair swept back', face: 'mage-wanderer',
      skin: [0.66, 0.495, 0.405], hair: [0.15, 0.085, 0.055] },
    { id: 'sage', name: 'Sage', blurb: 'Grey, a full beard and long hair', face: 'mage-sage',
      skin: [0.66, 0.495, 0.405], hair: [0.3, 0.29, 0.27] },
  ],
  ranger: [
    { id: 'woodsman', name: 'Woodsman', blurb: 'A short full beard, his hair swept back', face: 'ranger',
      skin: [0.72, 0.5, 0.38], hair: [0.1, 0.066, 0.045] },
    { id: 'tracker', name: 'Tracker', blurb: 'Younger, stubble, his hair cropped', face: 'ranger-tracker',
      skin: [0.72, 0.5, 0.38], hair: [0.1, 0.066, 0.045] },
    { id: 'elder', name: 'Woods Elder', blurb: 'Greying, his beard grown long', face: 'ranger-elder',
      skin: [0.72, 0.5, 0.38], hair: [0.22, 0.2, 0.18] },
  ],
};

/** A hair colour a player may pick: its name, its colour as his hair is drawn (sRGB 0..1: a
 *  dark brown is 0.1) and its swatch as it reads lit. */
export interface HairColour { id: string; name: string; rgb: readonly [number, number, number]; swatch: string }

export const HAIR_COLOURS: readonly HairColour[] = [
  { id: 'black', name: 'Black', rgb: [0.035, 0.03, 0.028], swatch: '#1b1816' },
  { id: 'dark-brown', name: 'Dark brown', rgb: [0.1, 0.066, 0.045], swatch: '#3d2a1d' },
  { id: 'brown', name: 'Brown', rgb: [0.19, 0.115, 0.065], swatch: '#6b4428' },
  { id: 'auburn', name: 'Auburn', rgb: [0.27, 0.1, 0.05], swatch: '#86351c' },
  { id: 'ginger', name: 'Ginger', rgb: [0.4, 0.17, 0.06], swatch: '#b85a24' },
  { id: 'blond', name: 'Blond', rgb: [0.4, 0.31, 0.17], swatch: '#c9a464' },
  { id: 'grey', name: 'Grey', rgb: [0.3, 0.29, 0.28], swatch: '#8e8a86' },
  { id: 'white', name: 'White', rgb: [0.41, 0.41, 0.4], swatch: '#d8d6d0' },
];

/** A hero's look as kept and sent: the look's id (`HeroLookDef.id`) and the hair colour picked (null: the look's own). */
export interface HeroLook { preset: string; hair: string | null }

/** the looks of class model `model` (none for a model without any) */
export const looksOf = (model: string): readonly HeroLookDef[] => HERO_LOOKS[model as keyof typeof HERO_LOOKS] ?? [];

/** Model `model`'s look `id`, or his first where it's none of his (a look renamed or taken out, a malformed message). */
export function lookDef(model: string, id: string | null | undefined): HeroLookDef | null {
  const looks = looksOf(model);
  return looks.find((l) => l.id === id) ?? looks[0] ?? null;
}

/** The look whose head `who`'s is. */
export const lookOfFace = (who: HeroWho): HeroLookDef =>
  Object.values(HERO_LOOKS).flat().find(({ face }) => face === who) ?? HERO_LOOKS.warrior[0];

/** The hair colour `id` names, or null (the look's own). */
export const hairColour = (id: string | null | undefined): HairColour | null => HAIR_COLOURS.find((c) => c.id === id) ?? null;

/** `v` read as a look of model `model` (a profile's, a message's): a known look and a known colour, else his first and
 *  his own colour. */
export function lookOf(model: string, v: unknown): HeroLook {
  const o = (v && typeof v === 'object' ? v : {}) as { preset?: unknown; hair?: unknown };
  return {
    preset: lookDef(model, typeof o.preset === 'string' ? o.preset : null)?.id ?? '',
    hair: hairColour(typeof o.hair === 'string' ? o.hair : null)?.id ?? null,
  };
}
