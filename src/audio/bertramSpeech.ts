// Bertram's face through his welcome (ui/screens/talk/keeperWelcome.ts): the joined recording's own sounds, and how he
// looks as he says it, marked in his words (lips.ts, data/moods.ts).
import { scenePart } from './lips';

export const WELCOME_PART = scenePart('bertram', 'welcome', [0.7, 0.5], '{glad}Welcome, my friend. {warm}Lovely to see a new '
  + 'face in here. {curious}You look like you could use a drink. {warm}It’s on the house. {proud}Ale to keep you standing. '
  + '{calm}Cider to keep you moving. {wry}Bitter if you mean to hit hard. {grave}My father called it bad business. '
  + '{amused}I call it looking after my regulars.');
