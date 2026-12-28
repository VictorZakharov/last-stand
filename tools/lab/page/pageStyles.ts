// The page's styles and layout brought up to date, timed (`lab bagopen`), and a yardstick to hold such a time
// against: a time isn't the same twice on a shared PC, nor on two PCs, so a write's cost is held as a share of what
// a known restyle costs on the same page at the same moment. The yardstick is the stowed lobby's panels made
// `inert` and back, as `openPanels` made them before `ui/lobbyStowed.ts`: the browser keeps `inert` in every
// element's style, so it styles the 500 elements under them again, which is what the bag's opening must not do.

/** the panels `openPanels` made inert (`ui/lobbyStowed.ts`'s `UNSEEN`) */
export const STOWED_PANELS = '#menu .panel:not(#lobby-rail):not(#vcard)';
/** the yardstick's turns, the middle of them taken */
const TURNS = 15;

const realNow = (): number => window.__labClock.realNow();

/** The page's styles brought up to date, timed (ms): the first ask after a write pays for them. */
export function stylesTimed(): number {
  const began = realNow();
  document.body.checkVisibility();
  return realNow() - began;
}

/** The page's layout brought up to date, timed (ms). */
export function layoutTimed(): number {
  const began = realNow();
  void document.body.offsetWidth;
  return realNow() - began;
}

/** The lobby's panels that `openPanels` once made inert. */
function panels(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(STOWED_PANELS)];
}

/** The lobby's panels made inert or not, as `openPanels` did: the canary's plant, and the yardstick's write. */
export function setPanelsInert(inert: boolean): void {
  for (const panel of panels()) panel.inert = inert;
}

/** Recreate the old full restyle for the reference and its canary. With the mirrors
 *  offscreen Chrome can skip every descendant, leaving a zero-length reference.
 *  Keep the rule off the measured game turns and the kit's observed elements. */
export function styleAllBagItems(): () => void {
  const rule = document.createElement('style');
  rule.textContent = '#menu :is(.menu-right, .menu-center).kit-mirror { content-visibility: visible !important }';
  document.head.append(rule);
  return () => rule.remove();
}

/** What it costs here and now to style the lobby's panels' elements again (ms): the panels made inert and back in
 *  turns, the styles and layout timed after each, the middle taken. The panels are left as they were. */
export function restyleYardstick(): number {
  const saved = panels().map(panel => ({ panel, inert: panel.inert }));
  const restore = styleAllBagItems();
  const times: number[] = [];
  try {
    for (let turn = 0; turn < TURNS; turn++) {
      stylesTimed();
      layoutTimed();
      setPanelsInert(turn % 2 === 0);
      times.push(stylesTimed() + layoutTimed());
    }
  } finally {
    for (const { panel, inert } of saved) panel.inert = inert;
    restore();
    stylesTimed();
    layoutTimed();
  }
  times.sort((one, other) => one - other);
  const middle = times[times.length >> 1];
  if (!(middle > 0)) throw new Error('bagopen: full panel restyle could not be measured');
  return middle;
}
