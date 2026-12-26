// What Brother Hollis says as he hands over the key, and when each line begins and ends in the recording, which plays from
// the scene's start. His face is the recording's own sounds and the moods marked in the lines (audio/lips.ts).
import { scenePart } from '../audio/lips';

interface Line { at: number; until: number; text: string }

export const HOLLIS_LINES: Line[] = [
  { at: 0.58, until: 1.66, text: '{warm}Here you are.' },
  { at: 1.88, until: 4.87, text: '{surprised}Oh, you thought {amused}this was the key?' },
  { at: 5.25, until: 7.98, text: '{amused}That one just opens the fireplace.' },
  { at: 10.85, until: 13.43, text: '{grave}This is the Sunken Key.' },
  { at: 15.06, until: 17.63, text: '{grave}When you turn it… {worried}stand back.' },
];

export const KEY_PART = scenePart('hollis', 'key', [0.7, 0.3], HOLLIS_LINES.map(({ text }) => text).join(' '));
