// `lab talkthreads`: Brother Hollis's talk walked as a player walks it, every thread end to end (round 25, Kenneth:
// "an actual branching conversation... not 2 or 3 separate buttons that all relate to the same quest"). For each
// state his quests can stand in (nothing yet, the hunt offered, under way, all found, done; the Trials offered with
// the ruins unseen and seen, taken up, the chamber found), his card is opened and every reply that leads on is
// clicked, path by path from his first node, the card's own buttons pressed. Each card is held to:
// - no dead end: every node but his hub's offers a way back to it (Something else), and every reply leads somewhere;
// - no duplicate: no two replies on a card say the same or lead to the same node, none leads to the node it's on;
// - every node of his reached in some state, and every reply of each offered in some state;
// - each quest action (the hunt taken, the key taken, the circlet taken)
// does what it says once: clicked at the end of the
//   path that reaches it, its state follows, and walked again afterwards nothing offers it.
// Its canary plants a dead end and a duplicate in his nodes, which the walk must name.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { HOLLIS, type TalkAct, type TalkNode, type TalkReply } from '../../../src/data/talk';
import { PARCHMENTS } from '../../../src/data/quests/hollis';
import { closeTalk, openTalk, talkNode, talkOffered, talkOpen } from '../../../src/ui/screens/talk/talk';
import { questDone, questOf, questStarted } from '../../../src/game/hollisQuest';
import { trialsOf, trialsStarted, type TrialsQuestApi } from '../../../src/game/trialsQuest';
import { discover, forgetDiscovered } from '../../../src/game/discovered';
import { saySealed, hollisAwaits } from '../../../src/ui/sealedDoorMark';
import { challengeRewardDone } from '../../../src/game/challengeReward';
import { trialKey } from '../../../src/data/trials';
import { closeArtifact } from '../../../src/ui/screens/artifact/artifact';

/** What `lab talkthreads` is asked. */
export interface TalkThreadsOptions { canary: boolean }

/** the nodes his talk opens on, and Something else's: none of them needs a way back */
const HUBS = new Set(['none', 'quest', 'questHand', 'questDone', 'challengeHand', 'door', 'hub']);
/** the most replies a walk clicks in a row before it calls the thread endless */
const DEEPEST = 12;

/** A state his quests stand in, set on the hero's profile before his card is opened. */
interface QuestState {
  name: string;
  wave: number;
  pages: 'none' | 'some' | 'all' | 'done';
  trials: 'dormant' | 'key' | 'open' | 'found';
  ruinsSeen: boolean;
  doorTried?: boolean;
  medallion?: boolean;
}
const STATES: QuestState[] = [
  { name: 'nothing yet', wave: 0, pages: 'none', trials: 'dormant', ruinsSeen: false },
  { name: 'the hunt offered', wave: 12, pages: 'none', trials: 'dormant', ruinsSeen: false },
  { name: 'the hunt under way', wave: 12, pages: 'some', trials: 'dormant', ruinsSeen: false },
  { name: 'every page found', wave: 12, pages: 'all', trials: 'dormant', ruinsSeen: false },
  { name: 'the Trials offered', wave: 15, pages: 'done', trials: 'dormant', ruinsSeen: false },
  { name: 'the Trials offered, the ruins seen', wave: 15, pages: 'done', trials: 'dormant', ruinsSeen: true },
  { name: 'the sealed door tried', wave: 15, pages: 'done', trials: 'dormant', ruinsSeen: false, doorTried: true },
  { name: 'the medallion earned', wave: 15, pages: 'done', trials: 'open', ruinsSeen: true, medallion: true },
  { name: 'the key taken', wave: 15, pages: 'done', trials: 'key', ruinsSeen: false },
  { name: 'the chamber found', wave: 15, pages: 'done', trials: 'found', ruinsSeen: true },
];

/** the cards pictured, a thread's each, in the state named: where the talk has got to as the player sees it */
const PICTURED: Record<string, string> = {
  pages: 'the hunt offered',
  below: 'the Trials offered',
  key: 'the Trials offered, the ruins seen',
};
/** frames the card is given to draw (his portrait among it) before it's pictured */
const DRAWN = 90;

/** What an action does, read off the game once it's clicked. */
const DONE_BY: Record<string, () => boolean> = {
  quest: questStarted,
  trials: () => trialsStarted() && talkNode() === 'keyGiven',
  reward: questDone,
  challengeReward: challengeRewardDone,
};

/** A reply as a card offered it, with the clicks from his first node that reach its card. */
interface Offered { node: string; path: number[]; index: number; reply: TalkReply }
/** One state's walk: the nodes reached, every reply offered, and what was wrong. */
interface Walked { nodes: Set<string>; offered: Offered[]; problems: string[] }

/** the quest's API where the game sets it */
function trialsApi(): TrialsQuestApi {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.setRuins) throw new Error('lab: talkthreads: this tree has no Trials states (G.trialsQuest.setRuins)');
  return api;
}

/** The hero's quests set as `state` has them. */
function setState(state: QuestState): void {
  G.profile.records.bestWave = state.wave;
  G.profile.questChallenges = undefined;
  G.profile.records.trials = state.medallion
    ? { [trialKey('timed', 'crypt')]: [{ t: 60, at: 1, with: [], reached: 10 }] } : {};
  hollisAwaits(true);
  if (state.doorTried) saySealed('hollis');
  const hunt = questOf();
  const ids = PARCHMENTS.map((spot) => spot.id);
  hunt.started = state.pages !== 'none';
  hunt.collected = state.pages === 'none' ? [] : state.pages === 'some' ? ids.slice(0, 3) : ids;
  hunt.done = state.pages === 'done';
  trialsApi().setRuins(state.trials === 'found' ? 'open' : state.trials);
  if (state.trials === 'found') trialsOf().found = true;
  forgetDiscovered();
  if (state.ruinsSeen) discover('ruins');
}

/** His card opened afresh and the replies at `path` clicked in turn, as a player clicks them. */
function follow(path: number[]): void {
  closeTalk();
  openTalk(HOLLIS.id);
  for (const index of path) clickReply(index);
}

/** The card's button for reply `index` clicked. */
function clickReply(index: number): void {
  const button = document.querySelector<HTMLButtonElement>(`#talk .tk-reply[data-reply="${index}"]`);
  if (!button) throw new Error(`lab: talkthreads: no reply ${index} on "${talkNode()}"`);
  button.click();
}

/** What's wrong with the card at `node` as offered. */
function cardProblems(node: string, replies: readonly TalkReply[]): string[] {
  const problems: string[] = [];
  const texts = new Map<string, number>();
  const targets = new Map<string, number>();
  for (const reply of replies) {
    const text = typeof reply.text === 'string' ? reply.text : '(said)';
    texts.set(text, (texts.get(text) ?? 0) + 1);
    if (reply.to && !reply.act) targets.set(reply.to, (targets.get(reply.to) ?? 0) + 1);
    if (reply.to === node) problems.push(`"${node}": "${text}" leads back to itself`);
    if (reply.to && !HOLLIS.nodes[reply.to]) problems.push(`"${node}": "${text}" leads to no node ("${reply.to}")`);
  }
  for (const [text, count] of texts) if (count > 1) problems.push(`"${node}": "${text}" offered ${count} times`);
  for (const [to, count] of targets) if (count > 1) problems.push(`"${node}": ${count} replies lead to "${to}"`);
  if (!HUBS.has(node) && !replies.some((reply) => reply.to === 'hub')) {
    problems.push(`"${node}" is a dead end: no way back to his hub`);
  }
  if (replies.length === 0) problems.push(`"${node}" offers nothing`);
  return problems;
}

/** Every thread of his talk in the state set now, walked from his first node. */
function walk(): Walked {
  const walked: Walked = { nodes: new Set(), offered: [], problems: [] };
  const queue: number[][] = [[]];
  while (queue.length) {
    const path = queue.shift()!;
    follow(path);
    const node = talkNode();
    if (!talkOpen()) {
      walked.problems.push(`the clicks ${path.join(', ')} closed his card`);
      continue;
    }
    if (walked.nodes.has(node)) continue;
    walked.nodes.add(node);
    const replies = talkOffered();
    walked.problems.push(...cardProblems(node, replies));
    replies.forEach((reply, index) => {
      walked.offered.push({ node, path, index, reply });
      if (reply.to && !reply.act && path.length < DEEPEST) queue.push([...path, index]);
    });
  }
  closeTalk();
  return walked;
}

/** The cards `PICTURED` names for `state`, each reached by its path in `walked` and pictured. */
async function pictureCards(lab: Lab, state: QuestState, walked: Walked, moments: Pictured[]): Promise<void> {
  for (const [node, inState] of Object.entries(PICTURED)) {
    if (inState !== state.name) continue;
    const reached = walked.offered.find((offered) => offered.reply.to === node && !offered.reply.act);
    if (!reached) continue;
    follow([...reached.path, reached.index]);
    await lab.step(DRAWN);
    moments.push(await lab.screen(`hollis-${node}`, [`${state.name}: Hollis's "${node}" card`]));
    closeTalk();
  }
}

/** Quest actions go away once taken. Chess is repeatable and played in the chessHollis UI state. */
function actionsOnce(state: QuestState, walked: Walked, lines: string[], problems: string[]): Walked {
  const after: Walked = { nodes: new Set(), offered: [], problems: [] };
  const acts = new Map<TalkAct, Offered>();
  for (const offered of walked.offered) {
    const act = offered.reply.act;
    if (act && act !== 'chessHere' && !acts.has(act)) acts.set(act, offered);
  }
  for (const [act, offered] of acts) {
    setState(state);
    follow(offered.path);
    clickReply(offered.index);
    const done = DONE_BY[act]?.() ?? false;
    if (talkOpen()) readCardAfter(talkNode(), after);
    closeTalk();
    // (the circlet taken opens its artifact's card, which would stand over every card pictured after)
    closeArtifact();
    const again = walk().offered.filter((other) => other.reply.act === act).length;
    lines.push(`  ${state.name}: "${offered.reply.text}" at "${offered.node}": ${done ? 'done' : 'NOT done'}, `
      + `offered ${again} time(s) after`);
    if (!done) problems.push(`${state.name}: "${offered.reply.text}" did nothing`);
    if (again > 0) problems.push(`${state.name}: "${offered.reply.text}" still offered once it was done`);
  }
  return after;
}

/** The card an action led on to (the key taken: what he says as he gives it), read as the walk reads a card. */
function readCardAfter(node: string, after: Walked): void {
  after.nodes.add(node);
  const replies = talkOffered();
  after.problems.push(...cardProblems(node, replies));
  replies.forEach((reply, index) => after.offered.push({ node, path: [], index, reply }));
}

/** The canary's plants in his nodes: a dead end (no way back) and a duplicate reply; and how to take them out. */
function plantCanary(): () => void {
  const reward: TalkNode = HOLLIS.nodes.pagesReward;
  const pages: TalkNode = HOLLIS.nodes.pages;
  const kept = { reward: reward.replies, pages: pages.replies };
  reward.replies = reward.replies.filter((reply) => reply.to !== 'hub');
  pages.replies = [...pages.replies, pages.replies[0]];
  return () => {
    reward.replies = kept.reward;
    pages.replies = kept.pages;
  };
}

/** Each reply of his never offered in any state, named once by the first node that holds it (his hub's list is one
 *  list, shared by the nodes his talk opens on). */
function neverOffered(offered: Set<TalkReply>): string[] {
  const named = new Map<TalkReply, string>();
  for (const [node, data] of Object.entries(HOLLIS.nodes)) {
    for (const reply of data.replies) if (!named.has(reply)) named.set(reply, `"${reply.text}" at "${node}"`);
  }
  return [...named].filter(([reply]) => !offered.has(reply)).map(([, name]) => name);
}

/** What a profile keeps of his talk and the quests, put back as the walk ends. */
function keptProfile(): () => void {
  const profile = G.profile as unknown as Record<string, unknown>;
  const boards = G.profile.records.trials, medallion = G.profile.questChallenges;
  const kept = JSON.stringify({
    talk: profile.talk, hunt: profile.questHollis, trials: profile.questTrials, wave: G.profile.records.bestWave,
  });
  return () => {
    const back = JSON.parse(kept) as { talk: unknown; hunt: unknown; trials: unknown; wave: number };
    Object.assign(profile, { talk: back.talk, questHollis: back.hunt, questTrials: back.trials });
    G.profile.records.bestWave = back.wave;
    G.profile.records.trials = boards;
    G.profile.questChallenges = medallion;
    hollisAwaits(true);
    forgetDiscovered();
  };
}

/** Every thread of Hollis's talk walked in every state his quests stand in. */
export async function talkThreads(lab: Lab, options: TalkThreadsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const putBack = keptProfile();
  const unplant = options.canary ? plantCanary() : () => undefined;
  const reached = new Set<string>();
  const offeredEver = new Set<TalkReply>();
  const moments: Pictured[] = [];
  try {
    for (const state of STATES) {
      setState(state);
      await lab.step(1);
      const walked = walk();
      await pictureCards(lab, state, walked, moments);
      setState(state);
      const after = actionsOnce(state, walked, lines, problems);
      for (const node of [...walked.nodes, ...after.nodes]) reached.add(node);
      for (const offered of [...walked.offered, ...after.offered]) offeredEver.add(offered.reply);
      lines.push(`${state.name}: ${walked.nodes.size} nodes (${[...walked.nodes].join(', ')}), `
        + `${walked.offered.length} replies offered`);
      const found = [...walked.problems, ...after.problems];
      problems.push(...found.map((problem) => `${state.name}: ${problem}`));
    }
  } finally {
    closeTalk();
    unplant();
    putBack();
  }
  const unreached = Object.keys(HOLLIS.nodes).filter((node) => !reached.has(node));
  const unoffered = neverOffered(offeredEver);
  lines.push(`nodes never reached: ${unreached.join(', ') || 'none'}; replies never offered: `
    + `${unoffered.join(', ') || 'none'}`);
  if (unreached.length) problems.push(`nodes never reached: ${unreached.join(', ')}`);
  if (unoffered.length) problems.push(`replies never offered: ${unoffered.join(', ')}`);
  if (options.canary) {
    const caught = problems.some((p) => p.includes('dead end')) && problems.some((p) => p.includes('offered 2 times'));
    lines.push(`canary: a dead end and a duplicate planted: ${caught ? 'caught' : 'MISSED'}`);
    const missed = caught ? [] : ['canary: the planted dead end or duplicate went unseen'];
    return { text: lines.join('\n'), problems: missed };
  }
  return { text: lines.join('\n'), problems, moments };
}
