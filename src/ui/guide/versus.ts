// The guide's tip on Versus (net/versus.ts, game/versus.ts): a room opened as Versus, its sides, playing the foes and
// the heroes' bonus loot. Read into the guide's tips (ui/guide/tips.ts) after the duels'.
import { VERSUS } from '../../net/versus';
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
    + points('Playing the foes', [
      'You start as a free camera over the battleground, the world in black and white. Fly with WASD or the stick.',
      'Point at any foe, a boss too, and click (or E, or Possess on touch) to take it over. The colour comes back.',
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
