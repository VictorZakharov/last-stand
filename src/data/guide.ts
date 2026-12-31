import { SWORD_CARRY } from './sword';

// The guide's words (ui/guide/): what a figure can't say, how to fight each foe, how to play each hero. No figure is
// written here: the guide takes every number from the game's data as it renders (life, damage, cooldowns...), so
// these notes say how and why, never how much. A foe without a note fails the typecheck (its file in data/foes/, `FoeEntry`); a skill,
// class or weapon style without one still shows from its data, and a dev build warns of it (`ui/guide/index.ts`).
// Any change adding or changing a foe, boss, skill, weapon style, item base or mechanic updates these notes in the
// same PR (root AGENTS.md); the tips' own words are in ui/guide/tips.ts, written round the figures they show.
import { FOE_ENTRIES, type EnemyId } from './enemies';


/** How to fight a foe: what it does in a sentence or two, what makes it dangerous, where it's weak, how to beat it,
 *  and a word for each hero (by class id) where one plays it otherwise. */
export interface FoeNote {
  /** its part in a wave, in a few words */
  role: string;
  does: string;
  strengths: string[];
  weaknesses: string[];
  beat: string[];
  /** a hero's own way with it, by class id */
  vs?: Record<string, string>;
}

/** Every foe a wave can bring (the training dummy is no foe): each foe's note is in its file in data/foes/. */
export const FOE_NOTES = Object.fromEntries(
  Object.entries(FOE_ENTRIES).filter(([, entry]) => entry.note).map(([id, entry]) => [id, entry.note]),
) as Record<Exclude<EnemyId, 'dummy'>, FoeNote>;


/** What every foe's way of fighting means for you, by its `ai` (each foe's page says it, with its figures). */
export const AI_NOTES: Record<string, string> = {
  melee: 'Walks up and strikes whoever it is after once in reach.',
  ranged: 'Keeps its distance and throws from afar, backing off when you close in.',
  slam: 'Slams the ground in front of it once in reach, a ring on the floor marking where first.',
  boss: 'Slams all round itself up close, looses volleys at range, and calls help.',
  bellWarden: 'Hovers where it rose and tolls from there, a short ring of sound that stuns whoever is close; its ghost dives at whoever comes near, and it raises the dead round it now and then.',
  cantor: 'Floats at a distance and chants: bone hands rise under you, a dirge of rings marches out, its choir rings the fight in, gravestones rise and stay, its guards ward it.',
  stag: 'Charges along a lane it burns onto the floor, leaving fire behind; up close, sweeps or tosses with its antlers.',
  rootmother: 'Rooted in the middle of the arena: sends creeping vines, hurls branches where you are running (in pairs, and a rain of four later), flings seed pods, raises thorns round her trunk, and burrows under the floor to rise near a hero far off.',
  seedpod: 'Lies where it lands and hatches into Thornlings unless popped.',
  bigpod: 'Lies where it lands and hatches into a Mossback unless popped: it takes several hits.',
  sentinel: 'Sleeps as a statue till its turn, then walks at you: up close it slams or sweeps an arc burnt onto the floor first; further off it throws a stone at where you stand, its landing ringed.',
  deepstone: 'Its lantern fires a tracking beam. Take cover behind a pillar or face it with a raised shield. Dodge the shard lanes, falling lights and rolling runes. Up close it alternates a sweep with a heavy slam. Leave the gold ring before its fists land.',
};

/** A weapon way of holding the warrior's gear (or any class whose skills follow its gear): its name, how it plays,
 *  its good and bad sides. The skills each brings come from the class data. */
export interface StyleNote {
  name: string;
  /** its name on its tab, where shorter */
  tab?: string;
  /** how it's fought with, in a sentence or two */
  how: string;
  /** two or three of each, a few words long: they stand side by side under the tabs */
  strengths: string[];
  weaknesses: string[];
  /** the rest of what there is to know, listed with the hero's tips while the style is shown */
  more?: string[];
}

/** The ways of holding gear the guide shows for a class with gear-driven skills, each tried with gear made from its
 *  bases (`ui/guide/heroes.ts`): one shows only where it gives a loadout another hasn't already. */
export interface StyleTry { id: string; weapon?: 'one' | 'two'; off?: 'shield' | 'one'; /** the base held */ base?: string }
export const STYLE_TRIES: StyleTry[] = [
  { id: 'shield', weapon: 'one', off: 'shield' },
  { id: 'twoHanded', weapon: 'two' },
  { id: 'dual', weapon: 'one', off: 'one' },
  { id: 'oneHanded', weapon: 'one' },
  { id: 'shieldBare', off: 'shield' },
  { id: 'bare' },
];

/** The same for the ranger, whose crossbow has skills of its own (`SkillDef.holds`). */
export const BOW_TRIES: StyleTry[] = [{ id: 'bow', weapon: 'two' }, { id: 'crossbow', weapon: 'two', base: 'Crossbow' }];

export const STYLE_NOTES: Record<string, StyleNote> = {
  bow: {
    name: 'Bow',
    how: 'Hold to draw, let go to loose: the fuller the draw, the harder the shot.',
    strengths: ['Quick to shoot again.', 'Briarflight looses a broad fan at a pack.', 'Hailfletch reaches behind other foes.'],
    weaknesses: ['A shot drawn short is weak.', 'A full draw needs time and room.', 'You stand still while Hailfletch falls.'],
    more: ['An Ember Bow\'s full draw burns. Every other bow shoots the same way: its base only sets its look.'],
  },
  crossbow: {
    name: 'Crossbow',
    how: 'Tap to fire at full power, then wait out the reload. Full Auto and Powderhead are its own.',
    strengths: ['No draw to hold.', 'Every hit lands 3% harder than a bow\'s.', 'You can walk while Full Auto fires.'],
    weaknesses: ['Long reloads between shots.', 'It is heavy: you walk 3% slower.', 'Full Auto sprays wider as you hold it.'],
    more: ['Full Auto and Powderhead take the places of Briarflight and Hailfletch, and the crossbow keeps a loadout of its own.', 'Full Auto strikes only the first foe in its way.'],
  },
  shield: {
    name: 'Weapon and shield',
    tab: 'With shield',
    how: 'The safest way to fight. The shield can turn a blow by itself, and raised it stops almost everything.',
    strengths: ['Raise Shield covers your whole front.', 'More armour, and a chance to block every hit.'],
    weaknesses: ['The least damage of the armed styles.', 'Too big a blow staggers you.', 'Blows from behind still land.'],
  },
  twoHanded: {
    name: 'Two-handed weapon',
    tab: 'Two-handed',
    how: 'Slow, huge blows. Greatswords sweep, Greataxes rise and dip, and a Maul sends small foes staggering.',
    strengths: ['Each blow hits much harder.', 'Thunder Crescent reaches far down a line.', 'Rolls a bigger damage bonus.'],
    weaknesses: ['No block at all.', 'Slow swings leave you open between them.'],
    more: ['A Greataxe can deal impact and cutting damage in one hit. A Maul deals impact alone.', 'A small foe hit by a Maul staggers off the way it swings and stands stunned, longer the harder the blow.'],
  },
  dual: {
    name: 'A weapon in each hand',
    tab: 'Pair',
    how: 'Fast cuts from both sides. Cross the blades on one foe, or turn as you swing to sweep a pack.',
    strengths: ['The quickest attacks, and the most Energy back.', 'Twin Fangs closes a gap at once.'],
    weaknesses: ['No block.', 'Light blows knock foes back less.'],
    more: ['A side cut comes from the hand on that side. A poke, an upswing or an overhead blow comes from both together.', 'A miss breaks the chain.'],
  },
  oneHanded: {
    name: 'A lone one-handed weapon',
    tab: 'One-handed',
    how: 'One weapon, and a hand free to seize a foe: Turnabout spins it round and opens its back to you.',
    strengths: ['Turnabout opens a foe\'s back to one heavy blow.', 'With the sword put away you run freely.'],
    weaknesses: ['No block.', 'Turnabout takes one foe at a time.'],
    more: [`With a Sword, tap to draw, then tap again to attack, or hold from the start to do both. After ${SWORD_CARRY.idle} seconds without attacking you put it away and can run again.`],
  },
  shieldBare: {
    name: 'Shield and no weapon',
    tab: 'Shield alone',
    how: 'A shield on one arm and an empty fist. The safest way to fight, and the slowest to kill.',
    strengths: ['Everything a shield blocks, blocked.', 'Punches that keep your Energy coming.'],
    weaknesses: ['The lightest blows of any style.', 'Short reach: stand right on top of a foe.'],
  },
  bare: {
    name: 'Bare hands',
    tab: 'Fists',
    how: 'Blows given or taken build Frenzy: you hit faster and heal, but take more damage. Wrath spends it.',
    strengths: ['Frenzy heals you as you hit.', 'Raised fists halve blows from the front.', 'Pounce and Bloodrush close gaps.'],
    weaknesses: ['Your guard drops as you strike.', 'A short reach.', 'High Frenzy leaves you fragile.'],
    more: [
      'Frenzy: the pips over your skill bar. Stop hitting and being hit and it drains away. Full, your Health regenerates twice as fast and Bloodrush has no cooldown.',
      'Guard: your fists come up after you strike or are hurt, and whenever a foe is close. Blows from the front do 50% less, 25% less while you hold a punch charged, nothing less while you strike.',
      'Face a caster with your guard up and an incoming bolt is knocked back, one every half second.',
      'Technique pays: arm\'s length, a step in and a swing of the aim each add damage and critical chance.',
      'With both hands empty you move 10% faster.',
    ],
  },
};

/** A mage's staff school (or none): how the spell it gives plays. */
export interface SchoolNote { how: string; strengths: string[]; weaknesses: string[] }

export const SCHOOL_NOTES: Record<string, SchoolNote> = {
  arcane: {
    how: 'Quick bolts that seek a foe, then split to find more. Steady damage that needs little aim.',
    strengths: ['Bolts seek: you hardly need to aim.', 'Splits spread damage over a pack.', 'Fast to cast, easy to move between shots.'],
    weaknesses: ['Each bolt is light: slow against a boss.'],
  },
  fire: {
    how: 'A slow, heavy orb that bursts where it lands and may set everything round it alight.',
    strengths: ['The best spell against packs: a big burst on every foe it reaches.', 'Burning keeps hurting after the hit.'],
    weaknesses: ['Slow to cast: you stand still for it.', 'The orb flies straight: it can miss a moving foe.'],
  },
  lightning: {
    how: 'Hold to charge, let go to strike. A longer hold hits harder and wider, and dazes the foe at its middle.',
    strengths: ['A full charge is the mage\'s hardest hit.', 'Dazes: stops an attack in its tracks.', 'Strikes at once, where you aim.'],
    weaknesses: ['Taps are weak: it wants patience.', 'Elites and bosses are not dazed.'],
  },
  healing: {
    how: 'A beam that heals the ally nearest your aim, or you with none before you. A support staff for co-op.',
    strengths: ['Keeps a whole party standing.', 'Heals you alone too.'],
    weaknesses: ['Deals no damage: your other keys must do the killing.'],
  },
  bare: {
    how: 'Void Lance, cast from your bare hands. Bind it to two keys and hold both for a stronger lance.',
    strengths: ['Both hands together hit harder than one.'],
    weaknesses: ['Drains Energy fast, and you move slowly while channelling.', 'No staff damage bonus.'],
  },
};

export { CLASS_NOTES, type ClassNote, type ComboNote } from './heroNotes';
