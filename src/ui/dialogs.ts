// The village's dialogs (Play together, how to play, a talk, a trade, Odo's counter): each registers itself here from
// its own module, so main.ts asks whether one is up, hands it the keys and puts them all away on Escape without naming
// any. Each new dialog was another name in four places of main.ts, and every PR adding one conflicted there. A module
// that imports nothing: the dialogs' modules register as they load, whatever loaded first.

/** A dialog as main.ts sees it. */
export interface Dialog {
  /** whether it's up */
  open(): boolean;
  /** A live table takes Escape as Pause. The seat and deal stay open behind the menu. */
  table?: { id: string; playing(): boolean; handlesEscape?(): boolean; suspend?(): void };
  /** a window that isn't a table but stays up under the pause menu, its own element's id: hidden while the menu is up,
   *  as a table is, or it was drawn over the menu (the library's study, #1400) */
  covered?: string;
  /** put away on Escape with the others (none: it takes its own Escape first, as a trade does) */
  close?(): void;
  /** its own keys while it's up (a talk's replies by number) */
  keys?(): void;
}

const DIALOGS: Dialog[] = [];

/** `d` registered, by its own module as it loads. */
export function dialog(d: Dialog): void { DIALOGS.push(d); }

/** Whether any dialog is up. */
export const dialogOpen = (): boolean => DIALOGS.some((d) => d.open());

/** A panel over a live game can take Escape without interrupting the game’s music mix. */
export const playingAtTable = (forWhat: 'music' | 'escape'): boolean => DIALOGS.some(d =>
  d.table && d.open() && d.table.playing() && (forWhat === 'music' || !d.table.handlesEscape?.()));

/** Hide the table controls without closing the dialog or interrupting network updates. */
export function coverTables(covered: boolean): void {
  for (const d of DIALOGS) {
    const id = d.table?.id ?? d.covered;
    if (!id) continue;
    const root = document.getElementById(id)!;
    if (covered && d.open()) d.table?.suspend?.();
    root.inert = covered;
    root.classList.toggle('table-covered', covered);
  }
}

/** Every dialog's keys, each while it's up. */
export function dialogKeys(): void {
  for (const d of DIALOGS) if (d.open()) d.keys?.();
}

/** Every dialog put away that Escape puts away. */
export function closeDialogs(): void {
  for (const d of DIALOGS) d.close?.();
}
