// A recording said on the stage (`--say`): which line of his talk it is, for the moods marked in it, and his mouth and
// his mood at each moment of it, as the game has them (`src/audio/lips.ts`, `src/audio/speech.ts`).
import { recording as bertramRecording, type BertramLine } from '../../src/audio/bertram/poses';
import { recording as hollisRecording, type HollisLine } from '../../src/audio/hollis';
import type { SpeechPose } from '../../src/audio/hollis/poses';
import { castleRecording } from '../../src/audio/castle';
import { lineName } from '../../src/audio/castle/line';
import { feltIn, type Voice } from '../../src/audio/lips';
import { recording as odoRecording, type OdoLine } from '../../src/audio/odo/poses';
import type { Recording } from '../../src/audio/speech';
import { feelingsOf, moodAt, wordsOf, type Mood } from '../../src/data/moods';
import { said, SPEAKERS, type TalkContext } from '../../src/data/talk';
import { loadPeople } from '../../src/engine/people';

const RECORDINGS: Record<Voice, (line: string) => Recording> = {
  bertram: (line) => bertramRecording(line as BertramLine),
  castle: (line) => castleRecording(line)!,
  hollis: (line) => hollisRecording(line as HollisLine),
  odo: (line) => odoRecording(line as OdoLine),
};
/** how much of a line's words a recording must share to be that line */
const SAME = 0.6;

/** A recording as he says it: his mouth and his mood so many seconds in, and the line of his talk it is, if any. */
export interface Saying { url: string; pose(seconds: number): SpeechPose;
  mood(seconds: number): Mood; text: string | null }

const wordSet = (text: string): Set<string> => new Set(text.toLowerCase().replace(/’/g, "'").match(/[a-z']+/g));

/** A mouth held on `sound` as if leant on it, by its name (ARPAbet, in small letters: "aa", "uw"). */
export async function holding(sound: string): Promise<SpeechPose> {
  const { SpokenLine } = await loadPeople();
  const mouth = new SpokenLine(`x30 ${sound}'40 x30`).at(0.5);
  return { open: mouth[0], round: mouth[1], smile: 0, brow: 0, mouth };
}

/** The line of `speaker`'s talk the recording `id` is, or whose words are `spoken`, as `hero` hears it. */
function lineOf(speaker: string, id: string, spoken: ReadonlySet<string>, hero: TalkContext): string | null {
  const take = Object.values(SPEAKERS[speaker].nodes).flatMap((node) => node.takes ?? []).find(([clip]) => clip === id);
  if (take) return take[1];
  let best = { share: SAME, text: null as string | null };
  for (const node of Object.values(SPEAKERS[speaker].nodes)) {
    for (const line of [...node.says, ...node.again ?? []]) {
      const text = said(line, hero);
      if (lineName(speaker, text) === id) return text;
    }
    const text = node.says.map((line) => said(line, hero)).join(' ');
    const words = wordSet(wordsOf(text));
    const shared = [...words].filter((word) => spoken.has(word)).length;
    const share = shared / Math.max(words.size, spoken.size);
    if (share > best.share) best = { share, text };
  }
  return best.text;
}

/** `voice`'s recording `line`, whose script is `spoken`, said by `speaker` to `hero`. */
export async function sayingOf(voice: Voice, line: string, spoken: string,
  speaker: string, hero: TalkContext): Promise<Saying> {
  await loadPeople();
  const recording = RECORDINGS[voice](line);
  const text = lineOf(speaker, line, wordSet(spoken), hero);
  const felt = text === null ? null : feltIn(feelingsOf(text), text, recording.said);
  return {
    url: recording.url, text, pose: recording.said.pose,
    mood: (seconds) => (felt ? moodAt(felt, seconds) : recording.mood ?? 'calm'),
  };
}
