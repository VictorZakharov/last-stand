// The war table's challenges' reward, under the board of best times in the Challenges' right column (from play,
// Kenneth's: "Also add reward for completeing all challenges, Should say here... Should also say _/_ out of how many
// left to complete to collect"): the Marshal's Medallion's picture (ui/medallionArt.ts) and name, the line on how it's
// won, a pip for each challenge lit as it's cleared, and how many are cleared and left; every one cleared, where to
// collect it (Hollis, in the library: game/challengeReward.ts); collected, what it gives. Written as the lobby renders
// (ui/menus.ts), shown in the Challenges alone (ui/warTable.ts shows `.war-challenge`), drawn by its sheet
// (ui/warRewardSheet.ts).
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { challengeRewardDone, challengeRewardReady, challengesCleared, challengesNeed } from '../game/challengeReward';
import { CHALLENGE_IDS } from '../data/challenges';
import { medallionSvg } from './medallionArt';
import { onLobbyRender } from './menus';

/** the picture's own drawing's middle: the disc, its bale and its drop (its viewBox's x, y, width and height) */
const ICON_VIEW = '56 10 88 106';

/** the words written last, so the page is only touched as they change */
let said = '';

/** `el`'s words, if they changed */
function say(el: Element | null, words: string): void {
  if (el && el.textContent !== words) el.textContent = words;
}

/** The card written as the reward stands. */
function renderWarReward(): void {
  const card = document.getElementById('war-reward');
  if (!card) return;
  // (its picture and its pips made once)
  const icon = card.querySelector('.wr-icon');
  if (icon && !icon.firstElementChild) {
    icon.innerHTML = medallionSvg('wr-med', 'wr-art', false).replace('viewBox="0 0 200 120"', `viewBox="${ICON_VIEW}"`);
  }
  const pips = card.querySelector('.wr-pips');
  if (pips && pips.children.length !== CHALLENGE_IDS.length) {
    pips.replaceChildren(...CHALLENGE_IDS.map((id) => {
      const pip = document.createElement('span');
      pip.className = 'wr-pip';
      pip.dataset.challenge = id;
      return pip;
    }));
  }
  const cleared = challengesCleared(), need = challengesNeed(), done = challengeRewardDone(), ready = challengeRewardReady();
  const key = `${cleared.join()}|${done}|${ready}`;
  if (key === said) return;
  said = key;
  card.classList.toggle('done', done);
  card.classList.toggle('ready', ready);
  pips?.querySelectorAll<HTMLElement>('.wr-pip').forEach((pip) => {
    pip.classList.toggle('on', cleared.includes(pip.dataset.challenge as (typeof CHALLENGE_IDS)[number]));
  });
  say(card.querySelector('.wr-name'), CHALLENGE_REWARD.rewardItem);
  say(card.querySelector('.wr-line'), done
    ? `Received from Hollis: ${CHALLENGE_REWARD.rewardShort}. It hangs with the trophies in the Hall of Records.`
    : `Complete every challenge once to receive ${CHALLENGE_REWARD.rewardNamed} from Hollis: +3% energy for all heroes, forever.`);
  const left = need - cleared.length;
  say(card.querySelector('.wr-count'), done
    ? 'Collected · +3% energy for every hero'
    : ready
      ? `${need} / ${need} cleared · see Hollis in the library`
      : `${cleared.length} / ${need} cleared · ${left} left`);
}

onLobbyRender(renderWarReward);
