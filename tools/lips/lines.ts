// The recording script follows each actor through the replies and both sides of a conversation.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lineName } from '../../src/audio/castle/line.ts';
import { LINES } from '../../src/data/castleLines.ts';
import { driverReplies } from '../../src/data/driverTalk.ts';
import { wordsOf } from '../../src/data/moods.ts';
import { dilemmas, type Dilemma } from '../../src/data/neighbourDilemmas.ts';
import { postAnswers } from '../../src/data/neighbourJobs.ts';
import { news } from '../../src/data/neighbourNews.ts';
import { roadReports } from '../../src/data/roadTalk.ts';
import { streetStories, type StreetStory } from '../../src/data/streetStories.ts';
import { NeighbourMemory, type Topic } from '../../src/game/neighbourMemory.ts';
import { cast, fromGame, type Actor, type Neighbour } from './cast.ts';
import { folderOf } from './script.ts';

type Kind = 'greeting' | 'question' | 'advice' | 'report' | 'story' | 'news' | 'castle' | 'order' | 'wagon';
type Say = (actor: Actor, kind: Kind, text: string) => void;

/** One actor and the exact words used to look up the performance. */
export interface Request {
  id: string;
  role: string;
  female: boolean;
  text: string;
  kind: Kind;
}

function advice(actor: Actor, issue: Dilemma, say: Say) {
  say(actor, 'advice', issue.ask);
  for (const answer of issue.answers) {
    say(actor, 'advice', answer.reply);
    say(actor, 'advice', answer.recall);
  }
}

function questions(actor: Neighbour, say: Say) {
  const { id, room, role } = actor;
  const book = new NeighbourMemory();
  const entry = book.knows(id);
  const first = book.concern(actor);
  if (first) {
    advice(actor, first, say);
    entry.suggestion = 1;
    entry.recalled = true;
    const second = book.concern(actor);
    if (second) advice(actor, second, say);
  }
  const choices = driverReplies[id] ?? postAnswers(id, role);
  const topics: Topic[] = ['work', 'advice', 'reply', 'thanks'];
  for (const topic of topics) {
    for (const text of choices[topic]) say(actor, 'question', text);
  }
  for (const report of Object.values(roadReports)) {
    const replies: Record<string, string> = report.replies;
    const text = replies[id] ?? replies[role];
    if (text) say(actor, 'report', text);
  }
  // Probe the actual selector. Three rain replies, five familiar greetings and a special return within 35 s.
  const place = { room, hour: 12, rescued: false, hunted: false, showers: false, wet: false, delivered: false };
  function greet(visits: number, again = false, busy = false) {
    entry.visits = visits;
    entry.last = again ? 99 : 0;
    say(actor, 'greeting', book.greet(id, place, 100, busy, first, role));
  }
  for (const hour of [1, 8, 12]) {
    place.hour = hour;
    greet(0);
  }
  place.delivered = true;
  greet(0);
  greet(0, false, true);
  for (const topic of topics) {
    entry.lastQuestion = topic;
    greet(1, true);
    greet(1);
    greet(2);
  }
  place.showers = true;
  for (let visit = 1; visit <= 3; visit++) greet(visit);
  place.showers = false;
  entry.gratitude = 1;
  for (let visit = 1; visit <= 5; visit++) greet(visit);
}

function eligible(actor: Neighbour, roles?: readonly string[]) {
  return !roles || roles.includes(actor.role) || roles.includes(actor.id);
}

function possible(story: StreetStory, room: string) {
  if (!story.when) return true;
  for (let hour = 0; hour < 24; hour++) {
    for (const showers of [true, false]) {
      for (const wet of [true, false]) {
        if (story.when({ room, hour, showers, wet, delivered: true, hunted: true, rescued: true })) return true;
      }
    }
  }
  return false;
}

function exchanges(people: Neighbour[], say: Say) {
  for (const first of people) {
    const stories = streetStories.filter(story => eligible(first, story.speaker) && possible(story, first.room));
    const shared = news[first.id] ?? news[first.role];
    for (const second of people) {
      if (first.room !== second.room || first === second) continue;
      if (first.role === 'rowan' && second.role === 'rowan') continue;
      function conversation(story: StreetStory, kind: 'story' | 'news') {
        say(first, kind, story.ask);
        for (const [reply, tail] of story.answers) {
          say(second, kind, reply);
          if (tail) say(first, kind, tail);
        }
        if (!first.named) say(first, kind, story.follow[1]);
        if (!second.named) say(second, kind, story.follow[2]);
      }
      for (const story of stories) {
        if (!eligible(second, story.listener)) continue;
        if (story.absent?.includes(first.id) || story.absent?.includes(second.id)) continue;
        conversation(story, 'story');
      }
      if (shared && eligible(second, shared.to)) {
        for (const story of shared.options) conversation(story, 'news');
      }
    }
  }
}

function cards(actor: Neighbour, say: Say) {
  const id = actor.role as keyof typeof LINES;
  const { first, again, asked } = LINES[id];
  const card = { ...actor, id };
  for (const text of [first, again, ...asked.map(([, answer]) => answer)]) {
    if (!existsSync(join(folderOf('castle'), lineName(id, text) + '.mp3'))) say(card, 'castle', text);
  }
  advice(card, dilemmas[id], say);
}

async function merchant(say: Say) {
  const actor = { id: 'shopCounter', role: 'odo', female: false, name: 'Odo' };
  const { deliveryLine } = await fromGame<{ deliveryLine: (furniture: boolean) => string }>('audio/odo');
  type Order = { delivery: { minutes: number; order: { kind: string } } };
  type Counter = { nodes: { delivery: { says: [(order: Order) => string] }; wagon: { says: [string] } } };
  const { SPEAKERS } = await fromGame<{ SPEAKERS: { shopCounter: Counter } }>('data/talk');
  const { delivery, wagon } = SPEAKERS.shopCounter.nodes;
  for (const kind of ['curio', 'furniture']) {
    say(actor, 'order', deliveryLine(kind === 'furniture'));
    for (const minutes of [1, 5]) {
      const caption = delivery.says[0]({ delivery: { order: { kind }, minutes } });
      say(actor, 'order', wordsOf(caption));
    }
  }
  say(actor, 'wagon', wordsOf(wagon.says[0]));
}

/** The same words used in two visits need one file. Keep separate identities for two people sharing a line. */
export async function recordingScript() {
  const people = await cast();
  const lines = new Map<string, Request>();
  const names = new Map<string, Actor>();
  const say: Say = ({ id, role, female, name }, kind, text) => {
    if (!text?.trim()) throw new Error('Empty line for ' + id);
    names.set(id, { id, role, female, name });
    const key = id + '\n' + text;
    if (!lines.has(key)) lines.set(key, { id, role, female, text, kind });
  };
  for (const person of people) {
    if (person.named) cards(person, say);
    else questions(person, say);
  }
  exchanges(people, say);
  await merchant(say);
  const rows = [...lines.values()].sort((a, b) => a.role.localeCompare(b.role) || a.id.localeCompare(b.id));
  const speakers = [...names.values()].map(person => {
    const words = rows.filter(row => row.id === person.id).map(row => row.text);
    return { ...person, lines: words.length, words: words.join(' ').split(/\s+/).length };
  });
  return { rows, speakers };
}

/** Export the recording script and an index of speakers next to it. */
export async function writeScript(folder: string) {
  const { rows, speakers } = await recordingScript();
  const { streetClip } = await fromGame<typeof import('../../src/audio/streetClip.ts')>('audio/streetClip');
  const missing = rows.filter(row => !streetClip(row.id, row.female, row.text));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'missing.json'), JSON.stringify(missing, null, 2) + '\n');
  writeFileSync(join(folder, 'lines.json'), JSON.stringify(rows, null, 2) + '\n');
  writeFileSync(join(folder, 'speakers.json'), JSON.stringify(speakers, null, 2) + '\n');
  console.log(`${speakers.length} IDs, ${rows.length} readings, ${new Set(rows.map(row => row.text)).size} scripts`);
  const texts = new Set(missing.map(row => row.text)).size;
  console.log(`${rows.length - missing.length} matched, ${missing.length} missing (${texts} texts)`);
}
