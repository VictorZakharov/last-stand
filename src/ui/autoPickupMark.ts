// Autopickup's mark in the status row (`#buffs`, ui/statusRow.ts), from Victor's review of #1135: "autopickup state
// needs to be shown somewhere, that its active, with tooltip on mouse hover". While it's on in the lobby
// (game/floorAuto.ts, Z or Settings) the row holds a pouch with an arrow going into it, the plate's pick up all drawn as
// the row's glyphs are (a stroked path), its tooltip by the mouse's hover and a tap on touch (`bindTooltip`); off, or
// in a run (where the floor is gone), nothing. The row's panels draw it as they draw an effect (`statusRowPanels.ts`:
// any `.status` in the row); the row is empty in the lobby otherwise, and its place is fixed, so nothing moves as it
// comes and goes. Written only as it changes.
import { G } from '../state';
import { autoPickup, AUTO_KEY } from '../game/floorAuto';
import { bindTooltip, hideTooltip, type TooltipContent } from './tooltip';
import { onFrame } from './kit/panel';
import { input } from '../core/input';

/** its colour, the "Autopickup on" words' over the hero */
const COLOR = '#9fe07a';
/** a pouch tied at its neck, its mouth flared, an arrow going down into it (24 by 24, stroked) */
const POUCH = 'M12 1.5v7M9 6l3 3 3-3M8 11h8M8 11 6.5 9.5M16 11l1.5-1.5'
  + 'M8.5 11.5c-3.5 2-5 5-4.5 8 .4 1.9 2.5 3 8 3s7.6-1.1 8-3c.5-3-1-6-4.5-8';

/** the lab's: the mark never shown, whatever autopickup is */
export const AUTO_MARK_PLANTS = { hidden: false };

let mark: HTMLElement | null = null;
/** its tooltip opened since it last came: put away with it */
let tipOpened = false;

/** What the mark's tooltip says, the way to turn it off as the input in hand has it. */
function tip(): TooltipContent {
  tipOpened = true;
  const off = input.touchMode ? 'Turn it off in the pause menu\'s Settings.' : `Press ${AUTO_KEY.toUpperCase()} to turn off.`;
  const html = `<div class="tt-card" style="--c:${COLOR}"><div class="tt-name" style="color:${COLOR}">Autopickup on</div>`
    + `<div class="tt-desc">Walking over items picks them up. ${off}</div></div>`;
  return { html, color: COLOR };
}

/** The mark's element, made once. */
function made(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'buff status auto-pickup';
  el.style.setProperty('--c', COLOR);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'Autopickup on');
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${POUCH}"/></svg><b class="bc"></b><span class="bt"></span>`;
  bindTooltip(el, tip);
  return el;
}

/** Whether the mark shows now: autopickup on, in the lobby. */
export const autoMarkWanted = (): boolean => autoPickup() && G.mode === 'menu' && !AUTO_MARK_PLANTS.hidden;

/** The mark put in the row or taken out as autopickup and the mode have it (each frame, before the row is drawn). */
function sync(): void {
  const row = document.getElementById('buffs');
  if (!row) return;
  const want = autoMarkWanted();
  if (want === !!mark?.isConnected) return;
  if (want) row.appendChild(mark ??= made());
  else {
    mark!.remove();
    if (tipOpened) hideTooltip();
    tipOpened = false;
  }
}

/** Autopickup's mark kept in the status row from now on (`initHud`). */
export function markAutoPickup(): void {
  onFrame(sync);
}
