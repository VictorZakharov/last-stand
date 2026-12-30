// What the lobby's panels need while none is open (`#menu.stowed`: faded out, the village walked), without a
// restyle of the page as the bag opens and shuts. The page's panels are out of sight whether stowed or not (the
// engine draws them: `.kit-mirror`), kept for their handlers, the keyboard's focus and a screen reader, and the bag's
// opening frame spent 1.8 to 1.9 ms on the page's styles before it drew anything (the lent 4080; from the owner:
// "our goal is not more than 1ms to show this"; `npm run lab -- bagopen`), on three things this replaces:
// - `inert` on the stowed panels, which the browser keeps in every element's style: set or taken off, the 500
//   elements under them were styled again. A stowed panel's elements are kept out of the focus here instead (a
//   focus that lands in one is given back at once, so no Tab, Space or Enter reaches an unseen button) and out of a
//   screen reader's tree by `aria-hidden`, which no style reads;
// - `body.touch:has(#menu:not(.hidden):not(.stowed)) ...` (`styles/_touch.scss`: the touch HUD's corner buttons
//   hidden under the open panels), which had the browser ask the body's style again at every change of `#menu`'s
//   class, with the mouse too. That the buttons are under the panels is a class of the HUD's now
//   (`#hud.under-menu`), set here in touch mode alone, so with the mouse the bag's opening writes nothing for it. On
//   the HUD, not the body: a class written on the body has every sheet's tree follow whole (`kit/sheetDirty.ts`),
//   and the three buttons are the HUD's own;
// - `#menu.stowed .panel *`'s `pointer-events: none` (`styles/_lobby.scss`), dead under the mirror's own.

import { cachedId, idHas } from './domCache';

/** the panels that take nothing while stowed: all but the rail (a short screen's, gone from sight by its own rule)
 *  and the village's card, which shows while they're stowed */
const UNSEEN = '.panel:not(#lobby-rail):not(#vcard)';

/** Whether the lobby's panels show: its menu neither hidden nor stowed. */
function shows(menu: Element): boolean {
  return !idHas('menu', 'hidden') && !idHas('menu', 'stowed');
}

/** The HUD's `under-menu` set from `menu`, the large map and the input in hand as they are now, written only as it changes. (The map
 *  has a Close of its own too, and the buttons under it stood out half behind that and the sheet's edge.) */
function markUnder(menu: Element): void {
  const hud = cachedId('hud');
  const under = (shows(menu) || cachedId('vmap')!.classList.contains('open')) && document.body.classList.contains('touch');
  if (hud && hud.classList.contains('under-menu') !== under) hud.classList.toggle('under-menu', under);
}

/** The stowed panel `target` is in, if `menu` is stowed and it's in one. */
function unseenRound(menu: Element, target: EventTarget | null): Element | null {
  if (!idHas('menu', 'stowed') || !(target instanceof Element)) return null;
  const panel = target.closest(UNSEEN);
  return panel && menu.contains(panel) ? panel : null;
}

/** The focus given back if it's in a stowed panel of `menu`. */
function focusOut(menu: Element): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && unseenRound(menu, focused)) focused.blur();
}

/** `menu` watched from now on: the HUD's class follows its own (whatever hides, shows or stows it) and touch
 *  mode's (`body.touch`), and a focus that lands in a stowed panel is given back. */
export function watchLobbyStowed(menu: HTMLElement): void {
  const watch = new MutationObserver(() => markUnder(menu));
  watch.observe(menu, { attributes: true, attributeFilter: ['class'] });
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  watch.observe(cachedId('vmap')!, { attributes: true, attributeFilter: ['class'] });
  menu.addEventListener('focusin', (event) => {
    if (unseenRound(menu, event.target)) (event.target as HTMLElement).blur();
  });
  markUnder(menu);
}

/** `menu`'s panels stowed or brought out, as `openPanels` has just set its class: the HUD's class at once (the
 *  observer's turn comes after the frame's styles are asked for), the panels hidden from a screen reader or shown
 *  to it, the focus given back if it was in one. */
export function lobbyStowed(menu: HTMLElement, stowed: boolean): void {
  markUnder(menu);
  for (const panel of menu.querySelectorAll(UNSEEN)) {
    if ((panel.getAttribute('aria-hidden') === 'true') === stowed) continue;
    if (stowed) panel.setAttribute('aria-hidden', 'true');
    else panel.removeAttribute('aria-hidden');
  }
  if (stowed) focusOut(menu);
}
