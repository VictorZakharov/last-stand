// Hollis's Circlet as a curio in the spot dialog (data/decor.ts `special`; from Kenneth's review of #1076: "artifact
// that Hollis gives, could also be placed/arranged how you wish using the curio. Should have unique colour around it,
// so you know its special and it gives that extra walking speed"): with the hunt done, its card is in the list in its
// own colour, it's placed on the spot shown, stands there with no glow under it, the panel's border in its colour,
// its cushion in the Hall of Records left bare, and its +2% pace held in storage and on show alike. Pictured: the
// list with its card, and the circlet on its spot with the panel. The canary leaves the hunt undone: no card.
import { revealOf, type Lab } from './lab';
import { drawnFor } from '../../../src/ui/kit/press';
import { G } from '../../../src/state';
import { SPECIAL_COLOUR, SPOT_IDS } from '../../../src/data/decor';
import { hollisMoveBonus } from '../../../src/game/hollisQuest';
import { curioSpotShown, showSpotAt } from '../../../src/ui/screens/curioSpot/curioSpot';
import { homeDecor } from '../../../src/world/homeDecor';
import { SETTLE, type Findings } from './decorStand';

/** the pace the circlet gives (a share), as the hunt's reward says it */
const CIRCLET_PACE = 0.02;

/** `#rrggbb` as the browser writes a colour (`rgb(r, g, b)`). */
/** A card's border as it shows: the engine's where it draws the card, else the page's. */
function ringOf(card: HTMLElement): string {
  if (!card.closest('.kit-mirror')) return getComputedStyle(card).borderTopColor;
  return drawnFor(card)?.looked.border ?? 'none drawn';
}

function asRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

/** The circlet read in the spot dialog open on `box`'s spot (`canary`: the hunt left undone). */
export async function circletRead(lab: Lab, f: Findings, box: HTMLElement, canary: boolean): Promise<void> {
  const spot = curioSpotShown();
  if (!spot) {
    f.problems.push('circlet: the spot dialog is not open (nothing read)');
    return;
  }
  const kept = G.profile.questHollis;
  G.profile.questHollis = { started: true, collected: kept?.collected ?? [], done: !canary };
  try {
    // (the list drawn again with the hunt done: stepped to another spot
    // and back, as showing the same one draws nothing)
    showSpotAt(SPOT_IDS.find((other) => other !== spot)!);
    showSpotAt(spot);
    await lab.step(SETTLE);
    const card = box.querySelector<HTMLButtonElement>('.cs-item[data-curio="circlet"]');
    if (!card) {
      f.problems.push('circlet: the hunt done, its card is not in the list');
      return;
    }
    const ring = ringOf(card);
    const own = card.classList.contains('special')
      && (ring === asRgb(SPECIAL_COLOUR) || ring.toLowerCase() === SPECIAL_COLOUR.toLowerCase());
    if (!own) f.problems.push(`circlet: its card's ring is ${ring}, not its own colour ${SPECIAL_COLOUR}`);
    const stored = hollisMoveBonus();
    revealOf(card);
    await lab.step(2);
    f.moments.push(
      await lab.screen('decor-circlet-list', ['the hunt done: the circlet in the list'], '#curio-spot .cs-box')
    );
    await lab.clickOn(card);
    await lab.step(2);
    await lab.clickOn(box.querySelector<HTMLButtonElement>('.cs-place')!);
    await lab.step(SETTLE);
    const piece = homeDecor().find((p) => p.id === 'circlet' && p.spot === spot && p.shown);
    const glows = !!piece?.piece.getObjectByName('special glow');
    const bordered = document.getElementById('curio-spot')!.classList.contains('special');
    const placed = hollisMoveBonus();
    f.lines.push(`circlet: its card ${own ? 'in its own colour' : 'not in its colour'}; placed on ${spot}: `
      + `${piece ? 'stands there' : 'not there'}, ${glows ? 'a glow under it' : 'no glow'}, the panel's border `
      + `${bordered ? 'in its colour' : 'not'}; pace +${stored * 100}% stored, +${placed * 100}% placed`);
    if (!piece) f.problems.push(`circlet: placed on ${spot}, it doesn't stand there`);
    if (glows) f.problems.push('circlet: on its spot with a glow under it');
    if (!bordered) f.problems.push('circlet: on the spot shown, the panel\'s border is not in its colour');
    if (stored !== CIRCLET_PACE || placed !== CIRCLET_PACE) {
      f.problems.push(`circlet: its pace is +${stored * 100}% stored and +${placed * 100}% placed, not +2% both`);
    }
    f.moments.push(await lab.screen('decor-circlet-placed', [`the circlet placed on ${spot}`]));
  } finally {
    G.profile.questHollis = kept;
  }
}
