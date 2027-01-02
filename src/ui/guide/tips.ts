// The guide's tips: how a run works and what helps, each with its figures from the game's data (the run's and the
// loot's rules, block, co-op, the skills that daze, freeze or slow), so none goes stale as the tuning moves.
import { LASTS } from '../../game/groundItems';
import { ALE, ALE_BOOST, ALE_DRINK, BITTER, BITTER_BOOST, CIDER, CIDER_BOOST, KEEPER, MUG_COUNT } from '../../data/tavern';
import { BLOCK, COOP, CROWD_DRAG, HERO_FIRE, PARTY, PVP, RUN } from '../../data/balance';
import { DUEL_WINS, WINS_USUAL } from '../../game/duel';
import { LOOT, WAVES } from '../../data/waves';
import { HERO, ENEMIES } from '../../data/enemies';
import { RARITIES, STATS } from '../../data/items';
import { CLASSES } from '../../data/classes/index';
import { formatStat } from '../../loot/items';
import type { SkillDef, StatKey } from '../../types';
import { head, num, para, pct, points, secs, whole } from './parts';
import { HOLLIS } from '../../data/talk';
import { CHALLENGE_REWARD } from '../../data/quests/challenges';
import { HOUSES } from '../../data/houses';
import { CUT, RESTOCK_RUNS, STOCKED_FROM, STOCK_RARITIES, TRADED } from '../../data/merchant';
import { SCHOLAR_DOES } from '../../data/houses/library';
import {
  AUTO_PLACE, CURIO_WORTH, DECOR, DISPLAY_MOST, priceTag, RESTOCK_EVERY, SHOP_SPOTS, WARES,
} from '../../data/decor';
import { INSIGHT_TIP } from './insights';
import { WAR_TABLE_TIP } from './warTable';
import { VERSUS_TIP } from './versus';
import { CHAMBER, RUINS_KEY, TRIALS_QUEST, TRIALS_WAVE } from '../../data/sunkenTrials';
import { STAKE_MOST } from '../../chess/stakes';
import { PLAYERS } from '../../chess/villagers';
import { TOWERS } from '../../data/watchtowers';

export interface Tip { id: string; title: string; html: () => string }

/** Every skill of every class, once each, with the class it's of. */
function allSkills(): { def: SkillDef; cls: string }[] {
  const out: { def: SkillDef; cls: string }[] = [];
  for (const cls of Object.values(CLASSES)) {
    for (const def of cls.skills) if (!out.some((o) => o.def.impl === def.impl)) out.push({ def, cls: cls.name });
  }
  return out;
}
const named = (s: { def: SkillDef; cls: string }): string => `<b style="color:${s.def.icon.color}">${s.def.name}</b> (${s.cls})`;
/** a rarity's name as the tips say it, and the best rarity Odo sells (his stock's rarities' highest in rank). */
const rarityName = (r: string): string => RARITIES.find((x) => x.id === r)?.name.toLowerCase() ?? r;
const bestSold = (): string =>
  rarityName([...STOCK_RARITIES].sort((a, b) => TRADED.indexOf(a) - TRADED.indexOf(b))[STOCK_RARITIES.length - 1]);

/** The first wave a rarity can come in (its weight above none). */
const firstWaveOf = (i: number): number => Array.from({ length: 60 }, (_, w) => w + 1).find((w) => LOOT.rarityWeights(w)[i] > 0) ?? 0;

/** A wave's chances of each rarity for a wave's reward, as shares. */
function chances(w: number): number[] {
  const weights = LOOT.rarityWeights(w, LOOT.waveRewardBonus(w));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((v) => v / sum);
}

/** The wave-clear reward odds, every fifth wave to 45 in one table (#984): it scrolls sideways where
 *  the guide's page is narrower than it is, instead of splitting across tables. */
function lootOddsTable(waves: number[]): string {
  const odds = waves.map(chances);
  const columns = waves.map((w) => `<th scope="col">Wave ${w}</th>`).join('');
  const rows = RARITIES.map((r, i) => {
    const cells = odds.map((wave) => `<td>${num(wave[i] * 100, 1)}%</td>`).join('');
    return `<tr><th scope="row" style="color:${r.color}">${r.name}</th><td>${r.affixes[0]}–${r.affixes[1]}</td>${cells}</tr>`;
  });
  return `<div class="gd-scroll"><table class="gd-table"><tr><th scope="col">Rarity</th><th scope="col">Extra stats</th>${columns}</tr>${rows.join('')}</table></div>`;
}

export const TIPS_PAGES: Tip[] = [
  {
    id: 'bank', title: 'Bank or continue',
    html: () => para('Every run is a gamble. After <b>every</b> wave you choose:')
      + points('', [
        `<b class="gold">Bank</b> (B): leave the arena with the best gear that fits in your inventory and stash. Future runs in that battleground can start from the wave you banked.`,
        `<b class="gold">Continue</b> (C): a harder wave with better loot. You get back ${pct(RUN.healOnContinue)} of your Health and ${pct(RUN.energyOnContinue)} of your Energy first, and every skill is ready again.`,
        '<b class="red">If you die, every unbanked item is lost.</b>',
      ])
      + para(`Each cleared wave adds rewards to your bag: ${[1, 5, 10, 15].map((w) => `${LOOT.waveRewards(w)} at wave ${w}`).join(', ')}, rarer the deeper you go. A foe drops an item ${pct(LOOT.killDropChance)} of the time, an elite ${pct(LOOT.heroDropChance)}, and a boss ${LOOT.bossDrops}. A boss comes every ${WAVES.bossEvery}th wave.`)
      + points('When to bank', [
        'Your Health is low and your draught is cooling down.',
        'The next wave is a boss wave and you are not sure you can beat it.',
        'You carry a rare item (you see its rarity) you do not want to lose.',
        'You are about to stop playing: a run left half-way is lost.',
      ]),
  },
  {
    id: 'loot', title: 'Loot and rarity',
    html: () => {
      // the tiers that drop only from some wave on (Ascendant, Ultimate)
      const late = (['ascendant', 'ultimate'] as const).map((id) => RARITIES.findIndex((r) => r.id === id)).filter((i) => i >= 0);
      return para('Loot goes straight into your bag, sealed: you only see each item\'s rarity until you bank. The bank\'s summary then opens them one by one, the most valuable first.')
        + para('A rarer item rolls more extra stats and bigger ones. The chances below are for a cleared wave\'s rewards:')
        + lootOddsTable([1, 5, 10, 15, 20, 25, 30, 35, 40, 45])
        + late.map((i) => para(`${RARITIES[i].name} items only drop from wave ${firstWaveOf(i)} on.`)).join('')
        + head('Stat limits') + para('Each stat has a most a single item can roll:')
        + `<div class="gd-caps">${(Object.keys(STATS) as StatKey[]).filter((k) => STATS[k].cap).map((k) => `<span>${formatStat(k, STATS[k].cap!)}</span>`).join('')}</div>`;
    },
  },
  {
    id: 'items', title: 'Items and the lobby floor',
    html: () => points('', [
      `Open the inventory with I (or the Bag button on touch): what you wear, and the ${RUN.stores.inventory} items you carry. Banked spoils come here first. Use − and + above the grid, or hold Ctrl and scroll over either store, to change how many items fit in a row. Both stores remember the size on this device. The button beside them <b>sorts</b> your items, the best at the top; the cog has the order, by rarity or by item power. Hover an item to compare it with what you wear; click or right-click (or tap, then Equip) to put it on and swap it with what you wear, and click what you wear to take it off.`,
      'To get rid of an item, <b>drag it out onto the floor</b>, Shift-click it, or tap it and press Drop. It lands on the ground in the lobby.',
      `Changed your mind? Click its name on the floor to pick it up again. With a full bag, you put it on if it fits an empty slot without taking anything off. Otherwise it goes to the stash. If that is full too, it stays on the floor. The time after its name is how long it has left. <b class="red">Anything left on the floor is gone after ${LASTS / 60} minutes, or once a run starts.</b>`,
      'More than 5 items lying together fold into one plate: <b>N items</b>, the best power among them and how many of each rarity. Click anywhere on it to show every name, or a rarity to show that rarity\'s alone (several at once); the pouch at its left picks them all up, the best first, as many as you can wear or store (on touch, tap it twice). The time beside its title, in that item\'s colour, is when the next one is gone.',
      '<b>Autopickup</b>: press Z (or turn it on in Settings) and walking over an item in the lobby picks it up. While it is on, a green pouch says so: in the bottom left corner of the village, and where there is a skill bar first among your status effects (hover or tap it to see what it does). It is off to begin with; what you throw at your feet stays until you step off it and back.',
      'Between waves, while the choice to bank or continue stands, I (or Bag) opens the inventory over the arena: change what you wear, or throw what you carried in onto the arena floor to make room for the spoils before you bank, or for a partner to pick up. In co-op, E at a partner inspects their gear, and Trade there trades what you both carried in, as in the village. Your unbanked spoils stay sealed and are not there. A swap heals nothing. <b class="red">Whatever lies on the arena floor is gone as the next wave begins, or once you bank.</b>',
      `The stash, the chest in your Homestead by the notice board, keeps ${RUN.stores.stash} more. A second chest stands on the porch of the hall of heroes, right of its door: the same stash, so it can be opened there without the walk back to the house. At the chest your inventory and the stash show together: <b>Shift-right-click</b> an item (or drag it across, or tap it, then Move) to move it between stores. The sort button here sorts both as one, the best into your inventory. Every item stays in the slot you put it in until you press it: moving one leaves the rest where they are, and it goes where you drop it or to the first free slot. Drag an item onto another to swap the two, in one store or across both, or onto an empty slot to move it there; drag worn gear onto a stored piece to wear that one instead, even with your inventory full; while you drag, the stores it can go to light up. Banked gear goes into your inventory; when it is full, better spoils take the places of its weakest items, which move to the stash. Only when both are full is anything discarded, the lowest by rarity, then power, and a spoil kept takes the slot of the item it replaced.`,
      'Filter both by stat to find what you need.',
      'Each hero, and each save slot, keeps its own gear, inventory, stash and records.',
    ]),
  },
  {
    id: 'pets', title: 'Dogs and cats',
    html: () => points('', [
      'Pause near a dog or cat. Tap its label or press <b>E</b> to meet it. Choose <b>Pet</b> or <b>Give treat</b>. On open ground you can also play <b>Fetch</b> with the dog. Leave with Esc or the on-screen button.',
      'Each animal remembers a kind visit across the heroes on your save. The dog may run up to greet you. A cat may rub against your boots or follow you outside. Run straight at one and it will keep its distance for two minutes, even if you are friends.',
    ]),
  },
  {
    id: 'towers', title: 'The watchtowers',
    html: () => points('', [
      `${TOWERS.length} watchtowers stand along the village's palisade, two of them by the battlegrounds' gates. <b>Take hold of the ladder</b> at a tower's foot (E or a tap), then hold up or down (W and S, or the move stick) to climb: let go to stop, turn back whenever you like. From above, a click sends you up or down it.`,
      `The archers take turns on watch. ${TOWERS.map((t) => t.archer).join(', ')} can tell you about the land beyond their gates.`,
      'Across the footbridge, Linnet tends the beds and Hob feeds the animals. They stop at the Ember & Oak before heading home. After hours you can still knock to wake Bertram, Odo or Brother Hollis.',
    ]),
  },
  {
    id: 'block', title: 'Blocking and guard',
    html: () => {
      const raise = allSkills().find((s) => s.def.block);
      const b = STATS.block, a = STATS.blockAmount;
      return para(`Only a shield blocks. Lowered, it has a chance to block (up to ${num(b.cap ?? 0)}% on one shield) part of each hit: its Damage Blocked. After a block it needs ${secs(BLOCK.recovery)} before it can block again.`)
        + (raise ? para(`Held up with ${named(raise)}, it blocks every hit from the front (within ${num(BLOCK.arc * 180 / Math.PI, 0)}° of where you face) for ${num(raise.def.block!)}× its Damage Blocked, and you move at ${pct(raise.def.moveMult ?? 1)} of your speed while it drains Energy.`) : '')
        + para(`<b>A hit bigger than your guard breaks it:</b> you are staggered for ${secs(BLOCK.guardBreak)}, able to move but not to block, attack or cast. A shield's Damage Blocked grows with its item level (${whole(a.base)} on a first shield).`)
        + points('Tips', ['Raise the shield for the big blows you see coming (a slam\'s ring, a boss\'s volley), not all the time.', 'Turn to face the danger: blows from behind are never blocked.', 'A guard broken by a slam is worse than stepping out of it.']);
    },
  },
  {
    id: 'control', title: 'Daze, freeze and other effects',
    html: () => {
      const s = allSkills();
      const lines: string[] = [];
      for (const k of s) {
        const d = k.def;
        if (d.freeze) lines.push(`${named(k)} <b>freezes</b> foes solid for ${secs(d.freeze)}.`);
        if (/daze/i.test(d.desc) && d.duration) lines.push(`${named(k)} <b>dazes</b> for ${secs(d.duration)}: a dazed foe stops what it was doing.`);
        if (d.chill) lines.push(`${named(k)} <b>chills</b> the foes it leaves alive for ${secs(d.chill)}, slowing them.`);
        if (d.burn) lines.push(`${named(k)} may <b>set foes alight</b> (${pct(d.burn.chance)} a hit): ${whole(d.burn.perSecond)} fire damage a second for ${secs(d.burn.seconds)}.`);
        if (d.pull) lines.push(`${named(k)} <b>drags</b> foes into it.`);
        if (d.amp) lines.push(`${named(k)} <b>marks</b> a foe: it takes ${pct(d.amp)} more damage from everyone for ${secs(d.duration ?? 0)}.`);
        if (d.impl === 'strawman') lines.push(`${named(k)} <b>lures</b> nearby foes to it for ${secs(d.duration ?? 0)}.`);
        if (d.overCast && d.impl === 'bullRush') lines.push(`${named(k)} <b>carries</b> foes along and throws them, dazed, where it stops.`);
        if (d.knock && d.knock >= 5) lines.push(`${named(k)} <b>knocks foes back</b> hard.`);
      }
      const bosses = Object.values(ENEMIES).filter((e) => e.boss);
      const smallKnock = Object.values(CLASSES).filter((c) => c.knocksUpTo !== undefined).map((c) => c.name.toLowerCase());
      const fr = bosses[0]?.freezeResist;
      return para('There is no single "stun" in Last Stand: each skill stops foes its own way.')
        + points('', lines)
        + para(`<b>Elites and bosses</b> are not dazed by lightning, lured or carried${fr ? `, and bosses shake off a freeze ${pct(fr)} sooner` : ''}. Heavy foes resist being knocked back${smallKnock.length ? `, and the ${smallKnock.join(' and the ')}'s blows knock back only the small foes` : ''}.`)
        + para('Foes can stop you too: a guard broken staggers you, and the Barkhide Hulk\'s vine roots you to the ground until it lets go or you dash free.');
    },
  },
  {
    id: 'survive', title: 'Staying alive',
    html: () => {
      const pot = allSkills().find((s) => s.def.impl === 'potion')?.def;
      return points('', [
        pot ? `The <b>Healing Draught</b> (Q) restores ${whole(pot.heal ?? 0)} Health and ${pct(pot.healPct ?? 0)} of your most, every ${secs(pot.cooldown)}. You can walk while drinking. Drink early.` : '',
        'Health and Energy refill slowly on their own; gear can raise both, and some items leech a share of the damage you deal back as Health.',
        'Armour cuts physical damage; Resistance cuts every other kind (fire, vitality, arcane...). Each foe\'s page shows what its blow does to you now.',
        'Every slam is marked by a ring on the ground first: watch the floor.',
        'Keep moving. Most foes are slower than you, and ranged foes aim ahead of you: change direction when they cast.',
        `<b>A crowd slows you</b>: the more foes in your way and the bigger they are, the slower you go, down to ${pct(CROWD_DRAG.least)} of your speed, walking, casting or spinning. A charge, a leap or a blink tears through. Small foes walk on after you as they swing.`,
        'Pillars, stones and trees block bolts: break a caster\'s line to it.',
      ].filter(Boolean));
    },
  },
  {
    id: 'waves', title: 'Waves, elites and score',
    html: () => para(`A wave comes in groups, ${secs(WAVES.groupInterval)} apart: ${WAVES.groups(1)} groups at wave 1, up to ${WAVES.groups(99)} later. At most ${WAVES.maxAlive(1)} foes stand at once at wave 1 (${WAVES.maxAlive(10)} at wave 10). New kinds of foe join as the waves go on.`)
      + para(`<b>Elites</b> come from wave ${Array.from({ length: 60 }, (_, i) => i + 1).find((w) => WAVES.heroChance(w) > 0)}: ${[3, 5, 10].map((w) => `${pct(WAVES.heroChance(w))} of foes at wave ${w}`).join(', ')}, at most ${pct(WAVES.heroChance(99))}. An elite has ${num(HERO.lifeMult)}× the Health, deals ${num(HERO.damageMult)}× the damage and is more likely to drop an item.`)
      + para(`<b>Score:</b> ${RUN.scorePerKill} a kill, times your multiplier. Every ${RUN.killsPerMultiplier} kills raise it a step, up to ×${RUN.multiplierMax}; ${secs(RUN.multiplierDecay)} without a kill and it drops a step.`),
  },
  {
    id: 'coop', title: 'Playing together',
    html: () => points('', [
      `Up to ${COOP.steadyPlayers} heroes can share a village (${COOP.villagePlayers} as an experiment). Open Play together at the campfire and share the room code.`,
      'At either portal, choose who goes with you. Tap names or drag them into your party. Select all fills up to four places including yours. Choose Solo to go alone. Anyone still in the village can start a separate fight. Heroes in battle are unavailable until they return.',
      'A public room is listed for anyone to join; a private one is joined by its code; a password room is listed but needs its password.',
      'To invite someone home, choose <b>Guests</b> beside your name in <b>Play together</b>. Only invited players can visit. They can see your trophies, records and curios. Your stash and displays stay under your control. Revoke an invitation there to send a visitor outside.',
      'With an invitation, press <b>E</b> once at the Homestead door. Choose <b>1</b> for your home or <b>2–4</b> for an inviting player’s home. You can also tap a name. Invitations last until revoked or either player leaves the party.',
      'Signed in to cloud saves, Play together\'s Friends tab gives you a friend code to share. Friends see when you are online and in which room, join it from their list, and you can invite them into yours: Invite stands on every friend online in the list.',
      'A friend\'s invite slides down from the top of the screen: Accept (Y) or Decline (N), or let it fade and find it later in the Friends tab; the line filling along its foot shows how long it stays. Accepted during a run, you join them once your run is over, your spoils safe. Invites stand apart at the top of the Friends tab, edged in gold.',
      'When a friend comes online, a small note says so for a few seconds, with Invite (Y): it asks them into your room, or opens a room for friends and asks them. Appear offline hides you from your friends, and hides their notes from you.',
      'Joining a party that is already in a run, you wait in the village and come along on its next one. Until then you can spectate the run: follow each partner in turn, or fly the camera free.',
      'Each player keeps their own loot: nothing is shared or stolen.',
      `<b>Friendly fire</b>: your skills hurt your partners too, ${pct(HERO_FIRE.share)} of their damage unless the host set another share (or none) as they opened the room. Mind where you aim. A foe's bolt or slam hurts the foes it meets too, whole unless the host set less.`,
      `A fallen partner bleeds out over ${secs(COOP.bleedOut)}. Stand within ${num(COOP.reviveRange)} m, point at them and hold E (or the Revive button) for ${secs(COOP.reviveTime)} to raise them with ${pct(COOP.reviveLife)} of their Health: you raise the one you pointed at as you pressed, wherever you look while you hold. More teammates helping raises them faster. Still down with time left when the wave is won, a partner gets up by themselves with that much Health and keeps their choice, but that wave gives them nothing: no reward, and what they found in it before falling is left behind (the waves before are kept). One whose time ran out has fallen and loses everything unbanked. Down between waves with every partner gone, banked or left, they get up too, their spoils whole.`,
      `Waves grow with the party: ${PARTY.foes.map((f, i) => `${i + 1}: ${num(f, 2)}× the foes`).join(', ')}, each with more Health.`,
      'Hold Left Shift to ping a spot or a foe for your party, and press Enter to chat.',
      'A partner you cannot see for a foe or a prop in the way is drawn as an <b>outline</b> through it, in their colour (all in one pale colour when several are hidden at once; fainter when far off), so you can always tell where your party is. It shows only while they are hidden. The pause menu\u2019s Settings turn it off (Outline hidden partners).',
      'A mage with a healing staff keeps everyone standing; a warrior with a shield draws the blows; a ranger\'s vines hold a pack still, and every hit on it lands harder.',
    ]),
  },
  {
    id: 'duels', title: 'Duels',
    html: () => para('Heroes can fight each other at the <b>weapons rack</b> in the village, by the training yard. A duel is fought within a party: open a room at the campfire first. Nothing is won or lost, and nothing is saved.')
      + points('Setting one up', [
        "The room's host picks the battleground, 1 v 1 or 2 v 2, how many rounds win the match "
          + `(${DUEL_WINS.map((w) => `first to ${w}`).join(', ')}; first to ${WINS_USUAL} unless chosen), and whether your gear counts or everyone fights with none.`,
        'Each player clicks or taps a free place on a side, or Watching. Clicking a place someone holds asks them to give it up.',
        'Every fighter says they are ready, then the host begins.',
      ])
      + points('A round', [
        `It starts from the gates after a ${secs(PVP.countdown)} count, and lasts at most ${secs(PVP.roundTime)}: then the side with more of its Health left takes it.`,
        `It ends when a side is all down. If both fall within ${secs(PVP.trade)} of each other, it is a draw.`,
        `Everyone is whole again for the next round, ${secs(PVP.between)} later.`,
        `You may drink ${PVP.draughts} Healing Draught${PVP.draughts === 1 ? '' : 's'} a round.`,
      ])
      + points('How skills work on heroes', [
        `Skills deal ${pct(PVP.damage)} of their damage to a hero (burns and other damage over time too): they are tuned for foes with many times a hero's Health.`,
        `A freeze, a daze or being carried holds a hero for ${pct(PVP.hold)} as long, and then they can't be held again for ${secs(PVP.holdRest)}.`,
        "A charge shoves a hero aside instead of carrying them. A chill slows a hero as it slows a foe.",
        'Blocks, wards and dodges work as they do against foes: a raised shield still turns a blow from the front.',
      ], 'plain'),
  },
  // (playing the foes: ui/guide/versus.ts)
  VERSUS_TIP,
  // (the war table's custom battles: ui/guide/warTable.ts)
  WAR_TABLE_TIP,
  // (studying foes in the library: ui/guide/insights.ts)
  INSIGHT_TIP,
  {
    id: 'wordwatch', title: 'Wordwatch',
    html: () => para('Use the hearth table in the Ember & Oak or your own Wordwatch table in the Homestead. Move it or put it away from Furnish. Invite up to seven friends through Guests. The homeowner opens the table and sets the seat limit. Bertram serves drinks only at the tavern.')
      + para('Practise with the Wisp or form a party and choose your roles. Tap your role again to release it. With two or three players, find eight Suns in six clues. With four to eight players, two teams race to uncover their own eight seals. The host can play either role.')
      + para('Press <b>Esc</b> or tap <b>Pause</b> to open the menu. Solo play stops. In a party, play continues. Press <b>Esc</b> again or choose <b>Resume</b> to return to your seat.')
      + para('Keepers see the seals and give one word and a number. The number tells Readers how many words the Keeper has in mind. Keep guessing beyond that number or tap End turn. Fog or a rival seal ends your turn. There is one Crow. If you reveal it, your team loses immediately. Press X or tap Emotes to react from your seat. Open Rules at the table for seats and examples.'),
  },
  {
    id: 'folk', title: 'Folk of the village',
    html: () => para(`Some of the village's houses have someone in them. Walk up and press <b>E</b> (or tap Use, or click them); they get right to it: a short word and your choices together, with a few things to ask them about underneath. Pick one with a click, a tap, its number's key, or the arrows and Enter. The × or Esc ends the talk.`)
      + points('', [
        `<b class="gold">${HOLLIS.name}</b>, ${HOLLIS.title.toLowerCase()}, reads at his table in the library, south-west of the square, or goes about it: taking a book down to look it over, putting it back, shelving what's piled on his table, ${SCHOLAR_DOES.dust ? 'dusting the shelves, ' : ''}squaring a row of books, setting the globe turning. Come close and he'll look up; he stops for you only once you talk to him. Once you've reached wave 10 he has a quest for you: his lost parchments.`,
        `<b class="gold">${KEEPER.name}</b>, ${KEEPER.title.toLowerCase()}, keeps the bar of ${HOUSES.tavern.name}, east of the square. A stair by the left wall climbs to the lodgers\u2019 floor: a corridor and five rooms, with stools and a window seat to sit on and beds to lie on (E, or tap one). Talk to him (you may sit on a bar stool first: point at it and press <b>E</b>) and he will pour you one of three free beers: he fills a mug from the cask on his bar and slides it across, and there it waits. Point at the mug and press <b>E</b> (on touch, Use takes the nearest) to take it up, then <b>E</b> or Drink to drink it in ${whole(ALE.castTime)} seconds, walking at ${pct(ALE_DRINK.pace)} of your pace or sat (with the mug in hand, <b>E</b> on a seat you point at sits you instead), or <b>F</b> or Put down to leave it full on the bar or the table for anyone to take, a partner too. Drunk to the end, a beer works in your next run, for its first ${whole(ALE_BOOST.waves)} waves at most. <b>${ALE.name}</b>, in a bare oak mug: your most health is ${pct(ALE_BOOST.life)} higher. <b>${CIDER.name}</b>, in a green-banded mug: you walk ${pct(CIDER_BOOST.speed)} faster, on top of your gear's movement speed and Hollis\u2019s Circlet. <b>${BITTER.name}</b>, in a purple-banded mug: your hits deal ${pct(BITTER_BOOST.damage)} more damage. One beer holds you at a time: drinking another replaces it, a second of the same adds nothing, and after the run you can drink again. When you are done your hero sets the mug down on the bar, or on the nearest table if the bar is far; Bertram collects it, washes it in his tub, dries it and stands it back with the clean ones. He has ${whole(MUG_COUNT)} mugs: if none is clean he washes one first, and if every mug is out he asks you to wait until one comes back. An ask for ale comes before his other work. Between customers he keeps busy: wiping the bar and the tables, sweeping, stoking the fire, checking the cask, seeing to his bottles, counting his mugs, checking his stock and studying his plates. Once he has served everyone in the tavern, standing at the bar no longer calls him over: talk to him and he comes. Ask Bertram about his first shift or the tavern to hear his stories. You can pick up where you left off on your next visit. In co-op the host's Bertram serves everyone, a mug each, and whoever presses for a mug first has it.`,
        `<b class="gold">Odo the Merchant</b> keeps ${HOUSES.merchant.name}, beside the tavern on the Crypt's road. Press E at his counter. With cloud sync in slot 1, bank gear in a co-op room running on a dedicated server. Credit counts only runs started no further than the furthest wave you have banked that way in that battleground: your first comes from a run begun at wave 1. Open <b>Store credit</b> to see verified rewards in your inventory and press <b>Deposit</b> to trade them in. Odo keeps those pieces permanently. Your hero’s balance lasts across restocks and pays for gear, curios and furniture. Credit applies automatically. Add gear to cover any shortfall. Only offers made entirely of verified rewards earn change. Older gear, solo loot and stored furniture still work for barter. Trade stored furniture separately from credit. His gear costs its trade value plus a markup (a piece's own value and ${pct(CUT - 1)} more). He takes any banked gear, from ${rarityName(TRADED[0])} to ${rarityName(TRADED[TRADED.length - 1])}, each rarity worth several times the one below (a single ascendant pays for many times an epic's price), and sells wares up to ${bestSold()} (rares once you have reached wave ${whole(STOCKED_FROM.rare)}, epics once you have reached wave ${whole(STOCKED_FROM.epic)}, legendaries once you have reached wave ${whole(STOCKED_FROM.legendary)}), his dearer wares running to what your inventory and credit can pay with cheap ones always among them, and has new wares every ${whole(RESTOCK_RUNS)} runs. Between customers he works about his shop (stocking his shelves, dusting, looking over a blade, weighing coin, keeping his ledger) and glances over at whoever is in; walk in, or up to his counter, and he puts down what he's doing and comes to his desk to serve you.`,
      ]),
  },
  // (the chess tables: ui/screens/chess, net/chessMatch.ts)
  {
    id: 'chess', title: 'Chess in the village',
    html: () => para(`Ask a villager about <b>Chess</b> or use the board at the tavern, shop or library. Your opponent takes a break from work to join you. Each game counts toward your rating. Beat Bertram for ${rarityName(PLAYERS.bertram.prize)} gear, Odo for ${rarityName(PLAYERS.odo.prize)} gear or Brother Hollis for ${rarityName(PLAYERS.hollis.prize)} gear. The prize matches or beats your strongest item of that rarity. Practice against the Wisp under the Homestead loft for free, with no rating changes or prizes.`)
      + para(`Sit at Bertram’s table or move your Homestead set clear of walls and furniture until four chairs appear. Pick <b>Free-for-all</b> or <b>Teams of two</b>. Invite friends in the room. Choose one Wisp difficulty for all open seats before Start, including your ally in Teams. Ruby moves first, then Sapphire, Emerald and Silver. Pawns become queens on their eighth rank. There is no en passant. In free-for-all, a mated or stalemated army leaves the board and the last king wins. In teams, opposite colours are allies. First checkmate wins, stalemate draws. After 200 turns without a pawn move or capture the game draws. Leaving ends the match for everyone. No stakes, prizes or rating changes apply.`)
      + para(`Choose another player in the building to send a challenge. Use <b>Invite a friend</b> to form a party. At home, use it again to add your friend to the guest list. Have them choose your Homestead at the door and join you in the room with the board. Each player can stake up to ${whole(STAKE_MOST.items)} items and ${whole(STAKE_MOST.curios)} curios, or nothing. Check both stakes and press Ready to take your seats. The winner takes both stakes. A draw returns them.`)
      + para('Press <b>Esc</b> or tap <b>Pause</b> to open the menu. Solo play stops. In a party, play continues. Press <b>Esc</b> again or choose <b>Resume</b> to return to your seat.')
      + para(`Choose <b>Add Chess.com rating</b> at a table to show a public rating beside your Last Stand score. Save on this device or sign in to Last Stand and choose <b>Link account</b>. Put the code in your public Chess.com Location until verification succeeds, then restore it. Use <b>Edit</b> to unlink or remove a saved username. Only you see this rating.`)
      + para(`Hold a piece to lift it and drag it over the board. Other players at the table can see your hand and piece as you drag. Release on a legal square to move. Release elsewhere to put it back and keep your turn. You can also select a piece and then its destination. Choose a promotion when a pawn reaches the last rank.`)
      + para(`To <b>castle</b>, select the king and tap a marked rook, drag the king onto it, or move the king two squares toward it. The rook crosses the king in the same turn. Neither piece can have moved, the path must be clear and the king cannot start in, cross or land in check. En passant, checkmate, stalemate, repetition, the fifty-move rule and insufficient material all apply.`)
      + para(`Change views with the camera buttons or keys <b>1</b> to <b>6</b>. Right-drag in <b>Top</b> to turn and tilt. Scroll in Seat or Side to zoom. Choose <b>Opponent</b> to see across the table. In <b>Free</b>, right-drag to look, move with WASD, rise with Space and descend with Ctrl. Press <b>1</b> to return to your seat.`)
      + para(`When your hands are free, tap <b>X</b> or use the smile button to open seated emotes. While the picker is open, keys <b>1</b> to <b>6</b> choose a gesture instead of changing the view. All gestures keep your view by default. Turn on <b>Reaction cam</b> to glide beside the board for any of the six gestures and return to your view afterward. Free, Room and reduced motion skip camera changes. You can also hold <b>X</b> and release it over a gesture, even with the panel minimized. Offer a draw or confirm Resign to end a game early. Leave the table to stand up.`),
  },
  {
    id: 'curios', title: "Odo's curios and furniture",
    html: () => para(`Besides gear, <b class="gold">Odo</b> sells curios: jewellery, gems and other fine things, ${whole(SHOP_SPOTS)} at a time, each in its own place in his shop: one on the display table before his counter's west end, one on a slim stand before its east end, one on a stand in the back corner beyond its west end and one on a stone plinth beyond its east. The table and plinth can show any piece, including grand pieces like the ship and the armillary. A paper tag by each says what he asks, in gear of one rarity, a gem of its colour before it: the plain household pieces cost magics or rares, the finer ones epics, the jewellery and the larger pieces legendaries, the grandest few ascendants, and one ultimate.`)
      + para(`Walk up to one and press <b>E</b>, tap Use or click the piece to see it up close with its description and price. Use the arrows beside the name or press <b>A</b> or <b>D</b> to browse the other curios from where you stand. Drag or hold <b>R</b> to turn it. Scroll, pinch or use the zoom buttons for a closer or wider view. Choose <b>Talk to Odo</b> to go to his counter and ask to buy it. Or ask him for his <b>Curios</b> when you talk to him, or switch to the <b>Curios</b> tab at the top of his trade window (its <b>Gear</b> tab is the gear for gear), and pick one of the day's pieces there.`)
      + para(`He takes gear for them as he does for his wares: the card applies available cloud credit and picks the least valuable gear that covers the rest. Only verified rewards earn change.`
      + ` Ordering pays him immediately. After two real minutes, a crate marked FRAGILE arrives just inside <b class="gold">your homestead</b>, the cottage across from the tavern. Press <b>E</b> or tap the crate to unpack it. Find it in Curios at the Homestead lectern. Stored pieces appear first. Duplicate copies share a card. Choose a spot or use Auto-place. All heroes in this save slot share the collection.`)
      + para(`Press <b>H</b> at home or choose <b>Furniture</b> at the Homestead lectern. Point at furniture to highlight it, then drag it between rooms in 3D. Grab the chess board or either chair to move the set together. Drag empty floor to turn the view. Choose Ground to work under the loft or Loft to work upstairs. Select a piece, choose To loft or To ground, then tap where it belongs. The chess set, Wordwatch table and War Table stay downstairs. Store puts furniture away with its displays. Rugs can overlap and run under furniture.`)
      + para(`Use the Copper still to pour a drink. Your hero picks up the cup. Walk around the Homestead with it, then press <b>F</b> or tap <b>Drink</b> to finish it.`)
      + para(`A red outline marks a spot inside a wall, a fixture or another piece, or one that shuts off the door or stairs. Anything else is allowed. A note tells you when a seat or table can no longer be reached. Leave the piece there to rearrange its neighbours. Saving returns any remaining red pieces to their last valid spots or storage. Cancel or Esc asks before discarding changes.`)
      + para(`Turn a piece with the mouse wheel, <b>R</b> or the curved arrow beside the angle, even while dragging.`)
      + para(`In <b>Furnish</b>, open <b>Finishes</b> and choose <b>Pictures</b>. Select Table, Desk or Loft. Browse Classic, Wildlife or Studies, then tap a painting to preview it on that wall. Choose <b>Save</b> to keep your changes. Classic’s Valley restores the original.`)
      + para(`Choose Finishes to see swatches for floors, walls, railings, light and fabric. Custom colour tints floorboards, plaster, lighting or fabric. Use Furnish to switch off the grid, put spare furnishings away or place them. Select a table and use Furnish to change its tabletop display. After saving, use <b>E</b> or tap a clear tabletop to display a curio instead. It moves with the table. For a bed that fits the same space, select the bed and choose Swap for under Furnish. Carpets can sit beneath furniture.`
      + ` Leave space in front of the Rosewood spinet for the sliding bench. Click or tap the spinet, or point and press <b>E</b> to play Für Elise. Moving ends the performance early.`)
      + para(`Leave one long side of a bed clear. Point and press <b>E</b>, click or tap to lie down. Move or press <b>E</b> again to wake up. The glass case mirrors your main weapon. The rack shows each hero’s main weapon in this save, and the stand mirrors your headgear, chest armour and gloves. Changing gear updates the displays and leaves the items equipped.`)
      + para(`At Odo’s counter choose Furniture. He offers two designs in each of five categories each day. On small screens use Next and Prev to browse them. Click or tap a design and drag the large preview to turn it. Pay with cloud credit, banked gear or stored furniture. The card dims and counts down five minutes, including time away. A notice tells you when your order arrives at your Homestead. Find the crates on the left as you enter. A gold marker guides you to your first pickup. Press E or tap to unpack all ready orders. Each design takes no inventory space.`)
      + para(`In <b>Play together</b>, choose Trade and switch to Furniture to offer a stored design from Odo. Put away placed pieces first. A trade sends furniture straight to storage. You can only receive a design you do not already own or have on order.`
      + ` Undo, redo and reset work until you save. Save shares your changes with your other heroes in this slot and with guests. Your home is private until you invite someone from <b>Play together</b>. Visitors can look around. Only you can arrange your curios or open your chest.`)
      + para(`Press <b>E</b> and choose <b>Curios</b> at the Homestead lectern by the door (its Register of Curios lists what stands out and where) to arrange them: choose a curio's card, then its spot's marker on the picture of the room (or drag the card onto the marker with the mouse); a spot another curio stands on asks first whether to replace it, and the one replaced goes to storage. ${whole(DISPLAY_MOST)} stand on display at most, and the rest wait in storage. Point at a card (or tap it) to see a bigger picture of it, and at a marker to see its spot's name and what stands there.`)
      + para(`Or let it lay them out for you: tick the curios it may use and press Auto-place, and it spreads them over the room, a few on the bookcases' tops, one on the round table, ${whole(AUTO_PLACE.mantel)} over the fire, the rest on the shelf, the desk and the ledgers, never two side by side: ${whole(AUTO_PLACE.spots.length)} at most, the dearest first, so untick some to choose which.`)
      + para(`In the house, point at a curio on display to see its name, or walk up to it and press <b>E</b> (or tap Use, or click it) to <b>inspect</b> it: its card, its picture and its story, and under it your curios, to swap it for another, replace it with one from storage or put it away. An empty spot says Place a curio and opens the same card, to set one of yours there; its arrows step through the other spots of the same furniture.`)
      + para(`To turn the curio on the spot, point at it (<b>LMB Rotate</b> shows over it), hold the left mouse button on it and drag left or right (on touch, drag a finger on it): it turns live in the room to any angle and stays where you let go, settling square on the spot when let go near a right angle. Or hold <b>R</b> (Shift and <b>R</b> the other way). The turn is kept with the arrangement; a different curio put on the spot starts facing the room again, and a piece turns only as far as it fits its spot (on the narrow ledger stacks it stops short). The card stands at the side of the screen (at the foot on an upright screen) and the view moves to the spot, so a curio you choose is seen standing there in the room before you place it; nothing moves till you press the button, and closing the card brings the view back to you. They are decor alone: no stats, no power.`)
      + points('', [
        `Every ${whole(RESTOCK_EVERY / 3600000)} hours Odo brings out the next ${whole(SHOP_SPOTS)} curios. Visit on ${whole(Math.ceil(WARES.length / SHOP_SPOTS))} consecutive shop days to see every piece he sells. His Curios tab shows when the stock changes. One sold leaves its spot bare until then. A curio you own already may turn up again, and can be bought again: each copy stands out on a spot of its own. In co-op everyone sees the host's choice, and each buys for themselves.`,
        `Hollis\u2019s Circlet, the reward for his hunt, is a curio too, never sold or traded, its card ringed in a teal of its own: set it out on any display spot or put it away (it lies on its cushion in the Hall of Records then). Its +2% movement speed for every hero holds wherever it is.`,
        'A hand on a furniture card marks a piece you can use. Use a seat to sit down, including sofas, benches and footstools. Select a bird pavilion to call the bird to your shoulder. Use the pavilion again to send it home. Open the firefly lantern to let its lights explore the room and return.',
        'Press E nearby or tap the Voyager model to set sail. Try the Tide globe, Celestial engine and Vesper lamp too. The Equinox clock shows village time. Use it to strike twelve, then watch it return to the current time.',
        'Look for the sky whale with the Star finder, pluck the Lark harp or let the gold bird fly from the Songbird box. Try the Spinning wheel and the mortar on the Herbalist’s chest. Visitors can play them too.',
        `Hollis gives you the Marshal’s Medallion after your first war table challenge. Put away, it hangs on the trophy cabinet’s top shelf in the Hall of Records. Wherever it stands, it grants ${CHALLENGE_REWARD.rewardShort}.`,
        `The curios and their tags: ${WARES.map((id) => `${DECOR[id].name} (${priceTag(id)}${DECOR[id].grand ? ', grand' : ''})`).join(', ')}. What gear of the first level is worth toward one: a common ${CURIO_WORTH.common}, a magic ${CURIO_WORTH.magic}, a rare ${CURIO_WORTH.rare}, an epic ${whole(CURIO_WORTH.epic)}, a legendary ${whole(CURIO_WORTH.legendary)}, an ascendant ${whole(CURIO_WORTH.ascendant)}, an ultimate ${whole(CURIO_WORTH.ultimate)}; higher levels a little more. Any mix worth as much as his tag pays.`,
      ]),
    },
    {
    id: 'trials', title: 'The ruins and the Stone Chamber',
    html: () => para(`Behind the hall of heroes, between its back wall and the palisade, stand the ruins of a building older than the village, reached round either side of the hall: stubs of wall, a colonnade, fallen columns, and in the middle a wide stair sunk into the ground between two gate pillars, going down into the hill. At first the ruins sleep: their runes are dark, fallen stone lies at the stair's foot and the <b class="gold">${RUINS_KEY.door}</b> below is sealed. Press <b>E</b> at its top (or tap Use) and the door says over itself what it waits for: the wave still to beat, wave ${whole(TRIALS_WAVE)} on a battleground, or once that is done, to speak to Brother Hollis in the library, his house and Hollis himself marked in gold till you take up his quest.`)
      + points('', [
        `Once your hero has reached wave ${whole(TRIALS_WAVE)} in the Crypt or the Thornwood, <b class="gold">${HOLLIS.name}</b> in the library has something to ask: talk to him and take up his quest, <b class="gold">${TRIALS_QUEST.title}</b>. It shows in the quest panel under the minimap. With it he gives you the <b class="gold">${RUINS_KEY.name}</b>, a quest item: ${RUINS_KEY.line.charAt(0).toLowerCase() + RUINS_KEY.line.slice(1)} Handing it over is a short scene the first time, for you and never again; hold <b>E</b> (or a finger on touch) to skip any scene in the game.`,
        `Hold <b>E</b> at the sunken stair with the key (${RUINS_KEY.verb}) and the ruins wake, in a short scene: your hero shows the key on his palm and it lifts off it, carried to the door's lock as if by a field, and turns there; the seal breaks, the fallen blocks lift, hover and fly home, the runes and the lanterns light one by one, the rubble floats out of the stair to rest beside it, a storm gathers over the stair and the door opens on a blue portal. Afterwards the ruins keep their hush, no music, until you descend or walk away. Hold <b>E</b> (on touch, hold the screen) to skip it. The ruins stay awake for that hero from then on, and he keeps the key as a keepsake. In co-op the ruins wake for the whole party, and a partner standing near sees the scene too.`,
        `With the ruins awake, walk down the steps to the blue portal. Hold <b>E</b> there (on touch, hold Use) to enter <b class="gold">${CHAMBER.name}</b>, an island of rock in a vast cavern under the village, its edges falling sheer to dark water far below (you can't fall). Walking in completes the quest's step. The way back up is the rough stair behind you as you come in: hold <b>E</b> there.`,
        `The first time a hero comes down, the chamber is asleep: the stone rests on its altar with its shards heaped round it, no light falls on it, the Wardens and the crystal towers lie under the water and the fall is dry. As he steps out of the tunnel it wakes, in a scene set to its own music: the towers and the Wardens rise out of the water, the crystals and the lantern light, the fall runs, the seam lights, the roof cracks open and a beam of light strikes the stone, which rises as its shards burst off their heap all at once and dance: round the stone like a gyroscope, up into a vortex, round you in a spiral, out in a burst and home to their orbit. Hold <b>E</b> (on touch, hold the screen) to skip it. The chamber stays awake for that hero from then on. Awake, the stone plays now and then: its shards turn toward you as you come near, wind into a rising spiral when you touch it, and every so often play a trick of their own: a slow turning ring, a vortex over the stone, a burst flung out and drawn back, or a circle round you.`,
        `At its middle stands the <b class="gold">${CHAMBER.stoneName}</b>, floating over its altar, its veins of light slowly brightening and fading. Press <b>E</b>, tap it or click it to see the guardians and the skill your hero can earn. The stone lists each hero’s trial and skill separately for this save. Replaying a completed trial keeps your reward. The fight starts when you choose Begin or Replay. The stone measures your equipped items at that moment. Above an average item level of ${whole(TRIALS_WAVE)}, the Sentinels and Guardian gain health and hit harder. Their strength caps at average item level ${whole(TRIALS_WAVE + 30)}.`,
        `Begin lifts you away: the stone's shards circle you and raise you off the ground, and a swirling eye of light draws you to the <b class="gold">Guardian's Deep</b>, a far larger island in a far deeper cavern, where the trial is fought round its own stone and a ring of broken columns. The guardians wake there: four <b class="gold">${ENEMIES.sentinel.name}s</b> on their shrines, one after another, while the <b class="gold">${ENEMIES.deepstone.name}</b> kneels asleep behind the stone: it rises and strides in the moment you come close to it, strike it, or bring down all four. Your skills work anywhere in the Deep while the trial lasts. When a guardian draws back one fist, step clear of the fan of light before it fills. The Guardian's carvings trace in gold before each great attack: step between the burning lanes of its shard fan, put a column between you and its helm when its beam locks on, and jump or dash over its rune stamp's ring. As it weakens its chest plates crack off; strike the glowing lantern behind them while it's open for more damage.`,
        'Bring every guardian down to win the trial and finish the quest: a short scene follows the win, naming what the stone grants, and the way back then reads Ascend. The first win with a hero earns his class’s trial skill, for that hero for good: it goes onto your skill bar at once on its own key, and the skill it takes the place of stays yours, in your skill book, to put back whenever you like (open the inventory, then pick a key on the bar and a skill for it). Fall, and the guardians go still and you rise again. Either way you are brought back before the stone in the chamber, to try once more. The glowing circle behind where you arrive in the Deep is the way back: hold <b>E</b> there to call the trial off. In co-op each player goes down on their own, as into a house, and fights their own trial.',
      ]),
  },
  {
    id: 'controls', title: 'Controls',
    html: () => points('', [
      'Move with WASD; aim with the mouse. Left and right click and keys 1 to 4 are your skills; Q is the draught.',
      'V changes the view: top-down, over the shoulder, through the eyes. The wheel zooms, and brings whoever you are talking to closer; hold the middle button and drag to turn the camera.',
      'Coming into a house brings the camera in close, so it stays inside the room. The wheel pulls it back out, and your own zoom returns as you leave.',
      'In the village, E uses what you are near and I opens the inventory. G opens this guide and Esc pauses.',
      'Press M (or Tab when playing alone) to open the map of the village or Highwarden. Use the wheel or pinch to zoom, and drag to move the map.',
      'Click or tap a spot or a name to walk there. In Highwarden, use the arrows above the keep to choose a floor first. Your hero takes the stairs and opens doors along the way. Move with the keys or stick to take over.',
      'Hold <b>E</b> or Use at a cottage door to visit your neighbours. Linnet and Hob live across the footbridge from the farm, in the Gardener’s Cottage. Fenn and Ena keep bees at Honeycomb Cottage by the windmill. Mara and Pip weave at Madder House, Nessa and Bram make pots at Kiln End by the library, and Orrin and Lark press cider at Russet House.',
      'Stand still by the sheepdog and choose Meet dog, then Fetch. Walk slowly with the ball and aim at open ground. Hold the mouse button or drag on touch to build power. Release to throw. The gold ring shows where the dog can reach.',
      'In the village, hold X to open the emote wheel, flick the mouse towards one (wave, cheer, clap, dance, or sit down) and let go to play it; the keys 1 to 5 pick one too, a quick tap of X leaves the wheel open to click, and on touch the smiling button opens it for a tap. Moving or attacking ends one, and in co-op your party sees it.',
      'Odo and the smith carry orders to the shop beside the tavern. Look for Athol collecting swords for Highwarden at the forge in the morning and afternoon.',
      'Villagers queue for water at the well west of the fountain. The teaching board is beside the Homestead. You can enter the training yard from the square or the trail behind it.',
      'Outside the training yard your skills rest: there, over the shoulder or through the eyes, hold the right button to look closer.',
      'On touch: the left half of the screen is a stick; drag a skill button to aim it, let go to cast; a tap casts at the nearest foe.',
      'The pause menu\'s Controls tab shows every key as it is bound now.',
    ]),
  },
];
