// Talking to the village's folk (`#talk`, opened by using one: data/talk.ts has what each says): a card at the foot of
// the screen, his portrait and name plate beside what he says and the replies to pick, all shown together as the card
// opens, after a skippable greeting on a hero's first talk with Bertram. Each reply is a
// button: a click, a tap, its number's key, or the arrows and Enter; what's got first, then what can be asked about
// (`.tk-chat`), under it. A reply leads on to what he says next, or ends the talk; the × and Escape (main.ts) end it too. What was heard, and how many times they've
// talked, is kept in the hero's profile (`Profile.talk`).
import { discovered } from '../../../game/discovered';
import { scrollToTop } from '../../kit/drawn';
import { PLAYERS, villagerFor, offDuty } from '../../../chess/villagers';
import { requestGame } from '../chess/visit';
import { banner } from '../../hud';
import { said, SPEAKERS, type Speaker, type TalkAct, type TalkContext, type TalkReply } from '../../../data/talk';
import { sfx } from '../../../core/audio';
import { hush, reply, speak } from '../../../audio/hollis';
import { nextTake, serve, tell } from '../../../audio/bertram';
import { answer } from '../../../audio/odo';
import { BREW_IDS, type BrewId } from '../../../data/tavern';
import { wasPressed } from '../../../core/input';
import { G } from '../../../state';
import { saveProfile } from '../../../loot/profile';
import { keySceneWanted, playKeyScene } from '../../../game/keyScene';
import { scholarTalk } from '../../../world/houses/library';
import { keeperTalk } from '../../../world/tavernKeeper';
import { welcomeKeeper } from './keeperWelcome';
import { closedFrom, villageObject } from '../../../game/village';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { talkAt } from '../../../game/talkCam';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { FolkFace } from '../../folkFace';
import { acceptQuest, claimReward, questAvailable, questCount, questDone, questFound, questNeed, questStarted } from '../../../game/hollisQuest';
import { challengeRewardDone, challengeRewardReady, challengesCleared, challengesNeed } from '../../../game/challengeReward';
import { prepareLedgerScore } from '../../../core/ledgerScore';
import { startHandOver } from '../artifact/handOver';
import { acceptTrials, ruinsOpen, trialsAvailable, trialsFound, trialsStarted } from '../../../game/trialsQuest';
import { hollisAwaits } from '../../sealedDoorMark';
import { idOpen, showId } from '../../domCache';
import { curiosLeft, takeAsked } from '../../../game/decorShop';
import { DECOR, rarityCount, type DecorId } from '../../../data/decor';
import { odoTrades } from '../../../entities/models/merchant';
import { showMerchant } from '../merchant/merchant';
import { showCurioCard, showCurioList, showFurnitureList } from '../decor/decor';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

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
let node = '';
/** the node's replies offered now, and which has the keys' focus */
let replies: TalkReply[] = [];
let focus = 0;
/** told as a talk with `id` opens (true) and ends (false) */
let changed: (on: boolean, id: string) => void = () => undefined;
/** told as he says something (the speaker's model nods to it) */
let spoke: () => void = () => undefined;

/** The card's handlers bound: `onChange` told as a talk opens and ends, `onLine` as he says something. */
function initTalk(onChange: (on: boolean, id: string) => void, onLine: () => void = () => undefined): void {
  changed = onChange;
  spoke = onLine;
  const list = $('#talk .tk-body');
  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-reply]');
    if (b) pick(Number(b.dataset.reply));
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
/** The replies the card offers now, in its buttons' order (a harness reads it: `lab talkthreads`). */
export const talkOffered = (): readonly TalkReply[] => replies;
/** The node the talk is at (a harness reads it). */
export const talkNode = (): string => node;

/** A talk with `id` (data/talk.ts `SPEAKERS`) begun: a first meeting's start, or a later visit's. */
export function openTalk(id: string, replayGift?: () => void): void {
  if (welcome) closeTalk();
  const person = villagerFor(id);
  if (person && offDuty(person)) {
    if (id === 'shopCounter') takeAsked();
    banner(PLAYERS[person].name, 'Away playing chess');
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
    context.curiosLeft = curiosLeft();
    const def = curioAsked ? DECOR[curioAsked.id] : null;
    context.curio = def ? { name: def.name, price: rarityCount(def.cost[0], def.cost[1]) } : null;
  }
  if (replay) {
    context.questFound = context.questAvailable = context.challengeDone = false;
    context.challengeReady = true;
  } else {
    memory.visits++;
    saveProfile(G.profile);
  }
  const card = $('#talk');
  $('.tk-name', card).textContent = speaker.name;
  $('.tk-title', card).textContent = speaker.title;
  $('.tk-ask .tk-label', card).textContent = id === 'scholar' ? 'Ask Hollis' : 'Ask about';
  face().show(speaker.portrait ?? null);
  showId('talk', true);
  changed(true, speaker.id);
  if (id === 'keeper' && context.first) welcome = welcomeKeeper($('.tk-caption div', card));
  if (welcome) {
    node = 'welcome';
    replies = [];
    showWelcome(true);
  } else startTalk();
}

function startTalk(): void {
  if (!speaker || !context) return;
  go(speaker.start(context));
  talkAt(villageObject(speaker.id) ?? null);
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
  showWelcome(false);
  if (!leaving) startTalk();
}

function frame(): void {
  if (!welcome) return;
  if (G.mode !== 'menu' || G.arena.room !== 'tavern') closeTalk();
  else if (welcome.done()) finishWelcome();
}

/** his portrait in the oval (ui/folkFace.ts): the picture of his model, a spinner while it comes */
let faceOf: FolkFace | null = null;
const face = (): FolkFace => (faceOf ??= new FolkFace($('#talk .tk-portrait')));

/** The talk ended. */
export function closeTalk(): void {
  if (!talkOpen()) return;
  finishWelcome(true);
  showId('talk', false);
  const id = speaker?.id ?? '';
  hush('talk');
  speaker = null;
  scholarTalk.offer = false;
  face().show(null);
  talkAt(null);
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
  for (let i = 0; i < replies.length && i < 9; i++) if (wasPressed(String(i + 1))) { pick(i); return; }
  if (wasPressed('arrowdown') || wasPressed('arrowright')) setFocus((focus + 1) % replies.length);
  else if (wasPressed('arrowup') || wasPressed('arrowleft')) setFocus((focus + replies.length - 1) % replies.length);
  else if (enter) pick(focus);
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
  const take = n.takes?.[nextTake(memory, to, n.takes.length)];
  if (take) lines.unshift(take[1]);
  // (what he gives comes before what can be asked about, as they're drawn: the chat's replies go in a list of their own
  // under the rest, so numbered in node order a card read 1, 5, 6 over 2, 3, 4, and the keys' focus, counted among
  // the buttons as drawn, lit the wrong one: a stable sort puts the numbers, the keys and the buttons in one order)
  replies = n.replies.filter((r) => !r.when || r.when(context!)).sort((a, b) => Number(!!a.chat) - Number(!!b.chat));
  if (replay) replies = replies.filter(r => r.act === 'challengeReward');
  // (a way out always ends the list, in the row of what can be asked: the × and Esc were the only ones)
  replies.push({ text: 'Leave', to: null, chat: true, leave: true });
  if (!before) memory.heard.push(to);
  if (!replay && (!before || take)) saveProfile(G.profile);
  const says = $('#talk .tk-says');
  says.replaceChildren(...lines.map((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  }));
  says.scrollTop = 0;
  scrollToTop(says);
  offer();
  spoke();
  if (speaker.id === 'scholar') speak('talk', reply(to, context));
  else if (speaker.id === 'shopCounter') answer(to, context.curiosLeft);
  else if (take) tell(take[0]);
  else hush('talk');
}

/** The replies laid out as buttons, each with its number's key; one with a note under its name, three to a row; what
 *  can be asked about in its own list under the rest. */
function offer(): void {
  if (!context) return;
  const list = $('#talk .tk-replies');
  const chat = $('#talk .tk-chat');
  list.innerHTML = '';
  chat.innerHTML = '';
  // (what to do and what can be asked, each under a heading of its own, a group with nothing in it gone)
  const doing = replies.some((r) => !r.chat);
  $('#talk .tk-do').classList.toggle('hidden', !doing);
  $('#talk .tk-do .tk-label').textContent = node === 'chess' ? 'Chess' : speaker?.doLabel ?? '';
  list.classList.toggle('choices', replies.some((r) => r.note));
  const span = (name: string, words: string): HTMLSpanElement => {
    const e = document.createElement('span');
    e.className = name;
    e.textContent = words;
    return e;
  };
  if (replies.some(r => r.act === 'challengeReward')) prepareLedgerScore();
  replies.forEach((r, i) => {
    const b = document.createElement('button');
    b.className = 'tk-reply';
    b.dataset.reply = String(i);
    b.classList.toggle('quest', !!r.quest);
    b.classList.toggle('choice', !!r.note);
    b.classList.toggle('main', !!r.main);
    b.classList.toggle('leave', !!r.leave);
    b.classList.toggle('chat', !!r.chat);
    const takes = r.chat && r.to ? speaker?.nodes[r.to]?.takes : undefined;
    const next = r.to ? memory?.next?.[r.to] : undefined;
    const prompt = takes && next !== undefined ? takes[(next || takes.length) - 1]?.[2] : undefined;
    const text = span('tx', r.note ? '' : prompt ?? said(r.text, context!));
    if (r.note) text.append(span('nm', said(r.text, context!)), span('note', said(r.note!, context!)));
    b.append(span('k', String(i + 1)), text);
    (r.chat ? chat : list).append(b);
  });
  setFocus(0);
}

/** The keys' focus on reply `i`, shown as a hover is. */
function setFocus(i: number): void {
  focus = i;
  document.querySelectorAll<HTMLElement>('#talk .tk-reply').forEach((b, j) => b.classList.toggle('focus', j === i));
}

function pick(i: number): void {
  const r = replies[i];
  if (!r) return;
  sfx.click();
  // (the key handed over: the card closed and the key's scene played, once for the player: game/keyScene.ts)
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
  if (act === 'trials') acceptTrials();
  // (the circlet taken: the hunt done, and the artifact's card told by `questCompleted`, ui/screens/artifact)
  if (act === 'reward') claimReward();
  // (the medallion: his hand-over, a short scene, then its artifact's card: ui/screens/artifact/handOver.ts)
  if (act === 'challengeReward') startHandOver();
  // (Odo's: his trade, his curios of the day, or the one asked about to buy: ui/screens/merchant, ui/screens/decor)
  if (act === 'trade') showMerchant(true);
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
  if (!on) closedFrom(villageObject(id));
}

// (a screen of its own, started by ui/screens.ts; each thing he says, a nod to it)
screen({ init: () => initTalk(talkChanged, () => { if (speaker?.id === 'scholar') scholarTalk.lines++; }), frame });
