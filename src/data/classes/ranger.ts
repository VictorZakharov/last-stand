// Ranger: physical bow shots, a hunter's tricks (an arrow that blooms into rooting vines, a scarecrow to draw foes off),
// a separate gear pool. Quarry Mark (`combat/skills/quarryMark.ts`) and Hedgeward's wall (`hedgeward.ts`, its data in
// `data/retired.ts`) are kept in the code, off his skills, for their future (#401, #564, #1056).
import type { ClassDef, SkillDef } from '../../types.ts';

const bows = ['Hunting Bow', 'Recurve Bow', 'Longbow', 'Hornback Bow', 'Ironbound Flatbow', 'Thornglass Bow', 'Bronzerib Recurve', 'Gloamgold Bow', 'Crossbow', 'Ember Bow'];

/** What a weapon's weight does to its hero: his walk's speed and every hit's damage, as shares of a bow's (from
 *  Kenneth, of the crossbow: "very very slightly slower... since crossbow is heavier", its damage as slightly higher
 *  "to counter slower speed"). */
export const WEAPON_WEIGHT: Partial<Record<string, { pace: number; damage: number }>> = {
  Crossbow: { pace: 0.97, damage: 1.03 },
};

const EVEN = { pace: 1, damage: 1 };
export const weightOf = (weapon: string | null | undefined): { pace: number; damage: number } => (weapon && WEAPON_WEIGHT[weapon]) || EVEN;

// Keep the same key and skill id, including on a partner's replay. Only the basic attack changes.
export const bowTraits: Partial<Record<string, string>> = {
  Crossbow: 'Nockshot fires at full power the moment you let go. Longer reload. Heavy: you walk 3% slower and hit 3% harder.',
  'Ember Bow': 'A fully drawn Nockshot burns its target for 2 seconds.',
};

// (a crossbow's shots leave the moment the button is let go (`snap`; Victor: "LMB release an arrow right away"): the
// 0.24 s they waited for the raise is in the reload, `castTime`, so it shoots no oftener than it did)
export function rangerShot(def: SkillDef, weapon: string | null): SkillDef {
  if (weapon === 'Crossbow') return {
    ...def, icon: { ...def.icon, art: 'crossbowBolt' }, draw: 0.24, minDraw: 1, snap: true, castTime: 1.52, damage: 355, speed: 78,
    desc: 'Tap to fire a full-power bolt at once, or hold to aim. The crossbow stays loaded between shots but takes longer to reload. Costs no Energy.',
  };
  if (weapon === 'Ember Bow') return {
    ...def, icon: { ...def.icon, color: '#ff8029', art: 'emberArrow' }, damage: 280, burn: { chance: 1, perSecond: 45, seconds: 2 },
    desc: 'Hold until the arrow catches fire, then release to burn a foe for 2 seconds. Another hit at full draw refreshes the burn. Tap for a weaker, unlit shot. Costs no Energy.',
  };
  return def;
}

const ranger: ClassDef = {
  id: 'ranger', name: 'Ranger', model: 'ranger',
  tagline: 'A patient hunter who holds his ground and rains arrows on the pack.',
  accent: '#c9d993', book: 'Fieldcraft',
  hall: {
    role: 'Marksman · Ranged shots',
    traits: [{ label: 'Toughness', value: 3 }, { label: 'Damage', value: 4 }, { label: 'Range', value: 5 }, { label: 'Ease', value: 2 }],
    // (loosed off to his right, past the camera's side, not at it)
    showcase: { skill: 'fanShot', at: [8, 6] },
    banner: [44, 64, 22],
  },
  // (lit at full draw alone: lit always, his bow shone at rest, "why ranger emits light from bow on idle")
  aura: { light: 0xc9d993, intensity: 0.45, drawn: true },
  // (an arrow nocked between shots, back in the quiver after 3 s without one; the next shot takes one out first)
  quiver: { fetch: 0.8, idle: 3 },
  // (his tunic's hem flares with his stride: at ease in a cutscene his hands hang wider, or its edge met his knuckles)
  restArmsOut: 0.14,
  base: { life: 1050, energy: 360, lifeRegen: 5, energyRegen: 20, moveSpeed: 7, crit: 8, critDmg: 60, armor: 6, resist: 0 },
  skills: [
    {
      key: 'mouse0', impl: 'nockShot', name: 'Nockshot',
      desc: 'Hold to draw an arrow, release to loose it: the further it is drawn, the faster and harder it flies. Tap it to loose quick arrows. Aim down to hit small foes at point blank. Costs no Energy.', tags: ['physical'],
      // (drawn to full in `draw` s, loosed no sooner than `minDraw` of that; then the follow-through and the next arrow, `castTime`:
      // an archer's pace; drawn in 0.7 s and reloaded in 0.45, it was a blur. From the owner, "we need to shorten the
      // draw, to allow quick arrows": 0.8 s to full, loosed from 0.24 s, the next arrow in 0.6 s, and its damage in step
      // with the pull (`drawCurve` 1: a quick arrow 51% of a full one, 26% as the square), so tapping while
      // kiting is worth it; drawn to 1.1 s, loosed from 0.55 and reloaded in 0.9 before)
      cost: 0, cooldown: 0, castTime: 0.6, draw: 0.8, minDraw: 0.3, drawCurve: 1,
      damage: 340, missiles: 1, spread: 0, speed: 60, range: 26, knock: 0.8,
      icon: { glyph: '➶', color: '#dfce99' },
    },
    // (a crossbow's own two: a fan and a volley sent up make no sense on one string holding one bolt, Victor's review of
    // #1685. Each is listed before the bow's skill on its key, as a new bar takes the last)
    {
      // (its id is the name it had first, kept for saved bars and the messages: Victor's "I would call it Full Auto")
      key: 'mouse2', impl: 'rattlebox', name: 'Full Auto',
      desc: 'Snap a box of bolts onto the crossbow and hold to fire them one after another, flat and straight where you aim. The first bolts fly true, but the longer you fire the wider they spray: widest after 2 seconds. Let go to steady it. You walk slowly while it fires.', tags: ['physical'],
      holds: 'crossbow', swap: 'fanShot',
      cost: 28, cooldown: 0, castTime: 0, channel: true, moveMult: 0.45,
      // (from Victor: "increase spread when firing consistently, with max spread at 2sec firing (and it stays there), so
      // you cannot land all headshots in a row")
      damage: 72, missiles: 1, spread: 0.006, strays: { most: 0.045, over: 2 }, speed: 62, range: 24, knock: 0.15, rate: 5,
      icon: { glyph: '⁞', color: '#ffd23f' },
    },
    {
      key: 'mouse2', impl: 'fanShot', name: 'Briarflight',
      desc: 'Hold to draw five arrows at once, release to loose them in a broad fan. Each arrow can strike a foe.', tags: ['physical'],
      holds: 'bow', swap: 'rattlebox',
      cost: 32, cooldown: 3, castTime: 0.95, draw: 1.3, minDraw: 0.5,
      damage: 150, missiles: 5, spread: 0.1, speed: 55, range: 24, knock: 1.2,
      icon: { glyph: '⋔', color: '#c9d993' },
    },
    {
      key: '1', impl: 'piercingShot', name: 'Lancewood Shot',
      desc: 'Hold to draw a heavy lancewood arrow, release to drive it through every foe in its line. Each foe it passes through takes less (100%, 80%, 60%, then 40%); drawn to full, it strikes half again as hard.', tags: ['physical'],
      cost: 30, cooldown: 4, castTime: 0.95, draw: 1.5, minDraw: 0.4,
      damage: 410, missiles: 1, spread: 0, speed: 80, range: 30, knock: 1.2, falloff: [1, 0.8, 0.6, 0.4], fullBonus: 0.5,
      // (a crossbow is wound already: full on a tap, the time the draw took spent reloading)
      styles: { crossbow: { draw: 0.24, minDraw: 1, snap: true, castTime: 2.45,
        desc: 'Tap to drive a heavy lancewood bolt through every foe in its line at full power, or hold to aim. Each foe it passes through takes less (100%, 80%, 60%, then 40%). Takes long to reload.' } },
      icon: { glyph: '➳', color: '#ff6a55' },
    },
    {
      key: '2', impl: 'powderhead', name: 'Powderhead',
      desc: 'Fire a heavy bolt with a powder charge for a head. It lodges in the first foe it meets, or the ground, fizzes for half a second, then blasts every foe within 3 metres.', tags: ['physical'],
      holds: 'crossbow', swap: 'arrowRain',
      cost: 32, cooldown: 4.5, castTime: 1.94, draw: 0.24, minDraw: 1, snap: true,
      damage: 110, missiles: 1, spread: 0, speed: 62, range: 24, knock: 1, radius: 3, edge: 0.5, blast: { damage: 140, fuse: 0.5 },
      icon: { glyph: '✹', color: '#b06bff' },
    },
    {
      key: '2', impl: 'arrowRain', name: 'Hailfletch',
      desc: 'Hold to stand and shoot arrow after arrow high over the target area, each splitting into a shower of 24 that comes down at random across it: each arrow strikes the foe it falls on. The area follows your aim at a walk, and never comes nearer than 9.5 m: aimed closer, it falls that far out along your aim, beyond the foes at your side. You cannot move while you shoot.', tags: ['physical'],
      holds: 'bow', swap: 'powderhead',
      // (energy a second, and damage an arrow; the volleys are an archer's, drawn, loosed and the next taken from the quiver)
      cost: 22, cooldown: 0, castTime: 0, channel: true, moveMult: 0,
      // (`minRange`, from the owner: "should not be possible to cast on himself or any foes currently attacking him".
      // The longest blow of a foe that isn't a boss is a Cinder Brute's or a Barkhide Hulk's, landing within its
      // `range` 3 + the hero's 0.45 + 0.3 (enemyAI's `melee`); an arrow strikes a foe within its radius 1 + 0.3
      // (`STRIKE`), and falls within the area's 4.2: 3.75 + 1.3 + 4.2 = 9.25, and a quarter metre to spare.
      // `lab rainreach` holds it against every foe's numbers.)
      damage: 170, missiles: 24, radius: 4.2, range: 18, minRange: 9.5,
      icon: { glyph: '⇊', color: '#6f9bff' },
    },
    {
      key: '3', impl: 'crimsonFlight', name: 'Seeker',
      desc: 'Aim at your first target and tap, or hold to adjust your aim before releasing. The arrow hunts within 22 metres for 5 seconds, striking up to 8 times. It circles back on a lone foe.',
      // The last skill listed on 3 remains the default until the Trial is won.
      tags: ['physical'], cost: 40, cooldown: 25, castTime: 0.45, draw: 1.5, minDraw: 0.23, onPress: true, freeMove: true,
      range: 22, damage: 175, speed: 32, duration: 5,
      icon: { glyph: '➶', color: '#ff514c' },
    },
    {
      key: '3', impl: 'snarebloom', name: 'Snarebloom Arrow',
      desc: 'Hold to draw an arrow with a seed for a head, release to loose it. Where it ends, on a foe or on the ground, it bursts into vines that root every foe within 3.5 m: rooted, a foe cannot walk but still strikes what it can reach, and takes 25% more damage from every hit. Drawn to full, they hold 2.5 seconds, drawn short 1.5; elites and big foes half as long, bosses half a second. In co-op they catch partners too, for the share of friendly fire.', tags: ['physical'],
      // (#1056, chosen with the owner over Hedgeward's wall, which players found boring: an aimed root that sets up
      // Lancewood Shot down a still line and Hailfletch on a held clump; bosses held briefly, the owner's choice)
      cost: 30, cooldown: 10, castTime: 0.7, draw: 0.9, minDraw: 0.4,
      damage: 220, missiles: 1, spread: 0, speed: 50, range: 22, knock: 0.4, radius: 3.5,
      snare: { least: 1.5, most: 2.5, heavy: 0.5, boss: 0.5 },
      styles: { crossbow: { draw: 0.24, minDraw: 1, snap: true, castTime: 1.6,
        desc: 'Tap to fire a bolt with a seed for a head, or hold to aim. Where it ends, on a foe or on the ground, it bursts into vines that root every foe within 3.5 m for 2.5 seconds: rooted, a foe cannot walk but still strikes what it can reach, and takes 25% more damage from every hit. Elites and big foes are held half as long, bosses half a second. In co-op they catch partners too, for the share of friendly fire.' } },
      // (Hedgeward's emerald, its key's colour before it: from the owner, "can you give it hedgeward dark green color ?")
      icon: { glyph: '❦', color: '#3fd17a' },
    },
    {
      key: '4', impl: 'strawman', name: 'Strawman',
      desc: 'Raise a scarecrow at the target spot. For 3 seconds every nearby foe but elites and bosses leaves you for it and gathers round it, striking at it. It takes no harm and does none.', tags: ['physical'],
      cost: 35, cooldown: 12, castTime: 0.45, duration: 3, radius: 9, range: 14, aimed: true, lures: true,
      icon: { glyph: 'ᛉ', color: '#d9b878' },
    },
    {
      key: 'q', impl: 'potion', name: 'Healing Draught',
      desc: 'Restore 190 Health and 30% of your maximum Health.', tags: ['consumable'],
      cost: 0, cooldown: 25, castTime: 1.4, fireAt: 0.5, freeMove: true, heal: 190, healPct: 0.3,
      icon: { glyph: '⚗', color: '#ff5b5b' },
    },
  ],
  bases: {
    weapon: bows,
    offhand: ['Trail Charm'], head: ['Scout Cap'], chest: ['Trailcoat'], hands: ['Bowguards'],
  },
  twoHanded: bows,
  excludeStats: ['arcanePct', 'elementalPct', 'block', 'blockAmount'],
  excludeSlots: ['offhand'],
  implicits: { weapon: [['damagePct', 1]], offhand: [['crit', 1]], chest: [['life', 1], ['armor', 1]] },
  // (Health from gear between the mage's and the warrior's, as his own is: more than his own's share, as he has no off-hand
  // and his coat is light)
  gearLife: 1.45,
  // (from the owner: "players who have hedgeward bound on 3... need to autorebind to new skill")
  replaced: { hedgeward: 'snarebloom', moonleap: 'crimsonFlight' },
  starterGear: [{ slot: 'weapon', rarity: 'common', ilvl: 1 }, { slot: 'chest', rarity: 'common', ilvl: 1 }],
};

export default ranger;
