// What the player is told of each beta feature (ui/screens/betaNotice/, the pause menu's row): its name in the menu,
// the place it opens, what it is, and what it's called as it's offered.
import type { BetaFeature } from '../core/betaFeatures';

export interface BetaWords {
  /** as the pause menu's row has it */
  menu: string;
  /** the place it opens */
  place: string;
  /** what that is, after its name */
  what: string;
  /** the thing in the village that leads there, and where it stands */
  way: string;
  /** asked, once, of a player who hasn't it on */
  ask: string;
  /** told, once, to a player who has */
  trying: string;
}

export const BETA_WORDS: Record<BetaFeature, BetaWords> = {
  castle: {
    menu: 'Castle', place: 'Highwarden', what: 'the Marshal\'s castle', way: 'the blue arch in the village',
    ask: 'Try the castle?', trying: 'You\'re trying the castle',
  },
};
