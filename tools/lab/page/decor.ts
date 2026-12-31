// `lab decor`: Odo's curios as a player meets them (`src/data/decor.ts`; his stands `src/world/shopDecor.ts`, the sale
// and the restock `src/game/decorShop.ts`, the card `src/ui/screens/decor/`, the house of records'
// `src/world/homeDecor.ts`). A hero carrying commons, magics and a legendary he doesn't take walks into the
// shop: every spot shows a piece, none twice. E opens a close-up. Talk to Odo sends him to the counter.
// Buy takes the least of what he carries that pays, the inventory charged that much and no more, the
// piece his and saved, the spot bare and not to be used. Out of the shop
// and back a little before the spot's restock: still
// bare; out and back past it: stocked, with a piece the slot doesn't own. The house of records' half (its display
// spots on the room's own furniture, the placement menu) is `decorRecords.ts`. No pipeline is made in either room;
// each is counted and pictured. `--canary` plants a fault in each check, which it must catch.
import { Box3, Node, Vec3, boundsOf } from './sceneApi.ts';
import { boxOf, type Lab, type Report } from './lab';
import { G } from '../../../src/state';
import { cameraStaged } from '../../../src/core/renderer';
import {
  CURIO_WORTH,
  DECOR,
  DECOR_IDS,
  priceTag,
  rarityCount,
  SHOP_SPOT_DEFS,
  SHOP_SPOTS,
  shopSpotTop,
  type CurioRarity,
  type DecorId,
} from '../../../src/data/decor';
import { makeItem } from '../../../src/loot/items';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import { curioWorth, decorOf, payFor, worthOf } from '../../../src/loot/decor';
// (orders through the module: an A/B's other commit may not have them yet)
import * as decorLoot from '../../../src/loot/decor';
import { CLASSES } from '../../../src/data/classes/index';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { holdShopClock, shopDay, shopShows, stockOf } from '../../../src/game/decorShop';
import { putAway } from '../../../src/perf/consent';
import { shopDecor } from '../../../src/world/shopDecor';
import { decorCardOpen, showCurioCard } from '../../../src/ui/screens/decor/decor';
import { talkOpen } from '../../../src/ui/screens/talk/talk';
import { pickReply, talkRevealed, talkShown } from './odoTalk';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import type { Item } from '../../../src/types';
import { countedFrame } from './villageHallCull';
import { toVillage } from './village';
import { shot } from './decorShots';
import { goInto, goOut, SETTLE, standAt, type Findings } from './decorStand';
import { inTheRecords, piecesSheet, recordsCanaries } from './decorRecords';
import { lecternCanaries, saveSlotsReachable } from './decorLecterns';
import { menuRoomCanaries } from './decorMenuRoom';
import { menuTextCanaries } from './decorMenuText';
import { inspectStand } from './decorLook';
import { poolCanaries, rotates, shopStandsRead } from './decorPool';
import { toneCanaries } from './decorTone';
import { furnitureCanaries } from './decorFurniture';
import { facesCanaries, piecesFaces } from './decorFaces';
import { piecesSharing, sharedCanaries } from './decorShared';
import { piecesInShop, piecesSetOut } from './decorPieceViews';
import { placesReached, walkCanaries } from './decorWalk';
import { autoCanaries } from './decorAuto';
import { caseShelvesCanaries } from './decorCaseShelves';
import { picturesCanaries, picturesCome } from './decorPictures';
import { replaceCanaries } from './decorReplace';
import { homeCanaries, homeRead } from './decorHome';
import { spotCanaries, spotRead } from './decorSpot';

/** `--canary`: a fault planted in each check. */
export interface DecorOptions {
  canary: boolean;
  /** only each piece alone, close up (`piecesSheet`) */
  pieces?: boolean;
  /** only every piece turned round in the house, its flicker read (`piecesOrbited`) */
  orbit?: boolean;
  /** only the shop, including both purchases and restocking */
  shop?: boolean;
  /** only the display spots' objects and dialog read (`spotRead`) */
  spot?: boolean;
  /** only the spot's card stepped and closed, smoothly (`easeRead`) */
  ease?: boolean;
  /** only the spot's card's frames timed through its opening, step and close (`framesRead`) */
  frames?: boolean;
  /** only a curio turned on its spot read (`turnRead`) */
  turn?: boolean;
  /** only every piece's faces read (`piecesFaces`) */
  faces?: boolean;
  /** only every piece lined up, its card over its look from the room (`lineupSheet`) */
  lineup?: boolean;
  /** with `pieces` or `lineup`: only these curios (all where none) */
  only?: string[];
}

const card = (): HTMLElement => document.getElementById('decor-buy')!;
const cardShown = (): boolean => decorCardOpen();

/** The gear the hero carries in: every rung of level 1 gear, worth more than the dearest piece asks (`curioWorth`). */
function gearOf(): Item[] {
  const cls = CLASSES[G.profile.classId];
  const of = (rarity: Item['rarity'], count: number): Item[] =>
    Array.from({ length: count }, () => makeItem({ rarity, ilvl: 1, cls }));
  return [...of('common', COMMONS), ...of('magic', MAGICS), ...of('rare', RARES), ...of('epic', EPICS),
    ...of('legendary', LEGENDARIES), ...of('ascendant', ASCENDANTS), ...of('ultimate', ULTIMATES)];
}

/** The card's box on the screen as drawn (css px). */
const cardSize = (): DOMRect => boxOf(card().querySelector('.db-box')!);

/** Whether the card's box lies within the window. */
function cardWithinWindow(): boolean {
  const box = cardSize();
  if (!box.width) return false;
  return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
}

/** The shop as it opens: every spot shows a piece, none twice. `canary` lifts the last piece off its spot. */
function shopStocked(f: Findings, canary: boolean): void {
  const shows = shopShows();
  f.lines.push(`the shop shows: ${shows.map((id) => id ?? 'nothing').join(', ')}`);
  if (shows.some((id) => id === null)) f.problems.push('a spot of the shop stands bare as it opens');
  if (new Set(shows).size !== shows.length) f.problems.push('the shop shows one piece twice');
  // (each on its spot's top: a stand's cloth, the display table's runner, a plinth, the mantel)
  if (canary) shopDecor()!.holderAt(SHOP_SPOTS - 1).position.y += LIFTED;
  shows.forEach((id, i) => {
    if (!id) return;
    const piece = shopDecor()!.holderAt(i).children.find((child) => child.userData.curio)!;
    const { off } = footOf(piece, shopSpotTop(i));
    if (Math.abs(off) > ON_STAND) f.problems.push(`the ${id} stands ${(off * 1000).toFixed(1)} mm off its spot ${i}`);
  });
  if (canary) shopDecor()!.holderAt(SHOP_SPOTS - 1).position.y -= LIFTED;
  // (a paper tag by each piece shown, saying its price as the card does; none by a bare spot)
  if (canary) shopDecor()!.tagAt(0).visible = false;
  const tagged = shows.filter((id, i) => !!id && shopDecor()!.tagAt(i).visible).length;
  f.lines.push(
    `price tags: ${tagged} of ${shows.filter(Boolean).length} pieces tagged (` +
    `${shows.map(id => (id ? priceTag(id) : '-')).join(', ')})`
  );
  shows.forEach((id, i) => {
    if (!!id !== shopDecor()!.tagAt(i).visible)
      f.problems.push(`spot ${i}'s price tag is ${id ? 'missing' : 'shown bare'}`);
  });
  if (canary) shopDecor()!.tagAt(0).visible = true;
}

/** E inspects the piece. Talk to Odo walks to his counter and his talk opens on it, its name and price in his
 *  lines, never the card from the bare stand (from Victor's review of #1076: "buying goes through Odo"); then I'll take
 *  it opens the card. `canary` opens the card straight from the stand. False where the card never opened. */
async function askedOfOdo(lab: Lab, f: Findings, id: DecorId, canary: boolean, browse = false): Promise<boolean> {
  const stood = G.player.pos.clone();
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(60);
  const look = document.querySelector('#decor-look:not(.hidden)');
  const button = look?.querySelector<HTMLElement>('.dl-talk');
  if (!look || !button || !cameraStaged() || talkOpen() || cardShown() || stood.distanceTo(G.player.pos) > 0.01) {
    f.problems.push('E did not inspect the piece at the stand before talking');
    return false;
  }
  if (browse) {
    await lab.clickOn(look.querySelector<HTMLElement>('.dl-next')!);
    await lab.step(86);
    if (stood.distanceTo(G.player.pos) > 0.01) f.problems.push('the hero walked to the browsed piece');
  }
  if (look.querySelector('#dl-name')?.textContent !== DECOR[id].name
    || look.querySelector('#dl-story')?.textContent !== DECOR[id].line
    || look.querySelector('.db-tag b')?.textContent !== priceTag(id)) {
    f.problems.push(`the close-up of ${id} lacks its name, story or price`);
  }
  f.moments.push(await lab.screen(`decor-look-${id}`, [`A closer look at the ${DECOR[id].name}`]));
  await lab.clickOn(button);
  const target = G.player.walkTo?.clone();
  if (canary) showCurioCard(0);
  const straight = cardShown() && !talkOpen();
  let frames = 0;
  while (!talkOpen() && frames < WALK_MOST) {
    await lab.step(1);
    frames++;
  }
  const [count, rarity] = DECOR[id].cost;
  const priced = rarityCount(count, rarity);
  await talkRevealed(lab);
  const talk = talkShown();
  const counter = villageObject('shopCounter')!;
  const off = Math.hypot(G.player.pos.x - counter.at[0], G.player.pos.z - counter.at[1]);
  f.lines.push(`Inspected ${id} at the stand, Talk to Odo clicked. After ${frames} frames `
    + `${talk.open ? `Odo's talk at "${talk.node}"` : 'no talk'}, the hero ${off.toFixed(2)} m from his counter`);
  f.lines.push(`  Odo says: ${talk.says.join(' / ')}`);
  f.lines.push(`  replies: ${talk.replies.join(' / ')}`);
  if (straight) f.problems.push('the card opened from the bare stand, not through Odo');
  if (!talk.open) {
    f.lines.push('Walk from ' + [stood.x, stood.z] + ' to ' + [target?.x, target?.z]
      + ' ended at ' + [G.player.pos.x, G.player.pos.z] + ', inspection still staged ' + cameraStaged());
    f.problems.push('Talk to Odo opened no conversation');
    return false;
  }
  if (off > counter.reach) f.problems.push(`the talk opened ${off.toFixed(2)} m from the counter, past its reach`);
  if (talk.node !== 'ask') f.problems.push(`Odo's talk opened at "${talk.node}", not on the piece asked about`);
  const said = talk.says.join(' ');
  if (!said.includes(DECOR[id].name)) f.problems.push(`Odo's lines never name the ${DECOR[id].name}`);
  if (!said.includes(priced)) f.problems.push(`Odo's lines never say his price (${priced})`);
  f.moments.push(await lab.screen('decor-talk', [`Odo talking of the ${DECOR[id].name}`]));
  if (!(await pickReply(lab, 'take it'))) f.problems.push('Odo\'s talk offered no I\'ll take it');
  await lab.step(SETTLE);
  return cardShown();
}

/** His window's tabs, from the curios' list: the line saying how long till the next lot; Gear shows the trade and
 *  Curios the list again, the window one size and in one place throughout, his store credit said under his name on
 *  each. */
async function tabbed(lab: Lab, f: Findings): Promise<void> {
  const size = (): string => {
    const box = boxOf(document.querySelector('#merchant .mc-box')!);
    return `${box.width.toFixed(0)}x${box.height.toFixed(0)} at ${box.top.toFixed(0)}`;
  };
  const tab = (name: string): HTMLElement =>
    document.querySelector<HTMLElement>(`#merchant .mc-tab[data-tab="${name}"]`)!;
  const said = card().querySelector('.db-restock')?.textContent ?? '';
  const credit = (): string => {
    const line = document.querySelector<HTMLElement>('#merchant .mc-sub')!;
    return boxOf(line).height > 0 && !line.classList.contains('off') ? line.textContent ?? '' : '';
  };
  const credits = [credit()];
  const sizes = [size()];
  await lab.clickOn(tab('gear'));
  await lab.step(SETTLE);
  const gear = !cardShown() && !document.querySelector('#merchant .mc-cols')!.classList.contains('off');
  credits.push(credit());
  sizes.push(size());
  f.moments.push(await lab.screen('decor-gear-tab', ['Odo\'s window on its Gear tab'], '#merchant .mc-box'));
  await lab.clickOn(tab('curios'));
  await lab.step(SETTLE);
  sizes.push(size());
  credits.push(credit());
  f.lines.push(
    `the tabs: "${said}"; Gear ${gear ? 'shows the trade' : 'shows no trade'}, ` +
      `Curios ${cardShown() ? 'back' : 'not back'}; the window ${sizes.join(', ')}`
  );
  if (!/^New curios in \d/.test(said))
    f.problems.push(`the curios' page says "${said}", not how long till the next lot`);
  if (credits.some(says => !says.startsWith('Store credit'))) {
    f.problems.push(`his store credit isn't said on every tab: ${credits.map(says => `"${says}"`).join(', ')}`);
  }
  if (!gear || !cardShown()) f.problems.push('the window\'s tabs don\'t turn between Gear and Curios');
  if (new Set(sizes).size !== 1) f.problems.push(`the window moves as its tabs turn: ${sizes.join(', ')}`);
}

/** Today’s curios keeps the sold spot as a receipt. A piece still on its stand opens for sale. */
async function listFromTalk(lab: Lab, f: Findings): Promise<void> {
  const counter = villageObject('shopCounter')!;
  await standAt(lab, counter.stand[0], counter.stand[1], Math.PI, 'third');
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  if (!(await pickReply(lab, 'Today’s curios'))) {
    f.problems.push('Odo\'s talk offered no Today’s curios');
    return;
  }
  await lab.step(SETTLE);
  const cards = [...card().querySelectorAll<HTMLElement>('.db-card')];
  const shows = shopShows(), lot = stockOf(shopDay());
  const paid = cards.filter(c => c.classList.contains('db-paid')).length;
  f.lines.push(`Today’s curios: ${cards.length} cards, ${paid} paid, ${shows.filter(Boolean).length} on stands`);
  if (!cardShown() || cards.length !== SHOP_SPOTS)
    f.problems.push(`the curios' list shows ${cards.length} of ${SHOP_SPOTS} pieces`);
  for (const [spot, c] of cards.entries()) {
    if (Number(c.dataset.spot) !== spot || c.querySelector('.db-cname')?.textContent !== DECOR[lot[spot]]?.name
      || c.classList.contains('db-paid') !== !shows[spot]) f.problems.push(`wrong curio or receipt at spot ${spot}`);
  }
  if (!cardWithinWindow()) f.problems.push('the curios\' list leaves the window');
  // Capture the actual portraits, not the spinners from the first frames of a cold shop.
  const images = cards.flatMap(c => [...c.querySelectorAll<HTMLImageElement>('.db-cpic img')]);
  if (images.length !== cards.length) f.problems.push('missing shop portrait holders');
  await picturesCome(lab, f, false, images);
  putAway(); // a slow boot's report prompt can cover the tabs
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(await lab.screen('decor-list', ['Odo\'s curios of the day'], '#merchant .mc-box'));
  await tabbed(lab, f);
  // (turning back to the tab lists them afresh: the cards taken again)
  const available = card().querySelector<HTMLElement>('.db-card:not(.db-paid)');
  if (!available) {
    f.problems.push('no curio left to buy');
    return;
  }
  const sized = cardSize();
  const first = shows[Number(available.dataset.spot)];
  await lab.clickOn(available);
  await lab.step(SETTLE);
  const name = card().querySelector('#db-name')?.textContent ?? '';
  const now = cardSize();
  f.lines.push(`a card clicked: the buy view shows "${name}"; the box ${sized.width.toFixed(0)} by `
    + `${sized.height.toFixed(0)} px as a list, ${now.width.toFixed(0)} by ${now.height.toFixed(0)} as one piece`);
  if (!first || name !== DECOR[first].name || card().querySelector('.db-one.db-receipt')) {
    f.problems.push(`expected a piece for sale, opened "${name}"`);
  }
  if (Math.abs(now.width - sized.width) > 1 || Math.abs(now.height - sized.height) > 1) {
    f.problems.push('the curios\' box changed its size from the list to one piece');
  }
  await lab.clickOn(card().querySelector<HTMLElement>('.db-close')!);
  await lab.step(SETTLE);
}

/** At the first spot: E inspects the piece, then through Odo's talk the card opens with its price. Buy takes the least
 *  that pays. Returns the piece bought. */
async function buyAtFirstSpot(lab: Lab, f: Findings, canary: boolean): Promise<DecorId | null> {
  const o = villageObject('shopDecor0')!;
  const id = shopShows()[0];
  if (!id) return null;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  const near = objectNear();
  const says = labelSays(o).says;
  f.lines.push(`at the first spot: the object near is ${near?.id ?? 'none'}, its prompt "${says}"`);
  if (near !== o) f.problems.push(`at the first spot the object near is ${near?.id ?? 'none'}`);
  if (says.split('|')[0] !== DECOR[id].name) f.problems.push(`the first spot's prompt says "${says}"`);
  f.moments.push(await lab.screen('decor-shop-third', [`the shop over the shoulder, at the ${DECOR[id].name}`]));
  if (!(await askedOfOdo(lab, f, id, canary))) {
    f.problems.push('the card never opened through Odo\'s talk');
    return null;
  }
  if (!cardWithinWindow()) f.problems.push('the buy card leaves the window');
  const price = card().querySelector('.db-value')?.textContent ?? '';
  f.lines.push(`the card: "${card().querySelector('#db-name')?.textContent}", Odo asks ${price}`);
  if (Number(price) !== DECOR[id].price) f.problems.push(`the card asks ${price}, not ${DECOR[id].price}`);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(await lab.screen('decor-card', ['the buy card'], '#decor-buy .db-box'));
  const before = G.profile.inventory.map((it) => it.id);
  const sized = cardSize();
  const pay = payFor(G.profile, id);
  await lab.clickOn(card().querySelector('.db-buy')!);
  await lab.step(SETTLE);
  inventoryCharged(f, before, pay, id);
  const now = cardSize();
  f.lines.push(`the card ${sized.width.toFixed(0)} by ${sized.height.toFixed(0)} px, once bought `
    + `${now.width.toFixed(0)} by ${now.height.toFixed(0)}`);
  if (Math.abs(now.width - sized.width) > 1 || Math.abs(now.height - sized.height) > 1) {
    f.problems.push('the card changed its size as the piece was bought');
  }
  f.moments.push(await lab.screen('decor-card-bought', ['the card once bought'], '#decor-buy .db-box'));
  await lab.clickOn(card().querySelector('.db-close')!);
  await lab.step(SETTLE);
  if (cardShown()) f.problems.push('Done left the card up');
  if (canary) shopDecor()!.show(0, id);
  return id;
}

/** After Buy: the pieces paid gone and nothing else, what was paid within one piece of the price, the curio his and
 *  saved, the spot bare and not there to use. */
function inventoryCharged(f: Findings, before: string[], pay: Item[], id: DecorId): void {
  const after = new Set(G.profile.inventory.map((it) => it.id));
  const gone = before.filter((it) => !after.has(it));
  const paid = worthOf(pay);
  f.lines.push(`bought: ${pay.length} pieces given (${pay.map((it) => it.rarity).join(', ')}, value ${paid}), `
    + `${gone.length} gone from the inventory, ${G.profile.inventory.length} left`);
  if (gone.length !== pay.length || pay.some((it) => after.has(it.id))) {
    f.problems.push(`the inventory lost ${gone.length} pieces, not the ${pay.length} paid`);
  }
  // (enough, and no piece given that wasn't needed: without the least of them it would fall short)
  const least = Math.min(...pay.map(curioWorth));
  if (paid < DECOR[id].price - 1e-6 || paid - least >= DECOR[id].price - 1e-6) {
    f.problems.push(`${paid} was paid for a price of ${DECOR[id].price}`);
  }
  if (decorOf(G.profile).includes(id)) f.problems.push('Curio granted before pickup');
  const saved = loadProfile(G.profile.classId);
  if (!Object.values(decorLoot.curioOrdersOf?.(saved) ?? {}).some(o => o.id === id && o.at === TODAY + 120000))
    f.problems.push('The two-minute order was not saved');
  if (saved.inventory.some(it => gone.includes(it.id)))
    f.problems.push('the inventory saved still holds what was paid');
}

/** The spot sold read bare, its object away, and nothing to use there. */
function spotBare(f: Findings, when: string): void {
  const shown = shopShows()[0];
  const near = objectNear();
  f.lines.push(`${when}: the first spot shows ${shown ?? 'nothing'}, the object near is ${near?.id ?? 'none'}`);
  if (shown) f.problems.push(`${when}: the spot sold shows the ${shown}`);
  if (near?.id === 'shopDecor0') f.problems.push(`${when}: the bare spot can still be used`);
}

/** Out of the shop and back just before the spot's time: bare; out and back past it: a piece the slot doesn't own. */
const tileIn = (id: string): HTMLElement | null =>
  card().querySelector<HTMLElement>(`.db-given .db-item[data-id="${id}"]`);
const pickedIds = (): string[] =>
  [...card().querySelectorAll<HTMLElement>('.db-given .db-item.picked')].map((tile) => tile.dataset.id!);

/** the most commons held besides the piece's own rarity: fewer than one of those pays, so the card's own pick leaves
 *  them (`commonsBeside`) */
const COMMONS_BESIDE = 6;
/** How many commons go beside gear of `rarity`: `COMMONS_BESIDE`, held under what one piece of it pays. */
const commonsBeside = (rarity: CurioRarity): number => Math.min(COMMONS_BESIDE, Math.ceil(CURIO_WORTH[rarity]) - 1);

/**
 * Gear of the rarity a piece is priced in pays it, its tag's count exactly (from play, Kenneth's: "not everything
 * should cost legendaries"; any gear may pay): at the second spot, with twice the piece's count of its rarity in the
 * inventory and a few commons, the card's own pick is exactly its count of that
 * rarity and "Price covered"; the rest of them picked
 * by hand, it warns that local barter gives no change. Buy takes those picked and
 * keeps the commons. The tag in the shop says the same
 * count (`priceTag`). `canary` hands the gear back after the sale. (The pieces were all priced in legendaries once.)
 */
async function rarityPays(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  // Stand at the table, browse to the east stand and buy that piece through the counter.
  const o = villageObject('shopDecor0')!;
  const id = shopShows()[1];
  if (!id) {
    f.problems.push('the second spot shows nothing to buy with legendaries');
    return;
  }
  const [count, rarity] = DECOR[id].cost;
  const beside = commonsBeside(rarity);
  const cls = CLASSES[G.profile.classId];
  const commons = Array.from({ length: beside }, () => makeItem({ rarity: 'common', ilvl: 1, cls }));
  const legendaries = Array.from({ length: count * 2 }, () => makeItem({ rarity, ilvl: 1, cls }));
  G.profile.inventory = [...commons, ...legendaries];
  saveProfile(G.profile);
  // (through his eyes: over the shoulder the view's middle rests nearer the first spot beside it, and E takes what the
  // view looks at, its prompt saying so)
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'first');
  if (objectNear() !== o) f.problems.push(`at the table the object near is ${objectNear()?.id ?? 'none'}`);
  if (!(await askedOfOdo(lab, f, id, false, true))) {
    f.problems.push("the second spot's card never opened through Odo's talk");
    return;
  }
  const auto = pickedIds();
  const autoLegendaries = auto.filter(pick => legendaries.some(it => it.id === pick)).length;
  f.lines.push(
    `${rarityCount(count * 2, rarity)} and ${beside} commons, the ${id} asking ${DECOR[id].price} (${
      priceTag(id)
    }): the ` +
      `card picks ${auto.length} pieces, ${autoLegendaries} of them ${rarity}`
  );
  if (autoLegendaries !== count || auto.length !== count) {
    f.problems.push(`the card picked ${autoLegendaries} ${rarity} of ${auto.length} for a price of ${priceTag(id)}`);
  }
  const enough = card().querySelector('.db-need')?.textContent ?? '';
  if (!/Price covered/.test(enough))
    f.problems.push(`${priceTag(id)} for a price of ${priceTag(id)}: the card says "${enough}"`);
  for (const it of legendaries) if (!auto.includes(it.id)) await lab.clickOn(tileIn(it.id)!);
  await lab.step(2);
  const note = card().querySelector('.db-need')?.textContent ?? '';
  f.lines.push(`all ${rarityCount(count * 2, rarity)} picked by hand: "${note}"`);
  if (!/no change/.test(note)) f.problems.push(`given far over his price, the card says "${note}"`);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(
    await lab.screen(
      'decor-card-legendary',
      ['gear of its rarity picked by hand, local barter gives no change'],
      '#decor-buy .db-box'
    )
  );
  await lab.clickOn(card().querySelector<HTMLElement>('.db-buy')!);
  await lab.step(SETTLE);
  if (canary) G.profile.inventory.push(...legendaries);
  const saved = loadProfile(G.profile.classId);
  const pending = Object.values(decorLoot.curioOrdersOf?.(saved) ?? {}).some(o => o.id === id && o.at > 0);
  const taken = legendaries.filter((it) => !G.profile.inventory.some((left) => left.id === it.id)
    && !saved.inventory.some((left) => left.id === it.id)).length;
  const kept = commons.filter((it) => G.profile.inventory.some((left) => left.id === it.id)).length;
  f.lines.push(`bought with ${rarity}: ${taken} of ${count * 2} taken, ${kept} of ${beside} commons kept, the ${id} `
    + `${pending ? 'ordered' : 'not ordered'}`);
  if (taken !== count * 2) f.problems.push(`the gear paid for a curio wasn't all taken (${taken} of ${count * 2})`);
  if (kept !== beside) f.problems.push(`${beside - kept} commons were taken with the ${rarity}`);
  if (!pending) f.problems.push('Missing paid order for ' + id);
  await lab.clickOn(card().querySelector<HTMLElement>('.db-close')!);
  await lab.step(SETTLE);
}

/** The spot sold stays bare for the rest of the day, by the fixed clock: out and back the same day, bare; out and back
 *  the next day, stocked. `canary` puts a piece back on it the same day. */
async function restocked(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await goOut(lab);
  holdShopClock(TODAY + LATER);
  await goInto(lab, 'merchant');
  if (canary) shopDecor()!.show(0, DECOR_IDS.find((id) => !shopShows().includes(id))!);
  spotBare(f, 'back later the same day');
  await goOut(lab);
  holdShopClock(TODAY + DAY_MS + LATER);
  await goInto(lab, 'merchant');
  const next = shopShows()[0];
  f.lines.push(`back the next day: the first spot shows ${next ?? 'nothing'}`);
  if (!next) f.problems.push('the spot sold was never stocked again');
}

/** what the inventory is given: gear of level 1 of every rung, worth more than the dearest piece (an ultimate) */
const COMMONS = 20;
const MAGICS = 8;
const RARES = 6;
const EPICS = 6;
const LEGENDARIES = 4;
const ASCENDANTS = 2;
const ULTIMATES = 1;
/** the most frames the hero may take to walk from a stand to Odo's counter */
const WALK_MOST = 600;
/** how far a piece's foot may stand off its spot's top (m), and how far the canary lifts one (m) */
const ON_STAND = 0.002;
const LIFTED = 0.05;
/** the fixed clock's day the shop is first met on, a day's length and how much later in it he comes back (ms) */
const TODAY = 20400 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LATER = 6 * 60 * 60 * 1000;
/** the shop's stands' shots: walking up to one and from over it (the way back to the camera in the stand's frame, m,
 *  degrees) */
const WALK_UP = { from: new Vec3(0, 0.55, 1), distance: 1.4, fov: 50 };
const OVER = { from: new Vec3(0, 2.2, 0.8), distance: 1.4, fov: 50 };

/** A piece's height over the top it's on (its lowest point less the top, `on`, m), and its box. */
function footOf(piece: Node, on: number): { off: number; box: Box3 } {
  piece.updateMatrixWorld(true);
  const box = boundsOf(piece, new Box3(), true);
  return { off: box.min.y - on, box };
}

/** The shop's furniture holding spots, each with the spots (by number) on it. */
const SHOP_FURNITURE: Record<string, readonly number[]> = {
  'display table': [0], 'east stand': [1], 'corner stand': [2], plinth: [3],
};

/** Each piece of the shop's furniture that holds spots, walking up to it from where the hero buys and from over it,
 *  the spots' middle looked at. */
function shopSpotsPictured(lab: Lab, f: Findings): void {
  for (const [name, spots] of Object.entries(SHOP_FURNITURE)) {
    const mean = (pick: (i: number) => number): number => spots.reduce((sum, i) => sum + pick(i), 0) / spots.length;
    const at = new Vec3(
      mean(i => SHOP_SPOT_DEFS[i].at[0]),
      mean(i => SHOP_SPOT_DEFS[i].at[1]) + 0.1,
      mean(i => SHOP_SPOT_DEFS[i].at[2])
    );
    const way = new Vec3(
      mean(i => SHOP_SPOT_DEFS[i].stand[0]) - at.x,
      0,
      mean(i => SHOP_SPOT_DEFS[i].stand[1]) - at.z
    ).normalize();
    f.moments.push(
      shot(lab, `decor-shop-${name.replace(' ', '-')}`, [`Odo's ${name}, its ${spots.length} spots`], {
        'walking up': { at, ...WALK_UP, from: way.clone().setY(WALK_UP.from.y) },
        'from above': { at, ...OVER, from: way.clone().multiplyScalar(OVER.from.z).setY(OVER.from.y) },
      })
    );
  }
}

/** Faults planted during the shop visit alone. */
function shopCanaries(f: Findings): Record<string, boolean> {
  return {
    'a curio behind its card': f.problems.some((p) => p.includes('curio outside the free view')),
    'an unresponsive arrow': f.problems.some((p) => p.includes('browse missed the curio')),
    'a sudden zoom': f.problems.some((p) => p.includes('zoom skipped its glide')),
    'a sudden return': f.problems.some((p) => p.includes('curio skipped its short turn back')),
    'a buying place inside an obstacle': f.problems.some((p) => p.includes('inside an obstacle')),
    'the day\'s stock frozen': f.problems.some((p) => p.includes('showed only')),
    ...walkCanaries(f),
    'the piece bought put back on its spot': f.problems.some((p) => p.includes('just bought: the spot sold shows')),
    'a spot stocked again the same day': f.problems.some((p) => p.includes('same day: the spot sold shows')),
    'the gear handed back': f.problems.some((p) => p.includes('wasn\'t all taken')),
    'a shop piece off its spot': f.problems.some((p) => p.includes('mm off its spot')),
    'a price tag missing': f.problems.some((p) => p.includes('price tag is missing')),
    'the card opened from the bare stand': f.problems.some((p) => p.includes('from the bare stand')),
  };
}

/** Whether every planted fault was caught. */
function canaryRead(f: Findings, shopOnly = false): string[] {
  const caught = shopOnly ? shopCanaries(f) : {
    ...shopCanaries(f),
    ...recordsCanaries(f),
    ...lecternCanaries(f),
    ...menuTextCanaries(f),
    ...menuRoomCanaries(f),
    ...toneCanaries(f),
    ...poolCanaries(f),
    ...furnitureCanaries(f),
    ...facesCanaries(f),
    ...sharedCanaries(f),
    ...autoCanaries(f),
    ...caseShelvesCanaries(f),
    ...picturesCanaries(f),
    ...replaceCanaries(f),
    ...homeCanaries(f),
    ...spotCanaries(f),
  };
  const all = Object.values(caught).every(Boolean);
  const parts = Object.entries(caught).map(([what, found]) => `${what}: ${found ? 'found' : 'unseen'}`);
  return [`canary: ${all ? 'caught' : 'missed'} (${parts.join('; ')})`, all ? 'caught' : 'missed'];
}

/** The curios `only` names (every one where it names none); throws on an id the pool hasn't. */
function piecesOf(only: string[] | undefined): readonly DecorId[] {
  if (!only?.length) return DECOR_IDS;
  const unknown = only.filter((id) => !(DECOR_IDS as readonly string[]).includes(id));
  if (unknown.length) throw new Error(`--only: no curio ${unknown.join(', ')} (data/decor.ts's ids)`);
  return only as DecorId[];
}

/** `lab decor`. */
export async function decor(lab: Lab, options: DecorOptions): Promise<Report> {
  const f: Findings = { lines: [], problems: [], moments: [] };
  await toVillage(lab);
  if (options.pieces) {
    await piecesSheet(lab, f, piecesOf(options.only));
    await piecesSetOut(lab, f, piecesOf(options.only));
    await piecesInShop(lab, f, piecesOf(options.only));
    return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  }
  if (options.orbit) {
    const { piecesOrbited } = await import('./decorOrbit');
    await piecesOrbited(lab, f, piecesOf(options.only), options.canary);
    // (a canary run fails only on its canary missed: its pieces' own flicker is the plain run's to judge)
    const problems = options.canary ? f.problems.filter((p) => p.startsWith('canary:')) : f.problems;
    return { text: f.lines.join('\n'), problems, moments: f.moments };
  }
  if (options.lineup) {
    const { lineupSheet } = await import('./decorLineup');
    await lineupSheet(lab, f, piecesOf(options.only));
    return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  }
  if (options.spot) {
    lab.drawing = true;
    await spotRead(lab, f, options.canary);
    const missed = options.canary && !Object.values(spotCanaries(f)).every(Boolean);
    const problems = options.canary ? (missed ? ['canary: a planted fault went unseen'] : []) : f.problems;
    return { text: f.lines.join('\n'), problems, moments: f.moments };
  }
  if (options.frames) {
    lab.drawing = true;
    const { framesRead } = await import('./decorSpotFrames');
    await framesRead(lab, f, options.canary);
    return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  }
  if (options.ease) {
    lab.drawing = true;
    const { easeRead } = await import('./decorSpotEase');
    await easeRead(lab, f, options.canary);
    return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  }
  if (options.turn) {
    lab.drawing = true;
    const { turnRead } = await import('./decorTurn');
    await turnRead(lab, f, options.canary);
    return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  }
  if (options.faces) {
    piecesFaces(f, options.canary, piecesOf(options.only));
    piecesSharing(f, options.canary);
    const missed = options.canary && !Object.values({ ...facesCanaries(f), ...sharedCanaries(f) }).every(Boolean);
    const problems = f.problems.filter((p) => !p.startsWith('canary piece:'));
    if (missed) problems.push('canary: a planted fault went unseen');
    return { text: f.lines.join('\n'), problems, moments: [] };
  }
  if (!options.shop) {
    piecesFaces(f, options.canary);
    piecesSharing(f, options.canary);
  }
  lab.drawing = true;
  const p = G.profile = loadProfile(G.profile.classId);
  p.decor = [];
  p.inventory = gearOf();
  p.odoSold = undefined;
  saveProfile(p);
  holdShopClock(TODAY);
  const made = PIPELINES.made;
  await goInto(lab, 'merchant');
  rotates(f, options.canary);
  // (the fixed clock held again: the rotation's read let it go)
  holdShopClock(TODAY);
  await lab.step(SETTLE);
  shopStocked(f, options.canary);
  shopStandsRead(f, options.canary);
  placesReached(
    lab,
    f,
    'merchant',
    SHOP_SPOT_DEFS.map((spot, i) => ({ name: `spot ${i} (${spot.on})`, at: spot.stand })),
    options.canary,
    'decor-shop-walk'
  );
  const shop = countedFrame(lab);
  f.lines.push(`the shop from where he stands: ${shop.draws} draws and ${shop.triangles} triangles`);
  await standAt(lab, 0, 0.8, Math.PI, 'top');
  f.moments.push(await lab.screen('decor-shop-top', ['the shop from above, its two stands either side']));
  shopSpotsPictured(lab, f);
  await inspectStand(lab, f, options.canary);
  const bought = await buyAtFirstSpot(lab, f, options.canary);
  if (!bought) return { text: f.lines.join('\n'), problems: [...f.problems, 'nothing was bought'], moments: f.moments };
  spotBare(f, 'just bought');
  await listFromTalk(lab, f);
  await restocked(lab, f, options.canary);
  await rarityPays(lab, f, options.canary);
  if (!options.shop) {
    decorLoot.collectDelivery?.(G.profile, Infinity);
    await inTheRecords(lab, f, bought, options.canary);
    await saveSlotsReachable(lab, f, options.canary);
    await homeRead(lab, f, options.canary);
    await spotRead(lab, f, options.canary);
  }
  holdShopClock(null);
  const pipelines = PIPELINES.made - made;
  f.lines.push(`pipelines made from the shop's door to the end: ${pipelines}`);
  if (pipelines) f.problems.push(`${pipelines} pipelines made in the shop or the house of records`);
  if (!options.canary) return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  const [line, verdict] = canaryRead(f, options.shop);
  f.lines.push(line);
  const problems = verdict === 'caught' ? [] : ['canary: a planted fault went unseen'];
  return { text: f.lines.join('\n'), problems, moments: f.moments };
}
