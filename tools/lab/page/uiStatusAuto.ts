// tools/lab ui `statusAuto` and `statusAutoTouch`: autopickup's mark (src/ui/autoPickupMark.ts) in a run with
// `status`'s effects on the hero (`uiStatus.ts`). Autopickup is turned on after the effects have come, so the mark is
// the row's newest element, and it must still stand first of them as seen (leftmost of the row's first line), an icon
// of their size, its tooltip (a hover, a tap) naming the lobby's floor. Canary: the mark put last.
import { setAutoPickup } from '../../../src/game/floorAuto';
import { tooltipBox } from '../../../src/ui/tooltip';
import { closeStatus, openStatus } from './uiStatus';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';

/** Fault that changes the order of status indicators. */
export const ORDER_CANARY: Planted = { name: 'not first of the row', what: 'the mark put after the effects' };

/** frames for the mark to come and be drawn, and for a tooltip to open */
const SETTLE = 3;

/** Prepare the autopickup indicator for mouse or touch inspection. */
export async function openStatusAuto(lab: Lab, touch: boolean): Promise<void> {
  await openStatus(lab, touch);
  setAutoPickup(true, false);
  await lab.step(SETTLE);
}

/** Restore the page after the autopickup indicator check. */
export async function closeStatusAuto(lab: Lab): Promise<void> {
  setAutoPickup(false, false);
  await closeStatus(lab);
}

/** Check the position and visibility of the autopickup mark. */
export async function statusAutoShown(canary: boolean, touch: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const mark = document.querySelector<HTMLElement>('#buffs .auto-pickup');
  const effects = [...document.querySelectorAll<HTMLElement>('#buffs > .status:not(.auto-pickup)')];
  if (!mark || !effects.length) {
    return { lines, problems: [`in a run: ${mark ? 'no effects in the row' : 'no autopickup mark in the row'}`] };
  }
  if (canary) mark.style.order = '1';
  await lab.step(SETTLE);
  const box = mark.getBoundingClientRect();
  const boxes = effects.map((effect) => effect.getBoundingClientRect());
  // (the row's first line is its lowest on a desktop, where lines stack up, and its highest on touch)
  const line = boxes.concat(box).reduce((best, b) => (touch ? Math.min(best, b.top) : Math.max(best, b.top)), box.top);
  const first = Math.abs(box.top - line) < 1
    && boxes.every((b) => Math.abs(b.top - line) >= 1 || box.right <= b.left);
  if (first) lines.push(`  the mark stands first of ${effects.length} effects, left of them`);
  else problems.push(`the mark is ${ORDER_CANARY.name}`);
  const alike = boxes.every((b) => Math.abs(b.width - box.width) < 0.5 && Math.abs(b.height - box.height) < 0.5);
  if (alike) lines.push(`  the mark is an effect's size, ${box.width.toFixed(0)} px`);
  else problems.push(`the mark is ${box.width.toFixed(1)} px beside effects of ${boxes[0].width.toFixed(1)}`);
  if (document.getElementById('buffs')!.classList.contains('alone')) problems.push('the row stands alone in a run');
  const at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, bubbles: true };
  if (touch) {
    mark.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: 'touch' }));
    mark.click();
  } else {
    // (by way of a point beside it, as a browser moves a mouse: one move alone hovered nothing)
    await lab.mouseTo({ x: at.clientX + 1, y: at.clientY });
    await lab.step(1);
    await lab.mouseTo({ x: at.clientX, y: at.clientY });
  }
  await lab.step(SETTLE);
  const words = tooltipBox() ? document.getElementById('tooltip')?.textContent ?? '' : '';
  if (words.includes('in the lobby') && words.includes(touch ? 'Settings' : 'Press Z there')) {
    lines.push('  its tooltip names the lobby\'s floor and how to turn it off');
  } else problems.push(`in a run the mark's tooltip said "${words}"`);
  if (!touch) await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 3 });
  return { lines, problems };
}
