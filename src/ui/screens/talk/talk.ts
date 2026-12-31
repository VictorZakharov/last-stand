// Talking to the village's folk (`#talk`, opened by using one: data/talk.ts has what each says): the camera flown to him
// at his work (game/talkCam.ts), what he says, what he offers and what can be asked over the room, all there as the talk
// opens, after a skippable greeting on a hero's first talk with Bertram. Each reply is a button: a click, a tap, its
// number's key, or the arrows and Enter. An offer is a banner over what it is in the room: the pointer or the keys on it
// choose it and a click takes it; a finger chooses it with a tap, and the order button takes it. A reply leads on to
// what he says next, or ends the talk; the × and Escape (main.ts) end it too. What was heard, and how many times
// they've talked, is kept in the hero's profile (`Profile.talk`).
import { discovered } from '../../../game/discovered';
import { PLAYERS, villagerFor, offDuty, onErrand } from '../../../chess/villagers';
import { requestGame } from '../chess/visit';
import { banner } from '../../hud';
import { said, SPEAKERS, type Speaker, type TalkAct, type TalkContext, type TalkReply } from '../../../data/talk';
import { sfx, volumeSettings } from '../../../core/audio';
import { hush, reply, speak } from '../../../audio/hollis';
import { nextTake, serve, tell } from '../../../audio/bertram';
import { answer } from '../../../audio/odo';
import { castleReply } from '../../../audio/castle';
import { speaking, tells } from '../../../audio/speech';
import { dialogueReader } from '../../../audio/dialogueReader';
import { wordsOf } from '../../../data/moods';
import { BREW_IDS, type BrewId } from '../../../data/tavern';
import { wasPressed } from '../../../core/input';
import { G } from '../../../state';
import { mulberry } from '../../../util';
import { saveProfile } from '../../../loot/profile';
import { keySceneWanted, playKeyScene } from '../../../game/keyScene';
import { castleTalk } from '../../../world/castle/talking';
import { scholarTalk } from '../../../world/houses/library';
import { headingHome } from '../../../world/chessVisit';
import { keeperTalk } from '../../../world/tavernKeeper';
import { welcomeKeeper } from './keeperWelcome';
import { refreshOrder } from './odoDelivery';
import { closedFrom, villageObject } from '../../../game/village';
import { screen } from '../../screenKit';
import { lightReply, repliesAt, writeLines, writeReplies, writeSpeaker } from './talkCard';
import { TOUCH } from '../../controlsSheet';
import { reducedMotion } from '../../kit/motion';
import { talkMugs, type TalkMugs } from '../../../world/talkMugs';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { frameTalk, leaveView, talkLeft } from '../../../game/talkCam';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { acceptQuest, claimReward, questAvailable, questCount, questDone, questFound, questNeed, questStarted } from '../../../game/hollisQuest';
import { challengeRewardDone, challengeRewardReady, challengesCleared, challengesNeed } from '../../../game/challengeReward';
import { prepareLedgerScore } from '../../../core/ledgerScore';
import { startHandOver } from '../artifact/handOver';
import { acceptTrials, ruinsOpen, trialsAvailable, trialsFound, trialsStarted } from '../../../game/trialsQuest';
import { hollisAwaits } from '../../sealedDoorMark';
import { idOpen, showId } from '../../domCache';
import { curiosLeft, takeAsked } from '../../../game/decorShop';
import { DECOR, type DecorId } from '../../../data/decor';
import { askingTag } from '../../../loot/wagon';
import { odoTrades } from '../../../entities/models/merchant';
import { showMerchant } from '../merchant/merchant';
import { showLedger } from '../ledger/ledger';
import { acceptWagon, canEscort } from '../../../game/wagon';
import { showCurioCard, showCurioList, showFurnitureList } from '../decor/decor';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** whose voice each speaker's is */
const VOICES: Record<string, Parameters<typeof tells>[0]> = { keeper: 'bertram', scholar: 'scholar', shopCounter: 'odo' };

let speaker: Speaker | null = null;
let replay: (() => void) | undefined;
let welcome: ReturnType<typeof welcomeKeeper> = null;
export const welcoming = (): boolean => !!welcome;
export const welcomePrompt = () => welcome?.skip;
/** the curio of Odo's asked about as his talk opened (its spot and piece), or none */
let curioAsked: { spot: number; id: DecorId } | null = null;
let context: TalkContext | null = null;
/** what this hero has heard of the speaker's talk, as kept in his profile */
let memory: NonNullable<typeof G.profile.talk>[string] | null = null;
/** the brews stood on the bar while Bertram's talked to */
let mugs: TalkMugs | null = null;
let node = '';
/** the node's replies offered now, and which has the keys' focus */
let replies: TalkReply[] = [];
let focus = 0;
/** told as a talk with `id` opens (true) and ends (false) */
let changed: (on: boolean, id: string) => void = () => undefined;
/** told as he says something (the speaker's model nods to it) */
let spoke: () => void = () => undefined;

/** The screen's handlers bound: `onChange` told as a talk opens and ends, `onLine` as he says something. */
function initTalk(onChange: (on: boolean, id: string) => void, onLine: () => void = () => undefined): void {
  changed = onChange;
  spoke = onLine;
  const list = $('#talk .tk-box');
  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-reply]');
    const order = (e.target as HTMLElement).closest<HTMLButtonElement>('.tk-order');
    if (order) pick(Number(order.dataset.takes));
    // (a finger has no hover to choose by: its tap on a banner does, and the order button takes it)
    else if (b?.dataset.offer && TOUCH() && !b.classList.contains('chosen')) { sfx.click(); setFocus(Number(b.dataset.reply)); }
    else if (b) pick(Number(b.dataset.reply));
  });
  list.addEventListener('pointerover', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-reply]');
    if (b && e.pointerType === 'mouse') setFocus(Number(b.dataset.reply));
  });
  $('#talk .tk-close').onclick = () => { sfx.click(); closeTalk(); };
}

/** Whether a talk is up. */
export const talkOpen = (): boolean => idOpen('talk');
/** The choices are live after the first greeting, or immediately on a return. */
export const talkAnswerable = (): boolean => talkOpen() && !welcome;
/** The replies offered now, in its buttons' order (a harness reads it: `lab talkthreads`). */
export const talkOffered = (): readonly TalkReply[] => replies;
/** The node the talk is at (a harness reads it). */
export const talkNode = (): string => node;

/** A talk with `id` (data/talk.ts `SPEAKERS`) begun: a first meeting's start, or a later visit's. */
export function openTalk(id: string, replayGift?: () => void): void {
  if (welcome) closeTalk();
  const person = villagerFor(id);
  if (person && (offDuty(person) || onErrand(person))) {
    if (id === 'shopCounter') takeAsked();
    banner(PLAYERS[person].name, onErrand(person) ?? (headingHome(person) ? 'On his way back to work' : 'Away playing chess'));
    closedFrom(villageObject(id));
    return;
  }
  speaker = SPEAKERS[id] ?? null;
  if (!speaker) return;
  replay = replayGift;
  // A replay uses the same offer and input as a real visit, with no visit saved.
  memory = replay ? { visits: 0, heard: [] } : ((G.profile.talk ??= {})[id] ??= { visits: 0, heard: [] });
  const heard = memory.heard;
  context = {
    first: memory.visits === 0, heard: (n) => heard.includes(n),
    questAvailable: questAvailable(), questStarted: questStarted(), questDone: questDone(), questFound: questFound(),
    questCount: questCount(), questNeed: questNeed(),
    challengeCount: challengesCleared().length, challengeNeed: challengesNeed(),
    challengeReady: challengeRewardReady(), challengeDone: challengeRewardDone(),
    curio: null, curiosLeft: 0,
    trialsAvailable: trialsAvailable(), trialsStarted: trialsStarted(), trialsFound: trialsFound(),
    doorTried: speaker.id === 'scholar' && hollisAwaits(trialsStarted()),
    ruinsOpen: ruinsOpen(), ruinsSeen: discovered('ruins'),
  };
  // (Odo: the curio asked about at its stand, if one was, and how many of the day's still stand)
  curioAsked = id === 'shopCounter' ? takeAsked() : null;
  if (id === 'shopCounter') {
    context.canEscort = canEscort();
    context.curiosLeft = curiosLeft();
    const def = curioAsked ? DECOR[curioAsked.id] : null;
    context.curio = def ? { name: def.name, price: askingTag(G.profile, def) } : null;
    refreshOrder(context, speaker.start(context));
  }
  if (replay) {
    context.questFound = context.questAvailable = context.challengeDone = false;
    context.challengeReady = true;
  } else {
    memory.visits++;
    saveProfile(G.profile);
  }
  const card = $('#talk');
  writeSpeaker(card, speaker.name, speaker.title, speaker.askLabel);
  showId('talk', true);
  changed(true, speaker.id);
  if (id === 'keeper' && context.first) {
    const him = villageObject(id);
    if (him) leaveView(him);
    welcome = welcomeKeeper($('.tk-caption div', card));
  }
  keeperTalk.toBar = !!welcome;
  if (welcome) {
    node = 'welcome';
    replies = [];
    showWelcome(true);
  } else startTalk();
}

/** His talk begun, the camera flown to him, or there at once from the welcome's last shot (`cut`). */
function startTalk(cut = false): void {
  if (!speaker || !context) return;
  go(speaker.start(context));
  frameTalk(villageObject(speaker.id) ?? null, cut);
  const bar = speaker.id === 'keeper' && G.arena.room === 'tavern' ? G.arena.rooms?.tavern : null;
  if (!bar) return;
  mugs?.clear();
  mugs = talkMugs(bar.group, cut || reducedMotion());
}

function showWelcome(on: boolean): void {
  $('#talk').classList.toggle('welcoming', on);
  $('#talk .tk-box').classList.toggle('hidden', on);
  for (const part of ['.tk-caption', '.tk-shade']) $('#talk ' + part).classList.toggle('hidden', !on);
}

function finishWelcome(leaving = false): void {
  if (!welcome) return;
  welcome.end();
  welcome = null;
  keeperTalk.toBar = false;
  showWelcome(false);
  if (!leaving) startTalk(true);
}

function frame(): void {
  mugs?.step(G.dt);
  if (mugs?.done) mugs = null;
  if (talkLeft()) closeTalk();
  if (speaker?.id === 'shopCounter') updateDelivery();
  if (!welcome) return;
  if (G.mode !== 'menu' || G.arena.room !== 'tavern') closeTalk();
  else if (welcome.done()) finishWelcome();
}

/** The talk ended. */
export function closeTalk(): void {
  if (!talkOpen()) return;
  finishWelcome(true);
  showId('talk', false);
  const id = speaker?.id ?? '';
  hush('talk');
  tells('scholar', null);
  speaker = null;
  scholarTalk.offer = false;
  frameTalk(null);
  mugs?.away();
  context = null;
  memory = null;
  replay = undefined;
  changed(false, id);
}

/** The keys while it's up: a reply's number picks it, the arrows move the focus, Space or Enter picks the one in it. */
export function talkKeys(): void {
  if (!talkOpen() || !speaker) return;
  const enter = wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space');
  if (welcome) return;
  if (!replies.length) { if (enter) closeTalk(); return; }
  for (let i = 0; i < replies.length && i < 10; i++) if (wasPressed(String((i + 1) % 10))) { pick(i); return; }
  if (wasPressed('arrowdown') || wasPressed('arrowright')) setFocus((focus + 1) % replies.length);
  else if (wasPressed('arrowup') || wasPressed('arrowleft')) setFocus((focus + replies.length - 1) % replies.length);
  else if (enter) pick(focus);
}

/** On a return visit the work in his hands can prompt a story. Draw from his recorded takes without
 * moving the hero's place in any story or replacing the first welcome and its drink lesson. */
function workGreeting() {
  if (speaker?.id !== 'keeper' || !memory || context?.first || G.arena.room !== 'tavern') return;
  const work = G.arena.rooms?.tavern?.tavern?.().atWork();
  if (!work) return;
  const { start, self, house } = speaker.nodes;
  const choices = {
    hearth: [house.takes?.[1], start.takes?.[2]],
    table: [start.takes?.[3], start.takes?.[1]],
    sweep: [start.takes?.[3], house.takes?.[0]],
    cellar: [self.takes?.[0], self.takes?.[1]],
  }[work];
  // Use a local draw so talking cannot change any combat or loot roll.
  return choices[Math.floor(mulberry(1709 + memory.visits)() * choices.length)];
}

/** The talk at node `to`: what he says there (again's, where it was heard before) and its replies, shown at once. */
function go(to: string): void {
  if (!speaker || !context || !memory) return;
  const n = speaker.nodes[to];
  if (!n) { closeTalk(); return; }
  node = to;
  // The medallion stays in the vault until the hero accepts.
  const circlet = context.questFound && !context.questDone;
  scholarTalk.offer = speaker.id === 'scholar' && to !== 'chess' && circlet;
  const before = context.heard(to);
  const lines = (before && n.again ? n.again : n.says).map((s) => said(s, context!));
  const take = (to === 'start' ? workGreeting() : undefined) ?? n.takes?.[nextTake(memory, to, n.takes.length)];
  if (take) lines.unshift(take[1]);
  // (his face goes by the moods marked in his words: data/moods.ts)
  tells(VOICES[speaker.id] ?? 'scholar', lines.join(' '));
  replies = repliesAt(n, context).filter((r) => !replay || r.act === 'challengeReward' || r.leave);
  // A shipment is a live inquiry. Asking about it doesn't mark future cases as heard.
  if (speaker.id !== 'shopCounter' || to !== 'delivery') {
    if (!before) memory.heard.push(to);
    if (!replay && (!before || take)) saveProfile(G.profile);
  }
  writeLines($('#talk'), lines.map(wordsOf), n.fact ? said(n.fact, context) : null, n.tally?.(context) ?? null);
  offer();
  spoke();
  if (speaker.id === 'scholar') speak('talk', reply(to, context));
  else if (speaker.id === 'shopCounter') answer(to, context.curiosLeft);
  else if (take) tell(take[0]);
  else castleReply(speaker.id, lines[0]);
  if (!speaking()) {
    const female = ['castellan', 'housekeeper', 'smith', 'falconer'].includes(speaker.id);
    dialogueReader.read('talk', speaker.id, female, lines.map(wordsOf).join(' '), volumeSettings());
  }
}

/** The replies laid out (talkCard.ts), the first (or `TalkReply.first`) in the keys' focus. A question answered before is shown so, but not a
 *  story with another part to tell, nor the way back to his hub. */
function offer(): void {
  if (!context) return;
  if (replies.some(r => r.act === 'challengeReward')) prepareLedgerScore();
  const known = context;
  const shown = replies.map((reply) => {
    const takes = reply.chat && reply.to ? speaker?.nodes[reply.to]?.takes : undefined;
    const next = reply.to ? memory?.next?.[reply.to] : undefined;
    const prompt = takes && next !== undefined ? takes[(next || takes.length) - 1]?.[2] : undefined;
    const heard = !!reply.chat && !!reply.to && !takes && reply.to !== 'hub' && known.heard(reply.to);
    return { reply, prompt, heard };
  });
  writeReplies($('#talk'), shown, known);
  setFocus(Math.max(0, replies.findIndex((reply) => reply.first)));
}

/** The keys' focus on reply `i`, shown as a hover is. */
function setFocus(i: number): void {
  focus = i;
  lightReply($('#talk'), i);
}

// A handoff can happen while the question or its answer is on screen. Refresh
// the card without replaying the shop greeting or interrupting another topic.
function updateDelivery(): void {
  if (!context || !speaker) return;
  const previous = context.delivery;
  const next = refreshOrder(context, node);
  if (!next) return;
  const n = speaker.nodes[next];
  if (node === 'delivery') {
    if (previous?.order.key !== context.delivery?.order.key) {
      hush('talk');
      tells('odo', null);
      node = next;
      const known = context;
      writeLines($('#talk'), n.says.map(s => wordsOf(said(s, known))), n.fact ? said(n.fact, context) : null, null);
    } else if (n.fact) {
      // Update the estimate without cutting Odo off in mid-sentence.
      $('#talk .tk-says .fact').textContent = said(n.fact, context);
    }
  }
  if (!!previous === !!context.delivery) return;
  const selected = replies[focus];
  replies = repliesAt(n, context);
  offer();
  const index = replies.indexOf(selected);
  if (index >= 0) setFocus(index);
}

function pick(i: number): void {
  const r = replies[i];
  if (!r) return;
  if (r.to === 'delivery' && speaker?.id === 'shopCounter') {
    updateDelivery();
    if (!context?.delivery) return;
  }
  sfx.click();
  // (the key handed over: the talk closed and the key's scene played, once for the player: game/keyScene.ts)
  if (r.act === 'trials' && keySceneWanted()) {
    closeTalk();
    if (playKeyScene()) return;
    acted(r.act);
    return;
  }
  if (!r.to) {
    const play = replay;
    const person = villagerFor(speaker?.id ?? '');
    closeTalk();
    if (person && r.act === 'chessHere') {
      requestGame(person);
      return;
    }
    if (play && r.act === 'challengeReward') play();
    else if (r.act) acted(r.act);
    return;
  }
  if (r.act) acted(r.act);
  go(r.to);
  // A chess invitation has a different first action and may have fewer replies.
  if (r.chat) {
    const next = replies.indexOf(r);
    if (next >= 0) setFocus(next);
  }
}

// (the keys while it's up, and Escape ending it: ui/dialogs.ts)
dialog({ open: talkOpen, close: () => { if (!welcome) closeTalk(); }, keys: talkKeys });
// (a talk opened by using one of the village's folk: game/villageUses.ts)
villageUse('talk', {
  use(o) { showVillageCard(null); openPanels(null); openTalk(o.id); },
  leave() { closeTalk(); },
  shows: () => talkOpen(),
});

/** What a reply picked does: the tavern's keeper pours the ale asked of him; Hollis's hunt is taken up, or its
 *  reward taken from his hand, or the challenges' medallion. */
function acted(act: TalkAct): void {
  if ((BREW_IDS as readonly string[]).includes(act) && G.player) {
    const brew = act as BrewId;
    if (G.arena.rooms?.tavern?.serveAle?.(G.player, brew) && G.profile.talk?.keeper) {
      serve(G.profile.talk.keeper, brew);
      saveProfile(G.profile);
    }
  }
  if (act === 'quest') acceptQuest();
  if (act === 'wagon') acceptWagon();
  if (act === 'trials') acceptTrials();
  // (the circlet taken: the hunt done, and the artifact's card told by `questCompleted`, ui/screens/artifact)
  if (act === 'reward') claimReward();
  // (the medallion: his hand-over, a short scene, then its artifact's card: ui/screens/artifact/handOver.ts)
  if (act === 'challengeReward') startHandOver();
  // (Odo's: his trade, his curios of the day, or the one asked about to buy: ui/screens/merchant, ui/screens/decor)
  if (act === 'trade') showMerchant(true);
  if (act === 'ledger') showLedger();
  if (act === 'curios') showCurioList();
  if (act === 'furniture') showFurnitureList();
  if (act === 'buyCurio' && curioAsked) showCurioCard(curioAsked.spot);
}

/** A talk with `id` opened or ended: the one talked to holds the hero in his eye while it's on (the scholar looks up
 *  from his book, the keeper from his work), and his use is put away as it ends. */
function talkChanged(on: boolean, id: string): void {
  if (id === 'scholar') scholarTalk.talking = on;
  if (id === 'keeper') keeperTalk.talking = on;
  if (id === 'shopCounter') odoTrades(on);
  castleTalk.with = on ? id : null;
  if (!on) closedFrom(villageObject(id));
}

// (a screen of its own, started by ui/screens.ts; each thing he says, a nod to it)
screen({ init: () => initTalk(talkChanged, () => { if (speaker?.id === 'scholar') scholarTalk.lines++; }), frame });
