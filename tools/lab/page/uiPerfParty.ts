// `lab ui`'s `perfParty`: the run's party frames (a co-op run's, two partners' frames made with the game's own markup,
// ui/coop.ts `tagFor`) with the mini performance overlay shown, as a player with it on meets them (#492: it lay over a
// partner's frame, both in the top left corner). The overlay must stand clear of every frame and within the window.
// Its canary pins the overlays back to the corner, which must be caught: their offset from it (`#diag`'s `--clear-x`
// and `--clear-y`, which the engine draws them by, `diagPanels.ts`) set to none, which `clearOverlays` in
// ui/menus.ts leaves be till the clearance it works out changes. A `translate` on the page's out-of-sight `#diag`,
// the plant before, moved nothing the engine draws, and the canary went unseen at every screen.
import { boxOf, type Lab } from './lab';
import * as perfHud from '../../../src/ui/perfHud';

/** What the state found besides its boxes: lines for its report, and its problems. */
export interface PerfPartyFound {
  lines: string[];
  problems: string[];
}

/** the problem the canary must raise */
export const PERF_PARTY_CANARY = { name: 'over a partner', what: 'the overlays pinned to the corner, over the frames' };
/** frames run for the overlay to draw (it draws every 250 ms) and the overlays to move clear */
const DRAW_FRAMES = 40;
/** the overlays' offset from their corner, by what sets it */
const OFFSETS = ['--clear-x', '--clear-y'];
/** the offset the overlays had before the canary pinned them, put back as the state closes */
let offsetBefore: string[] | null = null;
/** the partners' frames made, as a party of three's */
const PARTNERS = [['Partner', 'Warrior'], ['Second', 'Mage']];

const party = (): HTMLElement => document.querySelector<HTMLElement>('#party')!;
const overlay = (): HTMLElement => document.querySelector<HTMLElement>('#perf')!;
const diag = (): HTMLElement => document.querySelector<HTMLElement>('#diag')!;

/** A partner's frame as `tagFor` writes it: no portrait, the name and class over the bar at 70%. */
function partnerMarkup(name: string, cls: string): string {
  const heading = `<div class="pf-heading"><span class="pf-name">${name}</span><span class="pf-class">${
    cls
  }</span></div>`;
  const bar = '<div class="pf-bar"><div class="pf-fill" style="width:70%"></div><div class="pf-mend"></div></div>';
  const content = `<div class="pf-content">${heading}${bar}<div class="pf-state"></div></div>`;
  return `<span class="pf-portrait" hidden></span>${content}<div class="pf-plus">+</div>`;
}

/** Two partners' frames in the party's corner, the mini overlay shown (with the canary, the overlays pinned there). */
export async function openPerfParty(lab: Lab, canary: boolean): Promise<void> {
  for (const [name, cls] of PARTNERS) {
    const frame = document.createElement('div');
    frame.className = 'pf lab-party';
    frame.innerHTML = partnerMarkup(name, cls);
    party().appendChild(frame);
  }
  perfHud.setPerfHudSize('mini', false);
  await lab.step(DRAW_FRAMES);
  if (canary) pinToCorner();
  await lab.step(DRAW_FRAMES);
}

/** The overlays' offset from their corner set to none, as it stood before they were kept clear of the frames. */
function pinToCorner(): void {
  const style = diag().style;
  offsetBefore = OFFSETS.map((name) => style.getPropertyValue(name));
  for (const name of OFFSETS) style.setProperty(name, '0px');
}

/** Restore the party display after the performance check. */
export function closePerfParty(): void {
  for (const frame of party().querySelectorAll('.lab-party')) frame.remove();
  perfHud.setPerfHudSize('off', false);
  const style = diag().style;
  offsetBefore?.forEach((value, i) => style.setProperty(OFFSETS[i], value));
  offsetBefore = null;
}

/** The overlay against the party's frames: clear of each, within the window. */
export function perfPartyChecked(): PerfPartyFound {
  const problems: string[] = [];
  const panel = boxOf(overlay());
  const frames = [...party().querySelectorAll<HTMLElement>('.pf')].filter(frame => frame.checkVisibility());
  if (frames.length < PARTNERS.length)
    problems.push(`perfParty: ${frames.length} party frames shown, not ${PARTNERS.length}`);
  if (!overlay().checkVisibility()) problems.push("perfParty: the overlay isn't shown");
  let gap = Infinity;
  for (const frame of frames) {
    // (where the engine draws it, `src/ui/partyPanel.ts`: the page's is out of sight)
    const box = boxOf(frame);
    const apart = Math.max(
      box.left - panel.right,
      panel.left - box.right,
      box.top - panel.bottom,
      panel.top - box.bottom
    );
    gap = Math.min(gap, apart);
    if (apart < 0)
      problems.push(`perfParty: the overlay lies over a partner's frame (${Math.round(-apart)} px into it)`);
  }
  const outside = panel.left < 0 || panel.top < 0 || panel.right > innerWidth || panel.bottom > innerHeight;
  if (outside) problems.push('perfParty: the overlay reaches past the window');
  const at = `${Math.round(panel.left)}, ${Math.round(panel.top)}`;
  return { lines: [`  the overlay at ${at}, ${Math.round(gap)} px from the nearest party frame`], problems };
}
