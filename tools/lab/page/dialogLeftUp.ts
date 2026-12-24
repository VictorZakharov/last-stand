// A `lab ui` state that closes with one of the village's dialogs still up (Play together, how to play, a talk, a trade,
// Odo's counter: `src/ui/dialogs.ts`): named as its own problem, and the dialog put away. Left up, it lay over every
// state after it and each of them failed in its place: `skillTipsTouch` tapped the campfire and left Play together
// open, and `sheetTouch` was the one that said "the tap opened no sheet" (#1632).

/** The dialogs as the game keeps them: whether any is up, and all of them put away. */
export interface Dialogs {
  open(): boolean;
  close(): void;
}

/** The problem of `state` having closed with a dialog up, the dialog put away (none where it left nothing up). */
export function dialogLeftUp(state: string, dialogs: Dialogs): string[] {
  if (!dialogs.open()) return [];
  dialogs.close();
  return [`${state}: closed with a dialog still up, over the states after it`];
}
