// Hollis's circlet in the house of records, pointed at: a card of what it is, as the boss trophies' cards are
// (ui/trophyCard.ts watches it with them). The circlet has no boss, foe note or slain count: its name and kind
// (data/quests/hollis.ts `HOLLIS_QUEST`), what it does and where it stands (its words the artifact card's,
// ui/screens/artifact), and its blessing as its stats line. A tap pins it till the next tap, as a trophy's. The
// Marshal's Medallion, the war table's challenges' reward (data/quests/challenges.ts), has its card the same way.
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { HOLLIS_QUEST } from '../data/quests/hollis';
import type { TooltipContent } from './tooltip';

/** The circlet's card: its name and kind, what it does and where it stands, its blessing as its stats. */
export function artifactCardOf(): TooltipContent {
  const html = '<div class="tt-card trophy-card artifact-card">'
    + `<div class="tt-name" style="color:#e8b64c">${HOLLIS_QUEST.rewardItem}</div>`
    + '<div class="tt-type">Hunt&rsquo;s reward</div>'
    + '<div class="tt-stat implicit">Kept in the house of records</div>'
    + '<div class="tt-desc">The circlet of the first wardens, set on its cushion with the trophies: its blessing '
    + 'on every hero who lives here. Not for wearing: it works from where it stands.</div>'
    + `<div class="tt-foot">${HOLLIS_QUEST.rewardShort}</div>`
    + '</div>';
  return { html, color: '#e8b64c' };
}

/** The medallion's card, as the circlet's. */
export function medallionCardOf(): TooltipContent {
  const html = '<div class="tt-card trophy-card artifact-card">'
    + `<div class="tt-name" style="color:#e8b64c">${CHALLENGE_REWARD.rewardItem}</div>`
    + '<div class="tt-type">Challenges&rsquo; reward</div>'
    + '<div class="tt-stat implicit">Kept in the house of records</div>'
    + '<div class="tt-desc">A marshal&rsquo;s medallion, given by Hollis for every challenge at the war table won: '
    + 'its blessing on every hero who lives here, from where it hangs.</div>'
    + `<div class="tt-foot">${CHALLENGE_REWARD.rewardShort}</div>`
    + '</div>';
  return { html, color: '#e8b64c' };
}
