// What each of a class's keys casts by default, read from its data (`src/data/classes/<class>.ts`) as the game reads
// it (`src/loot/loadout.ts` `defaultLoadout`: a key gets the last skill listing it), with what the same key casts
// with other gear beside it: a staff's school, a shield, a two-handed weapon, a weapon in each hand, a crossbow. The
// few words under each skill are this file's own (`NOTES`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES } from './skills.mjs';

/** The skills cast by holding the attack: on the bar with no key of their own. */
export const BY_ATTACK = new Set(['powerStrike']);

/** the mouse's buttons and the row's keys, in the order they're drawn */
export const MOUSE_KEYS = ['mouse0', 'mouse2'];
/** Keyboard labels in skill bar order. */
export const ROW_KEYS = ['1', '2', '3', '4', 'q'];

/** a skill as the data lists it: its key, impl and name on its first line */
const KEYED = /key: '(\w+)', impl: '(\w+)', name: '([^']+)'/g;
const SCHOOL = /school: '(\w+)'/;
const NEEDS = /needs: '(\w+)'/;
const SWAP = /swap: '(\w+)'/;
const FALLBACK = /fallback: \{([^}]*)\}/;
const PAIR = /(\w+): '(\w+)'/g;
const HOLDS = /holds: '(\w+)'/;
const HELD = /channel: true|draw: /;
/** a shot let go at full power on a tap, however long its key is held */
const TAPPED = /snap: true/;
const ACCENT = /accent: '(#[0-9a-fA-F]{6})'/;
/** (the class's own name comes before its skills') */
const CLASS_NAME = /(?<!_)name: '([^']+)'/;

/** the gear a skill is cast with, as the diagram says it */
const WITH = {
  arcane: 'Arcane staff',
  fire: 'Fire staff',
  lightning: 'Lightning staff',
  healing: 'Healing staff',
  shield: 'With a shield',
  twoHanded: 'Two-handed weapon',
  dual: 'A weapon in each hand',
  oneHanded: 'One-handed weapon alone',
  // (a skill of any weapon's, `armed`, needs no word; with both hands empty the warrior fights with his fists)
  armed: '',
  weapon: '',
  bare: 'Empty hands',
  fist: 'No weapon',
  crossbow: 'Crossbow',
};

/** a few words on each skill, by impl */
export const NOTES = {
  splinterBolt: 'Seeking bolts that split on impact',
  cinderburst: 'A bursting orb that sets foes alight',
  stormcall: 'Charged lightning that dazes',
  lifethread: 'A beam that heals an ally, or you',
  voidLance: 'A piercing beam of raw arcana',
  starfall: 'Crystals crash onto an area',
  glacialNova: 'Freeze every foe around you',
  maelstrom: 'A vortex that drags foes in',
  blink: 'Aim, let go: cross there unharmed',
  potion: 'Restore Health',
  cleave: 'A wide sweep that restores Energy',
  raiseShield: 'Block every blow from the front',
  crescent: 'Lightning torn along the ground',
  turnabout: 'Seize a foe and turn its back to you',
  twinFangs: 'Lunge and strike with both blades',
  tempest: 'Spin, shredding all around you',
  bullRush: 'Charge, sweeping foes along',
  powerStrike: 'Hold left click: a crushing blow',
  ironBellow: 'Hurl foes back and gain a ward',
  savageFists: 'Quick punches that build Frenzy',
  pounce: 'Leap onto a foe and pin it',
  rampage: 'A flurry of punches as you walk',
  bloodrush: 'Dash through a line of foes',
  wrath: 'Spend all Frenzy in one blow',
  unchained: 'Frenzy holds and climbs to 15',
  nockShot: 'Draw further for a harder shot',
  fanShot: 'Five arrows loosed in a fan',
  powderhead: 'A bolt that sticks, then blows up',
  rattlebox: 'A stream of bolts as you walk',
  piercingShot: 'An arrow through every foe in line',
  arrowRain: 'Showers of arrows over an area',
  quarryMark: 'Marked foe takes 25% more damage',
  hedgeward: 'A thorny wall that blocks foes',
  snarebloom: 'Vines that root foes where it lands',
  strawman: 'A decoy that draws foes off you',
};

/**
 * A skill a key casts: its impl, its name, whether its key is held, the gear it's cast with (if it matters), and
 * whether that gear's skill takes the place of the one before it (`SkillDef.swap`: the crossbow's for the bow's).
 * @typedef {{ impl: string, name: string, held: boolean, gear: string, swapped?: boolean }} Bound
 */

/**
 * A class's name, accent and what each key casts (more than one where the gear held decides).
 * @typedef {{ name: string, accent: string, keys: Map<string, Bound[]> }} ClassKeys
 */

/**
 * One skill's entry in the data: its key, impl, name and the text of its entry.
 * @typedef {{ key: string, impl: string, name: string, text: string }} Block
 */

/**
 * Each skill's key, impl, name and the text of its entry in the data, in the data's order.
 * @param {string} source
 * @returns {Block[]}
 */
export function blocksOf(source) {
  const found = [...source.matchAll(KEYED)];
  return found.map((match, index) => {
    const end = index + 1 < found.length ? found[index + 1].index : source.length;
    return { key: match[1], impl: match[2], name: match[3], text: source.slice(match.index, end) };
  });
}

/**
 * The words for the gear `id`, refusing an id this file doesn't know.
 * @param {string} id
 */
function gearWords(id) {
  if (!(id in WITH)) {
    throw new Error(`no words for the gear ${id}: add it to WITH in keyData.mjs`);
  }
  return WITH[id];
}

/**
 * Whether the key of `text`'s skill is held: a channel or a drawn shot, read as the skill is of itself, not as a
 * weapon's style changes it (`styles`, after it).
 * @param {string} text
 */
function isHeld(text) {
  const [own] = text.split('styles: {');
  return HELD.test(own) && !TAPPED.test(own);
}

/**
 * A block as what its key casts, cast with `gear`.
 * @param {Block} block @param {string} gear
 * @returns {Bound}
 */
function boundOf(block, gear) {
  return { impl: block.impl, name: block.name, held: isHeld(block.text), gear };
}

/**
 * The skill `impl` that takes another's place on its key with the weapon it's held to.
 * @param {string} impl @param {Block[]} blocks
 * @returns {Bound}
 */
function swappedIn(impl, blocks) {
  const block = blocks.findLast((each) => each.impl === impl);
  return { ...boundOf(block, gearWords(HOLDS.exec(block.text)[1])), swapped: true };
}

/**
 * What `key` casts by default: the last skill listing it, and with it what the same key casts with other gear
 * (every school's spell of that key; the skill that swaps with it; the skill's fallbacks).
 * @param {string} key @param {Block[]} blocks
 * @returns {Bound[]}
 */
export function boundFor(key, blocks) {
  const listed = blocks.filter((block) => block.key === key);
  if (!listed.length) {
    return [];
  }
  const schooled = listed.filter((block) => SCHOOL.test(block.text));
  if (schooled.length) {
    return schooled.reverse().map((block) => boundOf(block, gearWords(SCHOOL.exec(block.text)[1])));
  }
  const last = listed[listed.length - 1];
  const needs = NEEDS.exec(last.text);
  const bound = [boundOf(last, needs ? gearWords(needs[1]) : '')];
  const swap = SWAP.exec(last.text);
  if (swap) {
    bound.push(swappedIn(swap[1], blocks));
  }
  const fallback = FALLBACK.exec(last.text);
  const pairs = fallback ? [...fallback[1].matchAll(PAIR)] : [];
  for (const [, gear, other] of pairs) {
    const otherBlock = blocks.findLast((block) => block.impl === other);
    bound.push(boundOf(otherBlock, gearWords(gear)));
  }
  return bound;
}

/**
 * A class's keys, from the text of its data file.
 * @param {string} source
 * @returns {ClassKeys}
 */
export function keysIn(source) {
  const blocks = blocksOf(source);
  const keys = new Map([...MOUSE_KEYS, ...ROW_KEYS].map((key) => [key, boundFor(key, blocks)]));
  return { name: CLASS_NAME.exec(source)[1], accent: ACCENT.exec(source)[1], keys };
}

/**
 * `classId`'s keys, from its data file.
 * @param {string} classId
 * @returns {ClassKeys}
 */
export function classKeys(classId) {
  return keysIn(readFileSync(join(CLASSES, `${classId}.ts`), 'utf8'));
}
