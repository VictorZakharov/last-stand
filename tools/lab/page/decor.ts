// `lab decor`: Odo's curios as a player meets them (`src/data/decor.ts`; his stands `src/world/shopDecor.ts`, the sale
// and the restock `src/game/decorShop.ts`, the card `src/ui/screens/decor/`, the house of records'
// `src/world/recordsDecor.ts`). A hero with a stash of commons, magics and a legendary he doesn't take walks into the
// shop: every spot shows a piece, none twice. At the first spot E opens the card, within the window, asking the
// piece's price; Buy takes the least of the stash that pays, the stash charged that much and no more, the piece his
// and saved, the spot bare and not to be used. Out of the shop and back a little before the spot's restock: still
// bare; out and back past it: stocked, with a piece the slot doesn't own. The house of records' half (its display
// spots on the room's own furniture, the placement menu) is `decorRecords.ts`. No pipeline is made in either room;
// each is counted and pictured. `--canary` plants a fault in each check, which it must catch.
import { Box3, Node, Vec3, boundsOf } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { DECOR, DECOR_IDS, SHOP_SPOT_DEFS, SHOP_SPOTS, shopSpotTop, type DecorId } from '../../../src/data/decor';
import { makeItem } from '../../../src/loot/items';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import { decorOf, payFor, slotDecor, worthOf } from '../../../src/loot/decor';
import { worth } from '../../../src/loot/merchant';
import { CLASSES } from '../../../src/data/classes/index';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { forgetShop, restockOf, shopShows } from '../../../src/game/decorShop';
import { shopDecor } from '../../../src/world/shopDecor';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import type { Item } from '../../../src/types';
import { countedFrame } from './villageHallCull';
import { toVillage } from './village';
import { shot } from './decorShots';
import { goInto, goOut, SETTLE, standAt, type Findings } from './decorStand';
import { inTheRecords, recordsCanaries } from './decorRecords';
import { lecternCanaries, saveSlotsReachable } from './decorLecterns';
import { poolCanaries, rotates, shopStandsRead } from './decorPool';

/** `--canary`: a fault planted in each check. */
export interface DecorOptions {
  canary: boolean;
}

const card = (): HTMLElement => document.getElementById('decor-buy')!;
const cardShown = (): boolean => !card().classList.contains('hidden');

/** The stash the hero comes with: commons and magics of level 1 for the price, and a legendary he mustn't be asked. */
function stashOf(): Item[] {
  const cls = CLASSES[G.profile.classId];
  const of = (rarity: Item['rarity'], count: number): Item[] =>
    Array.from({ length: count }, () => makeItem({ rarity, ilvl: 1, cls }));
  return [...of('common', COMMONS), ...of('magic', MAGICS), ...of('legendary', 1)];
}

/** The card's box's size on the screen (css px). */
const cardSize = (): DOMRect => card().querySelector('.db-box')!.getBoundingClientRect();

/** Whether the card's box lies within the window. */
function cardWithinWindow(): boolean {
  const box = card().querySelector('.db-box')!.getBoundingClientRect();
  return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
}

/** The shop as it opens: every spot shows a piece, none twice, none the slot owns. `canary` lifts the last piece off its spot. */
function shopStocked(f: Findings, canary: boolean): void {
  const shows = shopShows();
  const owned = slotDecor(G.profile);
  f.lines.push(`the shop shows: ${shows.map((id) => id ?? 'nothing').join(', ')}`);
  if (shows.some((id) => id === null)) f.problems.push('a spot of the shop stands bare as it opens');
  if (new Set(shows).size !== shows.length) f.problems.push('the shop shows one piece twice');
  const ownedShown = shows.filter((id) => id && owned.has(id));
  if (ownedShown.length) f.problems.push(`the shop shows pieces the slot owns: ${ownedShown.join(', ')}`);
  // (each on its spot's top: a stand's cloth, the mantel, the strongbox's lid, a crate's top)
  if (canary) shopDecor()!.holderAt(SHOP_SPOTS - 1).position.y += LIFTED;
  shows.forEach((id, i) => {
    if (!id) return;
    const { off } = footOf(shopDecor()!.holderAt(i).children[0], shopSpotTop(i));
    if (Math.abs(off) > ON_STAND) f.problems.push(`the ${id} stands ${(off * 1000).toFixed(1)} mm off its spot ${i}`);
  });
  if (canary) shopDecor()!.holderAt(SHOP_SPOTS - 1).position.y -= LIFTED;
}

/** At the first spot: E opens the card with the piece's price; Buy takes the least that pays. Returns the piece bought. */
async function buyAtFirstSpot(lab: Lab, f: Findings, canary: boolean): Promise<DecorId | null> {
  const o = villageObject('shopDecor0')!;
  const id = shopShows()[0];
  if (!id) return null;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  const near = objectNear();
  const says = labelSays(o).says;
  f.lines.push(`at the first spot: the object near is ${near?.id ?? 'none'}, its prompt "${says}"`);
  if (near !== o) f.problems.push(`at the first spot the object near is ${near?.id ?? 'none'}`);
  if (!says.includes(`Buy ${DECOR[id].name}`)) f.problems.push(`the first spot's prompt says "${says}"`);
  f.moments.push(await lab.screen('decor-shop-third', [`the shop over the shoulder, at the ${DECOR[id].name}`]));
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  if (!cardShown()) {
    f.problems.push('E at the first spot opened no card');
    return null;
  }
  if (!cardWithinWindow()) f.problems.push('the buy card leaves the window');
  const price = card().querySelector('.db-value')?.textContent ?? '';
  f.lines.push(`the card: "${card().querySelector('#db-name')?.textContent}", Odo asks ${price}`);
  if (Number(price) !== DECOR[id].price) f.problems.push(`the card asks ${price}, not ${DECOR[id].price}`);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(await lab.screen('decor-card', ['the buy card'], '#decor-buy .db-box'));
  const before = G.profile.stash.map((it) => it.id);
  const sized = cardSize();
  const pay = payFor(G.profile, id);
  const legendary = G.profile.stash.find((it) => it.rarity === 'legendary')!;
  await lab.clickOn(card().querySelector('.db-buy')!);
  await lab.step(SETTLE);
  stashCharged(f, before, pay, legendary, id);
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
function stashCharged(f: Findings, before: string[], pay: Item[], legendary: Item, id: DecorId): void {
  const after = new Set(G.profile.stash.map((it) => it.id));
  const gone = before.filter((it) => !after.has(it));
  const paid = worthOf(pay);
  f.lines.push(`bought: ${pay.length} pieces given (${pay.map((it) => it.rarity).join(', ')}, value ${paid}), `
    + `${gone.length} gone from the stash, ${G.profile.stash.length} left`);
  if (gone.length !== pay.length || pay.some((it) => after.has(it.id))) {
    f.problems.push(`the stash lost ${gone.length} pieces, not the ${pay.length} paid`);
  }
  if (pay.includes(legendary) || !after.has(legendary.id)) f.problems.push('a legendary was taken for a curio');
  // (enough, and no piece given that wasn't needed: without the least of them it would fall short)
  const least = Math.min(...pay.map(worth));
  if (paid < DECOR[id].price - 1e-6 || paid - least >= DECOR[id].price - 1e-6) {
    f.problems.push(`${paid} was paid for a price of ${DECOR[id].price}`);
  }
  if (!decorOf(G.profile).includes(id)) f.problems.push(`the ${id} bought isn't the hero's`);
  const saved = loadProfile(G.profile.classId);
  if (!decorOf(saved).includes(id)) f.problems.push(`the ${id} bought wasn't saved`);
  if (saved.stash.some((it) => gone.includes(it.id))) f.problems.push('the stash saved still holds what was paid');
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
/** the commons the legendary's buyer holds besides it: enough to pay any curio, so auto-fill picks them */
const LEGENDARY_BESIDE = 6;
const tileIn = (id: string): HTMLElement | null =>
  card().querySelector<HTMLElement>(`.db-given .db-item[data-id="${id}"]`);
const pickedIds = (): string[] =>
  [...card().querySelectorAll<HTMLElement>('.db-given .db-item.picked')].map((tile) => tile.dataset.id!);

/**
 * A legendary pays for a curio (from play, Kenneth's: any gear may pay, a poor deal, no change given): at the second
 * spot, with commons and a legendary in the stash, the card's own pick is commons alone; the player lets them go and
 * picks the legendary by hand, the card says he gives no change, and Buy takes the legendary and keeps the commons.
 * `canary` hands the legendary back after the sale.
 */
async function legendaryPays(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const o = villageObject('shopDecor1')!;
  const id = shopShows()[1];
  if (!id) {
    f.problems.push('the second spot shows nothing to buy with a legendary');
    return;
  }
  const cls = CLASSES[G.profile.classId];
  const commons = Array.from({ length: LEGENDARY_BESIDE }, () => makeItem({ rarity: 'common', ilvl: 1, cls }));
  const legendary = makeItem({ rarity: 'legendary', ilvl: 1, cls });
  G.profile.stash = [...commons, legendary];
  saveProfile(G.profile);
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  if (!cardShown()) {
    f.problems.push('E at the second spot opened no card');
    return;
  }
  const auto = pickedIds();
  f.lines.push(`a legendary beside ${LEGENDARY_BESIDE} commons, the ${id} asking ${DECOR[id].price}: the card picks `
    + `${auto.length} pieces, the legendary ${auto.includes(legendary.id) ? 'among them' : 'not'}`);
  if (auto.includes(legendary.id)) f.problems.push('the card picked the legendary where commons paid');
  for (const picked of auto) await lab.clickOn(tileIn(picked)!);
  await lab.clickOn(tileIn(legendary.id)!);
  await lab.step(2);
  const note = card().querySelector('.db-need')?.textContent ?? '';
  f.lines.push(`the legendary picked by hand alone: "${note}"`);
  if (pickedIds().join() !== legendary.id) f.problems.push(`picked by hand: ${pickedIds().length} pieces, not the legendary alone`);
  if (!/no change/.test(note)) f.problems.push(`given far over his price, the card says "${note}"`);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(await lab.screen('decor-card-legendary', ['a legendary picked by hand: no change given'],
    '#decor-buy .db-box'));
  await lab.clickOn(card().querySelector<HTMLElement>('.db-buy')!);
  await lab.step(SETTLE);
  if (canary) G.profile.stash.push(legendary);
  const saved = loadProfile(G.profile.classId);
  const kept = commons.filter((it) => G.profile.stash.some((left) => left.id === it.id)).length;
  const taken = !G.profile.stash.some((it) => it.id === legendary.id) && !saved.stash.some((it) => it.id === legendary.id);
  f.lines.push(`bought with the legendary: it ${taken ? 'taken' : 'still in the stash'}, ${kept} of `
    + `${LEGENDARY_BESIDE} commons kept, the ${id} ${decorOf(saved).includes(id) ? 'his and saved' : 'not his'}`);
  if (!taken) f.problems.push('the legendary paid for a curio wasn\'t taken');
  if (kept !== LEGENDARY_BESIDE) f.problems.push(`${LEGENDARY_BESIDE - kept} commons were taken with the legendary`);
  if (!decorOf(saved).includes(id)) f.problems.push(`the ${id} bought with the legendary isn't his`);
  await lab.clickOn(card().querySelector<HTMLElement>('.db-close')!);
  await lab.step(SETTLE);
}

async function restocked(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const due = restockOf(0);
  f.lines.push(`the first spot is stocked again ${due?.toFixed(1) ?? 'never'} s after he leaves`);
  if (due === null) {
    f.problems.push('the spot sold waits on no restock');
    return;
  }
  await goOut(lab);
  G.time += due - EARLY;
  await goInto(lab, 'merchant');
  if (canary) shopDecor()!.show(0, DECOR_IDS.find((id) => !shopShows().includes(id))!);
  spotBare(f, `back ${EARLY} s before its time`);
  await goOut(lab);
  G.time += due + LATE;
  await goInto(lab, 'merchant');
  const next = shopShows()[0];
  f.lines.push(`back ${LATE} s after its time: the first spot shows ${next ?? 'nothing'}`);
  if (!next) f.problems.push('the spot sold was never stocked again');
  if (next && slotDecor(G.profile).has(next)) f.problems.push(`the spot was stocked with the ${next} the slot owns`);
}

/** what the stash is given: commons and magics of level 1, and a legendary he doesn't take */
const COMMONS = 8;
const MAGICS = 2;
/** how far a piece's foot may stand off its spot's top (m), and how far the canary lifts one (m) */
const ON_STAND = 0.002;
const LIFTED = 0.05;
/** how long before and after its restock's time the shop is come back to (s) */
const EARLY = 5;
const LATE = 1;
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
  'west stand': [0, 1, 2], 'east stand': [3, 4, 5], mantel: [6, 7, 8], strongbox: [9, 10], crate: [11],
};

/** Each piece of the shop's furniture that holds spots, walking up to it from where the hero buys and from over it,
 *  the spots' middle looked at. */
function shopSpotsPictured(lab: Lab, f: Findings): void {
  for (const [name, spots] of Object.entries(SHOP_FURNITURE)) {
    const mean = (pick: (i: number) => number): number => spots.reduce((sum, i) => sum + pick(i), 0) / spots.length;
    const at = new Vec3(mean((i) => SHOP_SPOT_DEFS[i].at[0]), mean((i) => SHOP_SPOT_DEFS[i].at[1]) + 0.1,
      mean((i) => SHOP_SPOT_DEFS[i].at[2]));
    const way = new Vec3(mean((i) => SHOP_SPOT_DEFS[i].stand[0]) - at.x, 0, mean((i) => SHOP_SPOT_DEFS[i].stand[1]) - at.z)
      .normalize();
    f.moments.push(shot(lab, `decor-shop-${name.replace(' ', '-')}`, [`Odo's ${name}, its ${spots.length} spots`], {
      'walking up': { at, ...WALK_UP, from: way.clone().setY(WALK_UP.from.y) },
      'from above': { at, ...OVER, from: way.clone().multiplyScalar(OVER.from.z).setY(OVER.from.y) },
    }));
  }
}

/** Whether the canary's every planted fault was caught: lines saying which, and its verdict. */
function canaryRead(f: Findings): string[] {
  const caught = {
    'the piece bought put back on its spot': f.problems.some((p) => p.includes('just bought: the spot sold shows')),
    'a spot stocked before its time': f.problems.some((p) => p.includes('before its time: the spot sold shows')),
    'the legendary handed back': f.problems.some((p) => p.includes('wasn\'t taken')),
    'a shop piece off its spot': f.problems.some((p) => p.includes('mm off its spot')),
    ...recordsCanaries(f),
    ...lecternCanaries(f),
    ...poolCanaries(f),
  };
  const all = Object.values(caught).every(Boolean);
  const parts = Object.entries(caught).map(([what, found]) => `${what}: ${found ? 'found' : 'unseen'}`);
  return [`canary: ${all ? 'caught' : 'missed'} (${parts.join('; ')})`, all ? 'caught' : 'missed'];
}

/** `lab decor`. */
export async function decor(lab: Lab, options: DecorOptions): Promise<Report> {
  const f: Findings = { lines: [], problems: [], moments: [] };
  await toVillage(lab);
  lab.drawing = true;
  const p = G.profile = loadProfile(G.profile.classId);
  p.decor = [];
  p.stash = stashOf();
  saveProfile(p);
  forgetShop();
  const made = PIPELINES.made;
  await goInto(lab, 'merchant');
  rotates(f, options.canary);
  await lab.step(SETTLE);
  shopStocked(f, options.canary);
  shopStandsRead(f, options.canary);
  const shop = countedFrame(lab);
  f.lines.push(`the shop from where he stands: ${shop.draws} draws and ${shop.triangles} triangles`);
  await standAt(lab, 0, 0.8, Math.PI, 'top');
  f.moments.push(await lab.screen('decor-shop-top', ['the shop from above, its two stands either side']));
  shopSpotsPictured(lab, f);
  const bought = await buyAtFirstSpot(lab, f, options.canary);
  if (!bought) return { text: f.lines.join('\n'), problems: [...f.problems, 'nothing was bought'], moments: f.moments };
  spotBare(f, 'just bought');
  await restocked(lab, f, options.canary);
  await legendaryPays(lab, f, options.canary);
  await inTheRecords(lab, f, bought, options.canary);
  await saveSlotsReachable(lab, f, options.canary);
  const pipelines = PIPELINES.made - made;
  f.lines.push(`pipelines made from the shop's door to the end: ${pipelines}`);
  if (pipelines) f.problems.push(`${pipelines} pipelines made in the shop or the house of records`);
  if (!options.canary) return { text: f.lines.join('\n'), problems: f.problems, moments: f.moments };
  const [line, verdict] = canaryRead(f);
  f.lines.push(line);
  const problems = verdict === 'caught' ? [] : ['canary: a planted fault went unseen'];
  return { text: f.lines.join('\n'), problems, moments: f.moments };
}
