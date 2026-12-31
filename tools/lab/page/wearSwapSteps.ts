// `lab wearswaps`'s steps (wearSwaps.ts runs them): each a warrior's gear and stores laid out, one drag or click as a
// player makes it, and what the wearing rules (src/loot/wear.ts) make of it.
import type { Slot } from '../../../src/types';

/** the inventory's cell the piece a step drags or clicks stands in */
export const TARGET_CELL = 1;
/** the inventory's cell left empty where a step has one free */
export const FREE_CELL = 6;

/** The pieces the steps wear and drag, by name, each a warrior's of its base. */
export const PIECES = {
  sword: ['weapon', 'Sword'],
  axe: ['weapon', 'Axe'],
  greatsword: ['weapon', 'Greatsword'],
  shield: ['offhand', 'Shield'],
  helm: ['head', 'Helm'],
  otherHelm: ['head', 'Greathelm'],
} as const satisfies Record<string, readonly [Slot, string]>;
/** Warrior equipment selected for a drag step. */
export type Piece = keyof typeof PIECES;

/** An end of a drag or a click: an equipment slot, or the inventory's target cell. */
export type End = { slot: Slot } | 'cell';

/** One drag or click, the gear before and what the rules make of it. */
export interface Step {
  name: string;
  /** what he wears before, by slot */
  worn: Partial<Record<Slot, Piece>>;
  /** the stored piece in the target cell */
  stored: Piece;
  /** whether the inventory has a free cell (FREE_CELL) or is full */
  oneFree: boolean;
  /** the stash full of rings (else empty) */
  stashFull?: boolean;
  /** the inventory shown alone, away from the chest (the stash not open) */
  away?: boolean;
  /** a drag from here to `to`; or with no `to`, a click here */
  from: End;
  to?: End;
  /** what he wears after, by slot (none: as before, refused) */
  wears?: Partial<Record<Slot, Piece>>;
  /** where pieces taken off stand after, by the inventory's cell */
  cells?: Record<number, Piece>;
  /** a piece taken off that goes to the stash */
  stashed?: Piece;
  /** what's said over the hero (a click refused for want of a cell) */
  says?: string;
  /** pictured while a drag is held, or the screen after a click */
  picture?: string;
}

/** a warrior's sword and shield worn */
const SWORD_AND_SHIELD = { weapon: 'sword', offhand: 'shield' } as const;

/** Order of equipment changes with a full inventory. */
export const STEPS: Step[] = [
  {
    name: 'a worn helm dragged onto a stored helm, the inventory full: the two change places',
    worn: { ...SWORD_AND_SHIELD, head: 'helm' }, stored: 'otherHelm', oneFree: false,
    from: { slot: 'head' }, to: 'cell',
    wears: { ...SWORD_AND_SHIELD, head: 'otherHelm' }, cells: { [TARGET_CELL]: 'helm' },
    picture: 'worn-onto-stored',
  },
  {
    name: 'a two-hander onto the weapon slot over a sword and shield, the inventory and the stash full: refused',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: false, stashFull: true,
    from: 'cell', to: { slot: 'weapon' },
  },
  {
    name: 'a two-hander onto the weapon slot over a sword and shield, one cell free: both come off',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: true,
    from: 'cell', to: { slot: 'weapon' },
    wears: { weapon: 'greatsword' }, cells: { [TARGET_CELL]: 'sword', [FREE_CELL]: 'shield' },
  },
  {
    name: 'a two-hander onto the weapon slot, the inventory full, at the chest: the shield goes to the open stash',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: false,
    from: 'cell', to: { slot: 'weapon' },
    wears: { weapon: 'greatsword' }, cells: { [TARGET_CELL]: 'sword' }, stashed: 'shield',
  },
  {
    name: 'a two-hander onto the weapon slot, the inventory full, away from the chest: refused (the stash not open)',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: false, away: true,
    from: 'cell', to: { slot: 'weapon' },
  },
  {
    name: 'a two-hander clicked, the inventory full, away from the chest: refused, said',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: false, away: true,
    from: 'cell', says: 'Inventory full',
  },
  {
    name: 'a worn helm clicked off, the inventory full: it stays on, said',
    worn: { ...SWORD_AND_SHIELD, head: 'helm' }, stored: 'otherHelm', oneFree: false, away: true,
    from: { slot: 'head' }, says: 'Inventory full', picture: 'worn-clicked-full',
  },
  {
    name: 'a shield onto the off-hand beside a worn two-hander, the inventory full: the two-hander in its cell',
    worn: { weapon: 'greatsword' }, stored: 'shield', oneFree: false,
    from: 'cell', to: { slot: 'offhand' },
    wears: { offhand: 'shield' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a one-hander onto the weapon slot over a worn two-hander, the inventory full: the two change places',
    worn: { weapon: 'greatsword' }, stored: 'sword', oneFree: false,
    from: 'cell', to: { slot: 'weapon' },
    wears: { weapon: 'sword' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a worn shield dragged onto a stored two-hander, one cell free: it goes on, both hands come off',
    worn: SWORD_AND_SHIELD, stored: 'greatsword', oneFree: true,
    from: { slot: 'offhand' }, to: 'cell',
    wears: { weapon: 'greatsword' }, cells: { [TARGET_CELL]: 'shield', [FREE_CELL]: 'sword' },
  },
  {
    name: 'a worn two-hander dragged onto a stored shield, the inventory full: the shield goes on',
    worn: { weapon: 'greatsword' }, stored: 'shield', oneFree: false,
    from: { slot: 'weapon' }, to: 'cell',
    wears: { offhand: 'shield' }, cells: { [TARGET_CELL]: 'greatsword' },
  },
  {
    name: 'a worn main-hand sword dragged onto the off-hand\'s axe: the hands change',
    worn: { weapon: 'sword', offhand: 'axe' }, stored: 'helm', oneFree: false,
    from: { slot: 'weapon' }, to: { slot: 'offhand' },
    wears: { weapon: 'axe', offhand: 'sword' },
  },
];
