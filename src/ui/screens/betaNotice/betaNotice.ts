// A word about a beta feature (core/betaFeatures.ts), on a small card at the top of the screen (from the owner: "beta
// warning should be on top", "it should not be a modal dialog"): he goes on walking under it, Escape and the mouse are
// the game's as ever, and it's out of sight while any window is up. It has three things to say:
//
// - `ask`: once, to a player who hasn't it on and never chose: whether to try it. Yes switches it on there and then
//   (from the owner: "show a prompt to new users if they want to try castle... a beta feature, if they say yes, it
//   will be enabled for them").
// - `trying`: once, to a player who has it on: that it's a beta feature, and where it's switched off ("for users who
//   have castle enabled from before, show a prompt they are trying castle, a beta feature, and they can disable it
//   from the menu").
// - `asleep`: each time he uses the thing that leads to it while it's off (the castle's arch, dark): that he has to
//   opt in, and where ("when you interact with it, it needs to display a message that need to opt in to beta feature,
//   and explain where in settings to find it"). In a party, whose host chooses for everyone, it says that instead.
//
// The two said once come to a player walking the village with nothing else going on, a little after he comes out and
// once the village's name has blown away, and never in a party. That he's trying it asks nothing of him, so it goes by
// itself. Told on one device, he's told on every one (the account's settings, loot/cloud.ts).
import { sfx } from '../../../core/audio';
import {
  BETA_FEATURES, betaChoice, betaOn, betasHeld, betaUntold, onBetaChange, toldOfBeta, type BetaFeature,
} from '../../../core/betaFeatures';
import { input } from '../../../core/input';
import { BETA_WORDS } from '../../../data/betaWords';
import { trainingPending } from '../../../game/training';
import { tutorialStation } from '../../../game/tutorial';
import { atLeisure, villageTakesHim } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { isReadying } from '../../../game/warm';
import { accountHeard, cloudTouched } from '../../../loot/cloud';
import { isHost } from '../../../net/role';
import { session } from '../../../net/session';
import { G } from '../../../state';
import { chooseBetaFor } from '../../betaOptions';
import { crestGone } from '../../crestBlow';
import { dialogOpen } from '../../dialogs';
import { panelsOpen } from '../../menus';
import { photoOn } from '../../photo';
import { isJoining } from '../../readying';
import { screen } from '../../screenKit';
import { windowUp } from '../../topMiddle';
import { trainingSaid } from '../../training';
import { villageCardOf } from '../../villageCard';
import { drawBetaNotice } from './betaNoticeSheet';

export type BetaSays = 'ask' | 'trying' | 'asleep';

/** how long he's walked the village at leisure before he's told (s) */
const TOLD_AFTER = 2.5;
/** how long the word that he's trying it stays, seen (s): in a close view the mouse looks, and he has no pointer to put
 *  it away with but Alt's */
const TRYING_STAYS = 15;

let box: HTMLElement | null = null;
/** what's up: which feature, what's said of it, and whether that told him it's there to try (a party's word doesn't) */
let up: { feature: BetaFeature; says: BetaSays; tells: boolean } | null = null;
let leisure = 0;
/** how long what's up has been seen (s) */
let seen = 0;

const part = <E extends HTMLElement>(at: string): E => box!.querySelector<E>(at)!;

/** Where the feature's switch is, as this player opens it. */
function whereIn(feature: BetaFeature): string {
  const menu = input.touchMode ? 'Menu' : 'Menu (Esc)';
  return `${menu} > Settings > Beta features > ${BETA_WORDS[feature].menu}`;
}

const capitalized = (words: string): string => words[0].toUpperCase() + words.slice(1);

interface Words { title: string; what: string; where: string; yes: string; no: boolean }

function wordsFor(feature: BetaFeature, says: BetaSays): Words {
  const { place, what, way, ask, trying } = BETA_WORDS[feature];
  const where = whereIn(feature), here = capitalized(what);
  if (says === 'ask') {
    return { title: ask, what: `${place}, ${what}, is a beta feature: you can explore it now, but it's still being built.`,
      where: `The way in is ${way}. Switch it on or off any time in ${where}.`, yes: 'Try it', no: true };
  }
  if (says === 'trying') {
    return { title: trying, what: `${place}, ${what}, is a beta feature: it's still being built, so expect rough edges.`,
      where: `You can switch it off in ${where}.`, yes: 'Got it', no: false };
  }
  if (betasHeld()) {
    return { title: place, what: `${here} is a beta feature, off in this party.`,
      where: isHost() ? `To play it, leave the party, switch it on in ${where}, then host again.`
        : 'To play it, ask the host to leave, switch it on and host again.',
      yes: 'Got it', no: false };
  }
  return { title: place, what: `${here} is a beta feature: opt in to go through.`,
    where: `Switch it on here, or in ${where}.`, yes: 'Switch it on', no: true };
}

/** `line` said under what the feature is, the menu's way in it (and the sign after it) kept in one piece: a line that
 *  ended in the middle of it read as two things. */
function sayWhere(line: string, way: string): void {
  const start = line.indexOf(way);
  if (start < 0) {
    part('.bn-where').textContent = line;
    return;
  }
  const next = line.indexOf(' ', start + way.length);
  const end = next < 0 ? line.length : next;
  const kept = document.createElement('span');
  kept.className = 'bn-way';
  kept.textContent = line.slice(start, end);
  part('.bn-where').replaceChildren(line.slice(0, start), kept, line.slice(end));
}

/** The card shown, saying `says` of `feature`. */
export function showBetaNotice(feature: BetaFeature, says: BetaSays): void {
  if (!box) return;
  up = { feature, says, tells: says !== 'asleep' || !betasHeld() };
  seen = 0;
  const words = wordsFor(feature, says);
  part('.bn-title').textContent = words.title;
  part('.bn-what').textContent = words.what;
  sayWhere(words.where, whereIn(feature));
  part('.bn-yes').textContent = words.yes;
  part('.bn-no').classList.toggle('hidden', !words.no);
  box.classList.remove('hidden');
}

/** Put away; what's said once isn't said again, however he put it away (`cut`: he didn't, something else began), nor is
 *  he asked whether to try what he has just turned down at its own door. */
function close(cut = false): void {
  if (!up) return;
  if (!cut && up.tells) {
    toldOfBeta(up.feature);
    cloudTouched();
  }
  up = null;
  box?.classList.add('hidden');
}

/** The first button: the feature switched on where that's what it offers. */
function yes(): void {
  const { feature, says } = up!;
  sfx.click();
  close();
  if (says !== 'trying' && !betasHeld()) chooseBetaFor(feature, true);
}

/** Whether he's in no party, nor on his way into one (a join that failed leaves him in none). */
const alone = (): boolean => session.status === 'off' || session.status === 'failed';

/** Whether nothing else is up: no window, screen, panel or loading bar of the game's, nor a scene played. */
const nothingOver = (): boolean => villageTakesHim() && !dialogOpen() && !panelsOpen() && !villageCardOf() && !photoOn()
  && !G.player.inScene && !isJoining() && !isReadying() && !windowUp();

/** Whether nothing else is going on (no training or tutorial either, nor the word that one is done), so he may be told,
 *  and his account has had its say (he may have chosen, or been told, on another device). */
const free = (): boolean => alone() && accountHeard() && atLeisure() && !trainingPending() && !tutorialStation()
  && !trainingSaid() && nothingOver();

/** What's up still holding as the feature is switched under it, by the account, another tab or a party: said again as it
 *  is now, or put away. */
function stillSo(): void {
  if (!up) return;
  const { feature, says } = up;
  const on = betaOn(feature);
  if (says === 'ask' ? betaChoice(feature) !== null : on !== (says === 'trying')) close(true);
  else showBetaNotice(feature, says);
}
onBetaChange(stillSo);

villageUse('betaOff', {
  use(o) { if (o.beta) showBetaNotice(o.beta, 'asleep'); },
  leave: () => close(),
  shows: () => up?.says === 'asleep',
  card: true,
});

screen({
  init() {
    box = document.getElementById('beta-notice');
    if (!box) return;
    drawBetaNotice(() => !up || nothingOver());
    part('.bn-yes').addEventListener('click', () => {
      if (up) yes();
    });
    part('.bn-no').addEventListener('click', () => {
      sfx.click();
      close();
    });
  },
  frame() {
    // (a run begun under it, a party joined: what it says may hold no longer, and he's told another time)
    if (up && (G.mode !== 'menu' || (up.says !== 'asleep' && !alone()))) close(true);
    if (up) {
      if (nothingOver()) seen += G.dt;
      if (up.says === 'trying' && seen >= TRYING_STAYS) close();
      return;
    }
    const feature = BETA_FEATURES.find(betaUntold);
    leisure = feature && free() ? leisure + G.dt : 0;
    if (!feature || leisure < TOLD_AFTER || !crestGone()) return;
    leisure = 0;
    showBetaNotice(feature, betaOn(feature) ? 'trying' : 'ask');
  },
});
