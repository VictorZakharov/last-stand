// Where a line of words may end, as the page's CSS has it (at a space), but never between a number and its unit: a
// skill's card said "every 0.12" with a lone "s" on the line under it (from play: "we have unnecessary line breaks").
// Kept free of the page and the canvas, for its unit test (`tools/lab/test/breaks.test.mjs`).

/** the units a number keeps beside it */
const UNIT = '(?:s|ms|min|m|m/s|km|kg)';
/** the empty place after a space, but after a number's before its unit */
const AFTER_SPACE = `(?<= )(?<!\\d )|(?<=\\d )(?!${UNIT}(?![\\w/]))`;
const AT_SPACES = new RegExp(AFTER_SPACE);
/** the same, and after a long word's dots and signs (CSS's `overflow-wrap: anywhere`: an email address) */
const ANYWHERE = new RegExp(`${AFTER_SPACE}|(?<=[.@_-])`);

/** `text` cut where a line may end, each piece with the space after it. */
export const piecesOf = (text: string, anywhere = false): string[] => text.split(anywhere ? ANYWHERE : AT_SPACES);

/** `text`'s words with no space at their ends, a number and its unit one word. */
export const wordsIn = (text: string): string[] =>
  piecesOf(text).map((piece) => piece.replace(/^ +| +$/g, '')).filter((word) => word !== '');
