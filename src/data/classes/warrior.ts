// Warrior: armoured blade and shield, fighting up close.
// Same shape as mage.ts: base stats, a skill loadout, a model id and starter gear.
import type { ClassDef, SkillDef } from '../../types.ts';
import { COLOSSUS as C } from '../colossusForm.ts';

const pct = (k: number): number => Math.round(k * 100);


/** Open and return, then drive down or turn through a new pack. A great weapon loads its weight
 *  before the cut. The axe travels through a wider arc, the maul drops squarely over one lane. */
function cuts(weapon?: 'Greatsword' | 'Greataxe' | 'Maul'): NonNullable<SkillDef['combo']> {
  const maul = weapon === 'Maul', axe = weapon === 'Greataxe';
  // (a two-hander's return comes straight out of the cut before it, which ends wound up for it, and its overhead is raised
  // no longer than its weight asks: held between blows for a third of a second and more, he looked unsure of them. Each
  // blow does less by as much, so a chain's damage over its time is what it was)
  return {
    buffer: weapon ? 0.23 : 0.18, grace: 0.44, turn: Math.PI / 4,
    cuts: [
      { time: 1, fireAt: maul ? 0.64 : weapon ? 0.6 : 0.55, damage: weapon ? 0.9 : 1,
        arc: maul ? 2.4 : axe ? 2.8 : 2.2, knock: maul ? 4 : weapon ? 2.4 : 1.6, step: 3.2 },
      { time: maul ? 0.76 : weapon ? 0.68 : 0.82, fireAt: weapon ? 0.52 : 0.53, damage: weapon ? 0.86 : 1,
        arc: axe ? 2.95 : 2.5, knock: weapon ? 2.3 : 1.2, step: 6.7 },
      { time: weapon ? 1.08 : 1.34, fireAt: 0.64, damage: weapon ? 1.6 : 1.85, arc: axe ? 1.7 : 1.35,
        knock: maul ? 8 : weapon ? 6 : 5, step: 6.7 },
      { time: 1.22, fireAt: weapon ? 0.6 : 0.55, damage: 1.45, arc: axe ? 4 : 3.5, knock: weapon ? 6 : 4, step: 6.7 },
    ],
  };
}

const warrior: ClassDef = {
  id: 'warrior',
  name: 'Warrior',
  tagline: 'Plate, steel and the will to stand where others fall.',
  model: 'warrior',
  builtSize: true,
  accent: '#ffc27a',
  book: 'Arsenal',
  hall: {
    role: 'Vanguard · Close combat',
    traits: [{ label: 'Toughness', value: 5 }, { label: 'Damage', value: 4 }, { label: 'Range', value: 1 }, { label: 'Ease', value: 5 }],
    showcase: { skill: 'powerStrike', at: [2.6, 0] },
    banner: [112, 22, 18],
  },
  aura: { light: 0xff9a4a, intensity: 0.8 },
  // (from the owner: "for warrior specifically -- knockback should only apply to smaller mobs": a brute, a hulk and a
  // boss stand their ground and strike back)
  knocksUpTo: 1,

  base: {
    life: 1300,
    energy: 320,
    lifeRegen: 6,
    energyRegen: 16,
    moveSpeed: 6.2,
    crit: 5,
    critDmg: 60,
    armor: 12,
    resist: 6,
  },

  // Right click raises the shield; with a two-hander instead it looses the crescent (Thunder Crescent), with a weapon in
  // each hand it strikes with both (Twin Fangs), and with a lone one-hander his free hand seizes a foe and turns
  // it round (Turnabout). A key's default is the last skill listing it.
  // With both hands empty (no weapon, no shield) he fights as a berserker, a style with a bar of its own (#400): the
  // weapons' skills give way to the fists' on their keys (`fallback.bare`), and the fists' need empty hands. His blows
  // build Frenzy (combat/frenzy.ts, `FRENZY` in data/balance.ts): each stack quicker and hungrier, and easier to hurt,
  // spent all at once by Wrath. The numbers are first takes, the owner's to tune in play.
  skills: [
    {
      key: 'mouse0', impl: 'savageFists', name: 'Savage Fists',
      desc: 'Click to punch what stands close before you, or hold to charge the fist for up to 2 seconds and let go: a full charge lands four times as hard, knocks small foes down and stuns for half a second. Each hit restores Energy and builds a stack of Frenzy, as does every blow a foe lands on you; at full Frenzy your Health regenerates twice as fast. Walking into the foe and swinging your aim the way the fist travels land it harder; those, and a hit at arm\'s length, raise its critical chance, and a punch to the head always crits. With both hands empty and no attack in progress, face the caster within 5° to either side to automatically return an incoming bolt. With a shield and no weapon, your free hand punches alone, a little lighter, and builds no Frenzy.',
      // (half as often and twice as hard as first set, 0.24 s and 30, from play: "lets slow down the attacks, its too
      // fast... and increase damage to make up for it... I'd say 2x"; the Energy a blow doubled with it)
      // (and then held to charge: a click is a short punch, the gather 0.12 s and the blow and its way home 0.3;
      // held up to 2 s it's charged, `PUNCH_CHARGE`. Nothing repeats while the button is held)
      tags: ['physical'], cost: 0, cooldown: 0, castTime: 0.3, draw: 2, minDraw: 0.06,
      // (range from his middle to a foe's edge: a fist lands about 0.75 m ahead of it, the arm and the step into it; at 2.4
      // it struck a dummy from more than three arm's lengths off, from play: "this distance is too far for punch to hit")
      damage: 60, range: 1.3, arc: 1.3, knock: 1.2, gain: 8, frenzy: 1,
      // (a shield on the other arm: the right hand alone, each punch a cross, lighter; from play, "have it punch as
      // well like if there was no sword, but not as much damage though")
      styles: { shield: { damage: 44, gain: 6, frenzy: 0 } },
      needs: 'fist',
      color: 0xd8c8b0,
      icon: { glyph: '✊︎', color: '#ff8a3a' },
    },
    {
      key: '1', impl: 'pounce', name: 'Pounce',
      desc: 'Hold to aim and see where you will land, let go to leap onto the foe you aim at, from 2 up to 16 metres off, high over everyone between, striking it with both fists from two sides as you land. Small foes before you where you land are all knocked to the ground, big ones are briefly stunned, and a leap of 8 metres or more interrupts even a boss. Builds a stack of Frenzy, and you are free to strike again the moment you land.',
      // (cast over a punch held charged, which stays charged through the leap and is let go after it: from play, "it
      // should be possible to charge a punch, then pounce then release it", "or bloodrush then release it")
      tags: ['physical'], cost: 20, cooldown: 3, castTime: 0, aimed: true, overCast: true, ripsThrough: true,
      // (one blow; its four were 35 each, 140 together, and 200 is the owner's: "make it 200 base damage")
      damage: 200, range: 16, frenzy: 1,
      needs: 'bare',
      color: 0xd8b890,
      icon: { glyph: '⤵', color: '#3fd8c0' },
    },
    {
      key: 'mouse2', impl: 'rampage', name: 'Rampage',
      desc: 'Hold to box as you walk: jab, overhand, hook and uppercut, striking every foe close before you. The hook catches those at your sides, and the uppercut sends small foes reeling. Each blow that lands builds Frenzy; punching at nothing builds none, and your Frenzy decays as usual. Quicker with Frenzy, as all your attacks are. Each punch that lands on a foe makes it hit 5% harder and drain 5% more Energy, up to 100%, and every eighth knocks small foes down. Drains Energy while held.',
      tags: ['physical'], cost: 25, cooldown: 0, castTime: 0, channel: true,
      damage: 140, range: 1.4, arc: 1.6, knock: 0.8, moveMult: 0.75, frenzy: 1,
      needs: 'bare',
      icon: { glyph: '≋', color: '#b070ff' },
    },
    {
      key: '2', impl: 'bloodrush', name: 'Bloodrush',
      desc: 'Hold to aim, let go to dash recklessly along your aim straight through whatever stands in your way, a boss too, striking each foe you pass and throwing it aside. It carries none of them, builds no Frenzy and doesn\'t hold off its decay. While your Frenzy is full it has no cooldown, but each cast before its cooldown has run out costs twice the Energy of the last; the cost comes back down only once its whole cooldown passes without a cast.',
      // (it built a stack a foe struck, up to 5; now nothing, and its hits don't hold the decay off, so cast again
      // and again at full Frenzy, free of its cooldown, the Frenzy runs down unless he punches or is hit: from play,
      // "set cooldown to zero of bloodrush if frenzy is full", "remove bloodrush generating frenzy... it should not
      // generate anything... so without hitting or being hit, frenzy will go drop... and it will self balance")
      // (`aimed`: a dash each time its key is let go, its way shown while it's held: from the owner, "lets change blood rush
      // and bull rush to on release as well... with trajectory preview and hit targets")
      tags: ['physical'], cost: 22, cooldown: 6, castTime: 0, aimed: true, overCast: true, ripsThrough: true,
      // (`overCooldownCost`: each cast before its 6 s have run costs twice the last, 22, 44, 88, 176, back to 22 only
      // once 6 s pass without one; from play, of the dash spammed at a full Frenzy: "bloodrush will cost 2x more every
      // time its cast without a cooldown... and the only way to reset its cast time is to let it cooldown naturally")
      freeAtFullFrenzy: true, overCooldownCost: 2, holdsNoFrenzy: true,
      damage: 80, range: 7, speed: 26,
      needs: 'bare',
      color: 0xff5a2a,
      icon: { glyph: '➶', color: '#ff3048' },
    },
    {
      key: '3', impl: 'wrath', name: 'Wrath',
      desc: 'Spend all your Frenzy in one blow, harder for every stack. Under 5 stacks it is a single hook; from 5 a two-fisted slam that also strikes every foe round where it lands; at 10 or more it breaks the ground open and throws small foes into the air. Small foes it strikes are knocked down. The damage you take goes back to normal. Cast in the air of a Pounce or as a Bloodrush ends, it lands up to half as hard again. Needs a stack of Frenzy; no cooldown.',
      // (no cooldown, 4 s before: from play, "remove wrath cooldown"; the Frenzy it spends is what holds it back)
      tags: ['physical'], cost: 15, cooldown: 0, castTime: 0.4, fireAt: 0.65,
      damage: 60, perStack: 70, range: 1.5, arc: 1.2, radius: 3, knock: 8,
      needs: 'bare',
      color: 0xff6a30,
      icon: { glyph: '✹', color: '#ffcc40' },
    },
    {
      key: '4', impl: 'unchained', name: 'Unchained',
      desc: 'Let your fury loose: for 8 seconds your Frenzy won\'t decay over time (skills that spend Frenzy, like Wrath, still consume it) and can build to 15 stacks. At 15 your Health regenerates three times as fast.',
      tags: ['buff'], cost: 30, cooldown: 30, castTime: 0,
      duration: 8,
      needs: 'bare',
      icon: { glyph: '⛓', color: '#5ab8ff' },
    },
    // (Colossus Form: an added skill, on 4 in the loadout editor beside Iron Bellow and Unchained, never in their place:
    // listed before Iron Bellow, which stays the key's default. Any weapon style, empty hands too. Its numbers are
    // Kenneth's to tune in play: data/colossusForm.ts, docs/agents/colossus-form.md)
    {
      key: '4', impl: 'colossusForm', name: 'Colossus Form',
      desc: `Grow for 8 seconds. Gain ${pct(C.extraHealth)}% of max Health as temporary Health. Take ${pct(1 - C.taken)}% less damage and move at ${pct(C.pace)}% speed. Throw small foes or punch heavy ones with Primary. Slam and stun small foes with Secondary. Both are free with no cooldown. In the yard, press again or leave to shrink.`,
      tags: ['buff'], cost: 40, cooldown: 50, castTime: 0.5, fireAt: 0.2, onPress: true,
      duration: 8,
      color: 0xff7a2a,
      icon: { glyph: '⛰', color: '#ff9a4a' },
    },
    {
      key: 'mouse0', impl: 'cleave', name: 'Rending Cleave',
      desc: 'Tap to chain cuts into an overhead blow. Hold to raise your weapon and release to strike harder.',
      tags: ['physical'], cost: 0, cooldown: 0, castTime: 0.42,
      damage: 62, range: 3.3, arc: 2.2, knock: 2.2, gain: 4,
      combo: cuts(),
      needs: 'weapon', fallback: { bare: 'savageFists' },
      styles: {
        dual: { castTime: 0.3, damage: 45, gain: 3,
          desc: 'Alternate hands. Paired swords reward fast, long cuts. After two hits, cross or turn to sweep.' },
        twoHanded: { castTime: 0.6, damage: 106, gain: 6, combo: cuts('Greatsword') },
      },
      weapons: {
        Greataxe: {
          castTime: 0.66, damage: 117, combo: cuts('Greataxe'),
          desc: 'The edge adds a cut to the impact. After two hits, chop down or turn to sweep.',
        },
        Maul: {
          castTime: 0.76, damage: 142, gain: 8, combo: cuts('Maul'),
          desc: 'Deal impact damage with a slam and a return swing. Stay on line to crush or turn to sweep.',
        },
      },
      color: 0xffd9a0,
      icon: { glyph: '⚔', color: '#ffd9a0' },
    },
    {
      key: 'mouse2', impl: 'crescent', name: 'Thunder Crescent',
      desc: 'Drive your weapon into the ground and loose a crescent of lightning along it, tearing through every foe in its path and throwing small ones off their feet.',
      tags: ['lightning'], cost: 24, cooldown: 4, castTime: 0.6, fireAt: 0.55,
      damage: 280, speed: 17, range: 15, width: 2.1,
      needs: 'twoHanded',   // a swing of a great weapon
      color: 0x5a8cff,   // a deep blue: pale colours bloom to white
      icon: { glyph: '☾', color: '#9fc8ff' },
    },
    {
      key: 'mouse2', impl: 'twinFangs', name: 'Twin Fangs',
      desc: 'Lunge towards your aim and strike with both blades in quick succession, right then left. Instant.',
      tags: ['physical'], cost: 24, cooldown: 3, castTime: 0,
      damage: 150, range: 3.2, arc: 1.3,
      needs: 'dual',
      color: 0xbfe0ff,
      icon: { glyph: '✕', color: '#bfe0ff' },
    },
    {
      // (one weapon and nothing in the other hand: the right button did nothing)
      key: 'mouse2', impl: 'turnabout', name: 'Turnabout',
      desc: 'Step in, seize a foe with your free hand and wrench it round, stunned, its back to you. Your next blow with Rending Cleave strikes that open back for three times the damage, whatever weapon you hold. Heavy foes recover sooner, and bosses cannot be turned.',
      tags: ['physical'], cost: 18, cooldown: 3.5, castTime: 0,
      damage: 90, range: 3, arc: 1.5,
      needs: 'oneHanded',
      color: 0x2fc8b0,
      icon: { glyph: '↻', color: '#2fc8b0' },
    },
    {
      key: 'mouse2', impl: 'raiseShield', name: 'Raise Shield',
      desc: 'Hold your shield up: every blow from the front is blocked, for three times your Block Amount. A bigger blow breaks your guard and staggers you: for a moment you can only move. Drains Energy while held.',
      tags: ['defense'], cost: 6, cooldown: 0, castTime: 0, channel: true,
      block: 3, moveMult: 0.45,
      needs: 'shield', fallback: { twoHanded: 'crescent', dual: 'twinFangs', oneHanded: 'turnabout', bare: 'rampage' },
      icon: { glyph: '⛉', color: '#e8d2a0' },
    },
    {
      key: '1', impl: 'tempest', name: 'Steel Tempest',
      desc: 'Spin with your weapon outstretched, shredding everything around you. Drains Energy while held: a full bar spins only so long, however deep it is. A two-handed weapon spins slower and hits harder.',
      tags: ['physical'], cost: 30, cooldown: 0, castTime: 0, channel: true,
      // (from play: "can spin for like 2min at higher levels": a full bar spins 15 s at the most, whatever its size)
      damage: 150, radius: 2.9, moveMult: 0.8, spin: 15, lasts: 15,
      needs: 'armed', fallback: { bare: 'pounce' },
      // (as Rending Cleave's swings: a great weapon's weight slows it as much, the same damage a second)
      styles: { twoHanded: { spin: 10.5 } },
      icon: { glyph: '✺', color: '#e8eef8' },
    },
    {
      key: '2', impl: 'bullRush', name: 'Bull Rush',
      desc: 'Hold to aim, let go to charge forward, sweeping up foes in your way and hurling them on ahead as you stop. Elites are driven back instead, and a boss stops you. The more you carry the slower you go, and a great pack stops you, stunned for a moment. Your other skills can be used as you charge, and the charge as they wind up or while you hold them. With a shield borne before you, it strikes a quarter harder and the stun is shorter.',
      // (the foes it meets weigh on it by its own rule, `push`, not the crowd's drag)
      tags: ['physical'], cost: 28, cooldown: 5, castTime: 0, aimed: true, overCast: true, ripsThrough: true,
      damage: 120, range: 9, speed: 26,
      // (#397: the foes it carries weigh on it, each its kind's heft, an elite twice that: each weight carried takes
      // `slow` of its speed, and at `most` it stops; gear's All Damage % lightens the load by `gear` of its share,
      // so the most it goes is the same whatever the gear. A boss is never carried: it stops the charge)
      push: { most: 6, slow: 0.07, gear: 0.5 },
      needs: 'armed', fallback: { bare: 'bloodrush' },
      // (#560, the weight of the foes it met, a kill half: 5 common foes, two slammers, an elite slammer or a boss
      // stagger him for 0.4 s at its stop, up to 0.7 s at 9, a pack it was stopped by and the dead it ploughed)
      ram: { at: 5, full: 9, least: 0.4, most: 0.7, elite: 2, killed: 0.5 },
      // (a shield's weight behind the charge, #398: its blows a quarter harder, as a shield's hero gives up a great
      // weapon's weight and a second blade's pace for his block; braced behind it, the stun a quarter shorter)
      styles: {
        shield: {
          damage: 150, styleNote: '+25% with a shield',
          ram: { at: 5, full: 9, least: 0.3, most: 0.5, elite: 2, killed: 0.5 },
        },
      },
      icon: { glyph: '➹', color: '#ffb46a' },
    },
    {
      key: '3', impl: 'powerStrike', name: 'Power Strike',
      // (from the owner: "it should be embedded in the LMB... a charged strike becomes power strike (from any direction)", then
      // "keep power strike as a skill, but remove its key binding... but it still needs to show cooldown", and "you still need
      // power strike skill on the bar somewhere, for it to trigger". What each way does: data/powerStrike.ts)
      charged: 'cleave',
      desc: 'Keep it on your bar and hold Rending Cleave for a little over a second: the held strike becomes a Power Strike, whichever way you swing. From above it breaks the ground, from the side it cuts wide, a sword\'s thrust runs through a whole line, and an upswing throws foes into the air. Smaller foes are knocked flat.',
      // (no recharge, from the owner: "remove cooldown for power strike... its well balanced, because the charge is removed when
      // player is hit")
      tags: ['physical'], cost: 35, cooldown: 0, castTime: 1.5, fireAt: 0.9,
      damage: 520, range: 3.9, arc: 1.2, knock: 9,
      // (a shield alone strikes with the fist, and there's no strike of his weapon to hold)
      needs: 'weapon', fallback: { bare: 'wrath' },
      color: 0xffc070,
      icon: { glyph: '⚒', color: '#ffc070' },
    },
    {
      key: '4', impl: 'ironBellow', name: 'Iron Bellow',
      desc: 'A war cry that hurls back nearby foes, throwing small ones off their feet, and raises spectral shields round you for 6 seconds. They absorb the blows you take, up to 30% of your maximum Health.',
      tags: ['defense'], cost: 30, cooldown: 14, castTime: 0.65,
      damage: 40, radius: 6, knock: 8, absorbPct: 0.3, duration: 6,
      needs: 'armed', fallback: { bare: 'unchained' },
      icon: { glyph: '⛨', color: '#ffd36a' },
    },
    {
      key: 'q', impl: 'potion', name: 'Healing Draught',
      desc: 'Restore 190 Health and 30% of your maximum Health.',
      tags: ['consumable'], cost: 0, cooldown: 25, castTime: 1.4, fireAt: 0.5, freeMove: true,
      heal: 190, healPct: 0.3,
      icon: { glyph: '⚗', color: '#ff5b5b' },
    },
  ],

  starterGear: [
    { slot: 'weapon', rarity: 'common', ilvl: 1 },
    { slot: 'offhand', rarity: 'common', ilvl: 1 },
  ],
  // (a two-hander of each kind in his stash, so its style can be tried from the first: he starts with a one-hander and
  // a shield, and found one only by luck)
  starterStash: [
    { slot: 'weapon', rarity: 'common', ilvl: 1, base: 'Greataxe' },
    { slot: 'weapon', rarity: 'common', ilvl: 1, base: 'Greatsword' },
    { slot: 'weapon', rarity: 'common', ilvl: 1, base: 'Maul' },
  ],

  // Health, cast speed, cooldowns and so on still roll; arcane damage has no warrior skill to feed
  bases: {
    weapon: ['Sword', 'Axe', 'Mace', 'Greatsword', 'Greataxe', 'Maul'],
    offhand: ['Shield', 'Buckler'],
    head: ['Helm', 'Greathelm'],
    chest: ['Cuirass', 'Hauberk'],
    hands: ['Gauntlets', 'Grips', 'Handguards'],
  },
  excludeStats: ['arcanePct'],
  twoHanded: ['Greatsword', 'Greataxe', 'Maul'],
  dualWield: true,   // a one-hander in each hand
  // shields block (see Player.tryBlock) instead of feeding energy
  implicits: { offhand: [['block', 1], ['blockAmount', 1], ['armor', 0.5]] },
  // (the most Health from gear, as he has the most of his own)
  gearLife: 1.6,
};

export default warrior;
