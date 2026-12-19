// Autopickup's mark (game/floorAuto.ts, Z or Settings), from Victor's reviews of #1135: "autopickup state needs to be
// shown somewhere, that its active, with tooltip on mouse hover", then "Lets show autopickup icon in the bottom left
// corner if there is no other blocking UI. If there is a skills bar, should it as a status effect, same style, same
// place. First icon, then other effects." It's a pouch with an arrow going into it, the plate's pick up all drawn as
// the status row's glyphs are, in that row (`#buffs`, ui/statusRow.ts), drawn by its panels as an effect is
// (`statusRowPanels.ts`: any `.status` in the row), its tooltip by the mouse's hover and a tap on touch. Where the
// skill bar shows (a run, the yard's practice, the bag's skill bar) it stands where the effects do, first of them
// (`order` in _hud.scss, whenever each came). Where it doesn't (the village otherwise) the row, holding the mark alone,
// goes to the window's bottom left corner (`#buffs.alone`), and is put away while the bag or a village card is up.
// Off, nothing. Written only as it changes.
import { G } from '../state';
import { autoPickup, AUTO_KEY } from '../game/floorAuto';
import { bindTooltip, hideTooltip, type TooltipContent } from './tooltip';
import { onFrame } from './kit/panel';
import { input } from '../core/input';
import { cachedId } from './domCache';
import { panelsOpen } from './menus';
import { villageCardOf } from './villageCard';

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
  // (a run has no floor, and Z is the lobby's alone: floorAuto.ts)
  const run = G.mode === 'run';
  const does = run ? 'Walking over items in the lobby picks them up.' : 'Walking over items picks them up.';
  const html = `<div class="tt-card" style="--c:${COLOR}"><div class="tt-name" style="color:${COLOR}">Autopickup on</div>`
    + `<div class="tt-desc">${does} ${run && !input.touchMode ? `Press ${AUTO_KEY.toUpperCase()} there to turn off.` : off}</div></div>`;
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

/** Whether a skill bar shows: a run's, or the lobby's practice and bag (ui/hud.ts `showHud`). */
function barShows(): boolean {
  if (G.mode === 'run') return true;
  const hud = cachedId('hud');
  return !!hud && (hud.classList.contains('practice') || hud.classList.contains('bag'));
}

/** Whether the mark shows now: autopickup on, and its corner not under the bag or a village card where it's there. */
export const autoMarkWanted = (): boolean => autoPickup() && !AUTO_MARK_PLANTS.hidden
  && (barShows() || (!panelsOpen() && !villageCardOf()));

/** The mark put in the row or taken out, and the row put in the corner or by the bar (each frame, before it's drawn). */
function sync(): void {
  const row = cachedId('buffs');
  if (!row) return;
  const want = autoMarkWanted();
  const alone = !barShows();
  if (alone !== row.classList.contains('alone')) row.classList.toggle('alone', alone);
  if (want === !!mark?.isConnected) return;
  if (want) row.appendChild(mark ??= made());
  else {
    mark!.remove();
    if (tipOpened) hideTooltip();
    tipOpened = false;
  }
}

/** Autopickup's mark kept from now on (`initHud`). */
export function markAutoPickup(): void {
  onFrame(sync);
}
