// The heroes' cards a Versus mob player reads at the top left (`uiWarband.ts`; from the owner: "lets draw heroes health
// state in top left", "health state and class choice, basically take from coop cards"): two AI heroes of known health
// stood in a game with no room, each of whom must have a card of his class and his health, drawn whole in the window.
import { aiHeroes, endAiHeroes, startAiHeroes } from '../../../src/game/aiHeroes';
import { G } from '../../../src/state';
import { waveBadgeShown } from '../../../src/ui/waveBadge';
import { PARTY_UP, partyCardsDrawn } from '../../../src/ui/partyPanel';
import type { Found } from './uiKit';

/** the heroes stood: their class, their name and the share of their health they have */
const HEROES = [
  { cls: 'warrior', tag: 'Rowan (AI)', share: 0.82 },
  { cls: 'mage', tag: 'Isolde (AI)', share: 0.27 },
];
/** what the canary's problem says */
export const HERO_CANARY = '\'s card says';
/** how far down the first card may start with no bars over it (css px): the desktop's corner at its largest scale */
const TOP_MOST = 40;
/** the canary by a finger: the cards left where they stand under a hero's own bars */
export const CARDS_LOW = {
  name: 'the heroes\' cards start', what: 'the heroes\' cards left low with nothing over them',
};
/** a card's bar is written to a tenth of a percent */
const BAR_SLACK = 0.01;

/** The heroes stood, played out by nobody: they hold still and take nothing. */
export function standHeroes(): void {
  startAiHeroes(HEROES.map(({ cls, tag }) => ({ cls, tag, eq: {} })), 'medium', 1, 1, false);
  aiHeroes().forEach((hero, at) => { hero.life = hero.stats.maxLife * HEROES[at].share; });
}

/** Clear the hero cards after the Versus check. */
export function heroesGone(): void {
  PARTY_UP.on = true;
  endAiHeroes();
}

/** Each hero's card: his class, his health, whole in the window; and none for the player, who has no hero here. */
export function heroCardsRead(found: Found, canary: boolean): void {
  const first = aiHeroes()[0];
  const whole = first.life;
  // (the canary: a hero struck with no frame drawn since, his card still saying what he had)
  if (canary) first.life = whole / 2;
  const frames = [...document.querySelectorAll<HTMLElement>('#party .pf')];
  const drawn = partyCardsDrawn();
  const said = frames.map((frame) => {
    const width = frame.querySelector<HTMLElement>('.pf-fill')!.style.width;
    return `${frame.querySelector('.pf-name')!.textContent} ${frame.dataset.cls} ${width}`;
  });
  found.lines.push(`warband: heroes' cards: ${said.join(', ')}`);
  if (frames.length !== HEROES.length) found.problems.push(`warband: ${frames.length} cards for the heroes`);
  HEROES.forEach(({ cls }, at) => {
    const frame = frames[at];
    const card = drawn[at]?.card;
    if (!frame || !card) return;
    const share = parseFloat(frame.querySelector<HTMLElement>('.pf-fill')!.style.width) / 100;
    const hero = aiHeroes()[at];
    const off = Math.abs(share - hero.life / hero.stats.maxLife) > BAR_SLACK;
    if (frame.dataset.cls !== cls || off) found.problems.push(`warband: the ${cls}${HERO_CANARY} ${said[at]}`);
    if (card.x < 0 || card.y < 0 || card.x + card.w > innerWidth || card.y + card.h > innerHeight / 2) {
      found.problems.push(`warband: the ${cls}'s card isn't whole at the top left`);
    }
  });
  const top = drawn[0]?.card;
  const badge = waveBadgeShown()?.box;
  const beside = !!top && !!badge && top.x + top.w < badge.x;
  if (beside && top.y > TOP_MOST) {
    found.problems.push(`warband: ${CARDS_LOW.name} ${Math.round(top.y)} px down, nothing over them`);
  }
  first.life = whole;
  if (!G.players.includes(G.player)) found.problems.push('warband: the lab\'s own hero left the run');
}
