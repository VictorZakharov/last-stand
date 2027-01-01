import type { Lab } from './lab';

/** Start each course with gear the chosen class can actually equip. */
export function runGear(lab: Lab) {
  switch (lab.player.cls.id) {
    case 'mage': return [['arcane', 'Staff'], ['arcane', 'Wand']] as const;
    case 'ranger': return [['twoHanded', 'Hunting Bow'], ['twoHanded', 'Crossbow']] as const;
    default: return [['twoHanded', 'Greataxe'], ['oneHanded', 'Sword']] as const;
  }
}

/** Standard loadout for an approach, a view switch or the first take of a series. */
export function runKit(lab: Lab) {
  const [[gear, weapon]] = runGear(lab);
  return { gear, weapon };
}
