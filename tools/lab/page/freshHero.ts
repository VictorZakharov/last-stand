// Whether a set-up of the lab builds the hero anew (`Lab.setup`), tested without a browser (test/freshHero.test.mjs).

/**
 * Whether the hero is built anew: `always` (a check's set-ups), or unless `asked` is `false`. A field handed on
 * undefined is one unsaid: spread over the default it took its place, and the hero of every battleground a command
 * stood him in was the one its measure before had left, most of him undrawn in `lab photo`'s.
 */
export function buildsAfresh(asked: boolean | undefined, always: boolean): boolean {
  return always || (asked ?? true);
}
