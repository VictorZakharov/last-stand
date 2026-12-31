// `lab merchant`: Odo's trade as a player makes it (`src/loot/merchant.ts`, his screen
// `src/ui/screens/merchant/merchant.ts`, his shop `src/world/houses/merchant.ts`), and his prices against the drop
// rates. First the rates: for each rarity he sells, from the wave he sells it, a run's lesser gear must be worth no
// more than he asks for each piece of it the run drops (else trading beats playing), and no stock at any level holds
// a rarity above legendary or a rarity before its wave. His dearer wares run to what the stash can pay (a poor stash
// meets the mix as it was, a rich one dearer wares with cheap ones always among them, never above what the wave
// sells). Then the trade: a hero of wave 6 given 40 commons, 6 rares, a
// legendary and an ascendant walks into the shop and presses E at the counter. The screen is up within the window, his
// full stock shown, the legendary and the ascendant both offered (the ascendant worth many times an epic's price). His
// epic picked, one common short given: Trade held off, and the trade asked anyway refused, nothing changed. One more:
// Trade clicked, the commons gone, the epic in the stash, the stock one fewer, saved. His other epic: Auto-fill
// cheapest pays with a few rares, never an epic of his own and never the legendary or the ascendant. At wave 8 his
// stock holds a legendary, bought with epics. Then three runs begun: a new stock, full again. The screen holds still
// as each of his wares is chosen in turn (its box as the engine draws it neither moving nor changing size: from
// review, "Clicking different items causes layout shift"), and an empty inventory shows its card in the "Offer gear"
// pane, lit with no ware chosen, its chest, title and line each drawn apart (from review, "lets make this pane
// fancier"). The screen is read where the engine draws it (`boxOf`): read off the page's copy, out of sight, it
// held still while the drawn one moved 89.6 px. `--canary` puts the epic back in his stock after the trade, lets
// the deal's card follow its ware's height as it did, and makes the empty card again with classes no rule knows,
// drawn as words: each must be caught. Last, PR 1025's preview gear (`merchantPreviewGear.ts`), whose canary takes
// any PR's preview for its host.
import { Vec3 } from './sceneApi.ts';
import { boxOf, kitDrawsItself } from './lab';
import { drawnOpacity } from '../../../src/ui/kit/press';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import {
  RARITY_VALUE,
  RESTOCK_RUNS,
  STOCK_RARITIES,
  STOCKED_FROM,
  TRADED,
  type TradedRarity,
} from '../../../src/data/merchant';
import { HOUSES, outsideOf } from '../../../src/data/houses';
import { makeItem } from '../../../src/loot/items';
import { fewestFor, offer, price, stockedAs, stockOf, takes, trade, worth } from '../../../src/loot/merchant';
import { showMerchant } from '../../../src/ui/screens/merchant/merchant';
import { loadProfile } from '../../../src/loot/profile';
import { objectNear, villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { CLASSES } from '../../../src/data/classes/index';
import { groundHeight } from '../../../src/world/ground';
import type { BiomeId } from '../../../src/data/biomes';
import type { Item } from '../../../src/types';
import { curiosTab } from './merchantCurios';
import { roadTo, runDrops } from './merchantRates';
import { pickReply, talkShown } from './odoTalk';
import { toVillage } from './village';
import { builtRoom } from './roomFrame';

/** `--canary`: the piece bought put back in his stock. */
export interface MerchantOptions {
  canary: boolean;
}

/** the hero's best wave, and what his stash is given: commons, rares and a legendary of that level */
const WAVE = 6;
const COMMONS = 40;
const RARES = 6;
/** the frames a stand or a click settles for */
const SETTLE = 10;
/** the most pieces of one level the dearest ware may cost, against the stash's 60 places */
const MOST_PIECES = 30;
/** the runs whose drops are reported, and the biomes they're worked out in */
const RUNS_REPORTED = [1, 3, 5, 6, 8, 10, 15];
const BIOMES_RATED: BiomeId[] = ['crypt', 'forest'];
/** the rarities he sells above magic, whose road is checked */
const SOLD: TradedRarity[] = ['rare', 'epic', 'legendary'];

const element = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
const tileOf = (box: string, id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#merchant ${box} .mc-item[data-id="${id}"]`);
const stashIds = (): string[] => G.profile.inventory.map((it) => it.id);
const rankOf = (item: Item): number => TRADED.indexOf(item.rarity as TradedRarity);

/** The hero put at (x, z), facing `facing`, and let settle. */
async function stand(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  await lab.step(SETTLE);
}

/** Whether the trade screen's box lies within the window. */
function withinWindow(): boolean {
  const box = boxOf(element('#merchant .mc-box'));
  return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
}

/** His prices against the drop rates: lines for the report, and a problem for any rarity he sells sooner than fair. */
function checkRates(lines: string[], problems: string[]): void {
  for (const biome of BIOMES_RATED) {
    for (const rarity of SOLD) {
      if (!(rarity in RARITY_VALUE)) {
        lines.push(`${biome}, ${rarity}: not taken there (not in this tree)`);
        continue;
      }
      const perPiece = (last: number): string => roadTo(rarity, runDrops(biome, last)).lesserPerPiece.toFixed(1);
      const row = RUNS_REPORTED.map((last) => `${last}: ${perPiece(last)}`);
      const asks = roadTo(rarity, runDrops(biome, 1)).asks;
      lines.push(`${biome}, gear below ${rarity} a run drops for each ${rarity} (run to wave N), he asks ${asks}: `
        + row.join(', '));
      const from = STOCKED_FROM[rarity];
      const road = roadTo(rarity, runDrops(biome, from));
      if (road.lesserPerPiece > road.asks) {
        problems.push(`${biome}: from wave ${from} a ${rarity} asks ${road.asks}, but a run there drops `
          + `${road.lesserPerPiece.toFixed(1)} of lesser gear for each: trading is faster than playing`);
      }
    }
  }
  for (let level = 1; level <= 20; level++) {
    const sold = STOCK_RARITIES.map((rarity) => stockedAs(rarity, level));
    const early = sold.filter((rarity) => STOCKED_FROM[rarity] > level);
    if (early.length) problems.push(`at wave ${level} he sells ${early.join(', ')} before its wave`);
  }
}

/** `count` pieces of `rarity` at `ilvl` for the hero's class. */
function geared(rarity: Item['rarity'], count: number, ilvl: number): Item[] {
  const cls = CLASSES[G.profile.classId];
  return Array.from({ length: count }, () => makeItem({ rarity, ilvl, cls }));
}

/** The stash he's met with: commons and rares of the hero's level, and a legendary and an ascendant he takes. */
function stashOf(): Item[] {
  return [...geared('common', COMMONS, WAVE), ...geared('rare', RARES, WAVE), ...geared('legendary', 1, WAVE),
    ...geared('ascendant', 1, WAVE)];
}

/** `lab merchant`. */
/**
 * The trade screen's steps as they stand: `now` must be the one lit, those before it ticked, and the stash dimmed and
 * waiting while no ware is chosen (`waiting`), its hint saying so. `when` names the moment in the lines.
 */
function stepsAre(now: number, waiting: boolean, when: string, lines: string[], problems: string[]): void {
  if (!document.querySelector('#merchant .mc-give')) {
    problems.push(`${when}: the trade screen has no steps`);
    return;
  }
  const steps = [...document.querySelectorAll<HTMLElement>('#merchant .mc-step')];
  const lit = steps.filter((step) => step.classList.contains('now')).map((step) => Number(step.dataset.step));
  const done = steps.filter((step) => step.classList.contains('done')).map((step) => Number(step.dataset.step));
  const stashWaits = element('#merchant .mc-give').classList.contains('waiting');
  const hint = element('#merchant .mc-hint').textContent ?? '';
  lines.push(`${when}: step ${lit.join(',') || 'none'} lit, ${done.join(',') || 'none'} done, the stash `
    + `${stashWaits ? 'waiting' : 'open'} ("${hint}")`);
  if (lit.length !== 1 || lit[0] !== now) problems.push(`${when}: step ${lit.join(',') || 'none'} lit, not ${now}`);
  const doneWanted = Array.from({ length: now - 1 }, (_, i) => i + 1).join(',');
  if (done.join(',') !== doneWanted)
    problems.push(`${when}: steps ${done.join(',') || 'none'} ticked, not ${doneWanted || 'none'}`);
  if (stashWaits && !waiting) problems.push(`${when}: the stash still waits, dimmed`);
  if (!stashWaits && waiting) problems.push(`${when}: the stash is open with no ware chosen`);
}

/** PR 1025's preview gear's check (`merchantPreviewGear.ts`), loaded where the tree has the gear (an A/B's other
 *  commit, main, hasn't: imported whole, the command would stop loading there) */
const PREVIEW_GEAR = Object.keys(import.meta.glob('../../../src/loot/pr1025Gear.ts')).length > 0;

/** PR 1025's preview gear checked, or said to be missing from this tree. */
async function checkPreviewGear(canary: boolean, lines: string[], problems: string[]): Promise<void> {
  if (!PREVIEW_GEAR) {
    lines.push('PR 1025\'s gear: not in this tree');
    return;
  }
  const { previewGear } = await import('./merchantPreviewGear');
  previewGear(canary, lines, problems);
}

/** how far the screen's box may move or change size from ware to ware (css px: a rounding) */
const STEADY_PX = 1;

/** The trade screen's box as the player sees it (css px): where the engine draws it (`boxOf`), as the page's own
 *  box is out of sight. Read off the page, the box held still while the drawn one moved with each ware. */
function boxNow(): DOMRect {
  return boxOf(element('#merchant .mc-box'));
}

/** the class the canary swaps the deal's card's for, so no rule of the screen's sheet holds its height */
const LOOSE_GOT = 'mc-got-loose';

/** The deal's card as the canary leaves it, or as it is (`loose` off): its class swapped for one no rule knows, so it
 *  follows its ware's height as it did before the review. Put back before the next ware is chosen, which the screen
 *  writes into `.mc-got`. */
async function loosen(lab: Lab, loose: boolean): Promise<void> {
  const got = document.querySelector('#merchant .mc-got, #merchant .' + LOOSE_GOT)!;
  got.classList.toggle('mc-got', !loose);
  got.classList.toggle(LOOSE_GOT, loose);
  await lab.step(2);
}

/**
 * Each of his wares chosen in turn and let go again: the screen's box must stand where it stood with none chosen,
 * as large. `canary`: the deal's card follows its ware's height again, as it did before the review.
 */
async function holdsStill(
  lab: Lab, canary: boolean, stash: string, lines: string[], problems: string[],
): Promise<void> {
  if (canary) await loosen(lab, true);
  const first = boxNow();
  let worst = 0;
  let worstWare = '';
  for (const ware of [...document.querySelectorAll<HTMLElement>('#merchant .mc-wares .mc-item')]) {
    if (canary) await loosen(lab, false);
    await lab.clickOn(ware);
    await lab.step(2);
    if (canary) await loosen(lab, true);
    const now = boxNow();
    const moved = Math.max(Math.abs(now.top - first.top), Math.abs(now.height - first.height),
      Math.abs(now.left - first.left), Math.abs(now.width - first.width));
    if (moved > worst) {
      worst = moved;
      worstWare = ware.querySelector('.mc-name')?.textContent ?? '';
    }
    if (canary) await loosen(lab, false);
    await lab.clickOn(ware);
    await lab.step(2);
  }
  const wares = document.querySelectorAll('#merchant .mc-wares .mc-item').length;
  lines.push(`${stash}, each of his ${wares} wares chosen in turn: the screen moved ${worst.toFixed(1)} px at most`
    + (worst > STEADY_PX ? ` (${worstWare})` : ''));
  if (worst > STEADY_PX) {
    problems.push(`${stash}, the screen moves ${worst.toFixed(1)} px as a ware is chosen (${worstWare})`);
  }
}

/** what the canary names the empty card's classes in place of `mc-empty`, so no rule of the screen's sheet knows
 *  them and it draws the card as words, as it was drawn while the review's card was in the page's styles alone */
const PLAIN_EMPTY = 'mc-plain';

/** The empty card made again with its classes named so no rule knows them (`plain`), or as the screen made it: made
 *  afresh, as the kit builds an element's panel as it comes and a class changed in place kept its picture. */
function plainCard(plain: boolean, made: string): void {
  const stash = element('#merchant .mc-stash');
  stash.innerHTML = plain ? made.replaceAll('mc-empty', PLAIN_EMPTY) : made;
}

/** the least size of the empty card's chest as drawn (css px): a phone held sideways draws it at 34 of the box's px */
const LEAST_ART = 16;

/**
 * The empty card's parts as the engine draws them: the chest a picture of its own, and the title over the line, each
 * a box of its own, neither on the other. Drawn as words alone (its sheet's rules missing: the review's card was in
 * the page's styles alone, which the engine never reads), the title and the line ran on as one line and the chest
 * was lost.
 */
function cardParts(lines: string[], problems: string[]): void {
  const card = document.querySelector(`#merchant :is(.mc-empty, .${PLAIN_EMPTY})`);
  const art = card?.querySelector('svg');
  const [title, line] = [card?.children[1], card?.children[2]];
  if (!art || !title || !line) {
    problems.push('the empty card has no chest, title or line');
    return;
  }
  const artBox = boxOf(art);
  const titleBox = boxOf(title);
  const lineBox = boxOf(line);
  // (each its own panel: a part drawn as a run of the card's words is read as the card's box, which passes for any)
  const artShown = kitDrawsItself(art) && Math.min(artBox.width, artBox.height) >= LEAST_ART;
  const stacked = kitDrawsItself(title) && kitDrawsItself(line) && titleBox.bottom <= lineBox.top + 1
    && artBox.bottom <= titleBox.top + 1;
  lines.push(`the empty card: its chest ${artShown ? `drawn ${artBox.width.toFixed(0)} px` : 'not drawn'}, `
    + `${stacked ? 'the chest, the title and the line one under another' : 'its parts not one under another'}`);
  if (!artShown) problems.push('the empty card\'s chest is not drawn');
  if (!stacked) problems.push('the empty card\'s title and line are not drawn apart, one under another');
}

/** An empty inventory: the "Offer gear" pane shows its card, within the window, lit with no ware chosen; and the screen
 *  holds still from ware to ware there too, where the deal's column is the taller and sets its height (Victor's case:
 *  with a full stash the stash's column set it, and a card growing with its ware moved nothing). */
async function emptyCard(
  lab: Lab, canary: boolean, lines: string[], problems: string[], moments: Pictured[],
): Promise<void> {
  const kept = G.profile.inventory;
  G.profile.inventory = [];
  showMerchant(false);
  showMerchant(true);
  await lab.step(SETTLE);
  const made = element('#merchant .mc-stash').innerHTML;
  if (canary) plainCard(true, made);
  await lab.step(2);
  const card = document.querySelector<HTMLElement>(`#merchant .mc-stash :is(.mc-empty, .${PLAIN_EMPTY})`);
  const box = card ? boxOf(card) : null;
  const inside = !!box && box.width > 0 && box.left >= -1 && box.top >= -1
    && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
  const lit = !!card && drawnOpacity(element('#merchant .mc-stash')) > 0.9;
  const shown = card ? 'its card shown' : 'no card';
  lines.push(`an empty inventory: ${shown}, ${inside ? 'within the window' : 'not within it'}, `
    + `${lit ? 'lit' : 'dimmed'} with no ware chosen`);
  if (!card) problems.push('an empty inventory shows no card in the "Offer gear" pane');
  else if (!inside) problems.push('the empty inventory\'s card leaves the window');
  if (card && !lit) problems.push('the empty inventory\'s card is dimmed with the pane');
  cardParts(lines, problems);
  if (canary) plainCard(false, made);
  await lab.step(2);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  moments.push(await lab.screen('merchant-empty', ['an empty inventory: its card in the "Offer gear" pane']));
  await holdsStill(lab, canary, 'an empty inventory', lines, problems);
  G.profile.inventory = kept;
  showMerchant(false);
  showMerchant(true);
  await lab.step(SETTLE);
}

/** Whether Odo stands at his desk serving (none in a commit without his day: then he always stands there). */
function odoAtDesk(): boolean {
  const odo = G.arena.rooms.merchant?.odo?.();
  if (!odo?.life) return true;
  const { walker, shop } = odo.life;
  return odo.life.serving && walker.arrived && Math.hypot(walker.x - shop.desk.x, walker.z - shop.desk.z) < 0.05;
}

/** where Odo stands in the shop's room (its frame: shop.ts stands him there), and the height his face is pictured at */
const ODO_AT = { x: 0.1, fromBack: 0.85, face: 1.5 };

/**
 * Odo close, from his front, both sides and behind (each from 1.3 m, at his face's height), and the counter over the
 * shoulder as the player stands at it. Read by where shop.ts stands him, not by his parts, so a commit with another
 * Odo is pictured the same.
 */
function odoPictured(lab: Lab): Pictured[] {
  const room = builtRoom('merchant');
  if (!room) return [];
  const [, hz] = HOUSES.merchant.half;
  room.group.updateMatrixWorld(true);
  const at = room.group.localToWorld(new Vec3(ODO_AT.x, ODO_AT.face, -hz + ODO_AT.fromBack));
  // (the hero faces the counter, so his 'back' view looks at Odo's front)
  // (behind him stands the shop's back wall: a view from there sees the wall alone)
  const close = lab.picture('odo-close', ['back', 'left', 'right'], ['Odo from 1.3 m: his front and his sides'],
    { at, distance: 1.3 });
  const shoulder = lab.picture('odo-counter', ['third'], ['at the counter, over the shoulder']);
  return [close, shoulder];
}

/** Exercise Odo’s trading controls as a player. */
export async function merchant(lab: Lab, options: MerchantOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  checkRates(lines, problems);
  await toVillage(lab);
  // (a hero of wave 1 meets no rare or epic)
  const p = G.profile = loadProfile(G.profile.classId);
  p.records.bestReached = { crypt: 1 };
  p.records.runs = 0;
  delete p.merchant;
  const first = stockOf(p).map((it) => it.rarity);
  lines.push(`a hero of wave 1 meets: ${first.join(', ')}`);
  if (first.some((rarity) => rarity !== 'magic')) problems.push(`a hero of wave 1 meets ${first.join(', ')}`);
  // (a hero of wave 6: a poor stash meets the mix as it was, nothing held up, the two cheap wares first)
  p.records.bestReached = { crypt: WAVE };
  p.inventory = [...geared('common', 10, WAVE)];
  delete p.merchant;
  const poor = stockOf(p).map((it) => it.rarity).sort().join(',');
  lines.push(`a poor stash meets: ${poor}`);
  if (poor !== 'epic,epic,magic,rare,rare') problems.push(`a poor stash meets ${poor}`);
  // (a rich stash meets dearer wares, cheap ones always among them, never above what the wave sells)
  p.inventory = stashOf();
  delete p.merchant;
  if (!STOCK_RARITIES.includes('legendary' as TradedRarity)) {
    lines.push('stock to means: not in this tree');
  } else {
    const rich = stockOf(p).map((it) => it.rarity).sort().join(',');
    lines.push(`a rich stash meets: ${rich}`);
    if (rich !== 'epic,epic,epic,magic,rare') problems.push(`a rich stash meets ${rich}`);
  }
  const legendary = p.inventory.find((it) => it.rarity === 'legendary')!;
  const ascendant = p.inventory.find((it) => it.rarity === 'ascendant')!;
  // (into his shop by its door, to his counter)
  const out = outsideOf('merchant');
  await stand(lab, out.x, out.z, out.facing + Math.PI);
  const atDoor = objectNear()?.id ?? 'none';
  if (atDoor !== 'merchantDoor') problems.push(`at the shop's door the object near is ${atDoor}`);
  enterRoom('merchant');
  await lab.until(() => G.arena.room === 'merchant', 600, 'the shop never opened');
  const counter = villageObject('shopCounter')!;
  await stand(lab, counter.stand[0], counter.stand[1], Math.PI);
  moments.push(await lab.screen('merchant-shop'));
  if (objectNear() !== counter) problems.push(`at the counter the object near is ${objectNear()?.id ?? 'none'}`);
  // (Odo comes to his desk to serve the hero at his counter, finishing what he was doing first: his pictures once he's
  // there, the trade as the player meets it; taken at once they were of his empty desk)
  await lab.until(() => odoAtDesk(), 900, 'Odo never came to his desk for the hero at his counter');
  moments.push(...odoPictured(lab));
  // (E at the counter opens his talk, and its Swap gear his trade: data/talk.ts `ODO`)
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  if (!talkShown().open) problems.push('E at the counter opened no talk with Odo');
  else if (!(await pickReply(lab, 'Swap gear'))) problems.push("Odo's talk offered no Swap gear");
  await lab.step(SETTLE);
  if (element('#merchant').classList.contains('hidden')) problems.push("Odo's Swap gear opened no trade screen");
  if (!withinWindow()) problems.push('the trade screen leaves the window');
  const stock = stockOf(p);
  const shownWares = document.querySelectorAll('#merchant .mc-wares .mc-item').length;
  lines.push(`stock: ${stock.map((it) => `${it.rarity} ${it.slot} lvl ${it.ilvl}`).join(', ')}`);
  if (stock.length !== STOCK_RARITIES.length) {
    problems.push(`his stock holds ${stock.length} pieces, not ${STOCK_RARITIES.length}`);
  }
  if (stock.some((it) => !takes(it))) problems.push('his stock holds a piece he will not take');
  if (shownWares !== stock.length) problems.push(`the screen shows ${shownWares} of his ${stock.length} wares`);
  stepsAre(1, true, 'opened', lines, problems);
  await curiosTab(lab, lines, problems, moments);
  await holdsStill(lab, options.canary, 'a full stash', lines, problems);
  await emptyCard(lab, options.canary, lines, problems, moments);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  moments.push(await lab.screen('merchant-step1', ['opened: step 1, choose one of his wares']));
  if (!takes(legendary)) {
    lines.push('takes nothing above epic: not in this tree');
  } else {
    if (!tileOf('.mc-stash', legendary.id)) problems.push('the stash does not offer him a legendary');
    if (!tileOf('.mc-stash', ascendant.id)) problems.push('the stash does not offer him an ascendant');
  }
  const epics = stock.filter((it) => it.rarity === 'epic');
  if (epics.length < 2) {
    return { text: lines.join('\n'), problems: [...problems, 'his stock has no two epics'], moments };
  }
  const [epic, other] = epics;
  const common = p.inventory.find((it) => it.rarity === 'common')!;
  const needed = Math.ceil(price(epic) / worth(common) - 1e-6);
  lines.push(`his epic (level ${epic.ilvl}) asks ${price(epic).toFixed(2)}: ${needed} commons of level ${WAVE}`);
  if (needed > MOST_PIECES) problems.push(`an epic costs ${needed} commons of its level, over ${MOST_PIECES}`);
  if (takes(legendary)) {
    if (offer(p, epic, [legendary.id]).worth !== worth(legendary)) problems.push('a legendary counts for nothing');
    if (offer(p, epic, [ascendant.id]).worth < 10 * price(epic)) {
      problems.push('one ascendant pays for less than 10 of his epic prices');
    }
  }
  // (one short: Trade held off, and refused when asked anyway)
  await lab.clickOn(tileOf('.mc-wares', epic.id)!);
  await lab.step(2);
  // (the canary's plant: the stash left waiting, dimmed, once a ware is chosen)
  if (options.canary) document.querySelector('#merchant .mc-give')?.classList.add('waiting');
  stepsAre(2, false, 'a ware chosen', lines, problems);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  moments.push(await lab.screen('merchant-step2', ['a ware chosen: step 2, offer gear for it']));
  if (options.canary) document.querySelector('#merchant .mc-give')?.classList.remove('waiting');
  const commons = p.inventory.filter((it) => it.rarity === 'common').map((it) => it.id);
  for (const id of commons.slice(0, needed - 1)) await lab.clickOn(tileOf('.mc-stash', id)!);
  await lab.step(2);
  const go = element('#merchant .mc-trade') as HTMLButtonElement;
  lines.push(`one short: "${element('#merchant .mc-sum').textContent}", Trade ${go.disabled ? 'held off' : 'offered'}`);
  if (!go.disabled) problems.push('Trade was offered one common short of his price');
  const short = document.querySelector('#merchant .mc-need')?.textContent ?? '';
  lines.push(`one short, the deal says: "${short}"`);
  if (!/more value needed/.test(short)) problems.push(`one short, the deal doesn't say what's missing: "${short}"`);
  const before = stashIds().join();
  if (trade(p, epic.id, commons.slice(0, needed - 1))) problems.push('a trade one common short was made');
  const changed = stashIds().join() !== before || stockOf(p).length !== stock.length;
  if (changed) problems.push('a refused trade changed the stash or the stock');
  // (one more: Trade offered, clicked)
  await lab.clickOn(tileOf('.mc-stash', commons[needed - 1])!);
  await lab.step(2);
  lines.push(`enough: "${element('#merchant .mc-sum').textContent}", Trade ${go.disabled ? 'held off' : 'offered'}`);
  moments.push(await lab.screen('merchant-trade'));
  if (go.disabled) problems.push('Trade was held off with enough given');
  stepsAre(3, false, 'enough given', lines, problems);
  await lab.clickOn(go);
  await lab.step(SETTLE);
  if (options.canary) G.profile.merchant!.stock.push(epic);
  const gone = commons.slice(0, needed).filter((id) => stashIds().includes(id)).length;
  const got = stashIds().includes(epic.id);
  const left = stockOf(G.profile).length;
  lines.push(
    `after the trade: ${gone} of the ${needed} given still in the stash, the epic ${got ? 'in' : 'not in'} it, ` +
      `${left} wares left; the stash ${G.profile.inventory.length}`
  );
  if (gone) problems.push(`${gone} of the commons given are still in the stash`);
  if (!got) problems.push('the epic bought is not in the stash');
  if (left !== stock.length - 1) {
    problems.push(`his stock holds ${left} after the trade, not ${stock.length - 1}`);
  }
  const saved = loadProfile(G.profile.classId);
  if (!saved.inventory.some((it) => it.id === epic.id)) problems.push('the trade was not saved');
  // (his other epic: Auto-fill cheapest pays with the best of the lesser pieces, never the epic just bought)
  await lab.clickOn(tileOf('.mc-wares', other.id)!);
  await lab.clickOn(element('#merchant .mc-fill-best'));
  await lab.step(2);
  const picked = [...document.querySelectorAll<HTMLElement>('#merchant .mc-stash .mc-item.picked')]
    .map((tile) => G.profile.inventory.find((it) => it.id === tile.dataset.id)!);
  const fewest = fewestFor(G.profile, other);
  const pickedRarities = picked.map((it) => it.rarity).join(', ');
  lines.push(`Auto-fill cheapest for his other epic (asks ${price(other).toFixed(2)}): `
    + `${picked.length} pieces (${pickedRarities}), "${element('#merchant .mc-sum').textContent}"`);
  moments.push(await lab.screen('merchant-fewest'));
  if (picked.length !== fewest.length)
    problems.push(`Auto-fill cheapest picked ${picked.length} tiles, not ${fewest.length}`);
  if (picked.some(it => rankOf(it) >= rankOf(other)))
    problems.push('Auto-fill cheapest offered an epic for an epic');
  if (!offer(G.profile, other, fewest).enough) problems.push('Auto-fill cheapest gave less than he asks');
  if (picked.length > RARES + 1) {
    problems.push(`Auto-fill cheapest gave ${picked.length} pieces with ${RARES} rares at hand`);
  }
  // (Auto-fill cheapest that can't fill says why, one reason each: issue #934)
  const fillSaid = (): string => element('#merchant .mc-need').textContent ?? '';
  const mustSay = (label: string, re: RegExp): void => {
    lines.push(`Auto-fill cheapest, ${label}: "${fillSaid()}"`);
    if (!re.test(fillSaid())) problems.push(`Auto-fill cheapest, ${label}, says "${fillSaid()}"`);
  };
  const fillBtn = element('#merchant .mc-fill-best') as HTMLButtonElement;
  if (fillBtn.disabled) problems.push('Auto-fill cheapest is held off, so it can say nothing');
  await lab.clickOn(tileOf('.mc-wares', other.id)!); // (the ware let go)
  await lab.clickOn(fillBtn);
  await lab.step(2);
  mustSay('no ware chosen', /Choose one of his wares/);
  const kept = G.profile.inventory;
  const cheapest = [...stockOf(G.profile)].sort((a, b) => rankOf(a) - rankOf(b))[0];
  await lab.clickOn(tileOf('.mc-wares', cheapest.id)!);
  G.profile.inventory = kept.filter((it) => rankOf(it) >= rankOf(cheapest));
  await lab.clickOn(fillBtn);
  await lab.step(2);
  mustSay('nothing of a lower rarity', /no gear of a lower rarity/);
  moments.push(await lab.screen('merchant-fill-none'));
  await lab.clickOn(tileOf('.mc-wares', cheapest.id)!);
  await lab.clickOn(tileOf('.mc-wares', other.id)!);
  G.profile.inventory = kept.filter((it) => rankOf(it) < rankOf(other)).slice(0, 1);
  await lab.clickOn(fillBtn);
  await lab.step(2);
  mustSay('too little lesser gear', /^Not enough: all your lesser gear is worth/);
  moments.push(await lab.screen('merchant-fill-short'));
  G.profile.inventory = [];
  await lab.clickOn(fillBtn);
  await lab.step(2);
  mustSay('nothing he takes', /Nothing in your inventory he takes/);
  G.profile.inventory = kept;
  // (a wave further on his stock holds a legendary, bought with epics: never the ascendant, never itself)
  G.profile.records.bestReached = { crypt: 8 };
  G.profile.inventory = [...geared('epic', 8, 8), ...geared('rare', 10, 8), ...geared('ascendant', 1, 8)];
  delete G.profile.merchant;
  const wares = stockOf(G.profile);
  if (!STOCK_RARITIES.includes('legendary' as TradedRarity)) {
    lines.push('dearer wares to means: not in this tree');
  } else {
    const mixed = wares.map((it) => it.rarity).sort().join(',');
    lines.push(`a rich stash at wave 8 meets: ${mixed}`);
    if (mixed !== 'legendary,legendary,legendary,magic,rare') problems.push(`a rich stash at wave 8 meets ${mixed}`);
  }
  const legend = wares.find((it) => it.rarity === 'legendary');
  showMerchant(false);
  showMerchant(true);
  await lab.step(SETTLE);
  if (!legend) {
    if (STOCK_RARITIES.includes('legendary')) problems.push('at wave 8 his stock holds no legendary');
    else lines.push('sells nothing above epic: not in this tree');
  } else {
    const pricey = price(legend);
    const paidIn = Math.ceil(pricey / worth(G.profile.inventory.find((it) => it.rarity === 'epic')!) - 1e-6);
    lines.push(`his legendary (level ${legend.ilvl}) asks ${pricey.toFixed(2)}: ${paidIn} epics of level 8`);
    if (paidIn > MOST_PIECES) problems.push(`a legendary costs ${paidIn} epics of its level, over ${MOST_PIECES}`);
    await lab.clickOn(tileOf('.mc-wares', legend.id)!);
    await lab.clickOn(element('#merchant .mc-fill-best'));
    await lab.step(2);
    const paying = [...document.querySelectorAll<HTMLElement>('#merchant .mc-stash .mc-item.picked')]
      .map((tile) => G.profile.inventory.find((it) => it.id === tile.dataset.id)!);
    const payingIds = paying.map((it) => it.id);
    const payingRarities = paying.map((it) => it.rarity).join(', ');
    lines.push(`Auto-fill cheapest for his legendary: ${paying.length} pieces (${payingRarities})`);
    moments.push(await lab.screen('merchant-legend'));
    if (paying.some((it) => rankOf(it) >= rankOf(legend))) {
      problems.push('Auto-fill cheapest offered a legendary or better for a legendary');
    }
    if (!offer(G.profile, legend, payingIds).enough) problems.push('Auto-fill cheapest gave less than he asks');
    if (trade(G.profile, legend.id, payingIds)) {
      lines.push(`bought his legendary: ${stockOf(G.profile).length} wares left`);
    } else {
      problems.push('the legendary could not be bought with what Auto-fill cheapest gave');
    }
  }
  // (three runs begun: he restocks, full again)
  const ids = stockOf(G.profile).map((it) => it.id).join();
  G.profile.records.runs += RESTOCK_RUNS;
  const fresh = stockOf(G.profile);
  const same = fresh.map((it) => it.id).join() === ids;
  lines.push(`after ${RESTOCK_RUNS} runs: ${fresh.length} wares, ${same ? 'the same' : 'new'}`);
  if (fresh.length !== STOCK_RARITIES.length) problems.push(`restocked, he holds ${fresh.length}`);
  if (fresh.some((it) => ids.split(',').includes(it.id))) problems.push('the restock kept old wares');
  await lab.step(1, () => ({ keys: ['e'] }));
  await checkPreviewGear(options.canary, lines, problems);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caughtStock = problems.some((line) => line.startsWith('his stock holds'));
  const caughtWaiting = problems.some((line) => line.includes('the stash still waits'));
  const caughtShift = problems.some((line) => line.includes('as a ware is chosen'));
  const caughtPlain = problems.some((line) => line.startsWith('the empty card'));
  const caughtHost = problems.some((line) => line.startsWith('PR 1025\'s gear seeded on pr-1024'));
  const caught = caughtStock && caughtWaiting && caughtShift && caughtPlain && caughtHost;
  const said = (found: boolean): string => (found ? 'found' : 'unseen');
  lines.push(`canary: ${caught ? 'caught' : 'missed'} (the piece bought put back in his stock: ${said(caughtStock)}; `
    + `the stash left waiting with a ware chosen: ${said(caughtWaiting)}; `
    + `the deal's card following its ware: ${said(caughtShift)}; the empty card drawn as words: ${said(caughtPlain)}; `
    + `PR 1025's gear on any PR's preview: ${said(caughtHost)})`);
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: a planted fault went unseen'], moments };
}
