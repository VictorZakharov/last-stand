// `lab ui`'s `floorPickup` state, held to Victor's asks on #1022 ("an option to pick up whole stack. Maybe left side
// icon to pick up all, right side to expand. To save time. Maybe autopickup toggle key, so players can choose an
// approach that works for them"): a pile thrown round the hero, its plate's left icon clicked takes the whole pile
// into the inventory; with room for four, four are taken, the best, and the rest left on the floor; on touch the
// icon's first tap says what it does and takes nothing, the second takes; its right icon shows every tag. Walking
// onto an item takes nothing with autopickup off and takes it with it on; Z turns it over. Its canaries: pick up all
// taking one item alone, the inventory's room never counted, and autopickup taking with it off.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { RUN } from '../../../../src/data/balance';
import { clearGround, FLOOR_PLANTS, floorPlate, floorTagsShown, groundDrops, setFloorTags, throwItem } from '../../../../src/game/groundItems';
import { autoPickup, setAutoPickup } from '../../../../src/game/floorAuto';
import { tooltipBox } from '../../../../src/ui/tooltip';
import { screenClear } from '../uiPerfAsk';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { Item, RarityId, Slot } from '../../../../src/types';

/** the canaries' plants, each named in the problem it must cause */
const PLANT_ONE = 'the pile left on the floor';
const PLANT_ROOM = 'past a full inventory';
const PLANT_AUTO = 'with autopickup off';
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
const itemFor = (i: number): Item => makeItem({ slot: SLOTS[i % SLOTS.length], rarity: RARITIES[i % RARITIES.length], ilvl: 12, cls: G.player.cls });

/** \`count\` items thrown round him, landed. */
async function throwPile(lab: Lab, count: number): Promise<void> {
  clearGround();
  const p = G.player.pos;
  for (let i = 0; i < count; i++) {
    const way = (i / count) * Math.PI * 2;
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

/** The middle of the plate's pick up all or expand icon, or null with no plate. */
function iconAt(icon: 'take' | 'expand'): { x: number; y: number } | null {
  const b = floorPlate()?.[icon];
  return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null;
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
  const at = iconAt('take');
  tally.expect(!!at, `${PILE} drops fold to a plate with a pick up all icon`, `no plate's pick up all icon over ${PILE} drops`);
  if (!at) return;
  await hoverAt(lab, at.x, at.y);
  tally.expect(!!tooltipBox(), 'pick up all hovered says what it does', 'pick up all hovered showed no tooltip');
  await pressAt(lab, at.x, at.y, 'mouse');
  await hoverAt(lab, 2, 2);
  const left = groundDrops().length, took = G.profile.inventory.length;
  tally.expect(left === 0 && took === PILE, `pick up all took the whole pile (${took} of ${PILE})`,
    `pick up all took ${took} of ${PILE}, ${left} items ${PLANT_ONE}`);
}

/** With room for \`ROOM\`, pick up all takes that many, the best first, and leaves the rest on the floor. */
async function checkFull(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(ROOM);
  await throwPile(lab, PILE);
  const best = groundDrops().map((d) => RARITIES.indexOf(d.item.rarity)).sort((a, b) => b - a).slice(0, ROOM);
  const at = iconAt('take');
  if (!at) { tally.problems.push('floorPickup: no plate to pick up from with the inventory nearly full'); return; }
  await pressAt(lab, at.x, at.y, 'mouse');
  const left = groundDrops().length, held = G.profile.inventory.length;
  tally.expect(held === RUN.stores.inventory && left === PILE - ROOM,
    `room for ${ROOM}: ${ROOM} taken, ${PILE - ROOM} left on the floor`,
    `room for ${ROOM}: the inventory holds ${held} of ${RUN.stores.inventory} and ${left} are left of ${PILE}, taken ${PLANT_ROOM}`);
  const takenBest = G.profile.inventory.slice(0, ROOM).map((it) => RARITIES.indexOf(it.rarity)).sort((a, b) => b - a);
  tally.expect(takenBest.join() === best.join(), 'the best taken first', `taken ${takenBest.join()} where the best were ${best.join()}`);
}

/** On touch: pick up all's first tap says what it does and takes nothing, the second takes the pile; its right icon
 *  shows every tag. */
async function checkTouch(lab: Lab, tally: Tally): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  await throwPile(lab, PILE);
  const at = iconAt('take');
  if (!at) { tally.problems.push('floorPickup: no plate to tap'); return; }
  await pressAt(lab, at.x, at.y, 'touch');
  tally.expect(!!tooltipBox() && groundDrops().length === PILE, 'a first tap on pick up all says what it does, taking nothing',
    `a first tap on pick up all ${tooltipBox() ? '' : 'showed nothing and '}left ${groundDrops().length} of ${PILE}`);
  await pressAt(lab, at.x, at.y, 'touch');
  tally.expect(groundDrops().length === 0, 'a second tap takes the pile', `a second tap left ${groundDrops().length} items ${PLANT_ONE}`);
  await throwPile(lab, PILE);
  const expand = iconAt('expand');
  if (expand) await pressAt(lab, expand.x, expand.y, 'touch');
  tally.expect(floorTagsShown().length === PILE && !floorPlate(), 'a tap on the right icon shows every tag, the plate gone',
    `a tap on the right icon showed ${floorTagsShown().length} tags of ${PILE}${floorPlate() ? ', the plate still there' : ''}`);
}

/** He walks onto one item with autopickup off (left there) and onto another with it on (taken); Z turns it over. */
async function checkAuto(lab: Lab, tally: Tally): Promise<void> {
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
  await walkOnto(east);
  const leftOff = groundDrops().some((d) => d.id === east.id);
  tally.expect(leftOff, 'autopickup off: walked onto, an item stays on the floor', `an item was taken ${PLANT_AUTO}`);
  await lab.step(1, () => ({ keys: ['z'] }));
  await lab.step(SETTLE);
  tally.expect(autoPickup(), 'Z turns autopickup on', 'Z left autopickup off');
  await walkOnto(west);
  tally.expect(!groundDrops().some((d) => d.id === west.id), 'autopickup on: walked onto, an item is taken',
    'autopickup on: walked onto, an item stayed on the floor');
  await lab.step(1, () => ({ keys: ['z'] }));
  await lab.step(SETTLE);
  tally.expect(!autoPickup(), 'Z again turns it off', 'Z again left autopickup on');
  setAutoPickup(false, false);
  G.player.place(home, G.player.facing);
  await lab.step(SETTLE);
}

const STATE: Steps = {
  order: 119,
  async open() {
    kept = [...G.profile.inventory];
    FLOOR_PLANTS.takeOne = asked.canary;
    FLOOR_PLANTS.roomIgnored = asked.canary;
    FLOOR_PLANTS.autoAlways = asked.canary;
    setFloorTags(true, false);
    setAutoPickup(false, false);
  },
  close() {
    FLOOR_PLANTS.takeOne = false;
    FLOOR_PLANTS.roomIgnored = false;
    FLOOR_PLANTS.autoAlways = false;
    setAutoPickup(false, false);
    clearGround();
    G.profile.inventory = kept;
  },
  async check(_canary, lab): Promise<Found> {
    const tally = new Tally();
    await checkTakeAll(lab, tally);
    await checkFull(lab, tally);
    await checkTouch(lab, tally);
    await checkAuto(lab, tally);
    await throwPile(lab, PILE);
    return { lines: tally.lines, problems: tally.problems };
  },
  canary: (found, state) => plantsCaught(found, state, [
    { name: PLANT_ONE, what: 'pick up all taking one item alone' },
    { name: PLANT_ROOM, what: 'pick up all past a full inventory' },
    { name: PLANT_AUTO, what: 'autopickup taking with it off' },
  ]),
  /** the plate with its icons, its pick up all hovered (what it does), and autopickup turned on and off by Z */
  async pictures(lab: Lab) {
    if (asked.canary) return [];
    const out: Pictured[] = [];
    if (!floorPlate()) await throwPile(lab, PILE);
    out.push(await screenClear(lab, 'floorPickup the plate and its icons'));
    const at = iconAt('take');
    if (at) {
      await hoverAt(lab, at.x, at.y);
      out.push(await screenClear(lab, 'floorPickup pick up all hovered'));
      await hoverAt(lab, 2, 2);
    }
    await lab.step(1, () => ({ keys: ['z'] }));
    await lab.step(10);
    out.push(await screenClear(lab, 'floorPickup autopickup on'));
    await lab.step(90);
    await lab.step(1, () => ({ keys: ['z'] }));
    await lab.step(10);
    out.push(await screenClear(lab, 'floorPickup autopickup off'));
    setAutoPickup(false, false);
    return out;
  },
};
export default STATE;
