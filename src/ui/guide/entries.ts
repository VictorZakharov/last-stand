// What the guide lists (`index.ts`): its sections, each one's entries read from the game's data as the guide opens, the
// list down its spine, and the places its pages stand for.
import { CLASSES, CLASS_IDS } from '../../data/classes/index';
import { BIOMES, BIOME_IDS } from '../../data/biomes';
import { G } from '../../state';
import { foePage, foes, type Foe } from './foes';
import { heroPage, pickOf, type HeroPick } from './heroes';
import { TIPS_PAGES } from './tips';
import { pic } from './parts';
import type { Who } from './portraits';

export type GuideSection = 'foes' | 'bosses' | 'heroes' | 'tips';
export const SECTIONS: { id: GuideSection; label: string }[] = [
  { id: 'foes', label: 'Foes' }, { id: 'bosses', label: 'Bosses' }, { id: 'heroes', label: 'Heroes' }, { id: 'tips', label: 'Tips' },
];

/** An entry of a section: its id, its name in the list (and the group it's listed under), a small picture, its page
 *  (a hero's of the way `pick` says). */
export interface Entry {
  id: string; label: string; group?: string; foe?: Who; glyph?: string; page: (pick: HeroPick | null) => string;
}

/** A page of the guide: an entry of a section, and on a hero's what's picked: his way to fight and his card. */
export interface Spot { section: GuideSection; entry: string; pick: HeroPick | null }

/** Whether two places are the same. */
export const sameSpot = (one: Spot | null, other: Spot | null): boolean => !!one && !!other
  && one.section === other.section && one.entry === other.entry
  && one.pick?.way === other.pick?.way && one.pick?.card === other.pick?.card;

/** What a place's page is kept by: a hero's by his way too (his cards are kept in it). */
export const pageKey = (spot: Spot): string => (spot.pick ? `${spot.entry} ${spot.pick.way}` : spot.entry);

const foeEntry = (foe: Foe): Entry =>
  ({ id: foe.id, label: foe.def.name, group: BIOMES[foe.biome].title, foe: foe.id, page: () => foePage(foe) });

function read(section: GuideSection): Entry[] {
  if (section === 'foes' || section === 'bosses') {
    const { common, bosses } = foes();
    const list = section === 'foes' ? common : bosses;
    // (by biome, then by the wave each comes in)
    return list.sort((a, b) => BIOME_IDS.indexOf(a.biome) - BIOME_IDS.indexOf(b.biome) || a.from - b.from).map(foeEntry);
  }
  if (section === 'heroes') {
    // (the hero played first)
    const mine = G.player?.cls.id;
    const ids = [...CLASS_IDS].sort((a, b) => (a === mine ? -1 : b === mine ? 1 : 0));
    return ids.map((id) => ({ id, label: CLASSES[id].name, foe: `hero:${id}` as Who,
      page: (pick) => heroPage(CLASSES[id], pick ?? undefined) }));
  }
  return TIPS_PAGES.map((tips) => ({ id: tips.id, label: tips.title, glyph: '✦', page: tips.html }));
}

const lists = new Map<GuideSection, Entry[]>();

/** A section's entries, as the game's data had them when the guide opened (`readAgain`). */
export function entries(section: GuideSection): Entry[] {
  let list = lists.get(section);
  if (!list) lists.set(section, list = read(section));
  return list;
}

/** Each section's entries read from the data again as they're next asked for. */
export const readAgain = (): void => lists.clear();

/** The place of `entry` in `section`, its first where it has none of that name. */
export function spotOf(section: GuideSection, entry = ''): Spot {
  const list = entries(section);
  const id = list.find((each) => each.id === entry)?.id ?? list[0]?.id ?? '';
  return { section, entry: id, pick: section === 'heroes' && id ? { ...pickOf(CLASSES[id]) } : null };
}

/** The list's picture of an entry: a foe's or a hero's, else its glyph. */
const badge = (entry: Entry): string =>
  (entry.foe ? pic(entry.foe, 'gd-mini') : `<span class="gd-glyph">${entry.glyph ?? ''}</span>`);

/** The list of `section`'s entries, under their groups' names. */
export function listOf(section: GuideSection): HTMLElement {
  const nav = document.createElement('nav');
  const list = entries(section);
  nav.className = `gd-entries${list.length > 8 ? ' long' : ''}`;
  nav.setAttribute('aria-label', 'Entries');
  let html = '', group = '';
  for (const entry of list) {
    if (entry.group && entry.group !== group) { group = entry.group; html += `<div class="gd-group">${group}</div>`; }
    html += `<button class="gd-entry" data-ge="${entry.id}">${badge(entry)}<span>${entry.label}</span></button>`;
  }
  nav.innerHTML = html;
  return nav;
}
