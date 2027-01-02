// What the mouth of whoever says a recording does, from the sounds in it: each voice's `lips.json`, a track a recording
// (`npm run lips -- make` hears them: tools/lips), shaped by Bulwark's people module (`SpokenLine`). A new recording is
// a line in its voice's script, its take here or in `<voice>/poses.ts`, and `npm run lips -- make`.
import { feelingsOf, moodAt, wordCount, type Feeling, type Mood } from '../data/moods';
import { peopleNow } from '../engine/people';
import type { SpokenLine } from '../engine/pkg-people/people';
import { clamp } from '../util';
import bertram from './bertram/lips.json';
import castle from './castle/lips.json';
import { rest, type SpeechPose } from './hollis/poses';
import hollis from './hollis/lips.json';
import odo from './odo/lips.json';

const TRACKS = { bertram, castle, hollis, odo } as const;
export type Voice = keyof typeof TRACKS;
export type TrackOf<V extends Voice> = keyof typeof TRACKS[V] & string;

/** How a line is delivered: how far a word leant on lifts his brows (under 0 lowers them), how far it draws up the
 *  corners of a head whose moods aren't its own (the pictures on a card), and how he looks as he says it (none for a
 *  line of a talk, whose words say so: data/moods.ts). */
export type Take = [brow: number, smile: number, mood?: Mood];

/** A recording's mouth. */
export interface Said {
  /** his face so many seconds in: at rest before it and after, and till the module is here */
  pose(seconds: number): SpeechPose;
  /** when each of its words begins (s), null till the module is here */
  words(): Float32Array | null;
}

/** how much of the corners' width an "ee" is, on a head whose moods aren't its own */
const WIDE = 0.75;
const read = new Map<string, SpokenLine>();

/** What `voice` does with his face in recording `line`, delivered as `take` says. */
export function said<V extends Voice>(voice: V, line: TrackOf<V>, [brow, smile]: Take): Said {
  const track = (TRACKS[voice] as Record<string, string>)[line], name = `${voice}/${line}`;
  const spoken = (): SpokenLine | undefined => {
    if (!read.has(name)) {
      const people = peopleNow();
      if (people) read.set(name, new people.SpokenLine(track));
    }
    return read.get(name);
  };
  return {
    pose(seconds) {
      const mouth = seconds >= 0 && spoken()?.at(seconds);
      if (!mouth) return rest;
      const [open, round, wide, , , lean, sounding] = mouth;
      if (!sounding && !open && !lean) return rest;
      return { open, round, smile: clamp(WIDE * wide + smile * lean, -1, 1), brow: brow * lean, mouth, accent: brow };
    },
    words: () => spoken()?.words() ?? null,
  };
}

/** how long before its first word a mood is on his face (s): a face says it before the words do */
const AHEAD = 0.22;

/** `feelings`, marked in `text`, as they come in its recording: each `from` in seconds of it. Null while its words' times
 *  aren't known. A number read out is more words than it's written in, so a word is found by its share of them. */
export function feltIn(feelings: readonly Feeling[], text: string, recording: Said): Feeling[] | null {
  const starts = recording.words(), many = Math.max(1, wordCount(text));
  if (!starts?.length) return null;
  return feelings.map(({ mood, word }) => {
    const at = Math.min(starts.length - 1, Math.round((word * starts.length) / many));
    return { mood, word, from: word ? starts[at] - AHEAD : -Infinity };
  });
}

/** A scene's recording: his face at a moment of it, and how he looks, from the moods marked in `text`, all he says in
 *  it. */
export function scenePart<V extends Voice>(voice: V, line: TrackOf<V>, take: Take, text: string): {
  pose(seconds: number): SpeechPose; mood(seconds: number): Mood;
} {
  const recording = said(voice, line, take), feelings = feelingsOf(text);
  let felt: Feeling[] | null = null;
  return {
    pose: recording.pose,
    mood(seconds) {
      felt ??= feltIn(feelings, text, recording);
      return felt ? moodAt(felt, seconds) : 'calm';
    },
  };
}
