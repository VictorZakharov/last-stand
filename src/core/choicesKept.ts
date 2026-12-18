// Where the game keeps a player's small choices for the next visit (`materials.ts`'s gear glow): the page's cookies,
// which the page sets as it boots (`core/pageCanvas.ts`, main.ts's first import), else nowhere, as a worker that
// builds the heroes has no page to keep them on. So the modules a worker loads name nothing of the page:
// `npm run check:worker-imports`.

/** Reads a kept choice (null where none was kept) and keeps one. */
export interface ChoiceKeeper {
  read(name: string): string | null;
  write(name: string, value: string): void;
}

/** Off the page: nothing kept, nothing read. */
const nowhere: ChoiceKeeper = { read: () => null, write: () => undefined };

let keeper: ChoiceKeeper = nowhere;

/** Choices kept by `keep` from now on: the page's cookies, set once as it boots, before anything reads one. */
export function keepChoicesWith(keep: ChoiceKeeper): void {
  keeper = keep;
}

/** A kept choice, null where none was kept (or where there's no page). */
export const keptChoice = (name: string): string | null => keeper.read(name);

/** A choice kept for the next visit (nowhere off the page). */
export const keepChoice = (name: string, value: string): void => keeper.write(name, value);
