// How the village's folk look as they say something. A new line says it in its own words: a mood's name in braces where
// it begins, as many as the line turns through ("{worried}The wind tore ten pages… {warm}Bring them back."). The marks
// are never shown (`wordsOf`), his face follows his voice through them, or the time a line takes to read where it isn't
// voiced, and a line with none is said with a plain face. Nobody smiles unless a line, or what he's at, asks it.
// A new mood is one entry of `MOODS`; how each looks: `npm run talk -- --faces`.

/** How far each part of a face goes, 0 (not at all) to 1.5: both corners of his mouth up, one alone (`smirk`), his teeth
 *  shown (`grin`), his cheeks up, his brows up or down, his mouth's corners down (`frown`), his lips pressed or pushed
 *  out, his lips parted (to 1), and his lids (over 0 lower, under it wider open). */
export interface Look {
  smile?: number; smirk?: number; grin?: number; cheeks?: number; browsUp?: number; browsDown?: number; frown?: number;
  press?: number; pucker?: number; open?: number; lids?: number;
}

// sorted
export const MOODS = {
  afraid: { browsUp: 1.3, frown: 0.9, open: 0.18, lids: -0.55 },
  amused: { smile: 0.75, smirk: 0.35, grin: 0.25, cheeks: 0.6, browsUp: 0.2, lids: 0.1 },
  calm: {},
  cross: { browsDown: 1.3, frown: 0.7, press: 0.6, lids: 0.08 },
  curious: { browsUp: 1.05, smirk: 0.3, lids: -0.25 },
  glad: { smile: 1.1, grin: 0.6, cheeks: 0.8, browsUp: 0.45 },
  grave: { browsDown: 0.85, frown: 0.9, press: 0.45, lids: 0.12 },
  proud: { smile: 0.75, press: 0.5, browsUp: 0.65, cheeks: 0.35, lids: 0.18 },
  surprised: { browsUp: 1.4, open: 0.3, lids: -0.55 },
  thoughtful: { browsDown: 0.7, press: 0.55, pucker: 0.5, lids: 0.18 },
  warm: { smile: 0.9, cheeks: 0.55, browsUp: 0.25 },
  wistful: { browsUp: 0.75, frown: 0.95, press: 0.3, lids: 0.26 },
  worried: { browsUp: 1.1, frown: 1.2, press: 0.55, lids: -0.15 },
  wry: { smirk: 0.95, cheeks: 0.2, browsUp: 0.3, press: 0.2, lids: 0.1 },
} satisfies Record<string, Look>;
export type Mood = keyof typeof MOODS;

/** From how far into a line he looks so (0 to 1, by its letters), and before which of its words. */
export interface Feeling { mood: Mood; from: number; word: number }

const MARK = /\{(\w+)\}\s*/g;

/** `line` as it's shown, its marks taken out. */
export const wordsOf = (line: string): string => line.replace(MARK, '');

/** How many words `text` is, its marks left out. */
export const wordCount = (text: string): number => wordsOf(text).match(/[\p{L}\d][\p{L}\d'’]*/gu)?.length ?? 0;

/** The moods `line` turns through (a mark that names none is passed over; `npm run talk:test` fails on it). */
export function feelingsOf(line: string): Feeling[] {
  const long = Math.max(1, wordsOf(line).length), feelings: Feeling[] = [];
  let marks = 0;
  for (const { 0: mark, 1: name, index } of line.matchAll(MARK)) {
    if (Object.hasOwn(MOODS, name)) {
      feelings.push({ mood: name as Mood, from: (index - marks) / long, word: wordCount(line.slice(0, index)) });
    }
    marks += mark.length;
  }
  return feelings;
}

/** His mood `share` of the way through a line of `feelings` (or so many seconds in, where that's what they're from). */
export function moodAt(feelings: readonly Feeling[], share: number): Mood {
  let mood: Mood = 'calm';
  for (const feeling of feelings) if (share >= feeling.from) mood = feeling.mood;
  return mood;
}
