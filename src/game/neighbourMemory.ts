import { streetStories, type Neighbourhood } from '../data/streetStories.ts';
import { dilemmas, lostButton, type Dilemma } from '../data/neighbourDilemmas.ts';
import { familiarGreeting, greetings } from '../data/neighbourGreetings.ts';
import { news } from '../data/neighbourNews.ts';
import { roadReports, reports, type Report } from '../data/roadTalk.ts';
import type { Profile } from '../types.ts';

type Person = { id: string; role: string };
function laterConcern(id: string): Dilemma | undefined {
  if (id === 'wagon:elder') return dilemmas.woodcutter;
  if (id === 'village:west') return dilemmas.villager;
  if (id === 'village:east') return lostButton;
}
export type Turn = { who: string; words: string };
export type Topic = 'work' | 'advice' | 'reply' | 'thanks';
export type Question = Topic | 'follow' | 'first' | 'second';
const topics: readonly Topic[] = ['work', 'advice', 'reply', 'thanks'];
type Journal = Pick<Profile, 'talk'>;
const count = (n?: number) => Number.isSafeInteger(n) && n! > 0 ? n! : 0;
export interface Acquaintance {
  visits: number;
  last: number;
  gratitude: number;
  asked: Partial<Record<Topic, number>>;
  lastQuestion?: Topic;
  suggestion?: 1 | 2;
  later?: 1 | 2;
  laterRecalled?: boolean;
  recalled?: boolean;
  shared?: boolean;
}

export function voiceSeed(id: string): number {
  let seed = 17;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
  return seed >>> 0;
}

/** Keep lasting acquaintances with the hero's other talks. Short-term
 * timing and overheard chatter belong to this visit alone. */
export class NeighbourMemory {
  private journal: Journal;
  constructor(profile: Journal = {}) { this.journal = profile; }
  private friends = new Map<string, Acquaintance>();
  private pairs = new Map<string, string[]>();
  private recent = new Map<string, { label: string; words: string; expires: number }>();
  private told = new Map<string, Set<Report>>();
  private heard: string[] = [];
  private turns = 0;
  rescued = false;
  hunted = false;

  knows(id: string): Acquaintance {
    let entry = this.friends.get(id);
    if (!entry) {
      const saved = this.journal.talk?.['street:' + id], next = saved?.next;
      const lastQuestion = topics.find(t => t === saved?.heard?.[0]);
      entry = { visits: count(saved?.visits), last: -Infinity, gratitude: Math.min(3, count(next?.gratitude)),
        asked: {}, lastQuestion };
      for (const topic of topics) if (count(next?.[topic])) entry.asked[topic] = next![topic];
      if (next?.suggestion === 1 || next?.suggestion === 2) {
        entry.suggestion = next.suggestion;
        entry.recalled = next.recalled === next.suggestion;
        entry.shared = next.shared === next.suggestion;
        if (entry.recalled && (next.later === 1 || next.later === 2)) {
          entry.later = next.later;
          entry.laterRecalled = next.laterRecalled === next.later;
        }
      }
      this.friends.set(id, entry);
    }
    return entry;
  }

  /** Stage a single line. Only a completed greeting or reply counts as
   * heard. In particular, a departing player cannot earn a friend's thanks. */
  prepare(id: string, say: (trial: NeighbourMemory) => string) {
    const before = this.knows(id);
    const trial = new NeighbourMemory();
    const entry = { ...before, asked: { ...before.asked } };
    trial.friends.set(id, entry);
    return { words: say(trial), finish: () => {
      if (this.knows(id) !== before) return;
      this.friends.set(id, entry);
      (this.journal.talk ??= {})['street:' + id] = {
        visits: entry.visits, heard: entry.lastQuestion ? [entry.lastQuestion] : [],
        next: { ...entry.asked, gratitude: entry.gratitude, ...(entry.suggestion && {
          suggestion: entry.suggestion, recalled: entry.recalled ? entry.suggestion : 0,
          shared: entry.shared ? entry.suggestion : 0,
          ...(entry.later && { later: entry.later, laterRecalled: entry.laterRecalled ? entry.later : 0 }),
        }) },
      };
    } };
  }

  greet(id: string, place: Neighbourhood, time: number, busy: boolean, dilemma?: Dilemma, role?: string) {
    const e = this.knows(id), again = time - e.last < 35;
    const welcome = greetings[id] ?? (role ? greetings[role] : undefined);
    e.visits++;
    e.last = time;
    if (again) return e.lastQuestion === 'advice' ? 'Was that any help?' : welcome?.[3] ?? 'Something else?';
    if (e.suggestion && dilemma && !e.recalled) {
      e.recalled = true;
      return dilemma.answers[e.suggestion - 1].recall;
    }
    const later = laterConcern(id);
    if (later && e.later && !e.laterRecalled) {
      e.laterRecalled = true;
      return later.answers[e.later - 1].recall;
    }
    if (busy && e.visits % 3 === 1) return welcome?.[1] ?? 'I can listen while I work. What is it?';
    if (place.showers && (place.room === 'castle' || place.room === 'village')) {
      return ['Rotten weather for a walk. Are you all right?', 'Did you get caught out in it too?',
        'You’re going to want a dry pair of boots.'][(voiceSeed(id) + e.visits) % 3];
    }
    if (e.gratitude) return familiarGreeting(id, role, e.visits, welcome?.[2]);
    if (e.visits > 1) {
      if (welcome && e.visits % 2 === 0) return welcome[2];
      switch (e.lastQuestion) {
        case 'reply': return 'Good to see you. I managed in the end.';
        case 'work': return 'Back to see how I’m getting on?';
        case 'advice': return 'Did you try what I suggested?';
        default: return 'Good to see you again.';
      }
    }
    if (welcome) return welcome[0];
    if (place.delivered) return 'You saw Rowan through, didn’t you? Well met.';
    if (place.hour < 5 || place.hour >= 22) return 'Still up at this hour?';
    return place.hour < 12 ? 'Morning. What can I do for you?' : 'Well met. What’s on your mind?';
  }

  concern({ id, role }: Person) {
    const e = this.knows(id);
    if (!e.suggestion) return dilemmas[id] ?? dilemmas[role];
    if (e.recalled && !e.later) return laterConcern(id);
  }

  /** The visitor may leave halfway through a question or its reply.
   * Call this inside prepare() so only a heard reply changes the next visit. */
  suggest(id: string, dilemma: Dilemma, choice: 1 | 2, time: number) {
    const e = this.knows(id);
    // The square neighbours may still be waiting to tell each other
    // how the first suggestion went. Keep that story intact.
    if (e.recalled && dilemma === laterConcern(id)) {
      e.later = choice;
      e.laterRecalled = false;
    } else {
      e.suggestion = choice;
      e.recalled = false;
      e.shared = false;
    }
    e.last = time;
    e.lastQuestion = 'reply';
    return dilemma.answers[choice - 1].reply;
  }

  answer(id: string, topic: Topic, choices: readonly string[], time: number) {
    const e = this.knows(id), n = e.asked[topic] ?? 0;
    if (!choices.length) throw new Error('No answer for ' + topic);
    if (topic === 'thanks' && e.lastQuestion !== topic) e.gratitude = Math.min(3, e.gratitude + 1);
    e.asked[topic] = n + 1;
    e.last = time;
    e.lastQuestion = topic;
    return choices[(voiceSeed(id + topic) + n) % choices.length];
  }

  /** A recollection is local to its two speakers. It is offered only while
   * the exchange is fresh, and is spent when the player hears the answer. */
  follow(id: string, time: number) {
    const line = this.recent.get(id);
    if (!line || time >= line.expires) return;
    return { label: line.label, words: line.words, finish: () => {
      if (this.recent.get(id) === line) this.recent.delete(id);
    } };
  }

  /** The player decides whom to tell. Keep this conversation history
   * for the active profile session, across both road crossings. */
  roadNews({ id, role }: Person, delivered: boolean) {
    for (const key of reports) {
      if (!(key === 'delivered' ? delivered : this[key]) || this.told.get(id)?.has(key)) continue;
      const { label, replies } = roadReports[key];
      const byPost: Record<string, string> = replies;
      const words = byPost[id] ?? byPost[role];
      if (!words) continue;
      return { label, words, finish: () => {
        let heard = this.told.get(id);
        if (!heard) this.told.set(id, heard = new Set());
        heard.add(key);
      } };
    }
  }

  private passOn(first: Person, second: Person) {
    const item = news[first.id] ?? news[first.role];
    if (!item || !(item.to.includes(second.id) || item.to.includes(second.role))) return;
    const entry = this.knows(first.id);
    if (!entry.suggestion || entry.shared) return;
    return { first, second, story: item.options[entry.suggestion - 1] };
  }

  exchange(a: Person, b: Person, place: Neighbourhood, time = 0) {
    const pair = a.id < b.id ? a.id + '/' + b.id : b.id + '/' + a.id;
    if (a.id === b.id) return;
    const history = this.pairs.get(pair) ?? [];
    const candidates = streetStories.filter(s => !s.when || s.when(place)).flatMap(story => {
      if (story.absent?.includes(a.id) || story.absent?.includes(b.id)) return [];
      if (history.slice(-3).includes(story.id) || this.heard.slice(-2).includes(story.id)) return [];
      return [[a, b], [b, a]].filter(([first, second]) =>
        (!story.speaker || story.speaker.includes(first.role) || story.speaker.includes(first.id)) &&
        (!story.listener || story.listener.includes(second.role) || story.listener.includes(second.id)))
        .map(([first, second]) => ({ first, second, story }));
    });
    const learned = [this.passOn(a, b), this.passOn(b, a)].find(item =>
      item && !history.includes(item.story.id) && !this.heard.includes(item.story.id));
    if (!learned && !candidates.length) return;
    const seed = voiceSeed(pair + ':' + this.turns);
    const timely = candidates.filter(c => c.story.when || c.story.speaker || c.story.listener);
    const pool = timely.length && seed % 4 !== 0 ? timely : candidates;
    const { first, second, story } = learned ?? pool[seed % pool.length];
    const [answer, tail] = story.answers[voiceSeed(story.id + seed) % story.answers.length];
    const lines: Turn[] = [{ who: first.id, words: story.ask }, { who: second.id, words: answer }];
    if (tail) lines.push({ who: first.id, words: tail });
    let finished = false;
    return { lines, topic: story.id, finish: (heardAt = time) => {
      if (finished) return;
      finished = true;
      this.turns++;
      const [label, fromFirst, fromSecond] = story.follow;
      const expires = heardAt + 120;
      this.recent.set(first.id, { label, words: fromFirst, expires });
      this.recent.set(second.id, { label, words: fromSecond, expires });
      this.pairs.set(pair, [...history.slice(-2), story.id]);
      this.heard = [...this.heard.slice(-1), story.id];
      if (learned) {
        const entry = this.knows(first.id);
        const saved = this.journal.talk?.['street:' + first.id]?.next;
        entry.shared = true;
        if (saved && entry.suggestion) {
          saved.shared = entry.suggestion;
          return true;
        }
      }
    } };
  }
}

const books = new WeakMap<object, NeighbourMemory>();
export function memories(profile: Journal) {
  let book = books.get(profile);
  if (!book) { book = new NeighbourMemory(profile); books.set(profile, book); }
  return book;
}
