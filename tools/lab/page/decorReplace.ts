// `lab decor`'s replace warning in the curios menu (src/ui/screens/curios; from Victor's review of #1076: "if there is
// stuff there already, you show a replace warning"): a stored curio chosen and a filled spot's marker clicked asks
// first, naming both ("Replace the Bronze Owl with the Glazed Urn? The Bronze Owl goes to storage."), nothing moved
// till it's answered; Esc puts the warning away and leaves the menu up and the room as it was; Replace makes the move,
// the curio there to storage; Auto-place moving pieces already set out asks once for the lot, and Cancel leaves them.
// The warning lies within the window and its buttons inside it. `--canary` leaves the warning out
// (`holdReplaceWarning`), so the move is made at once. Its helper `answerReplace` answers the warning for the other
// checks that move curios onto filled spots.
import { boxOf, type Lab } from './lab';
import { G } from '../../../src/state';
import { DECOR, type DecorId, type SpotId } from '../../../src/data/decor';
import { arrangementOf, slotDecor } from '../../../src/loot/decor';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { holdReplaceWarning } from '../../../src/ui/screens/curios/curios';
import { SETTLE, standAt, type Findings } from './decorStand';
import { turnTo } from './decorMenuText';

const menu = (): HTMLElement => document.getElementById('curios')!;
const warning = (): HTMLElement => menu().querySelector<HTMLElement>('.cu-confirm')!;
const warned = (): boolean => !warning().classList.contains('hidden');
const said = (): string => warning().querySelector('.cu-confirm-words')?.textContent ?? '';
const arranged = (): string => JSON.stringify([...arrangementOf(G.profile)]);

/** The replace warning answered where it's up (`yes`: Replace, else
 * Cancel): what it said, or null where none was up. */
export async function answerReplace(lab: Lab, yes = true): Promise<string | null> {
  if (!warned()) return null;
  const words = said();
  await lab.clickOn(warning().querySelector<HTMLElement>(yes ? '.cu-confirm-yes' : '.cu-confirm-no')!);
  await lab.step(SETTLE);
  return words;
}

/** Whether the warning's card and its buttons lie inside the window. */
function warningWithin(): boolean {
  const boxes = [warning().querySelector('.cu-confirm-card')!, ...warning().querySelectorAll('.btn')].map(element =>
    boxOf(element)
  );
  return boxes.every(
    box => box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1
  );
}

/** A curio card's button, and a spot's marker, in the menu. */
const cardOf = (id: DecorId): HTMLElement =>
  menu().querySelector<HTMLElement>(`.cu-line[data-curio="${id}"] .cu-item`)!;
const markerOf = (spot: SpotId): HTMLElement => menu().querySelector<HTMLElement>(`.cu-marker[data-spot="${spot}"]`)!;

/** Stored curio `piece` chosen, then filled spot `spot`'s marker clicked. */
async function chooseOnto(lab: Lab, piece: DecorId, spot: SpotId): Promise<void> {
  await turnTo(lab, 'pieces', false);
  await lab.clickOn(cardOf(piece));
  await lab.step(2);
  await turnTo(lab, 'spots', false);
  await lab.clickOn(markerOf(spot));
  await lab.step(SETTLE);
}

/** The warning read: a curio onto a filled spot, Esc, then Replace; Auto-place over pieces set out, then Cancel. */
export async function replaceRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const o = villageObject('homeCurios')!;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  if (objectNear() !== o) f.problems.push(`at the curios lectern the object near is ${objectNear()?.id ?? 'none'}`);
  f.lines.push(`the replace warning, at the lectern: "${labelSays(o).says}"`);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  await lab.clickOn(document.querySelector('#homeBook [data-page=curios]')!);
  await lab.step(SETTLE);
  const shown = arrangementOf(G.profile);
  const [spot, there] = [...shown][0] ?? [];
  const piece = [...slotDecor(G.profile)].find((id) => ![...shown.values()].includes(id));
  if (!spot || !there || !piece) {
    f.problems.push('the replace warning had no filled spot and stored curio to try');
    return;
  }
  if (canary) holdReplaceWarning(false);
  const before = arranged();
  await chooseOnto(lab, piece, spot);
  const asked = warned();
  const words = said();
  const unmoved = arranged() === before;
  f.lines.push(`the ${piece} onto ${spot} (the ${there} there): ${asked ? `asked "${words}"` : 'no warning'}, `
    + `${unmoved ? 'nothing moved yet' : 'moved at once'}`);
  if (!asked) f.problems.push(`a curio put on a filled spot showed no replace warning`);
  if (asked && (!words.includes(DECOR[there].name) || !words.includes(DECOR[piece].name))) {
    f.problems.push(`the replace warning doesn't name both curios: "${words}"`);
  }
  if (asked && !unmoved) f.problems.push('the curio moved before the replace warning was answered');
  if (asked && !warningWithin()) f.problems.push('the replace warning leaves the window');
  if (asked) f.moments.push(await lab.screen('decor-replace', ['the replace warning'], '#curios .cu-box'));
  // (Esc: the warning away, the menu still up, nothing moved)
  if (asked) {
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
    const menuUp = !menu().classList.contains('hidden');
    f.lines.push(
      `Esc: the warning ${warned() ? 'still up' : 'away'}, the menu ${menuUp ? 'up' : 'closed'}, ` +
        `${arranged() === before ? 'nothing moved' : 'moved'}`
    );
    if (warned() || !menuUp || arranged() !== before)
      f.problems.push("Esc on the replace warning didn't cancel it alone");
    await chooseOnto(lab, piece, spot);
    await answerReplace(lab, true);
  }
  const after = arrangementOf(G.profile);
  f.lines.push(`Replace: the ${piece} on ${spot} ${after.get(spot) === piece ? 'yes' : 'no'}, the ${there} `
    + `${[...after.values()].includes(there) ? 'still out' : 'in storage'}`);
  if (after.get(spot) !== piece) f.problems.push(`Replace didn't put the ${piece} on ${spot}`);
  // (Auto-place over the pieces set out: one warning for the lot, Cancel leaving them)
  const auto = menu().querySelector<HTMLButtonElement>('.cu-auto')!;
  const out = arranged();
  if (!auto.disabled) {
    await lab.clickOn(auto);
    await lab.step(SETTLE);
    const autoAsked = warned();
    const autoWords = said();
    await answerReplace(lab, false);
    f.lines.push(`Auto-place over ${after.size} set out: ${autoAsked ? `asked once "${autoWords}"` : 'no warning'}; `
      + `Cancel ${arranged() === out ? 'left them' : 'moved them'}`);
    if (!autoAsked) f.problems.push('Auto-place over curios set out showed no warning');
    if (autoAsked && arranged() !== out) f.problems.push('Cancel on Auto-place\'s warning moved curios');
  }
  if (canary) holdReplaceWarning(true);
  await lab.clickOn(menu().querySelector<HTMLElement>('.cu-close')!);
  await lab.step(SETTLE);
}

/** Whether the replace warning's planted fault was caught. */
export function replaceCanaries(f: Findings): Record<string, boolean> {
  return { 'the replace warning left out': f.problems.some((p) => p.includes('showed no replace warning')) };
}
