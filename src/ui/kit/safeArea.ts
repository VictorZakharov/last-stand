// The screen's safe-area insets (css px: a phone's camera cutout, CSS's `env(safe-area-inset-*)`), for a panel placed
// as the page's CSS placed it past them. Read off a probe of the page's own, out of sight, padded by them.
import { sizeMoving } from '../scale';

/** The four insets, css px. */
export interface SafeInsets { top: number; right: number; bottom: number; left: number }

let probe: HTMLElement | null = null;

/** The probe, made once: a box padded by each inset. */
function probeOf(): HTMLElement {
  if (probe) return probe;
  probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  const sides = ['top', 'right', 'bottom', 'left'];
  const padding = sides.map((side) => `env(safe-area-inset-${side}, 0px)`).join(' ');
  probe.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;`
    + `padding:${padding}`;
  document.body.appendChild(probe);
  return probe;
}

/** the insets as last read, and the window's size then */
let kept: SafeInsets | null = null;
let keptAt = '';

/** The screen's safe-area insets now (a style read: ask it while what needs it shows). While the window's size moves
 *  they're the last read: a drag changes no inset (a phone's turn does, and its size stands after it), and read in
 *  a frame of a drag, the page was styled for the new size in the middle of the frame, 1.7 ms of it in the installed
 *  Chrome (`npm run stalls -- --scenario drag`: asked by the talk's card's sheet, shut). */
export function safeInsets(): SafeInsets {
  // (an inset changes only with a phone's notch/turn; on desktop pointer-fine screens safe-area-inset is always 0,
  // and reading getComputedStyle after a window resize forces a 12+ ms full-DOM style recalc mid-frame)
  const at = `${innerWidth}x${innerHeight}`;
  if (kept && (sizeMoving() || at === keptAt || (typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches))) {
    return kept;
  }
  keptAt = at;
  const style = getComputedStyle(probeOf());
  kept = {
    top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0,
  };
  return kept;
}

// (read once as the page boots, so a drag's first frame never meets them unread: the talk's card asks first as the
// window changes, and its read styled the page for the new size in the middle of that frame, 38 ms of it in the
// installed Chrome on a loaded 4070 Ti, `npm run stalls -- --scenario drag --listed 80`)
setTimeout(() => {
  if (!kept) safeInsets();
}, 0);
