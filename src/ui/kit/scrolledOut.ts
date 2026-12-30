// What a scrolling panel holds out of its view (#973): the panels inside it that lie wholly past its box, more than
// a quarter of its height (or width) away, whose texts and pictures give their slots of the labels' atlas back till they're
// scrolled near again. A long scrolled page held every text's slot, seen or not: the guide's hero's page filled the
// atlas (the engine's fault banner, "the label atlas is full") and the words past it were never painted. A screen kept
// painted while it's closed is held to it too, and a list swept across: What's new held every line it has, closed or
// open, 230 of them and one more with every change, 45% of the atlas, and a dialog's words over it went blank.
import type { Panel } from './panel';
import { holdLayout, uiRect } from '../../engine/ui';

/** how far past a view a panel keeps its slots, a share of the view's height each way: a wheel's turn or a finger's
 *  flick comes into it painted (a full view each way held three views of the guide's hero's page, and its atlas was
 *  full still) */
const NEAR = 0.25;
/** and of its width: a list swept across goes a whole view at a turn of its pager (What's new's columns) */
const NEAR_ACROSS = 1;
/** a lab canary's: only the lists seen that scroll down are looked into, as they were; and what's out of view keeps
 *  the line breaks it had, whatever width it's given */
export const SCROLLED_OUT = { seenAlone: false, unwrapped: false };

/** A box on the screen (css px). */
interface Box { x: number; y: number; w: number; h: number }

/** Whether `inner` lies wholly outside `view` widened by `NEAR` and `NEAR_ACROSS` of its size each way. */
function farOutside(inner: Box, view: Box): boolean {
  const left = view.x - view.w * NEAR_ACROSS;
  const top = view.y - view.h * NEAR;
  const right = view.x + view.w * (1 + NEAR_ACROSS);
  const bottom = view.y + view.h * (1 + NEAR);
  return inner.x + inner.w < left || inner.x > right || inner.y + inner.h < top || inner.y > bottom;
}

/** Whether `inner` lies wholly inside `view`. */
function within(inner: Box, view: Box): boolean {
  return inner.x >= view.x && inner.y >= view.y && inner.x + inner.w <= view.x + view.w
    && inner.y + inner.h <= view.y + view.h;
}

/** The panels in `round` far outside `view` added to `out`: one wholly inside is left whole, one across its edge
 *  looked into. */
function gather(round: Panel, view: Box, out: Set<Panel>): void {
  for (const child of round.childSet) {
    const box = uiRect(child.id);
    if (!box) continue;
    if (farOutside(box, view)) out.add(child);
    else if (!within(box, view)) gather(child, view, out);
  }
}

/** Each clip contributes independently, including nested clips. Translation does not
 *  change how a nested list's children stand relative to that list. */
const byClip = new WeakMap<Panel, Set<Panel>>();

function outside(panel: Panel): Set<Panel> {
  const out = new Set<Panel>();
  if (SCROLLED_OUT.seenAlone && panel.styled.overflow !== 'scroll') return out;
  if (!(SCROLLED_OUT.seenAlone ? panel.seen : panel.keepsPainted)) return out;
  const view = uiRect(panel.id);
  if (view && view.h > 0) gather(panel, view, out);
  return out;
}

/** A new layout can resize every view. A glide only moves children of the named
 *  scrollers. Compare membership before waking any text or releasing a slot. */
export function scrolledOut(panels: Set<Panel>, moved?: Float32Array): Set<Panel> | null {
  return holdLayout(() => {
    let changed = !moved;
    const dirty = moved ? new Set<Panel>() : panels;
    if (moved) {
      for (const panel of panels) {
        for (let i = 0; i < moved.length; i += 2) {
          if (panel.id !== moved[i]) continue;
          // A partially clipped nested scroller can also cross its parent's clip.
          for (let p: Panel | null = panel; p; p = p.parent) if (panels.has(p)) dirty.add(p);
        }
      }
    }
    for (const panel of dirty) {
      const next = outside(panel), old = byClip.get(panel);
      if (moved && old && old.size === next.size && [...next].every(child => old.has(child))) continue;
      byClip.set(panel, next);
      changed = true;
    }
    if (!changed) return null;
    const out = new Set<Panel>();
    for (const panel of panels) {
      const far = byClip.get(panel);
      if (far) for (const child of far) out.add(child);
    }
    return out;
  });
}
