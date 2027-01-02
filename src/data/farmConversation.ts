// Both guests can enter a conversation mid-sentence. Compile it once, then sample by village time.
import { clamp, smooth } from '../util';
import type { Worker } from './farmLife';
import { stories, type Gesture } from './farmStories';

export const STORY_SECONDS = 300;
export const TO_BENCH = 35, FROM_BENCH = 33;
export const SUPPER_SECONDS = TO_BENCH + stories.length * STORY_SECONDS + FROM_BENCH;
export const SUPPER_IN = 110; // cross from the far side of the farm
export const evening = { supper: 20.75 - (SUPPER_IN + SUPPER_SECONDS) / 3600, bed: 20.75 };

const ease = (k: number) => smooth(clamp(k, 0, 1));
const speech: Gesture[] = ['lean', 'point', 'nod', 'shy', 'wide', 'lean', 'shrug', 'nod'];
const reply: Gesture[] = ['shy', 'lean', 'nod', 'lean', 'shrug', 'nod'];
export const conversations = stories.map(({ title, lines }, story) => {
  // Leave air after a surprise. Give a quick retort less time than a full sentence.
  const weights = lines.map(({ line }) => 1.45 + 0.12 * line.length + (/[!…]$/.test(line) ? 0.65 : 0));
  const total = weights.reduce((a, b) => a + b);
  let elapsed = 0;
  const turns = lines.map((line, i) => {
    const start = elapsed / total * STORY_SECONDS;
    elapsed += weights[i];
    const end = elapsed / total * STORY_SECONDS;
    const pause = lines[i + 1]?.worker === line.worker ? 0.46 : line.line.endsWith('?') ? 0.73 : 1.14;
    // Use the same response on re-entry and on both players’ screens.
    let seed = story + 1;
    for (const ch of line.line) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const ask = line.line.endsWith('?');
    const tell = line.gesture ?? (ask && seed % 3 === 0 ? 'shrug' : speech[seed % speech.length]);
    const hear = line.gesture === 'laugh' ? 'laugh' : ask && seed % 2 ? 'lean' : reply[(seed >>> 4) % reply.length];
    return { ...line, start, end, duration: end - start - pause, seed, tell, hear };
  });
  // Each sip, including the reach and release, fits inside a longer line of the other guest.
  const drinks = (id: Worker) => [0, 1].map(half => {
    const candidates = turns.filter(t => t.worker !== id && t.end - t.start > 5.2
      && Math.floor(t.start / (STORY_SECONDS / 2)) === half);
    if (!candidates.length) throw new Error(title + ' needs a longer listening turn for ' + id);
    const turn = candidates[(story * 3 + half * 5 + 1) % candidates.length];
    return turn.start + 0.2;
  });
  return { title, turns, marketGardener: drinks('marketGardener'), stockman: drinks('stockman') };
});

export function quiet() {
  return { line: '', age: 0, remaining: 0, say: 0, listen: 0, reach: 0, lift: 0, tip: 0, fill: 1,
    wide: 0, point: 0, shy: 0, laugh: 0, lean: 0, nod: 0, shrug: 0, side: 1, stress: 0 };
}

export function converse(v: ReturnType<typeof quiet>, id: Worker, seconds: number, count: number, first: number) {
  const index = Math.floor(seconds / STORY_SECONDS), time = seconds % STORY_SECONDS;
  const story = conversations[(first + index) % conversations.length];
  const turn = story.turns.find(t => time < t.end)!;
  const { seed, duration, start } = turn;
  const speaking = turn.worker === id, age = time - start;
  v.age = age;
  const envelope = (a: number, b: number, c: number, d: number) => ease((age - a) / (b - a)) - ease((age - c) / (d - c));
  if (speaking && age < duration) {
    v.line = turn.line;
    v.remaining = duration - age;
    v.say = envelope(0, 0.24, duration * 0.74, duration);
  } else if (!speaking) v.listen = envelope(0.24, 1, duration * 0.78, duration + 0.34);

  const sips = story[id];
  let taken = index * sips.length;
  for (const at of sips) {
    const sip = time - at;
    taken += ease((sip - 2.08) / 0.81);
    if (sip < 0 || sip >= 4.84) continue;
    v.reach = ease(sip / 0.58) - ease((sip - 4.14) / 0.7);
    v.lift = ease((sip - 0.59) / 1.14) - ease((sip - 2.93) / 1.19);
    v.tip = ease((sip - 1.73) / 0.86) - ease((sip - 2.93) / 0.71);
  }
  v.fill = 1 - taken / (count * sips.length);

  const gesture = speaking ? turn.tell : turn.hear;
  const strength = speaking ? (turn.gesture ? 1 : 0.48 + (seed % 6) * 0.07) : 0.4 + (seed % 5) * 0.1;
  const peak = duration * (speaking ? 0.2 + ((seed >>> 8) % 23) / 100 : 0.58 + ((seed >>> 16) % 19) / 100);
  const hold = gesture === 'nod' ? 0.09 : Math.min(0.84, duration * 0.17);
  const ramp = gesture === 'nod' ? 0.33 : Math.min(0.82, duration * 0.24);
  v.side = (seed & 128) ? -1 : 1;
  v[gesture] = strength * (1 - v.reach) * envelope(Math.max(0, peak - ramp), peak, peak + hold, Math.min(turn.end - start, peak + hold + ramp));
  // A second, smaller emphasis near the end of a long phrase. Let short answers stand alone.
  if (duration > 4.2 && speaking) {
    v.stress = envelope(duration - 1.55, duration - 1.12, duration - 0.97, duration - 0.45);
  }
}
