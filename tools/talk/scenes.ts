// The talks the stage shows, each a node of `data/talk.ts` as a hero meets it: the fullest card each of the folk has,
// and those with a fact, a tally, one thing to take or nothing but questions.
import { CASTLE_SPEAKERS } from '../../src/data/castleTalk';
import type { TalkContext } from '../../src/data/talk';

/** A conversation and the context needed to stage it. */
export interface Scene {
  speaker: string;
  node: string;
  hero: TalkContext;
  /** which reply the keys are on */
  focus?: number;
  /** off at his work, away from his place, as he's talked to */
  away?: boolean;
}

/** A hero who has only just come, and what `more` says of him. */
function hero(more: Partial<TalkContext> = {}, heard: string[] = []): TalkContext {
  return {
    first: false, heard: (node) => heard.includes(node), questAvailable: true, questStarted: false, questDone: false,
    questFound: false, questCount: 0, questNeed: 10, challengeCount: 0, challengeNeed: 10, challengeReady: false,
    challengeDone: false, curio: null, curiosLeft: 3, trialsAvailable: false, trialsStarted: false, trialsFound: false,
    doorTried: false, ruinsOpen: false, ruinsSeen: false,
    atticAvailable: false, atticStarted: false, atticDone: false, ...more,
  };
}

/** Talk scenes keyed by command-line name. */
export const SCENES: Record<string, Scene> = {
  bertram: { speaker: 'keeper', node: 'start', hero: hero() },
  shift: { speaker: 'keeper', node: 'self', hero: hero(), focus: 3 },
  hollis: { speaker: 'scholar', node: 'quest', hero: hero({}, ['pages']) },
  hunt: { speaker: 'scholar', node: 'quest', hero: hero({ questStarted: true, questCount: 4 }), focus: 1 },
  medallion: { speaker: 'scholar', node: 'challenges', hero: hero({ challengeReady: true, challengeCount: 3 }) },
  odo: { speaker: 'shopCounter', node: 'start', hero: hero() },
  // (each met off at his work: he answers from there)
  'bertram-away': { speaker: 'keeper', node: 'start', hero: hero(), away: true },
  'hollis-away': { speaker: 'scholar', node: 'quest', hero: hero({}, ['pages']), away: true },
  // (Highwarden's, met on their rounds: the plainest talk, questions and nothing offered)
  ...Object.fromEntries(Object.keys(CASTLE_SPEAKERS).map((id): [string, Scene] => [id, { speaker: id,
    node: 'hello', hero: hero({}, ['a1']) }])),
  'odo-away': { speaker: 'shopCounter', node: 'start', hero: hero(), away: true },
};
