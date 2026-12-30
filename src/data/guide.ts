import { SWORD_CARRY } from './sword';

// The guide's words (ui/guide/): what a figure can't say, how to fight each foe, how to play each hero. No figure is
// written here: the guide takes every number from the game's data as it renders (life, damage, cooldowns...), so
// these notes say how and why, never how much. A foe without a note fails the typecheck (its file in data/foes/, `FoeEntry`); a skill,
// class or weapon style without one still shows from its data, and a dev build warns of it (`ui/guide/index.ts`).
// Any change adding or changing a foe, boss, skill, weapon style, item base or mechanic updates these notes in the
// same PR (root AGENTS.md); the tips' own words are in ui/guide/tips.ts, written round the figures they show.
import { FOE_ENTRIES, type EnemyId } from './enemies';
import type { SkillKey } from '../types';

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
export interface StyleNote { name: string; how: string; strengths: string[]; weaknesses: string[] }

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
    how: 'Hold to draw, let go to loose: the fuller the draw, the harder the shot. Briarflight looses a fan of arrows and Hailfletch rains them on an area.',
    strengths: ['Quick to shoot again.', 'Hailfletch reaches a pack behind other foes.'],
    weaknesses: ['A shot drawn short is weak.', 'You cannot move while Hailfletch falls.'],
  },
  crossbow: {
    name: 'Crossbow',
    how: 'A click fires at once at full power, with a longer reload after it. Full Auto and Powderhead take the places of Briarflight and Hailfletch.',
    strengths: ['No draw to hold: tap and it strikes its hardest.', 'Every hit lands 3% harder than a bow\'s.', 'Powderhead blasts a whole pack.', 'You can walk while Full Auto fires.'],
    weaknesses: ['Long reloads between single shots.', 'It is heavy: you walk 3% slower.', 'Full Auto strikes only the first foe in its way, and sprays wider the longer you hold it.'],
  },
  shield: {
    name: 'Weapon and shield',
    how: 'The safest way to fight. The shield can block a blow on its own, and right click raises it to block everything from the front.',
    strengths: ['Raise Shield turns away almost anything from the front.', 'The shield adds armour and a chance to block every hit.'],
    weaknesses: ['The lowest damage of the styles.', 'A blow bigger than your guard breaks it and staggers you.', 'Blows from behind still land.'],
  },
  twoHanded: {
    name: 'Two-handed weapon',
    how: 'Greatswords sweep from side to side. Greataxes rise into a shorter arc and dip as they land. A Greataxe can deal impact and cutting damage in one hit. Mauls deal impact damage alone, and throw small foes off balance the way they swing: they stagger off a few steps and stand stunned, longer the harder the blow. Right click sends Thunder Crescent through a line of foes.',
    strengths: ['Each blow hits much harder.', 'Thunder Crescent reaches far down a line.', 'A two-hander rolls a much bigger damage bonus.'],
    weaknesses: ['No block at all.', 'Slower swings leave you open between them.'],
  },
  dual: {
    name: 'A weapon in each hand',
    how: 'Alternate fast cuts, then cross both blades on one foe or turn to sweep. Right click to lunge and strike twice with Twin Fangs.',
    strengths: ['The quickest attacks, and the most Energy back over time.', 'Twin Fangs closes a gap instantly.'],
    weaknesses: ['No block.', 'Light blows knock foes back less.'],
  },
  oneHanded: {
    name: 'A lone one-handed weapon',
    how: `Leave the other hand empty and bind any skill to right click. With a Sword, tap left click to draw. Tap again to attack, or hold from the start to draw and attack. You walk with the sword out. After ${SWORD_CARRY.idle} seconds without attacking you put it away and can run again.`,
    strengths: ['A free key for any skill you like.'],
    weaknesses: ['No block, no right-click attack of its own.'],
  },
  shieldBare: {
    name: 'Shield and no weapon',
    how: 'A shield on one arm and an empty fist: left click punches with the free hand (click for short punches, hold to charge one), a little lighter than two fists, and right click still raises the shield. The safest way to fight, if the slowest to kill.',
    strengths: ['Raise Shield and the shield\'s own chance to block, as with a weapon.', 'Punches that keep your Energy coming.'],
    weaknesses: ['The lightest blows of any style: no weapon damage behind them.', 'Short reach: you must stand right on top of a foe.'],
  },
  bare: {
    name: 'Bare hands',
    how: 'Nothing in either hand: you fight as a berserker, and the weapon skills give way to the fists\' own. Every blow that lands builds Frenzy (the pips over your skill bar), and so does every blow a foe lands on you, whatever it deals: each stack makes you attack faster and heals you for a share of the damage you deal, but you take more damage too. At full Frenzy your Health regenerates twice as fast (three times at 15 under Unchained) and Bloodrush has no cooldown, though each dash before its cooldown has run costs twice the Energy of the last. Stop hitting and being hit and it drains away. Wrath spends it all in one blow, with no cooldown. Your fists come up in a guard for a few seconds after you strike or are hurt, and whenever a foe is close: while they are up and you are not striking, blows from the front do 50% less, and 25% less while you hold a punch charged. A charged punch can be held through a Pounce or a Bloodrush and let go as you arrive. With both hands empty you move 10% faster. Face the caster to knock an incoming bolt back automatically and build Frenzy. The guard covers 10° in front of you, 5° to each side, and returns one bolt every half second. Attacking, charging a punch, using Rampage or dashing leaves you exposed.',
    strengths: ['Quick clicked punches or one charged blow that stuns, both quicker as Frenzy builds.', 'Technique pays: arm\'s length, a step in and a swing of the aim each add damage and critical chance.', 'The guard takes 50% off blows from the front while you are not striking, 25% while you charge a punch.', 'Frenzy heals you as you hit: keep hitting and you keep standing.', 'Pounce and Bloodrush get you onto a foe at once.'],
    weaknesses: ['No block: the guard only softens blows from the front, and not while you strike.', 'A short reach, and a charged blow leaves you standing still to wind it up.', 'At high Frenzy you take a lot more damage: spend it with Wrath before a big hit lands.'],
  },
};

/** A mage's staff school (or none): how the spell it gives plays. */
export interface SchoolNote { how: string; strengths: string[]; weaknesses: string[] }

export const SCHOOL_NOTES: Record<string, SchoolNote> = {
  arcane: {
    how: 'Quick seeking bolts that split on impact and find more foes. Steady, forgiving damage that needs little aim.',
    strengths: ['Bolts seek: you hardly need to aim.', 'Splits spread damage over a pack.', 'Fast to cast, easy to move between shots.'],
    weaknesses: ['Each bolt is light: slow against a boss.'],
  },
  fire: {
    how: 'A slow, heavy orb that bursts where it lands, scorching everything round it and maybe setting it alight.',
    strengths: ['The best spell against packs: a big burst on every foe it reaches.', 'Burning keeps hurting after the hit.'],
    weaknesses: ['Slow to cast: you stand still for it.', 'The orb flies straight: it can miss a moving foe.'],
  },
  lightning: {
    how: 'Hold to gather a charge, let go to strike at your aim. The longer you hold, the harder and wider it hits, and it dazes the foe at its middle.',
    strengths: ['A full charge is the strongest single hit the mage has.', 'Dazes: stops a foe\'s attack in its tracks.', 'Strikes where you aim, no travel time.'],
    weaknesses: ['Taps are weak: it wants patience.', 'Elites and bosses are not dazed.'],
  },
  healing: {
    how: 'A beam of light that heals the ally nearest your aim, or yourself with no ally before you. A support staff for co-op.',
    strengths: ['Keeps a whole party standing.', 'Heals you alone too.'],
    weaknesses: ['Deals no damage: your other keys must do the killing.'],
  },
  bare: {
    how: 'No staff at all: Void Lance is cast from your hands. Bind it to two keys and hold both for a stronger lance from both hands.',
    strengths: ['Both hands together hit harder than one.'],
    weaknesses: ['Drains Energy fast, and you move slowly while channelling.', 'No staff damage bonus.'],
  },
};

/** A loadout or a combo names skills by their `impl`; one whose skills a class doesn't have (a skill still in an open
 *  PR, or taken out) isn't shown. */
export interface LoadoutNote { name: string; keys: Partial<Record<SkillKey, string>>; why: string }
export interface ComboNote { name: string; steps: string[]; how: string }

export interface ClassNote {
  /** how the class plays, in a few sentences */
  overview: string;
  tips: string[];
  /** a skill's own advice, by `impl`, beyond what its description says */
  skills: Record<string, string>;
  loadouts: LoadoutNote[];
  combos: ComboNote[];
}

export const CLASS_NOTES: Record<string, ClassNote> = {
  warrior: {
    overview: 'The warrior fights up close and lives through what would kill anyone else. Your basic attack refills your Energy, so the more foes you hit the more skills you can use. What you hold decides several of your skills: a shield, a great weapon, a weapon in each hand, or nothing at all.',
    tips: [
      'Keep swinging: Rending Cleave restores Energy for every foe it hits, so a big pack is fuel.',
      'Bull Rush can be used while another skill winds up or is held, and the other skill carries on.',
      'Raise your shield against a big hit you see coming, not all the time: it drains Energy and slows you.',
      'Iron Bellow is both an escape (it hurls foes back) and a second Health bar. Use it before a boss slam, not after.',
      'Elites and bosses are not carried by Bull Rush, only driven back.',
      'With empty hands, never stop hitting: Frenzy drains once you go two seconds without landing a blow or taking one. Hits from Bloodrush do not count.',
    ],
    skills: {
      cleave: 'Tap or hold. With a lone Sword, the first tap draws it and cuts as it clears the sheath. Tap in rhythm for a cut across, one back, then an overhead blow, over and over. Hold to raise the weapon and release to strike, up to half as hard again after two thirds of a second. Held straight ahead, a sword pokes and an axe, mace or maul swings up from below. Pull the mouse left or right as you hold to cut from the side, or look up above the horizon for an overhead blow. From above, drag from where you clicked: the weapon travels the way you drag, and a drag back towards you brings it down from overhead. With a weapon in each hand, a side cut comes from the hand on that side, and a poke, an upswing or an overhead blow from both together. Hold again before a strike lands to call it back. A side cut held for a third of a second turns a foe round, pushes it back and stuns it for a moment. A poke or an upswing in the back is a backstab for three times the damage, whoever turned the foe. Bosses can’t be turned or backstabbed. He steps in to reach a foe close by. Swords do more damage as the edge travels across a foe. A touch alone deals no damage. With a lone Sword, aim during the windup. Once the swing starts, moving the pointer sets up the next cut. Face a Brute up close for a planted opener. Heavy weapons pull the Warrior’s arms lower as he reaches. Axes dip into a shorter arc. The head can deal impact damage and only the curved edge can add a cut. Maces and mauls deal impact damage alone. With a lone Sword or paired swords, a faster swing hits harder. Each hit slows that sword, so aim at the foe you want to hit first. Aim at the next foe as you hit to close a gap. Sidestep to cut that way or pick which way to turn on a foe behind you. Backpedal to stay out. After two hits, stay on line for an overhead blow or a crossing cut with two weapons. Turn to sweep. A miss breaks the chain of two weapons, but no other. Follow-up hits can reverse a reeling foe’s lean and wear down poise, especially heavy blows and hits from behind. Break a foe’s poise to interrupt it. Elites and bosses stand firm. Slams and crushes break your chain. Strikes and bolts slow you and can break your poise too. Block or step clear to recover. Both sides resist repeat staggers.',
      raiseShield: 'Turn to face the danger: only blows from the front are blocked.',
      crescent: 'Line up a pack before you loose it: it hits everything along its path.',
      twinFangs: 'Instant: use it to close a gap or finish a caster.',
      turnabout: 'One weapon, the other hand empty. Seize the foe that worries you most, then strike at once: its back is open for under two seconds, to one blow. A heavy cut or a held strike makes the most of it.',
      tempest: 'Walk into a pack while spinning. Stop before your Energy runs dry.',
      bullRush: 'Hold to see your way and everyone you will meet, let go to charge. A gap closer, an escape and a crowd-gatherer: everything swept up is thrown together where you stop.',
      powerStrike: 'Hold your attack until the second ring round the cursor closes, then let go when the pack is where you want it: you can walk, turn and change direction while you hold. The ground shows where it will land and who it will hit. Off your bar or short of Energy, a held strike stays an ordinary strong one. Brutes, elites and bosses are not knocked down.',
      ironBellow: 'Use it when surrounded, or just before a hit you cannot avoid.',
      potion: 'You can move while drinking. Drink early rather than late.',
      savageFists: 'Click for short punches, or hold to charge one for up to 2 s and let go: a full charge hits four times as hard and stuns for half a second. Short reach: step right up to the foe, a punch landing hardest at full stretch. Walk into the foe as you punch and it lands harder; swing your aim across with the punching hand (right to left for the right hand, left to right for the left) and it lands harder still. While you are turning, a clicked punch is thrown with the hand that turn is behind, so the same hand may strike again and again; a charged punch keeps the hand it started with. A punch at arm\'s length, a step in and a swing each add to its chance of a critical hit too, and a punch that lands on a foe\'s head is always a critical hit. Each punch refills Energy and builds Frenzy.',
      pounce: 'Hold to aim at a foe from 2 to 16 m off and see your leap and everyone it will take down, then let go: you leap high over everyone between and land on it with both fists from two sides, one heavy blow. Every small foe within 4 m before you, 120 degrees wide along your leap, is knocked to the ground. A big one there, a Brute say, is stunned for a moment and drops what it was doing, and a boss drops it too, if you leapt from 8 m off or more, but is not stunned. You are free to strike again at once. Your other skills can be cast in the air: Wrath above all.',
      rampage: 'Hold it and box your way into the pack, jab, overhand, hook and uppercut over and over: the hook catches foes at your sides, the uppercut sends small ones reeling, and every eighth punch that lands knocks them down (its blows are sharper at arm\'s length and as you walk in, as every punch is): each punch that lands on a foe makes the next hit harder and burn more Energy, up to twice both after 20. Only blows that land build Frenzy or keep it from draining.',
      bloodrush: 'Hold to see your way and everyone on it, let go to dash straight through foes, even a boss, striking each one and coming out behind them. It builds no Frenzy and its hits do not keep it from draining, but at full Frenzy it has no cooldown: dash again and again while it lasts, each dash before its 6 seconds have run costing twice the last (22, 44, 88, 176 Energy), back to 22 only once 6 seconds pass without one. Your other skills can be cast as it runs: end it with Wrath for a harder blow.',
      wrath: 'Spend your Frenzy: the more you have, the harder it hits, and it has no cooldown. From 5 it slams everything round you, at 10 it breaks the ground open and throws small foes into the air. Cast it in the air just before a Pounce lands, or as a Bloodrush ends, and it hits up to half as hard again with that speed behind it.',
      unchained: 'Use it at full Frenzy: for 8 s it won\'t decay over time and can climb to 15 — casting Wrath still spends it as usual, so build past 10 before finishing with Wrath.',
      colossusForm: 'Double your size and gain a full bar of temporary Health. This Health takes damage first and disappears when you shrink. Your primary attack throws small enemies or punches heavy ones back. Your secondary attack launches small foes and stuns them on landing. Both are free with no cooldown. You move slower, stomp as you walk and resist stuns, grabs, roots and knockback. Your other strikes hit harder and reach farther. In the training yard, press the skill again or leave to shrink.',
    },
    loadouts: [
      { name: 'The bulwark', keys: { mouse0: 'cleave', mouse2: 'raiseShield', '1': 'tempest', '2': 'bullRush', '3': 'powerStrike', '4': 'ironBellow' }, why: 'Sword and shield: block the big hits, spin through packs, and keep Iron Bellow for emergencies. The easiest way to survive deep waves.' },
      { name: 'The executioner', keys: { mouse0: 'cleave', mouse2: 'crescent', '1': 'tempest', '2': 'bullRush', '3': 'powerStrike', '4': 'ironBellow' }, why: 'A two-handed weapon: rush in, hold a Power Strike for the gathered pack, and clean up with Thunder Crescent.' },
      { name: 'The whirlwind', keys: { mouse0: 'cleave', mouse2: 'twinFangs', '1': 'tempest', '2': 'bullRush', '3': 'powerStrike', '4': 'ironBellow' }, why: 'With two weapons, sweep through the pack. Each foe your swing reaches gives Energy once per cut. Use Twin Fangs to reach the casters.' },
      { name: 'The duelist', keys: { mouse0: 'cleave', mouse2: 'turnabout', '1': 'tempest', '2': 'bullRush', '3': 'powerStrike', '4': 'ironBellow' }, why: 'One weapon and a free hand: take foes one at a time, turn each with Turnabout and strike its open back for three times the damage.' },
      { name: 'The berserker', keys: { mouse0: 'savageFists', mouse2: 'rampage', '1': 'pounce', '2': 'bloodrush', '3': 'wrath', '4': 'unchained' }, why: 'Bare hands: pounce in, build Frenzy with clicked punches, stun with a charged one, and spend it all with Wrath, best of all out of a Pounce or a Bloodrush.' },
      { name: 'The shieldbearer', keys: { mouse0: 'savageFists', mouse2: 'raiseShield', '1': 'tempest', '2': 'bullRush', '4': 'ironBellow' }, why: 'A shield and no weapon: punch for Energy, block the big hits, and let Bull Rush and Iron Bellow do the heavy work.' },
    ],
    combos: [
      { name: 'Rush and crush', steps: ['powerStrike', 'bullRush'], how: 'Hold Rending Cleave until it is a Power Strike, then Bull Rush and let go on the way: you charge in carrying the pack, and the blow lands on them as the charge ends.' },
      { name: 'Spinning charge', steps: ['tempest', 'bullRush'], how: 'Hold Steel Tempest, then Bull Rush: you charge through the pack still spinning.' },
      { name: 'Gather and sweep', steps: ['bullRush', 'cleave'], how: 'Bull Rush throws everything it swept up together where you stop: turn and Cleave the whole heap, refilling your Energy.' },
      { name: 'Breathing room', steps: ['ironBellow', 'potion'], how: 'Surrounded and low: Iron Bellow hurls them back and wards you, then drink while they come back.' },
      { name: 'Into the pack', steps: ['bloodrush', 'wrath'], how: 'Bare hands: at full Frenzy, Bloodrush through a line of foes again and again with no cooldown while your Energy lasts (each dash costs twice the last), then turn and spend it all with Wrath.' },
      { name: 'Unchained wrath', steps: ['unchained', 'rampage', 'wrath'], how: 'Bare hands: Unchained, then Rampage through the pack to climb past 10 Frenzy, and end it with the strongest Wrath there is.' },
    ],
  },
  mage: {
    overview: 'The mage deals the most damage from range but has the least Health. Your staff decides your left click: each school gives a different spell, and with no staff at all you channel Void Lance from your hands. Keep moving, keep foes at a distance, and use your control spells to stop the dangerous ones.',
    tips: [
      'Your staff\'s spell costs no Energy: Energy is for the number keys.',
      'Glacial Nova and Veilstep are your escapes. Do not spend them both at once.',
      'Void Lance pierces everything in its line: line foes up before you channel it.',
      'Maelstrom drags foes in as it rolls: cast it ahead of a pack, not on top of it.',
      'Bosses shake off freezes and are not dazed: save those for the pack around them.',
      'Save Hollow Star for a crowd. Its cooldown continues between waves and gear cannot shorten it.',
    ],
    skills: {
      splinterBolt: 'Aim at a foe to guide the bolt toward it. Fire into open space to let it seek a nearby foe. The splinters seek other targets.',
      cinderburst: 'Aim at the middle of a pack, not at a single foe.',
      stormcall: 'Hold for a full charge on a big target; tap only to finish.',
      lifethread: 'Aim near the ally you want: it picks the one nearest your aim. Keep it on them: it heals more the longer it stays.',
      starfall: 'The crystals land scattered round your aim: best on a pack.',
      voidLance: 'Slow to move while channelling: start it from a safe spot.',
      glacialNova: 'Cast it as they reach you, then walk away or hit them while frozen.',
      maelstrom: 'It pulls: cast it so it rolls through the pack.',
      hollowStar: 'Aim at a tight pack. The hole swallows the nearest small, non-elite enemies first. Large enemies and elites are pulled in and take damage over time. Bosses stay put and take double damage.',
      blink: 'Hold to pick the spot. Nothing hits you on the way, so blink through attacks.',
      potion: 'You can move while drinking.',
    },
    loadouts: [
      { name: 'The battle mage', keys: { mouse0: 'cinderburst', mouse2: 'voidLance', '1': 'starfall', '2': 'glacialNova', '3': 'maelstrom', '4': 'blink' }, why: 'A fire staff and the default kit: bursts for packs, the lance for lines, two escapes.' },
      { name: 'The storm', keys: { mouse0: 'stormcall', mouse2: 'voidLance', '1': 'starfall', '2': 'glacialNova', '3': 'maelstrom', '4': 'blink' }, why: 'A lightning staff: full charges daze the dangerous foes, the rest is area damage.' },
      { name: 'The healer', keys: { mouse0: 'lifethread', mouse2: 'voidLance', '1': 'starfall', '2': 'glacialNova', '3': 'maelstrom', '4': 'blink' }, why: 'A healing staff for co-op: keep the party alive, and let your keys do the damage.' },
    ],
    combos: [
      { name: 'Freeze and burn', steps: ['glacialNova', 'cinderburst'], how: 'Freeze the pack round you, step back, and burst them while they cannot move.' },
      { name: 'Into the storm', steps: ['maelstrom', 'starfall'], how: 'Maelstrom drags the pack together; drop Starfall on the knot it makes.' },
      { name: 'Event horizon', steps: ['glacialNova', 'hollowStar'], how: 'Freeze the pack around you, step back and open the hole beneath them. The pull keeps them together as the ice breaks.' },
      { name: 'Out and through', steps: ['blink', 'voidLance'], how: 'Veilstep out of the pack, turn, and lance the line that follows you.' },
    ],
  },
  ranger: {
    overview: 'The ranger kills from the furthest away and moves the fastest. A bow hits harder the further it is drawn; a crossbow needs only a tap, but reloads slowly. Root the pack in vines, keep it busy with your Strawman, and never let foes reach you.',
    tips: [
      'Draw a bow fully when you can: a full draw is faster and harder. A crossbow hits its hardest on a tap.',
      'Aim for the head: over the shoulder or through the eyes, an aimed shot that strikes a foe\'s head is always a critical hit (not Hailfletch\'s rain), dummies too. A boss\'s head is no weak spot: your usual chance applies.',
      'Snarebloom Arrow roots every foe where it lands: they still strike what they can reach, but take a quarter more from every hit while held. In co-op its vines catch your partners too.',
      'Strawman pulls the common foes off you for a few seconds: shoot them while they gather round it.',
      'Hailfletch roots you while you shoot: use it from a safe spot or behind a Strawman.',
      'Aim Seeker at your first foe. Keep moving or take another shot while the red trail winds through the pack.',
      'Casters dodge or duck single arrows they see coming: hit them from the side or from above.',
      'A crossbow changes your keys: Full Auto and Powderhead take the places of Briarflight and Hailfletch, and it keeps a loadout of its own. An Ember Bow\'s full draw burns. Every other bow shoots the same way: its base only sets its look, from the plain hunting bow and the tall longbow to the horn-eared Hornback Bow and the crystal-tipped Thornglass Bow.',
    ],
    skills: {
      nockShot: 'Your bread and butter: draw a bow to full on tough foes, or tap for quick arrows on weak ones and while you back away. A crossbow needs no draw: tap, then keep away while it reloads.',
      fanShot: 'Up close, every arrow of the fan can hit the same big foe.',
      piercingShot: 'Line foes up: it goes through all of them.',
      arrowRain: 'Arrows fall at random across the area: best on a packed group. It never comes down close by, so it is no help against the foes at your side: shoot those, or step away first.',
      powderhead: 'Shoot the foe in the middle of the pack: the charge rides it for half a second, then the blast strikes everyone round it.',
      rattlebox: 'Fire in short bursts for heads: the first bolts fly true. Hold it down for a pack, where the wide spray still finds someone. A quick let-go steadies it only a little, so give it over a second. Walk backwards as it fires to keep your distance.',
      crimsonFlight: 'Aim at a foe and tap, or hold to adjust your aim before releasing. The arrow seeks fresh targets after that. When only one remains, it loops back through that foe until it runs out of strikes or time.',
      snarebloom: 'Loose it at the pack\'s feet, not just at a foe: it blooms wherever it lands. Drawn to full, a bow\'s vines hold longest; a crossbow\'s always do.',
      strawman: 'Place it between you and the pack. Elites and bosses ignore it.',
      potion: 'You can move while drinking.',
    },
    loadouts: [
      { name: 'The hunter', keys: { mouse0: 'nockShot', mouse2: 'fanShot', '1': 'piercingShot', '2': 'arrowRain', '3': 'snarebloom', '4': 'strawman' }, why: 'The default kit covers everything: single targets, lines, packs, a root and a lure.' },
      { name: 'The bolt box', keys: { mouse0: 'nockShot', mouse2: 'rattlebox', '1': 'piercingShot', '2': 'powderhead', '3': 'snarebloom', '4': 'strawman' }, why: 'The default kit with a crossbow: every shot at full power on a click, a stream of bolts and a blast for packs.' },
    ],
    combos: [
      { name: 'Lure and blast', steps: ['strawman', 'powderhead'], how: 'With a crossbow: raise the Strawman, then lodge a Powderhead in the pack gathered round it.' },
      { name: 'Lure and rain', steps: ['strawman', 'arrowRain'], how: 'Raise the Strawman, let the pack gather round it, and rain arrows on the knot.' },
      { name: 'Crimson thicket', steps: ['snarebloom', 'crimsonFlight'], how: 'Root the pack with Snarebloom, then send the arrow through it. Each pass deals extra damage while the vines hold.' },
      { name: 'Hold and rain', steps: ['snarebloom', 'arrowRain'], how: 'Root the pack where it stands, step back past Hailfletch\'s least reach and rain on the held knot.' },
      { name: 'Root the line', steps: ['snarebloom', 'piercingShot'], how: 'Rooted foes stand still and take more: line them up and drive a Lancewood Shot through them all.' },
      { name: 'Skewer the line', steps: ['strawman', 'piercingShot'], how: 'Foes walking to the Strawman form a line: drive a Lancewood Shot down it.' },
    ],
  },
};
