// Two panes sharing their room by a handle dragged between them (#973): the engine runs the split whole (Bulwark's
// `ui/split.rs`, its `lab scrollers`): the drag by the mouse or a finger, each pane held at its first row exactly,
// the resize cursor over the handle (`press.ts`). This names the three page elements, moves the share by the arrow
// keys while the handle is focused, lights the handle through a drag, and keeps the share in a cookie as it ends.
import { readCookie, writeCookie } from '../../core/cookies';
import { uiHeldHandle, uiSplit, uiSplitBy, uiSplitShare, uiUnsplit } from '../../engine/ui';
import { holdTooltips } from '../tooltip';
import { onAfterAtlas } from './panel';
import { drawnFor } from './press';

/** a share's step by an arrow key */
const KEY_STEP = 0.05;

/** each pane's least: its first row (NaN, the engine's measure); `lab ui --states storesSplit --canary` lets it go */
export const SPLITS = { rowKept: true };

/** A split made: the first pane's share of the room (0 to 1), and the share set as a drag ending there would. */
export interface Split {
  share(): number;
  set(to: number): void;
}

/** `first` and `second` sharing their room by `handle`, the share kept in the cookie `cookie` and told to `onShare`
 *  as it's kept. `leastNow`: what each pane keeps just now (px on the screen), or null for the engine's measure. */
export function splitPanes(handle: HTMLElement, first: HTMLElement, second: HTMLElement, cookie: string,
  onShare?: (share: number) => void, leastNow: () => [number, number] | null = () => null): Split {
  let made: number | null = null;
  let dragging = false;
  // (the cookie read once and kept: asked for every frame the panes are drawn, each read of `document.cookie` was
  // the browser's own round trip, a quarter of a millisecond of every such frame: `npm run lab -- bagopen`)
  let kept: number | null = null;
  const keptShare = (): number => {
    if (kept !== null) return kept;
    const value = Number(readCookie(cookie));
    kept = Number.isFinite(value) && value > 0 && value < 1 ? value : 0.5;
    return kept;
  };
  const share = (): number => (made === null ? null : uiSplitShare(made)) ?? keptShare();
  const keep = (): void => {
    kept = share();
    writeCookie(cookie, kept.toFixed(3));
    onShare?.(kept);
  };
  onAfterAtlas(() => {
    const [drawn, one, two] = [drawnFor(handle), drawnFor(first), drawnFor(second)];
    // (a handle out of sight splits nothing: the engine still took a press on the stash's hidden title where it last
    // stood, and the curio spot's Place, drawn over it with the menu stowed, did nothing: `lab decor --turn`)
    const grip = drawn?.seen ? drawn : null;
    if (made !== null && made !== grip?.id) uiUnsplit(made);
    made = grip && one && two ? grip.id : null;
    if (!grip || !one || !two) return;
    const least = SPLITS.rowKept ? NaN : 0;
    uiSplit(grip.id, one.id, two.id, leastNow() ?? [least, least], keptShare());
    const now = uiHeldHandle() === grip.id;
    if (now === dragging) return;
    dragging = now;
    handle.classList.toggle('dragging', now);
    holdTooltips(now);
    if (!now) keep();
  });
  handle.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowUp' ? -KEY_STEP : e.key === 'ArrowDown' ? KEY_STEP : 0;
    if (!step || made === null) return;
    uiSplitBy(made, step);
    keep();
    e.preventDefault();
  });
  return {
    share,
    set: (to) => {
      if (made === null) return;
      uiSplitBy(made, to - share());
      keep();
    },
  };
}
