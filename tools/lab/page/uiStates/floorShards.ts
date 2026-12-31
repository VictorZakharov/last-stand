// `lab ui`'s `floorShards` state (#908, #1346: a click on a floor item's shard takes it as a click on its name does):
// what a click and a tap do with SEVERAL items on the floor, read off the game as the player has it. Items are thrown
// in a row across the hero's way (0.75 m apart is as near as two drops lie, `dropFree`); each case clicks (the
// mouse's own click through the DevTools protocol, so the village's walk-click hears it too) or taps (a finger) and
// says which item came off the floor, which card showed, whether the press reached the game (a walk, a cast), and what
// the folded pile's plate did. The lines are the case table of the PR's body; a problem is a fault a case holds: a
// click on a shard nothing covers that takes another item, a shard of the folded pile that takes anything or shows a
// card, a click far from every shard that takes one, a tap that takes before its card was shown.
// Canary: `FLOOR_PLANTS.wideShard` makes a shard reach 120 px, which the far-click case must catch.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { RUN, CAMERA } from '../../../../src/data/balance';
import { CLASSES } from '../../../../src/data/classes';
import {
  clearGround, floorPlate, floorShards, floorTagsShown, FLOOR_PLANTS, groundDrops, setFloorTags, throwItem,
} from '../../../../src/game/groundItems';
import { cameraZoom, setZoom, viewMode } from '../../../../src/core/renderer';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { tooltipBox } from '../../../../src/ui/tooltip';
import { project } from '../../../../src/ui/floaters';
import { groundHeight } from '../../../../src/world/ground';
import { screenClear } from '../uiPerfAsk';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { Item, RarityId, Slot } from '../../../../src/types';

const SETTLE = 3;
const LAND = 40;
const GLIDE = 90;
const VIEW_PRESSES = 3;
/** the hero's spot for the cases, on the square (outside the yard, where a left click walks him) */
const SQUARE: [number, number] = [0, 4.5];
/** how far ahead of him the row of drops is thrown (m), and the nearest two drops lie (`dropFree`, m) */
const AHEAD = 3;
const NEAREST = 0.75;
const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/** the cameras the cases are read at: the lobby's own, far above, near above, over the shoulder */
const VIEWS: { name: string; view: 'top' | 'third'; zoom: number }[] = [
  { name: 'top view', view: 'top', zoom: 1 },
  { name: 'top view, zoomed out', view: 'top', zoom: CAMERA.maxZoom },
  { name: 'top view, zoomed in', view: 'top', zoom: CAMERA.minZoom },
  { name: 'over the shoulder', view: 'third', zoom: 1 },
];

/** an item his class can use, of the `i`th slot and rarity in turn */
const itemFor = (i: number): Item => makeItem({
  slot: SLOTS[i % SLOTS.length], rarity: RARITIES[i % RARITIES.length], ilvl: 12, cls: G.player.cls,
});

let kept: Item[] = [];
const lines: string[] = [];
const problems: string[] = [];
const say = (text: string): void => { lines.push(`  shards: ${text}`); };
const fault = (text: string): void => { problems.push(`floorShards: ${text}`); };
const px = (n: number): string => `${Math.round(n)} px`;

/** a box on the page (css px) */
interface Box { x: number; y: number; w: number; h: number }
const inside = (b: Box, x: number, y: number): boolean => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function inventoryWithRoom(room: number): void {
  G.profile.inventory = Array.from({ length: Math.max(0, RUN.stores.inventory - room) }, (_, i) => itemFor(i));
}

/** the hero stood still at the square with nothing to walk to */
async function standAtSquare(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(SQUARE[0], groundHeight(SQUARE[0], SQUARE[1]), SQUARE[1]), 0);
  await lab.step(10);
}

/** the camera put at a view as the player puts it (V, the zoom), glided there: whether it got there */
async function aimAt(lab: Lab, view: { view: 'top' | 'third'; zoom: number }): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== view.view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  if (view.view === 'top') setZoom(view.zoom);
  await lab.step(GLIDE);
  return viewMode() === view.view && (view.view !== 'top' || Math.abs(cameraZoom() - view.zoom) < 0.01);
}

/** `count` items thrown in a row across his way, `gap` m apart, landed; the drops, left to right */
async function throwRow(lab: Lab, items: Item[], gap: number): Promise<void> {
  clearGround();
  const p = G.player.pos;
  items.forEach((item, i) => {
    const across = (i - (items.length - 1) / 2) * gap;
    throwItem(item, { x: p.x + across, z: p.z + AHEAD });
  });
  await lab.step(LAND);
}

/** items thrown in a column away from him, `gap` m apart, 4 m to his right: past the touch pad's 52% of the
 * screen, where a finger reaches the floor */
async function throwColumn(lab: Lab, items: Item[], gap: number): Promise<void> {
  for (const side of [4, -4]) {
    clearGround();
    const p = G.player.pos;
    items.forEach((item, i) => throwItem(item, { x: p.x + side, z: p.z + AHEAD + i * gap }));
    await lab.step(LAND);
    const at = floorShards()[0]?.at;
    if (at && at.x > innerWidth * 0.56) return;
  }
}

const idsLeft = (): string[] => groundDrops().map((d) => d.id);
/** the drops whose shard is on the screen, in the order thrown */
const idsShown = (): string[] => idsLeft().filter((id) => floorShards().some((s) => s.id === id));
const shardOf = (id: string): { x: number; y: number } => floorShards().find((s) => s.id === id)!.at;

/** the metres a screen's pixels are at a drop: its shard's size and a metre's length there (css px) */
function scaleAt(id: string): { metre: number; shardW: number; shardH: number } {
  const d = groundDrops().find((o) => o.id === id)!;
  const y = groundHeight(d.x, d.z) + 0.3;
  const a = project(d.x, y, d.z), b = project(d.x, y, d.z + 1);
  const hi = project(d.x, y + 0.162, d.z), lo = project(d.x, y - 0.162, d.z);
  const left = project(d.x - 0.09, y, d.z), right = project(d.x + 0.09, y, d.z);
  return { metre: Math.hypot(b.x - a.x, b.y - a.y), shardW: Math.abs(right.x - left.x), shardH: Math.abs(lo.y - hi.y) };
}

/** What lies over a shard on the page: the folded pile's plate, a tag (and whose), or nothing. */
function coveredBy(id: string): string {
  const at = shardOf(id);
  const plate = floorPlate();
  if (plate && inside(plate, at.x, at.y)) return 'the plate';
  for (const tag of floorTagsShown()) {
    if (!inside(tag.box, at.x, at.y)) continue;
    const owner = floorShards().find((s) => Math.hypot(s.at.x - tag.at.x, s.at.y - tag.at.y) < 40);
    return owner && owner.id === id ? 'its own tag' : `a tag`;
  }
  return 'nothing';
}

/** the name of the card showing, or none */
function cardName(): string {
  if (!tooltipBox()) return 'none';
  return document.querySelector('#tooltip .tt-name')?.textContent ?? '?';
}

/** how many presses reached the page's bubbling phase (the game's own listeners): one a click the floor let by */
let heard = 0;
let heardBound = false;
function bindHeard(): void {
  if (heardBound) return;
  heardBound = true;
  window.addEventListener('pointerdown', () => { heard++; });
}

interface Clicked { taken: string[]; walks: boolean; heard: boolean }

/** the mouse's click at a point, as a player's, then frames: what was taken, whether he was sent walking, whether
 *  the press got past the floor to the game */
async function clickAt(lab: Lab, x: number, y: number): Promise<Clicked> {
  const before = idsLeft();
  const was = heard;
  G.player.walkTo = null;
  await lab.click({ x, y });
  await lab.step(SETTLE);
  const after = new Set(idsLeft());
  return { taken: before.filter((id) => !after.has(id)), walks: !!G.player.walkTo, heard: heard > was };
}

async function hoverAt(lab: Lab, x: number, y: number): Promise<void> {
  await lab.mouseTo({ x: x + 1, y });
  await lab.step(1);
  await lab.mouseTo({ x, y });
  await lab.step(SETTLE);
}

const outcome = (got: Clicked, drops: { id: string; item: Item }[]): string => {
  const took = got.taken.length
    ? `TAKES ${got.taken.map(id => drops.find(d => d.id === id)?.item.name ?? '?').join(', ')}`
    : 'takes nothing';
  return `${took}; ` +
    `${got.walks ? 'he walks there' : got.heard ? 'the game hears it, no walk' : 'the floor eats the press'}`;
};

/** One drop: a click at growing distances below its shard, in each view: where it takes, where he walks. */
async function caseOne(lab: Lab): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  for (const view of VIEWS) {
    if (!(await aimAt(lab, view))) {
      say(`${view.name}: camera not reached`);
      continue;
    }
    await standAtSquare(lab);
    const takes: number[] = [];
    const walks: number[] = [];
    let scale = { metre: 0, shardW: 0, shardH: 0 };
    for (const off of [8, 14, 20, 26, 30, 34, 45, 60, 90]) {
      await throwRow(lab, [itemFor(0)], 0);
      const s = floorShards()[0];
      scale = scaleAt(s.id);
      const got = await clickAt(lab, s.at.x, s.at.y + off);
      if (got.taken.length) takes.push(off);
      if (got.walks) walks.push(off);
      if (off >= 45 && got.taken.length) fault(`${view.name}: a click ${px(off)} from the only shard took it`);
      if (off >= 45 && !got.walks && view.view === 'top')
        fault(`${view.name}: a click ${px(off)} from the only shard walked nowhere`);
    }
    const reach = takes.length ? Math.max(...takes) : 0;
    say(
      `1 drop, ${view.name}: a metre is ${px(scale.metre)}, the shard ${px(scale.shardW)} wide and ` +
      `${px(scale.shardH)} tall;` +
        ` a click below it takes it up to ${px(reach)} (${(reach / scale.metre).toFixed(2)} m), walks from ` +
        `${walks.length ? px(Math.min(...walks)) : 'never'}`
    );
  }
  await aimAt(lab, VIEWS[0]);
}

/** Two to five drops side by side: each shard clicked where nothing covers it, and between two. */
async function caseFew(lab: Lab): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  for (const view of VIEWS) {
    if (!(await aimAt(lab, view))) continue;
    await standAtSquare(lab);
    for (const count of [2, 5]) {
      const items = Array.from({ length: count }, (_, i) => itemFor(i));
      await throwRow(lab, items, NEAREST);
      const ids = idsShown();
      if (ids.length < 2) {
        say(`${count} drops, ${view.name}: ${ids.length} on the screen, skipped`);
        continue;
      }
      const first = shardOf(ids[0]),
        second = shardOf(ids[1]);
      const apart = Math.hypot(first.x - second.x, first.y - second.y);
      const cover = ids.map(id => coveredBy(id));
      const covered = cover.filter(c => c !== 'nothing').length;
      say(
        `${count} drops ${NEAREST} m apart, ${view.name}: shards ${px(apart)} apart; ${covered} of ${
          count
        } shards lie under a tag`
      );
      const everyOne: string[] = [];
      for (let i = 0; i < ids.length; i++) {
        // (the row thrown again after each click: its drops are new ones, `i`th from the left as before)
        await throwRow(lab, items, NEAREST);
        const id = idsShown()[i];
        if (!id) {
          everyOne.push('off screen');
          continue;
        }
        const drops = groundDrops();
        const at = shardOf(id);
        if (coveredBy(id) !== 'nothing') {
          everyOne.push('covered');
          continue;
        }
        const got = await clickAt(lab, at.x, at.y);
        everyOne.push(got.taken.length === 1 && got.taken[0] === id ? 'own' : `OTHER (${outcome(got, drops)})`);
        if (!(got.taken.length === 1 && got.taken[0] === id))
          fault(`${count} drops, ${view.name}: a click on a shard nothing covers took another`);
      }
      say(`  a click exactly on each shard (left to right): ${everyOne.join(' | ')}`);
      // between two shards, nearer the first
      await throwRow(lab, items, NEAREST);
      const [a, b] = idsShown();
      const pa = shardOf(a), pb = shardOf(b);
      const mid = { x: pa.x + (pb.x - pa.x) * 0.3, y: pa.y + (pb.y - pa.y) * 0.3 };
      const drops = groundDrops();
      const between = coveredHere(mid.x, mid.y);
      const got = await clickAt(lab, mid.x, mid.y);
      say(
        `  a click a third of the way from the 1st shard to the 2nd${between ? ` (under ${between})` : ''}: ` +
        `${outcome(got, drops)}`
      );
      if (!between && got.taken.length && got.taken[0] !== a)
        fault(`${count} drops: a click nearer the first shard took the second`);
    }
  }
  await aimAt(lab, VIEWS[0]);
}

/** what covers a point of the page: the plate, a tag, or nothing */
function coveredHere(x: number, y: number): string {
  const plate = floorPlate();
  if (plate && inside(plate, x, y)) return 'the plate';
  return floorTagsShown().some((t) => inside(t.box, x, y)) ? 'a tag' : '';
}

/** Six and nine drops: folded to a plate; a click on a folded item's shard clear of the plate, on one under it, a
 *  rarity opened and its shards, a shard of one still folded. */
async function caseFolded(lab: Lab): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  for (const count of [6, 9]) {
    const items = Array.from({ length: count }, (_, i) => itemFor(i));
    await throwRow(lab, items, NEAREST * 1.6);
    const plate = floorPlate();
    say(`${count} drops: ${plate ? 'one plate' : 'NO plate'}, ${floorTagsShown().length} tags shown`);
    if (!plate) continue;
    const clear = floorShards().find((s) => !inside(plate, s.at.x, s.at.y));
    const under = floorShards().find((s) => inside(plate, s.at.x, s.at.y));
    if (clear) {
      await hoverAt(lab, clear.at.x, clear.at.y);
      const card = cardName();
      const got = await clickAt(lab, clear.at.x, clear.at.y);
      say(
        `  folded item's shard, clear of the plate: hover shows ${card}; click ${outcome(got, groundDrops())}; plate ${
          floorPlate() ? 'stays' : 'GONE'
        }`
      );
      if (card !== 'none') fault("hovering a folded item's shard showed a card (#1022)");
      if (got.taken.length) fault("a click on a folded item's shard took it");
    } else say('  (every shard lies under the plate in this layout)');
    if (under) {
      await hoverAt(lab, under.at.x, under.at.y);
      const card = cardName();
      const before = floorPlate();
      await clickAt(lab, under.at.x, under.at.y);
      say(
        `  a shard under the plate: hover shows ${card}; a click goes to the plate (` +
        `${before && !floorPlate() ? 'it opened the whole pile' : 'plate changed'})`
      );
      if (card !== 'none') fault('hovering a shard under the plate showed a card');
    } else say('  (no shard lies under the plate in this layout)');
    await throwRow(lab, items, NEAREST * 1.6);
    const span = floorPlate()?.spans[0];
    if (!span) continue;
    await clickAt(lab, span.x + span.w / 2, span.y + span.h / 2);
    const tags = floorTagsShown();
    say(`  one rarity's count clicked: ${tags.length} tag(s) shown`);
    const drops = groundDrops();
    const mine = floorShards().find((s) => tags.some((t) => Math.hypot(t.at.x - s.at.x, t.at.y - s.at.y) < 40)
      && coveredBy(s.id) === 'nothing');
    if (mine) {
      const got = await clickAt(lab, mine.at.x, mine.at.y);
      say(`  the shard of an opened rarity's item: click ${outcome(got, drops)}`);
    }
  }
}

/** Tags off in Settings; items his class cannot use; a full bag. */
async function caseOthers(lab: Lab): Promise<void> {
  setFloorTags(false, false);
  inventoryWithRoom(RUN.stores.inventory);
  await throwRow(lab, [itemFor(0)], 0);
  const s = floorShards()[0];
  const got = await clickAt(lab, s.at.x, s.at.y + 26);
  say(`tags off, one drop: a click 26 px below its shard ${outcome(got, groundDrops())}`);
  setFloorTags(true, false);
  const other = Object.values(CLASSES).find((c) => c.id !== G.player.cls.id)!;
  clearGround();
  throwItem(makeItem({ slot: 'weapon', rarity: 'rare', ilvl: 12, cls: other }), {
    x: G.player.pos.x,
    z: G.player.pos.z + AHEAD,
  });
  await lab.step(LAND);
  const s2 = floorShards()[0];
  const g2 = await clickAt(lab, s2.at.x, s2.at.y + 20);
  say(
    `an item only a ${other.name} can use (he is a ${G.player.cls.name}), a click 20 px below its shard: ` +
    `${outcome(g2, groundDrops())}`
  );
  inventoryWithRoom(0);
  await throwRow(lab, [itemFor(0)], 0);
  const s3 = floorShards()[0];
  const g3 = await clickAt(lab, s3.at.x, s3.at.y + 20);
  say(`bag full, a click 20 px below its shard: ${outcome(g3, groundDrops())}`);
  inventoryWithRoom(RUN.stores.inventory);
}

/** A finger: two drops side by side (far zoom: shards about 20 px apart, as a fat finger's). */
async function caseTouch(lab: Lab): Promise<void> {
  inventoryWithRoom(RUN.stores.inventory);
  for (const [view, gap] of [[VIEWS[1], NEAREST], [VIEWS[0], NEAREST], [VIEWS[0], 1.6]] as const) {
    if (!(await aimAt(lab, view))) continue;
    await standAtSquare(lab);
    const items = [itemFor(0), itemFor(1)];
    await throwColumn(lab, items, gap);
    const [a, b] = groundDrops();
    const sa = shardOf(a.id),
      sb = shardOf(b.id);
    say(
      `touch, ${view.name}, ${gap} m apart: two drops, shards ${
        px(Math.hypot(sa.x - sb.x, sa.y - sb.y))
      } apart (covered by: ${
        coveredBy(a.id)
      }, ${
        coveredBy(b.id)
      })`
    );
    const tap = async (x: number, y: number): Promise<string> => {
      const was = heard;
      const under = document.elementFromPoint(x, y);
      const what = under
        ? under.id
          ? `#${under.id}`
          : under.tagName.toLowerCase() + (under.className ? `.${String(under.className).split(' ')[0]}` : '')
        : 'nothing';
      await lab.tap({ x, y });
      await lab.step(SETTLE);
      return `card ${cardName()}, ${idsLeft().length} left, page element under the finger: ${what}, ` +
        `${heard > was ? 'the game heard the press' : 'the floor took the press'}`;
    };
    // a finger lands near the first shard, a little toward the second, then really on the second, then again
    const near = { x: sa.x + (sb.x - sa.x) * 0.25, y: sa.y + (sb.y - sa.y) * 0.25 + 8 };
    say(`  tap 1, nearer ${a.item.name}'s shard: ${await tap(near.x, near.y)}`);
    const card = tooltipBox();
    const covers = card
      ? [a, b].filter(d => inside(card, shardOf(d.id).x, shardOf(d.id).y)).map(d => d.item.name)
      : [];
    say(
      `  the pinned card (${card ? `${px(card.w)} by ${px(card.h)}` : 'none'}) lies over the shard of: ` +
      `${covers.length ? covers.join(', ') : 'neither drop'}`
    );
    if (covers.some(n => n !== a.item.name))
      fault(`touch, ${view.name}: the pinned card lies over the other drop's shard, so its tap lands on the card`);
    say(`  tap 2, on ${b.item.name}'s shard: ${await tap(sb.x, sb.y + 8)}`);
    say(`  tap 3, on ${b.item.name}'s shard again: ${await tap(sb.x, sb.y + 8)}`);
    await hoverAt(lab, 2, 2);
  }
  await aimAt(lab, VIEWS[0]);
}

const STATE: Steps = {
  order: 121,
  async open() {
    kept = [...G.profile.inventory];
    bindHeard();
    FLOOR_PLANTS.wideShard = asked.canary;
    setFloorTags(true, false);
  },
  close() {
    FLOOR_PLANTS.wideShard = false;
    clearGround();
    setFloorTags(true, false);
    G.profile.inventory = kept;
  },
  async check(_canary, lab): Promise<Found> {
    lines.length = 0;
    problems.length = 0;
    await standAtSquare(lab);
    await caseOne(lab);
    await caseFew(lab);
    await caseFolded(lab);
    await caseOthers(lab);
    await caseTouch(lab);
    clearGround();
    return { lines: [...lines], problems: [...problems] };
  },
  canary: (found, state) => plantsCaught(found, state, [
    { name: 'from the only shard took it', what: 'a shard reaching 120 px whatever the zoom' },
  ]),
  /** five drops side by side with the mouse on the third's shard (its card), the same zoomed out, and six folded with
   *  the mouse on one of the pile's shards (nothing shows but the plate) */
  async pictures(lab: Lab): Promise<Pictured[]> {
    if (asked.canary) return [];
    const out: Pictured[] = [];
    inventoryWithRoom(RUN.stores.inventory);
    for (const view of [VIEWS[0], VIEWS[1]]) {
      await aimAt(lab, view);
      await standAtSquare(lab);
      await throwRow(lab, Array.from({ length: 5 }, (_, i) => itemFor(i)), NEAREST);
      const third = shardOf(idsShown()[2]);
      await hoverAt(lab, third.x, third.y);
      out.push(await screenClear(lab, `floorShards five drops, the mouse on the third's shard, ${view.name}`));
    }
    await aimAt(lab, VIEWS[0]);
    await standAtSquare(lab);
    await throwRow(lab, Array.from({ length: 6 }, (_, i) => itemFor(i)), NEAREST * 1.6);
    const plate = floorPlate();
    const clear = floorShards().find((s) => !plate || !inside(plate, s.at.x, s.at.y));
    if (clear) await hoverAt(lab, clear.at.x, clear.at.y);
    out.push(await screenClear(lab, 'floorShards six drops folded, the mouse on one of the pile\'s shards'));
    await hoverAt(lab, 2, 2);
    return out;
  },
};

export default STATE;
