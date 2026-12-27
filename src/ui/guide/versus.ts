// The guide's tip on Versus (net/versus.ts, game/versus.ts): a room opened as Versus, its sides, playing the foes and
// the heroes' bonus loot, and the AI heroes a room may bring (game/aiHeroes.ts). Read into the guide's tips (ui/guide/tips.ts) after the duels'.
import { VERSUS } from '../../net/versus';
import { AI_HERO, AI_LEVELS, AI_LEVEL_ORDER } from '../../data/aiHeroes';
import { para, points } from './parts';
import type { Tip } from './tips';

export const VERSUS_TIP: Tip = {
  id: 'versus', title: 'Versus',
  html: () => para('A room can be opened as <b>Versus</b> instead of PvE (Play together, Create room, Mode). '
    + `Up to ${VERSUS.heroes} players fight the waves as heroes; everyone else plays the foes.`)
    + points('Sides', [
      `At the campfire each player picks Hero or Foes. A room holds ${VERSUS.heroes} heroes at most.`,
      'When the heroes go through a portal, every player on the foes\u2019 side who is in the village goes with them.',
    ])
    + points('AI heroes', [
      `The room's host can add up to ${AI_HERO.most} heroes played by the game (Create room, AI heroes), so players on the foes\u2019 side have heroes to fight even with no hero player at all.`,
      `Their level is ${AI_LEVEL_ORDER.map((id) => AI_LEVELS[id].label).join(', ')}: the higher, the quicker they react, the better they aim and the more of their skills they use, and the better their gear.`,
      'They play fair: they see what a hero would see, and raise a guard only against a blow wound up in front of them.',
      'On the foes\u2019 side, go through a portal and the AI heroes and the rest of your side go with you. When you leave the run from the pause menu, it ends for your whole side; when another player leaves, only they go back.',
    ])
    + points('Playing the foes', [
      'You start as a free camera over the battleground, the world in black and white. Fly with WASD or the stick.',
      'Along the foot stands a card for each kind of foe in the wave, bosses first: how many are up, how many are still to come, and the health of the healthiest.',
      'Left-click a card to possess the healthiest of its kind. Point at the card to list every foe of that kind with its health, and click the one you want. On touch, tap the card for its list, then a foe, or tap the card again for the healthiest. A sword on a card is a foe that fights up close, a bow one that fights from afar; the more chevrons the stronger, and a boss wears a crown.',
      'Right-click a card for Autoplay (or press Autoplay in its list) to take the next of its kind as it spawns, a boss too. If several players wait for the same foe a roll decides, and those who have played weaker foes have the better chance.',
      'Markers at the edge of the screen point at the foes out of sight, with their health. Click or tap one to possess its foe, however far off it is.',
      'Or point at any foe in the arena and click (or E, or Possess on touch) to take it over. The colour comes back.',
      'You move it and make every attack it has, each on a key of its own (the left button or Space the first, the right the second, then 1 to 4) and shown on your skill bar with its words and its cooldown. Each but the first costs energy, which fills on its own: the right orb shows it. A boss\u2019s attacks of its later phases show as it reaches them.',
      'V changes the view: from above, over its shoulder or through its eyes.',
      'When it falls, or you press R (Let go), you are a free camera again and can take another.',
      'The heroes see your name tag over the foe you play.',
    ])
    + points('Loot', [
      `The heroes find more loot the more players play the foes: a quarter more for each, up to twice as much with ${VERSUS.fullBonusAt} or more.`,
      'The foes\u2019 side finds nothing: they play for the fun of it.',
    ], 'plain'),
};
