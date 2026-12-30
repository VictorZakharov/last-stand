// A hero's ways to fight, as the guide's page shows them (`heroes.ts`): what he holds decides his skills, so each way
// is a set of gear made from his own bases, the loadout it gives him and its words from data/guide.ts. The warrior's
// are his hands (a shield, a great weapon...), the ranger's a bow or a crossbow, the mage's his staff's school.
import { BOW_TRIES, SCHOOL_NOTES, STYLE_NOTES, STYLE_TRIES, type StyleTry } from '../../data/guide';
import { SCHOOLS } from '../../data/schools';
import { basesFor, gearOf, makeItem } from '../../loot/items';
import { defaultLoadout, weaponStyle, type Loadout } from '../../loot/loadout';
import type { ClassDef, Item, Profile } from '../../types';

export interface HeroWay {
  id: string;
  /** its name on its tab, and in full */
  tab: string;
  name: string;
  how: string;
  strengths: string[];
  weaknesses: string[];
  /** what else there is to know of it, listed with the hero's tips */
  more: string[];
  /** its own colour (a staff's crystal), or none: the hero's */
  colour?: string;
  equipped: Profile['equipped'];
  /** the weapon style it is to the skills (`weaponStyle`), and the loadout it opens with */
  style: string;
  loadout: Loadout;
  /** the bases that hold him to this way: his main hand's and his other's */
  weapons: string[];
  offhands: string[];
}

/** An item of `base` for its look. */
export const sample = (cls: ClassDef, slot: Item['slot'], base: string): Item =>
  makeItem({ slot, cls, base, rarity: 'common' });

/** The gear a way's try holds, and the bases it could; none where the class has no such gear. */
function held(cls: ClassDef, way: StyleTry, bows: boolean):
  { equipped: Profile['equipped']; weapons: string[]; offhands: string[] } | null {
  const all = basesFor('weapon', cls);
  const two = all.filter((base) => cls.twoHanded?.includes(base));
  const one = all.filter((base) => !cls.twoHanded?.includes(base));
  const shields = basesFor('offhand', cls);
  if (way.off === 'one' && !cls.dualWield) return null;
  const twos = way.base ? [way.base] : two.filter((base) => !(bows && base === 'Crossbow'));
  const weapons = way.weapon === 'two' ? twos : way.weapon === 'one' ? one : [];
  const offhands = way.off === 'shield' ? shields : way.off === 'one' ? one : [];
  if ((way.weapon && !weapons.length) || (way.off && !offhands.length)) return null;
  const equipped: Profile['equipped'] = {};
  if (way.weapon) equipped.weapon = sample(cls, 'weapon', weapons[0]);
  if (way.off === 'shield') equipped.offhand = sample(cls, 'offhand', offhands[0]);
  if (way.off === 'one') equipped.offhand = sample(cls, 'weapon', offhands[0]);
  return { equipped, weapons, offhands };
}

/** The ways a class whose skills follow its gear can fight, each shown where it gives a loadout none before it has. */
function byGear(cls: ClassDef): HeroWay[] {
  const bows = cls.skills.some((skill) => skill.holds);
  const seen = new Set<string>();
  const ways: HeroWay[] = [];
  for (const way of bows ? BOW_TRIES : STYLE_TRIES) {
    const has = held(cls, way, bows);
    if (!has) continue;
    const gear = gearOf(cls, has.equipped);
    const loadout = defaultLoadout(cls, gear);
    const same = JSON.stringify(loadout);
    if (seen.has(same)) continue;
    seen.add(same);
    const style = weaponStyle(cls, gear) ?? '';
    const note = STYLE_NOTES[way.id] ?? STYLE_NOTES[style];
    const name = note?.name ?? way.id;
    ways.push({ id: way.id, tab: note?.tab ?? name, name, how: note?.how ?? '', strengths: note?.strengths ?? [],
      weaknesses: note?.weaknesses ?? [], more: note?.more ?? [], ...has, style, loadout });
  }
  return ways;
}

/** The ways of a class whose weapons have schools: a staff of each, then none at all. */
function bySchool(cls: ClassDef): HeroWay[] {
  const bases = basesFor('weapon', cls);
  return [...cls.schools!.roll, 'bare' as const].map((school) => {
    const bare = school === 'bare';
    const equipped: Profile['equipped'] = bare ? {}
      : { weapon: makeItem({ slot: 'weapon', cls, base: bases[0], school, rarity: 'common' }) };
    const note = SCHOOL_NOTES[school];
    return {
      id: school,
      tab: bare ? 'No staff' : SCHOOLS[school].name,
      name: bare ? 'No staff' : `School of ${SCHOOLS[school].name}`,
      how: note?.how ?? '', strengths: note?.strengths ?? [], weaknesses: note?.weaknesses ?? [], more: [],
      colour: bare ? cls.skills.find((skill) => skill.impl === cls.schools!.bare)?.icon.color : `#${SCHOOLS[school].color.toString(16).padStart(6, '0')}`,
      equipped, style: '', loadout: defaultLoadout(cls, gearOf(cls, equipped)),
      weapons: bare ? [] : bases, offhands: [],
    };
  });
}

const kept = new Map<string, HeroWay[]>();

/** Every way `cls` can fight, the one he starts with first (made once: the same gear gives the same loadout). */
export function waysOf(cls: ClassDef): HeroWay[] {
  let ways = kept.get(cls.id);
  if (!ways) kept.set(cls.id, ways = cls.schools ? bySchool(cls) : byGear(cls));
  return ways;
}
