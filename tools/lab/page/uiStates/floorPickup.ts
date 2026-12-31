// `lab ui`'s `floorPickup` state, held to Victor's asks on #1022 ("an option to pick up whole stack. Maybe left side
// icon to pick up all, right side to expand. To save time. Maybe autopickup toggle key, so players can choose an
// approach that works for them"), and to his word after it ("Users can click on whole badge to open all. We don't
// need a full-screen icon if it's meant to see all"): a pile thrown round the hero, its plate's pick up all clicked
// takes the whole pile into the inventory; with room for four, four are taken, the best, and the rest left on the
// floor; with no room nothing is taken and the pile stays folded; on touch the icon's first tap says what it does and
// takes nothing, the second takes. The plate has no other icon: hovered off its icon its body is lit and the hand
// shown, and a click or a tap anywhere on it but its icon and its counts (its right end, under its counts) shows
// every tag. Walking onto an item takes nothing with autopickup off and takes it with it on; Z turns it over. Its
// canaries: pick up all taking one item alone, the inventory's room never counted, autopickup taking with it off, the
// plate opened by its title alone, and pick up all opening the pile. From his review of #1135 ("autopickup state needs
// to be shown somewhere, that its active, with tooltip on mouse hover"):
// with it on, its mark stands in the village's bottom
// left corner, and in the yard's practice, which has a skill bar, where the status row stands by it, saying what it
// does as the mouse rests on it and as a finger taps it, nothing else on the HUD moved; off, it's gone. Canary: the
// mark never shown. One item thrown, a click on its shard, off its name, takes it (#908: "clicking on gear should
// work even if did not click on the text"); canary: the shard clicked taking nothing. (Among a fight's effects:
// `statusAuto`.)
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { RUN } from '../../../../src/data/balance';
import {
  clearGround,
  FLOOR_PLANTS,
  floorPlate,
  floorShards,
  floorTagsShown,
  groundDrops,
  setFloorTags,
  throwItem,
} from '../../../../src/game/groundItems';
import { autoPickup, setAutoPickup } from '../../../../src/game/floorAuto';
import { AUTO_MARK_PLANTS } from '../../../../src/ui/autoPickupMark';
import { tooltipBox } from '../../../../src/ui/tooltip';
import { screenClear } from '../uiPerfAsk';
import { YARD, yardToWorld } from '../../../../src/data/village';
import { asked, plantsCaught, standAt, type Found, type Steps } from '../uiKit';
import type { Clip, Lab, Pictured } from '../lab';
import { uiScales } from '../../../../src/ui/scale';
import type { Item, RarityId, Slot } from '../../../../src/types';

/** the canaries' plants, each named in the problem it must cause */
const PLANT_ONE = 'the pile left on the floor';
const PLANT_ROOM = 'past a full inventory';
const PLANT_AUTO = 'with autopickup off';
const PLANT_TITLE = 'the plate still folded';
const PLANT_OPENS = 'opened by pick up all';
const PLANT_MARK = 'with no mark on the HUD';
const PLANT_SHARD = 'clicked on its shard';
/** how far in from the plate's right edge the body is pressed (px of the plate's art): inside its padding, clear of
 *  its title and counts */
const BODY_IN = 4;
/** the close-up's room round the plate and the card beside it (css px) */
const CLOSE_MARGIN = 24;
/** drops in a pile (more than the five that fold to a plate), and the inventory's room in the full case */
const PILE = 9;
const ROOM = 4;
/** frames run after a press or a move, for the floor to lay out; frames for a throw to land */
const SETTLE = 3;
const LAND = 40;
/** how far round him the pile is thrown, and how far off the drops walked onto lie (m) */
const SPREAD = 2.5;
const AWAY = 4;

const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/** the inventory as the state found it, given back as it closes */
let kept: Item[] = [];

/** An item his class can use, of the \`i\`th rarity in turn. */
const itemFor = (i: number): Item =>
  makeItem({ slot: SLOTS[i % SLOTS.length], rarity: RARITIES[i % RARITIES.length], ilvl: 12, cls: G.player.cls });

/** \`count\` items thrown round him, landed. */
async function throwPile(lab: Lab, count: number): Promise<void> {
  clearGround();
  const p = G.player.pos;
  for (let i = 0; i < count; i++) {
    // (a quarter step round: evenly from 0, two drops lay exactly as low on the screen with the camera turned half
    // round, and the plate, over the lowest, jumped between them as the camera breathed, out from under a click)
    const way = ((i + 0.25) / count) * Math.PI * 2;
    throwItem(itemFor(i), { x: p.x + Math.sin(way) * SPREAD, z: p.z + Math.cos(way) * SPREAD });
  }
  await lab.step(LAND);
}

/** The inventory with \`room\` free slots. */
function inventoryWithRoom(room: number): void {
  G.profile.inventory = Array.from({ length: Math.max(0, RUN.stores.inventory - room) }, (_, i) => itemFor(i));
}

/** a press and its lift at (x, y, css px), as the player's own */
async function pressAt(lab: Lab, x: number, y: number, pointerType: 'mouse' | 'touch'): Promise<void> {
  const el = G.renderer.domElement;
  const init = { bubbles: true, button: 0, clientX: x, clientY: y, pointerType };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  el.dispatchEvent(new PointerEvent('pointerup', init));
  await lab.step(SETTLE);
}

/** the mouse moved to (x, y, css px), as the browser moves it, by way of a point beside it: a touch before leaves the
 *  game in touch mode, which a real mouse move ends and does nothing else (one move alone hovered nothing) */
async function hoverAt(lab: Lab, x: number, y: number): Promise<void> {
  await lab.mouseTo({ x: x + 1, y });
  await lab.step(1);
  await lab.mouseTo({ x, y });
  await lab.step(SETTLE);
}

/** The middle of the plate's pick up all icon, or null with no plate. */
function iconAt(): { x: number; y: number } | null {
  const b = floorPlate()?.take;
  return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null;
}

/** Points on the plate's body clear of its title and counts: its right end, where an expand icon was, and its foot
 *  under the counts (css px), or none with no plate. */
function bodyPoints(): { where: string; x: number; y: number }[] {
  const plate = floorPlate();
  if (!plate) return [];
  const inset = BODY_IN * uiScales.ui;
  return [
    { where: 'its right end', x: plate.x + plate.w - inset - 1, y: plate.y + plate.h / 2 },
    { where: 'under its counts', x: plate.x + plate.take.w + (plate.w - plate.take.w) / 2, y: plate.y + plate.h - 2 },
  ];
}

/** The area round the plate, and the card beside it if one shows, for a
 * close-up of them (css px, inside the window). */
function closeUp(): Clip | undefined {
  const plate = floorPlate();
  if (!plate) return undefined;
  const boxes = [plate, tooltipBox()].filter((b): b is NonNullable<typeof b> => !!b);
  const left = Math.max(0, Math.min(...boxes.map((b) => b.x)) - CLOSE_MARGIN);
  const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - CLOSE_MARGIN);
  const right = Math.min(innerWidth, Math.max(...boxes.map((b) => b.x + b.w)) + CLOSE_MARGIN);
  const bottom = Math.min(innerHeight, Math.max(...boxes.map((b) => b.y + b.h)) + CLOSE_MARGIN);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The area round autopickup's mark and the tooltip if one shows, for a close-up (css px, inside the window). */
function markCloseUp(): Clip | undefined {
  const mark = autoMark();
  if (!mark) return undefined;
  const box = mark.getBoundingClientRect();
  const boxes = [{ x: box.left, y: box.top, w: box.width, h: box.height }, tooltipBox()];
  const shown = boxes.filter((b): b is NonNullable<typeof b> => !!b);
  const left = Math.max(0, Math.min(...shown.map((b) => b.x)) - CLOSE_MARGIN);
  const top = Math.max(0, Math.min(...shown.map((b) => b.y)) - CLOSE_MARGIN);
  const right = Math.min(innerWidth, Math.max(...shown.map((b) => b.x + b.w)) + CLOSE_MARGIN);
  const bottom = Math.min(innerHeight, Math.max(...shown.map((b) => b.y + b.h)) + CLOSE_MARGIN);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A tally of what the checks found: its lines and its problems. */
class Tally {
  readonly lines: string[] = [];
  readonly problems: string[] = [];
  expect(ok: boolean, what: string, problem: string): void {
    this.lines.push(`  pickup: ${what}: ${ok ? 'yes' : 'NO'}`);
    if (!ok) this.problems.push(`floorPickup: ${problem}`);
  }
}

/** The plate's left icon clicked: the whole pile into the inventory, the floor empty. */
async function checkTakeAll(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  await throwPile(lab, PILE);
  const at = iconAt();
  tally.expect(
    !!at,
    `${PILE} drops fold to a plate with a pick up all icon`,
    `no plate's pick up all icon over ${PILE} drops`
  );
  if (!at) return;
  await hoverAt(lab, at.x, at.y);
  tally.expect(!!tooltipBox(), 'pick up all hovered says what it does', 'pick up all hovered showed no tooltip');
  await pressAt(lab, at.x, at.y, 'mouse');
  await hoverAt(lab, 2, 2);
  const left = groundDrops().length, took = G.profile.inventory.length;
  tally.expect(left === 0 && took === PILE, `pick up all took the whole pile (${took} of ${PILE})`,
    `pick up all took ${took} of ${PILE}, ${left} items ${PLANT_ONE}`);
}

/** One item thrown, its tag shown: a click on its shard, off its name, takes it, as a click on the name does (#908,
 *  from play: "clicking on gear should work even if did not click on the text"). */
async function checkShard(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  await throwPile(lab, 1);
  const [shard] = floorShards();
  const [tag] = floorTagsShown();
  if (!shard || !tag) {
    tally.problems.push('floorPickup: no shard and tag shown for one item thrown');
    return;
  }
  const b = tag.box,
    onTag = shard.at.x >= b.x && shard.at.x <= b.x + b.w && shard.at.y >= b.y && shard.at.y <= b.y + b.h;
  tally.expect(
    !onTag,
    'one item thrown: its shard lies off its tag',
    'one item thrown: its shard lies under its own tag'
  );
  await pressAt(lab, shard.at.x, shard.at.y, 'mouse');
  await hoverAt(lab, 2, 2);
  const left = groundDrops().length;
  tally.expect(left === 0, 'a click on an item\'s shard, off its name, takes it',
    `an item was left on the floor ${PLANT_SHARD}`);
}

/** With room for \`ROOM\`, pick up all takes that many, the best first, and leaves the rest on the floor. */
async function checkFull(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(ROOM);
  await throwPile(lab, PILE);
  const best = groundDrops().map((d) => RARITIES.indexOf(d.item.rarity)).sort((a, b) => b - a).slice(0, ROOM);
  const at = iconAt();
  if (!at) {
    tally.problems.push('floorPickup: no plate to pick up from with the inventory nearly full');
    return;
  }
  await pressAt(lab, at.x, at.y, 'mouse');
  const left = groundDrops().length, held = G.profile.inventory.length;
  tally.expect(held === RUN.stores.inventory && left === PILE - ROOM,
    `room for ${ROOM}: ${ROOM} taken, ${PILE - ROOM} left on the floor`,
    `room for ${ROOM}: the inventory holds ${held} of ${RUN.stores.inventory} and ${left} are left of ${PILE}, taken ${
      PLANT_ROOM
    }`
  );
  const takenBest = G.profile.inventory
    .slice(0, ROOM)
    .map(it => RARITIES.indexOf(it.rarity))
    .sort((a, b) => b - a);
  tally.expect(
    takenBest.join() === best.join(),
    'the best taken first',
    `taken ${takenBest.join()} where the best were ${best.join()}`
  );
}

/** On touch: pick up all's first tap says what it does and takes nothing, the second takes the pile; a tap on the
 *  plate's body shows every tag. */
async function checkTouch(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  await throwPile(lab, PILE);
  const at = iconAt();
  if (!at) {
    tally.problems.push('floorPickup: no plate to tap');
    return;
  }
  await pressAt(lab, at.x, at.y, 'touch');
  tally.expect(
    !!tooltipBox() && groundDrops().length === PILE,
    'a first tap on pick up all says what it does, taking nothing',
    `a first tap on pick up all ${tooltipBox() ? '' : 'showed nothing and '}left ${groundDrops().length} of ${PILE}`
  );
  await pressAt(lab, at.x, at.y, 'touch');
  tally.expect(
    groundDrops().length === 0,
    'a second tap takes the pile',
    `a second tap left ${groundDrops().length} items ${PLANT_ONE}`
  );
  await throwPile(lab, PILE);
  const [end] = bodyPoints();
  if (end) await pressAt(lab, end.x, end.y, 'touch');
  tally.expect(
    floorTagsShown().length === PILE && !floorPlate(),
    "a tap on the plate's right end shows every tag, the plate gone",
    `a tap on the plate's right end showed ${floorTagsShown().length} tags of ${PILE}, ` +
    `${floorPlate() ? PLANT_TITLE : 'the plate gone'}`
  );
}

/** The plate has its pick up all alone; hovered off it, its body is lit with the hand shown, and a click anywhere on
 *  it but its icon and counts shows every tag. */
async function checkBody(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  for (const point of [0, 1]) {
    await throwPile(lab, PILE);
    const at = bodyPoints()[point];
    if (!at) {
      tally.problems.push('floorPickup: no plate to click');
      return;
    }
    if (point === 0) {
      const plate = floorPlate()!;
      tally.expect(!('expand' in plate), 'the plate has no expand icon', 'the plate still has an expand icon');
      await hoverAt(lab, at.x, at.y);
      const lit = floorPlate()?.lit ?? null;
      const hand = G.renderer.domElement.style.cursor.includes('hand');
      tally.expect(lit === 'body' && hand, 'its body hovered is lit, the hand shown',
        `its body hovered: lit ${lit ?? 'nothing'}, the cursor "${G.renderer.domElement.style.cursor}"`);
    }
    await pressAt(lab, at.x, at.y, 'mouse');
    await hoverAt(lab, 2, 2);
    tally.expect(
      floorTagsShown().length === PILE && !floorPlate(),
      `a click on ${at.where} shows every tag, the plate gone`,
      `a click on the plate's body (${at.where}) showed ${floorTagsShown().length} tags of ${PILE}, ` +
      `${floorPlate() ? PLANT_TITLE : 'the plate gone'}`
    );
  }
}

/** With no room, pick up all takes nothing and the pile stays folded: its icon never opens the pile. */
async function checkTakeKeepsFolded(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(0);
  await throwPile(lab, PILE);
  const at = iconAt();
  if (!at) {
    tally.problems.push('floorPickup: no plate to pick up from with the inventory full');
    return;
  }
  await pressAt(lab, at.x, at.y, 'mouse');
  await hoverAt(lab, 2, 2);
  const folded = !!floorPlate() && floorTagsShown().length === 0;
  tally.expect(
    groundDrops().length === PILE && folded,
    'no room: pick up all takes nothing and the pile stays folded',
    `no room: ${groundDrops().length} of ${PILE} left and ${floorTagsShown().length} tags shown, ` +
    `${folded ? 'folded' : PLANT_OPENS}`
  );
}

/** Autopickup's mark in the status row, or null where none is laid out. */
function autoMark(): HTMLElement | null {
  const mark = document.querySelector<HTMLElement>('#buffs .auto-pickup');
  if (!mark) return null;
  const box = mark.getBoundingClientRect();
  return box.width > 0 && box.height > 0 ? mark : null;
}

/** The most the mark may stand in from the window's left and up from its foot in the corner (css px of its scale):
 *  22 and 24 px (_hud.scss), a few to spare. */
const CORNER_MOST = 32;

/** Whether the mark stands in the window's bottom left corner, in a row of its own. */
function inCorner(mark: HTMLElement, scale: number): boolean {
  const box = mark.getBoundingClientRect();
  return !!document.getElementById('buffs')?.classList.contains('alone')
    && box.left >= 0 && box.left <= CORNER_MOST * scale
    && box.bottom <= innerHeight && innerHeight - box.bottom <= CORNER_MOST * scale;
}

/** The middle of an element's box (css px). */
function middleOf(element: HTMLElement): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** The minimap's column's box, as a string to compare: what of the village's HUD a mark coming could push. */
function hudPlace(): string {
  const box = document.getElementById('minimap-wrap')?.getBoundingClientRect();
  return box ? [box.left, box.top, box.width, box.height].map((v) => v.toFixed(1)).join(',') : 'none';
}

/** What the tooltip says now, or '' with none shown. */
const tooltipWords = (): string => (tooltipBox() ? document.getElementById('tooltip')?.textContent ?? '' : '');

/** Autopickup's mark with it on: laid out, the HUD round it unmoved, its tooltip by the mouse and by a tap. */
async function checkMarkOn(lab: Lab, tally: Tally, before: string): Promise<void> {
  const mark = autoMark();
  tally.expect(!!mark, 'autopickup on: its mark stands in the status row', `autopickup on ${PLANT_MARK}`);
  tally.expect(hudPlace() === before, 'the mark coming moved nothing of the HUD',
    `the mark coming moved the minimap's column (${before} to ${hudPlace()})`);
  if (!mark) return;
  tally.expect(inCorner(mark, uiScales.hud), 'no skill bar: the mark stands in the bottom left corner',
    `the mark stands at ${JSON.stringify(mark.getBoundingClientRect())}, not in the corner`);
  const at = middleOf(mark);
  await hoverAt(lab, at.x, at.y);
  const hovered = tooltipWords();
  tally.expect(hovered.includes('Autopickup on') && hovered.includes('Press Z to turn off'),
    'the mark hovered says autopickup is on and Z turns it off', `the mark hovered said "${hovered}"`);
  await hoverAt(lab, 2, 2);
  mark.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: at.x, clientY: at.y })
  );
  await lab.step(1);
  mark.click();
  await lab.step(SETTLE);
  const tapped = tooltipWords();
  tally.expect(tapped.includes('Autopickup on') && tapped.includes('Settings'),
    'the mark tapped says autopickup is on and where to turn it off', `the mark tapped said "${tapped}"`);
  const touched = autoMark();
  tally.expect(!!touched && inCorner(touched, uiScales.touch), 'on touch it stands in the bottom left corner too',
    'on touch the mark left the bottom left corner');
  await hoverAt(lab, 2, 2);
}

/** The mark in the yard's practice, which has a skill bar: the row where it stands by the bar. */
async function checkMarkByBar(lab: Lab, tally: Tally): Promise<void> {
  const home = G.player.pos.clone(), facing = G.player.facing;
  await standAt(lab, yardToWorld(0, -2), YARD.turn);
  await lab.step(SETTLE);
  const practice = document.getElementById('hud')?.classList.contains('practice');
  const row = document.getElementById('buffs');
  tally.expect(!!practice && !!autoMark() && !row?.classList.contains('alone'),
    'in the yard, with the skill bar, the mark stands where the status row does',
    `in the yard: practice ${practice}, mark ${!!autoMark()}, row alone ${row?.classList.contains('alone')}`);
  G.player.place(home, facing);
  await lab.step(SETTLE);
}

/** He walks onto one item with autopickup off (left there) and onto another with it on (taken); Z turns it over. */
async function checkAuto(lab: Lab, tally: Tally): Promise<void> {
  // (the mouse in hand: the touch checks before leave the game in touch mode, its status row where a finger has it)
  await hoverAt(lab, 2, 2);
  inventoryWithRoom(RUN.stores.inventory);
  clearGround();
  const p = G.player.pos, home = p.clone();
  throwItem(itemFor(0), { x: p.x + AWAY, z: p.z });
  throwItem(itemFor(1), { x: p.x - AWAY, z: p.z });
  await lab.step(LAND);
  const [east, west] = groundDrops().sort((a, b) => b.x - a.x);
  const walkOnto = async (d: { x: number; z: number }): Promise<void> => {
    G.player.place(p.clone().setX(d.x).setZ(d.z), G.player.facing);
    await lab.step(SETTLE);
  };
  setAutoPickup(false, false);
  await lab.step(SETTLE);
  tally.expect(!autoMark(), 'autopickup off: no mark on the HUD', 'autopickup off showed its mark');
  const before = hudPlace();
  await walkOnto(east);
  const leftOff = groundDrops().some((d) => d.id === east.id);
  tally.expect(leftOff, 'autopickup off: walked onto, an item stays on the floor', `an item was taken ${PLANT_AUTO}`);
  await lab.step(1, () => ({ keys: ['z'] }));
  await lab.step(SETTLE);
  tally.expect(autoPickup(), 'Z turns autopickup on', 'Z left autopickup off');
  await checkMarkOn(lab, tally, before);
  await walkOnto(west);
  await checkMarkByBar(lab, tally);
  tally.expect(!groundDrops().some((d) => d.id === west.id), 'autopickup on: walked onto, an item is taken',
    'autopickup on: walked onto, an item stayed on the floor');
  await lab.step(1, () => ({ keys: ['z'] }));
  await lab.step(SETTLE);
  tally.expect(!autoPickup(), 'Z again turns it off', 'Z again left autopickup on');
  tally.expect(!autoMark() && hudPlace() === before, 'Z again takes the mark away, the HUD unmoved',
    `Z again left ${autoMark() ? 'the mark up' : 'the HUD moved'}`);
  setAutoPickup(false, false);
  G.player.place(home, G.player.facing);
  await lab.step(SETTLE);
}

/** Autopickup's mark hovered and tapped, the screen and a close-up of each, the mouse back in hand after. */
async function markPictures(lab: Lab): Promise<Pictured[]> {
  const out: Pictured[] = [];
  const mark = autoMark();
  if (!mark) return out;
  // (in the yard first, whose practice has a skill bar)
  const home = G.player.pos.clone(), facing = G.player.facing;
  await standAt(lab, yardToWorld(0, -2), YARD.turn);
  await lab.step(LAND);
  out.push(await screenClear(lab, 'floorPickup autopickup mark by the skill bar'));
  G.player.place(home, facing);
  await lab.step(LAND);
  const at = middleOf(mark);
  await hoverAt(lab, at.x, at.y);
  out.push(await screenClear(lab, 'floorPickup autopickup mark hovered'));
  out.push(await screenClear(lab, 'floorPickup autopickup mark hovered close up', markCloseUp()));
  await hoverAt(lab, 2, 2);
  // (a finger's tap: touch mode lays the row out where a finger has it, so the mark is found again there)
  document.body.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: 2, clientY: 2 })
  );
  await lab.step(SETTLE);
  const touched = autoMark();
  if (touched) {
    const spot = middleOf(touched);
    touched.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: spot.x, clientY: spot.y })
    );
    await lab.step(1);
    touched.click();
    await lab.step(SETTLE);
    out.push(await screenClear(lab, 'floorPickup autopickup mark tapped'));
    out.push(await screenClear(lab, 'floorPickup autopickup mark tapped close up', markCloseUp()));
  }
  await hoverAt(lab, 2, 2);
  return out;
}

const STATE: Steps = {
  order: 119,
  async open() {
    kept = [...G.profile.inventory];
    FLOOR_PLANTS.takeOne = asked.canary;
    FLOOR_PLANTS.roomIgnored = asked.canary;
    FLOOR_PLANTS.autoAlways = asked.canary;
    FLOOR_PLANTS.titleOnly = asked.canary;
    FLOOR_PLANTS.takeOpens = asked.canary;
    AUTO_MARK_PLANTS.hidden = asked.canary;
    FLOOR_PLANTS.shardIgnored = asked.canary;
    setFloorTags(true, false);
    setAutoPickup(false, false);
  },
  close() {
    FLOOR_PLANTS.takeOne = false;
    FLOOR_PLANTS.roomIgnored = false;
    FLOOR_PLANTS.autoAlways = false;
    FLOOR_PLANTS.titleOnly = false;
    FLOOR_PLANTS.takeOpens = false;
    AUTO_MARK_PLANTS.hidden = false;
    FLOOR_PLANTS.shardIgnored = false;
    setAutoPickup(false, false);
    clearGround();
    G.profile.inventory = kept;
  },
  async check(_canary, lab): Promise<Found> {
    const tally = new Tally();
    await checkTakeAll(lab, tally);
    await checkShard(lab, tally);
    // Test limited bag space without the fallback destinations taking the rest of the pile.
    const { stash, equipped } = G.profile;
    try {
      G.profile.stash = Array.from({ length: RUN.stores.stash }, (_, i) => itemFor(i));
      G.profile.equipped = Object.fromEntries(SLOTS.map((slot, i) => [slot, itemFor(i)]));
      await checkFull(lab, tally);
      await checkTakeKeepsFolded(lab, tally);
    } finally {
      G.profile.stash = stash;
      G.profile.equipped = equipped;
    }
    await checkBody(lab, tally);
    await checkTouch(lab, tally);
    await checkAuto(lab, tally);
    await throwPile(lab, PILE);
    return { lines: tally.lines, problems: tally.problems };
  },
  canary: (found, state) => plantsCaught(found, state, [
    { name: PLANT_ONE, what: 'pick up all taking one item alone' },
    { name: PLANT_ROOM, what: 'pick up all past a full inventory' },
    { name: PLANT_AUTO, what: 'autopickup taking with it off' },
    { name: PLANT_TITLE, what: 'the plate opened by its title alone' },
    { name: PLANT_OPENS, what: 'pick up all opening the pile' },
    { name: PLANT_MARK, what: 'autopickup on with no mark' },
    { name: PLANT_SHARD, what: 'a click on a shard taking nothing' },
  ]),
  /** the plate with its icon, a close-up of it, its pick up all hovered (what it does), its body hovered (lit), and
   *  autopickup turned on and off by Z */
  async pictures(lab: Lab) {
    if (asked.canary) return [];
    const out: Pictured[] = [];
    if (!floorPlate()) await throwPile(lab, PILE);
    out.push(await screenClear(lab, 'floorPickup the plate and its icon'));
    out.push(await screenClear(lab, 'floorPickup the plate close up', closeUp()));
    const at = iconAt();
    if (at) {
      await hoverAt(lab, at.x, at.y);
      out.push(await screenClear(lab, 'floorPickup pick up all hovered'));
      out.push(await screenClear(lab, 'floorPickup pick up all hovered close up', closeUp()));
    }
    const [end] = bodyPoints();
    if (end) {
      await hoverAt(lab, end.x, end.y);
      out.push(await screenClear(lab, 'floorPickup the plate hovered close up', closeUp()));
    }
    await hoverAt(lab, 2, 2);
    await lab.step(1, () => ({ keys: ['z'] }));
    await lab.step(10);
    out.push(await screenClear(lab, 'floorPickup autopickup on'));
    out.push(...await markPictures(lab));
    await lab.step(90);
    await lab.step(1, () => ({ keys: ['z'] }));
    await lab.step(10);
    out.push(await screenClear(lab, 'floorPickup autopickup off'));
    setAutoPickup(false, false);
    return out;
  },
};
export default STATE;
