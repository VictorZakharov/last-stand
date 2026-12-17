// The keeper deals once. Readers receive only the stamps already turned up.
import { DAWN, FAMILIES, GOAL, SEALS, SIDE } from '../../../data/wordwatch.ts';
import { WORDS } from '../../../data/wordwatchWords.ts';

export type Seal = keyof typeof SEALS;
export const MAX_CLUE = 6;
type Guild = 'sun' | 'moon';
export interface Seat { id: string; name: string; role?: number }
export interface Card { word: string; shown: boolean; seal?: Seal }
interface Round {
  seats: Seat[];
  cards: Card[];
  round: string;
  revision: number;
  turn: Guild;
  clue: string;
  count: number;
  calls: number;
  result: string;
  last: number;
  history: string[];
}
export interface View extends Round {
  /** Seals still to find for the active Reader. The clue count never limits picks. */
  left: number;
}
export interface Deal extends Round {
  cards: (Card & { seal: Seal })[];
  pairs: string[][];
}
export type Move = { kind: 'clue'; word: string; count: number } | { kind: 'pick'; index: number } | { kind: 'pass' };
export const rivals = (v: Round) => v.seats.length >= 4;
export const roleAt = (seats: Seat[], i: number) => seats.length >= 4 ? seats[i]?.role ?? i % 4 : i;
export const keeper = (v: Round, seat: number) => v.seats.length > 1 && (seat === 0 ||
  rivals(v) && [0, 2].includes(roleAt(v.seats, seat)));
export function complete(seats: Seat[]): boolean {
  const n = seats.length;
  if (n < 2 || n > 8) return false;
  const jobs = Array.from({ length: Math.min(n, 4) }, (_, role) => seats.filter(s => s.role === role).length);
  return jobs.every(count => count >= 1 && count <= 2) && jobs.reduce((a, b) => a + b) === n;
}
export const score = (v: Round, seal: Seal) => v.cards.filter(c => c.shown && c.seal === seal).length;
/** Use only public seals. The last Reader can win the game for the other team. */
export function winningSide(v: Round): Guild | undefined {
  const last = v.cards[v.last];
  if (!last?.shown) return;
  const seal = last.seal;
  if (seal === 'crow' && rivals(v)) return v.turn === 'sun' ? 'moon' : 'sun';
  if ((seal === 'sun' || seal === 'moon') && score(v, seal) === GOAL) return seal;
}

export function actor(v: Round): number {
  if (rivals(v)) {
    const job = (v.turn === 'sun' ? 0 : 2) + (v.clue ? 1 : 0);
    const seats = v.seats.map((_, i) => i).filter(i => roleAt(v.seats, i) === job);
    const round = Math.floor((v.calls - (v.clue ? 1 : 0)) / 2);
    return seats[round % seats.length];
  }
  if (!v.clue || v.seats.length === 1) return 0;
  return 1 + (v.calls - 1) % (v.seats.length - 1);
}

function shuffle<T>(items: T[]): T[] {
  const entropy = crypto.getRandomValues(new Uint32Array(items.length));
  for (let i = items.length - 1; i > 0; --i) {
    const j = Math.floor(entropy[i] / 2 ** 32 * (i + 1));
    [items[j], items[i]] = [items[i], items[j]];
  }
  return items;
}

export function deal(seats: Seat[]): Deal {
  if (!seats.length || seats.length > 8 || new Set(seats.map(s => s.id)).size !== seats.length) throw Error('Invalid seats');
  const solo = seats.length === 1, race = seats.length >= 4;
  // Seed two pairs per human team. Two more pairs go into the unassigned
  // slots, so a visible connection alone doesn't identify a friendly seal.
  const families = shuffle([...FAMILIES]).slice(0, race ? 6 : 4);
  const clues = new Set(families.map(row => row[0].toLowerCase()));
  const pairs = families.map(([key, ...words]) => [key, ...shuffle(words.filter(w => !clues.has(w))).slice(0, 2)]);
  const targets = pairs.flatMap(pair => pair.slice(1));
  const forbidden = new Set((solo ? families : pairs).flat().map(word => word.toLowerCase()));
  const pool = shuffle(WORDS.filter(w => !forbidden.has(w)));
  const team = (seal: Seal, n: number) => Array<Seal>(n).fill(seal);
  const linked = solo ? GOAL : 4;
  const reserved = [...team('sun', linked), ...team('moon', race ? linked : 0)];
  const rest = [...team('sun', GOAL - linked), ...team('moon', race ? GOAL - linked : 0),
    ...team('crow', 1), ...team('fog', SIDE ** 2 - (race ? 2 : 1) * GOAL - 1)];
  const ordered = [...reserved, ...shuffle(rest)];
  const cards = ordered.map((seal, i) => ({ word: targets[i] ?? pool.pop()!, shown: false, seal }));
  const d: Deal = { seats, cards: shuffle(cards), pairs: solo ? pairs : [], round: crypto.randomUUID(), revision: 0,
    turn: 'sun', clue: '', count: 0, calls: 0, result: '', last: -1, history: [] };
  if (solo) whisper(d);
  return d;
}

function whisper(d: Deal): void {
  const pair = d.pairs.shift()!;
  const missing = pair.slice(1).filter(word => !d.cards.some(c => c.word === word && c.shown));
  if (missing.length) {
    d.pairs.push(pair);
    call(d, pair[0], missing.length);
  } else whisper(d);
}

function call(d: Deal, word: string, count: number): void {
  d.clue = word;
  d.count = count;
  d.calls++;
  d.history.unshift(SEALS[d.turn] + ' · ' + word + ' × ' + count);
}

function next(d: Deal): void {
  d.clue = '';
  d.count = 0;
  if (rivals(d)) d.turn = d.turn === 'sun' ? 'moon' : 'sun';
  else if (d.calls >= DAWN) d.result = 'Dawn broke · Out of time';
  else if (d.pairs.length) whisper(d);
}

export function legalClue(v: Round, word: string): boolean {
  return /^[a-zA-Z]{1,16}$/.test(word) && !v.cards.some(c => c.word === word.toLowerCase());
}

/** Only the sender in the acting seat can advance the exact revision they saw. */
export function play(d: Deal, from: string, revision: number, m: Move): boolean {
  if (!m || d.result || revision !== d.revision || d.seats[actor(d)].id !== from) return false;
  if (m.kind === 'clue' && !d.clue) {
    if (typeof m.word !== 'string' || !legalClue(d, m.word)
      || !Number.isInteger(m.count) || m.count < 1 || m.count > MAX_CLUE) return false;
    call(d, m.word.toUpperCase(), m.count);
  } else if (m.kind === 'pass' && d.clue) {
    next(d);
  } else if (m.kind === 'pick' && d.clue && Number.isInteger(m.index)) {
    const c = d.cards[m.index];
    if (!c || c.shown) return false;
    c.shown = true;
    d.last = m.index;
    d.history.unshift(c.word.toUpperCase() + ' · ' + SEALS[c.seal]);
    const winner = winningSide(d);
    if (winner) d.result = SEALS[winner] + ' wins' + (c.seal === 'crow' ? ' · Crow revealed' : '');
    else if (c.seal === 'crow') d.result = 'Crow revealed · Watch lost';
    else if (c.seal !== d.turn) next(d);
  } else return false;
  if (m.kind !== 'pick') d.last = -1;
  d.revision++;
  d.history.length = Math.min(d.history.length, 12);
  return true;
}

/** Project explicitly. Never send the Wisp pairs, a shuffle seed or even a hidden card's colour to a reader. */
export function view(d: Deal, id: string): View {
  const seat = d.seats.findIndex(s => s.id === id);
  if (seat < 0) throw Error('No seat');
  const { round, revision, seats, turn, clue, count, calls, result, last, history } = d;
  const left = clue && !result ? GOAL - score(d, turn) : 0;
  const cards = d.cards.map(({ word, shown, seal }) => shown || keeper(d, seat) ? { word, shown, seal } : { word, shown });
  return { round, revision, seats, turn, clue, count, left, calls, result, last, history: [...history], cards };
}
