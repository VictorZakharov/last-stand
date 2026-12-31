// `lab ui`'s `floorCrowd` state (#997: a crowded lobby floor), held to the reviews on #1022: 25 items thrown on the
// floor, pictured as the player sees them. Past five drops one plate (`N items`, its rarities, its best power) and no
// tag; hovering the folded pile shows nothing ("Should expand on click, not on hover"). A click on a rarity's count
// opens its tags with the plate kept, two at once, none of them on the plate or on each other ("If it was expanded for
// a rarity, then it stays, but no overlap. And possible to open two rarities at the same time", "Should not
// overlap"); a click on it again closes it. A click (or a tap) on the plate's title shows every tag and hides it
// ("When expanded, should hide the button"). An opened tag hovered shows its card beside the floor's names, over none.
// Each is read in the top view near and far and over the shoulder; walked 6 m off, the pile folds back up. Five or
// fewer drops show every tag and no plate; with the tags off in Settings none shows. The plate tells the time left of
// the pile's next item to go, in its rarity's colour, and as that one goes the next one's ("I would also add a time
// counter until first dropped item disappears.. then when it goes to 0, it would show next", Victor on #1022), the
// plate keeping its width as the seconds go. Its canaries plant #1022's earlier faults: an opened rarity's tags laid
// with no heed of the plate, and the folded pile's items hovered; and the plate's clock telling the item lost last.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import {
  clearGround, FLOOR_PLANTS, floorPlate, floorTagsShown, groundDrops, LASTS, setDropLeft, setFloorTags, throwItem,
} from '../../../../src/game/groundItems';
import { drawnLabels, ORDER, type Label } from '../../../../src/ui/overlay/layer';
import { tooltipBox } from '../../../../src/ui/tooltip';
import { cameraZoom, setZoom, viewMode } from '../../../../src/core/renderer';
import { CAMERA } from '../../../../src/data/balance';
import { project } from '../../../../src/ui/floaters';
import { groundHeight } from '../../../../src/world/ground';
import { screenClear } from '../uiPerfAsk';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { RarityId, Slot } from '../../../../src/types';

/** drops thrown for the crowd, and for a pile small enough to show whole */
const THROWN = 25;
const FEW = 3;
/** the canaries' plants, each named in the problem it must cause */
const PLANT_ON_PLATE = 'on the plate';
const PLANT_HOVER = 'hovering the folded pile';
const PLANT_LATEST = 'not the next to go';
/** frames run after each click or move, for the labels to be laid out and drawn */
const SETTLE = 3;
/** frames for the camera to glide to another view or zoom */
const GLIDE = 90;
/** how far he walks off the pile for it to fold back up (m: it folds past 5) */
const WALK_OFF = 6;
/** how far round him the pile is thrown (m: within the 5 m it folds back up past) */
const SPREAD = 2.5;
/** the plate's clock: the time left given the next item to go and the one after it (s, of different rarities), the
 *  rest given longer, and the frames a second the game runs at while the first one's time runs out */
const NEXT_LEFT = 4.5;
const AFTER_LEFT = 9.5;
const REST_LEFT = 60;
const CLOCK_FPS = 20;
/** the next to go's time left as pictured (s) */
const PICTURED_LEFT = 46.5;

const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/** a box on the page (css px) */
interface Box { x: number; y: number; w: number; h: number }

/** A camera the pile is read from: the view and its zoom. */
interface Angle { name: string; view: 'top' | 'third'; zoom: number }
/** the angles after the first (the top view as the lobby opens): far above, near above, over the shoulder */
const ANGLES: Angle[] = [
  { name: 'top view, zoomed out', view: 'top', zoom: CAMERA.maxZoom },
  { name: 'top view, zoomed in', view: 'top', zoom: CAMERA.minZoom },
  { name: 'over the shoulder', view: 'third', zoom: 1 },
];
/** the lobby's own view, as it opens */
const LOBBY_VIEW: Angle = { name: 'top', view: 'top', zoom: 1 };

/** a press and its lift at (x, y, css px) through the events the game takes, as the player's own */
async function pressAt(lab: Lab, x: number, y: number, pointerType: 'mouse' | 'touch'): Promise<void> {
  const el = G.renderer.domElement;
  const init = { bubbles: true, button: 0, clientX: x, clientY: y, pointerType };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  el.dispatchEvent(new PointerEvent('pointerup', init));
  await lab.step(SETTLE);
}

/** the mouse moved to (x, y, css px) over the game field */
async function hoverAt(lab: Lab, x: number, y: number): Promise<void> {
  const init = { bubbles: true, clientX: x, clientY: y };
  G.renderer.domElement.dispatchEvent(new MouseEvent('mousemove', init));
  await lab.step(SETTLE);
}

/** The floor's labels drawn now (the plate among them). */
const floorLabels = (): Label[] => drawnLabels().filter((l) => l.order === ORDER.floor);

/** The floor's tags drawn now: its labels but the plate. */
function floorTags(): Box[] {
  const plate = floorPlate();
  const isPlate = (b: Box): boolean => !!plate && b.x === plate.x && b.y === plate.y && b.w === plate.w;
  return floorLabels().map((l) => ({ ...l.box })).filter((b) => !isPlate(b));
}

/** Whether a box lies wholly inside the window. */
const insideWindow = (b: Box): boolean => b.x >= 0 && b.y >= 0 && b.x + b.w <= innerWidth && b.y + b.h <= innerHeight;

/** Whether two boxes share any of the page. */
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A box as a report says it: its left, top, width and height (css px). */
const boxSaid = (b: Box): string => `${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`;

/** How many tags lie on the plate, how many pairs of tags on each other, and the first such pair said. */
function overlaps(): { onPlate: number; pairs: number; first: string } {
  const plate = floorPlate();
  const tags = floorTags();
  let pairs = 0;
  let first = '';
  for (let i = 0; i < tags.length; i++) {
    for (let j = i + 1; j < tags.length; j++) {
      if (!overlap(tags[i], tags[j])) continue;
      pairs++;
      first ||= ` (${boxSaid(tags[i])} and ${boxSaid(tags[j])})`;
    }
  }
  return { onPlate: plate ? tags.filter((t) => overlap(t, plate)).length : 0, pairs, first };
}

/** `count` items thrown on the floor round him, of every rarity in turn, settled */
async function throwPile(lab: Lab, count: number): Promise<void> {
  clearGround();
  const p = G.player.pos;
  for (let i = 0; i < count; i++) {
    const rarity = RARITIES[i % RARITIES.length];
    const way = (i / count) * Math.PI * 2;
    const at = { x: p.x + Math.sin(way) * SPREAD, z: p.z + Math.cos(way) * SPREAD };
    throwItem(makeItem({ slot: SLOTS[i % SLOTS.length], rarity, ilvl: 12, cls: G.player.cls }), at);
  }
  await lab.step(40);
}

/** Where a drop lies on the page (css px), the one furthest from the plate (so the plate isn't what's hovered). */
function dropOffPlate(plate: Box): { x: number; y: number } | null {
  let far: { x: number; y: number } | null = null;
  let most = -1;
  for (const d of groundDrops()) {
    const s = project(d.x, groundHeight(d.x, d.z) + 0.5, d.z);
    if (s.behind) continue;
    const away = Math.hypot(s.x - (plate.x + plate.w / 2), s.y - (plate.y + plate.h / 2));
    if (away > most && !overlap({ x: s.x - 2, y: s.y - 2, w: 4, h: 4 }, plate)) {
      far = s;
      most = away;
    }
  }
  return far;
}

/** most presses of V to reach a view (top, over the shoulder, through the eyes) */
const VIEW_PRESSES = 3;

/** The camera put at `angle` as the player puts it (V, the zoom), glided there: whether it got there. The game sets
 *  the view from its own every frame, so a view set on the renderer alone was back top-down a frame later. */
async function aimAt(lab: Lab, angle: Angle): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== angle.view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  if (angle.view === 'top') setZoom(angle.zoom);
  await lab.step(GLIDE);
  return viewMode() === angle.view && (angle.view !== 'top' || Math.abs(cameraZoom() - angle.zoom) < 0.01);
}

/** The middle of the plate's title (what expands the pile whole), or null with no plate. */
function titleOf(): { x: number; y: number } | null {
  const plate = floorPlate();
  return plate ? { x: plate.x + plate.w / 2, y: plate.y + plate.titleH / 2 } : null;
}

/** A tally of what the checks found: its lines and its problems. */
class Tally {
  readonly lines: string[] = [];
  readonly problems: string[] = [];
  /** `ok` said under `what`, or its problem */
  expect(ok: boolean, what: string, problem: string): void {
    this.lines.push(`  floor: ${what}: ${ok ? 'yes' : 'NO'}`);
    if (!ok) this.problems.push(`floorCrowd: ${problem}`);
  }
  /** none of the floor's tags on the plate or on each other, read `where`, and the plate and each tag whose drop
   *  lies on the screen inside the window */
  clear(where: string): void {
    const { onPlate, pairs, first } = overlaps();
    this.expect(onPlate === 0, `${where}, no tag on the plate`, `${where}, ${onPlate} tags lie ${PLANT_ON_PLATE}`);
    this.expect(
      pairs === 0,
      `${where}, no tag on another`,
      `${where}, ${pairs} pairs of tags lie on each other${first}`
    );
    const plate = floorPlate();
    const tags = floorTagsShown().filter((t) => insideWindow({ ...t.at, w: 0, h: 0 })).map((t) => t.box);
    const out = [...tags, ...(plate ? [plate] : [])].filter((b) => !insideWindow(b));
    const said = out.length ? ` (${boxSaid(out[0])} in ${innerWidth}x${innerHeight})` : '';
    this.expect(out.length === 0, `${where}, every label of a drop on the screen inside the window`,
      `${where}, ${out.length} labels past the window's edge${said}`);
  }
}

/** Folded: the plate alone, and hovering an item of the pile shows nothing. */
async function checkFolded(lab: Lab, tally: Tally, drops: number): Promise<void> {
  const plate = floorPlate();
  tally.expect(floorLabels().length === 1 && !!plate, `${drops} drops folded to the plate alone`,
    `${floorLabels().length} labels drawn for ${drops} drops, expected the plate alone`);
  if (!plate) return;
  const at = dropOffPlate(plate);
  if (!at) {
    tally.problems.push('floorCrowd: no drop on screen clear of the plate to hover');
    return;
  }
  await hoverAt(lab, at.x, at.y);
  const shown = !!tooltipBox() || floorLabels().length !== 1;
  tally.expect(!shown, 'an item of the folded pile hovered shows nothing (opens on a click alone)',
    `${PLANT_HOVER} showed ${tooltipBox() ? 'a card' : `${floorLabels().length - 1} tags`}`);
  await hoverAt(lab, 2, 2);
}

/** The rarities the plate names, by their spans' middles (css px). */
function raritySpots(): { rarity: RarityId; x: number; y: number }[] {
  const plate = floorPlate();
  if (!plate) return [];
  return plate.spans.map((s) => ({ rarity: s.rarity, x: s.x + s.w / 2, y: s.y + s.h / 2 }));
}

/** How many drops of `rarities` lie on the floor. */
const dropsOf = (rarities: RarityId[]): number => groundDrops().filter((d) => rarities.includes(d.item.rarity)).length;

/** Two rarities opened from the plate: their tags and the plate, none on another, the plate where it stood; an opened
 *  tag hovered shows its card clear of every name; one closed again. Returns the two opened. */
async function checkRarities(lab: Lab, tally: Tally): Promise<RarityId[]> {
  const before = floorPlate();
  const spots = raritySpots();
  if (!before || spots.length < 2) {
    tally.problems.push(`floorCrowd: ${spots.length} rarity counts on the plate, two wanted to open`);
    return [];
  }
  const held = new Set(groundDrops().map((d) => d.item.rarity)).size;
  tally.expect(spots.length === held, `the plate names all ${held} rarities it holds`,
    `the plate names ${spots.length} of the ${held} rarities it holds`);
  // (the first count and the last, on the plate's last line: every line's counts open theirs)
  const pair = [spots[0], spots[spots.length - 1]];
  const want = pair.map((s) => s.rarity);
  const stood = G.player.pos.clone();
  for (const spot of pair) await pressAt(lab, spot.x, spot.y, 'mouse');
  const walked = G.player.pos.distanceTo(stood);
  tally.expect(walked < 0.01, 'the clicks on the plate are its alone (he stays where he stood)',
    `the clicks on the plate walked him ${walked.toFixed(2)} m`);
  const after = floorPlate();
  const both = want.join(' and ');
  const tags = dropsOf(want);
  tally.expect(floorLabels().length === tags + 1 && !!after, `${both} opened: their ${tags} tags and the plate`,
    `${both} opened drew ${floorLabels().length} labels, expected ${tags} tags and the plate`);
  // (within a pixel: the camera's last easing moves it by a fraction of one)
  const stayed = !!after && Math.abs(after.x - before.x) < 1 && Math.abs(after.y - before.y) < 1;
  tally.expect(stayed, 'the plate stays where it stood',
    `the plate moved as a rarity was opened (${boxSaid(before)} to ${after ? boxSaid(after) : 'hidden'})`);
  tally.clear(`${both} opened`);
  await checkCardClear(lab, tally);
  return want;
}

/** An opened tag hovered: its card shows, over none of the floor's names. */
async function checkCardClear(lab: Lab, tally: Tally): Promise<void> {
  const tag = floorTags()[0];
  if (!tag) return;
  await hoverAt(lab, tag.x + tag.w / 2, tag.y + tag.h / 2);
  const card = tooltipBox();
  const under = card ? floorLabels().filter((l) => overlap(card, l.box)).length : 0;
  tally.expect(!!card, 'an opened tag hovered shows its card', 'an opened tag hovered showed no card');
  tally.expect(under === 0, 'its card lies over none of the floor\'s names',
    `an opened tag's card lies over ${under} of the floor's names`);
  await hoverAt(lab, 2, 2);
}

/** One of the two opened rarities clicked again: its tags gone, the other's and the plate kept. */
async function checkClosed(lab: Lab, tally: Tally, opened: RarityId[]): Promise<void> {
  const spot = raritySpots().find((s) => s.rarity === opened[0]);
  if (!spot) return;
  await pressAt(lab, spot.x, spot.y, 'mouse');
  const tags = dropsOf([opened[1]]);
  const what = `${opened[0]} closed again`;
  const ok = floorLabels().length === tags + 1 && !!floorPlate();
  const problem = `${what} drew ${floorLabels().length} labels, expected ${tags} tags and the plate`;
  tally.expect(ok, `${what}: ${opened[1]}'s ${tags} tags and the plate`, problem);
  await pressAt(lab, spot.x, spot.y, 'mouse');
}

/** How many drops of `rarities` (every drop with none named) lie in front of the camera. */
function onScreen(rarities: RarityId[] | null): number {
  const before = (d: { x: number; z: number }): boolean => !project(d.x, groundHeight(d.x, d.z) + 0.5, d.z).behind;
  return groundDrops().filter((d) => before(d) && (!rarities || rarities.includes(d.item.rarity))).length;
}

/** The pile as each angle shows it, with what's open now (`rarities`' tags and the plate, or every tag and none). */
async function checkAngles(lab: Lab, tally: Tally, what: string, rarities: RarityId[] | null): Promise<void> {
  const plate = !!rarities;
  for (const angle of ANGLES) {
    const reached = await aimAt(lab, angle);
    tally.expect(reached, `${what}: the camera ${angle.name}`, `${what}: the camera never got ${angle.name}`);
    const shown = floorLabels().length;
    // (over the shoulder some drops lie behind the camera: those in front of it are the ones wanted)
    const wanted = onScreen(rarities) + (plate ? 1 : 0);
    const plateSaid = floorPlate() ? 'shown' : 'hidden';
    tally.expect(shown === wanted && !!floorPlate() === plate, `${what}, ${angle.name}: ${wanted} labels`,
      `${what}, ${angle.name}: ${shown} labels drawn of ${wanted} (the plate ${plateSaid})`);
    tally.clear(`${what}, ${angle.name}`);
  }
  await aimAt(lab, LOBBY_VIEW);
}

/** He walks `WALK_OFF` m off the pile and back: it folds to its plate alone. */
async function checkWalkOff(lab: Lab, tally: Tally): Promise<void> {
  const p = G.player.pos;
  const home = { x: p.x, z: p.z };
  G.player.place(p.clone().setX(p.x + WALK_OFF).setZ(p.z + WALK_OFF), G.player.facing);
  await lab.step(SETTLE);
  G.player.place(p.clone().setX(home.x).setZ(home.z), G.player.facing);
  await lab.step(SETTLE);
  tally.expect(floorLabels().length === 1 && !!floorPlate(), `walked ${WALK_OFF} m off, folded back to the plate`,
    `walked off and back, ${floorLabels().length} labels drawn, expected the plate alone`);
}

/** The plate's title clicked (or tapped): every tag, the plate gone, none overlapping. */
async function checkExpanded(lab: Lab, tally: Tally, drops: number, by: 'mouse' | 'touch'): Promise<void> {
  const title = titleOf();
  if (!title) {
    tally.problems.push(`floorCrowd: no plate to expand by ${by}`);
    return;
  }
  await pressAt(lab, title.x, title.y, by);
  const how = by === 'mouse' ? 'clicked' : 'tapped';
  tally.expect(floorLabels().length === drops && !floorPlate(), `title ${how}: ${drops} tags, the plate hidden`,
    `title ${how} drew ${floorLabels().length} labels (the plate ${floorPlate() ? 'still shown' : 'hidden'})`);
  tally.clear(`title ${how}`);
}

/** Five or fewer: every tag, no plate. */
async function checkFew(lab: Lab, tally: Tally): Promise<void> {
  await throwPile(lab, FEW);
  tally.expect(floorLabels().length === FEW && !floorPlate(), `${FEW} drops: ${FEW} tags, no plate`,
    `${FEW} drops drew ${floorLabels().length} labels (the plate ${floorPlate() ? 'shown' : 'hidden'})`);
  tally.clear(`${FEW} drops`);
}

/** Tags off in Settings: none drawn, the plate neither. */
async function checkTagsOff(lab: Lab, tally: Tally): Promise<void> {
  setFloorTags(false, false);
  await lab.step(SETTLE);
  tally.expect(floorLabels().length === 0, 'tags off: none drawn', `tags off drew ${floorLabels().length} labels`);
  setFloorTags(true, false);
  await lab.step(SETTLE);
}

/** `seconds` of the game run at `CLOCK_FPS` frames a second. */
async function runFor(lab: Lab, seconds: number): Promise<void> {
  const clock = window.__labClock;
  const frame = clock.frame;
  clock.frame = 1000 / CLOCK_FPS;
  try {
    await lab.step(Math.round(seconds * CLOCK_FPS));
  } finally {
    clock.frame = frame;
  }
}

/** The folded plate's clock: the next item to go told, in its rarity (its colour), its whole seconds left; the plate
 *  the same width a second later; and as that item goes, the next one told in its own rarity. */
async function checkNextToGo(lab: Lab, tally: Tally): Promise<void> {
  const drops = groundDrops();
  const first = drops[0];
  const after = drops.find(d => d.item.rarity !== first?.item.rarity);
  if (!first || !after) {
    tally.problems.push("floorCrowd: no two drops of different rarities for the plate's clock");
    return;
  }
  for (const d of drops) setDropLeft(d.id, d === first ? NEXT_LEFT : d === after ? AFTER_LEFT : REST_LEFT);
  await lab.step(SETTLE);
  const said = (n: { id: string; rarity: RarityId; second: number } | null | undefined): string =>
    n ? `${n.rarity} ${n.id} at ${n.second} s` : 'nothing';
  const plate = floorPlate();
  const left = groundDrops().find((d) => d.id === first.id)?.left ?? 0;
  const ok = plate?.next?.id === first.id && plate.next.rarity === first.item.rarity;
  tally.expect(ok, `the plate tells the next item to go, in its colour (${first.item.rarity})`,
    `the plate tells ${said(plate?.next)}, ${PLANT_LATEST} (${first.item.rarity} ${first.id})`);
  tally.expect(plate?.next?.second === Math.ceil(left), `its time left in whole seconds (${Math.ceil(left)})`,
    `the plate tells ${plate?.next?.second} s for ${left.toFixed(2)} s left`);
  const width = plate?.w ?? 0;
  await runFor(lab, 1);
  const later = floorPlate();
  tally.expect(!!later && later.next?.second !== plate?.next?.second && later.w === width,
    'a second later its time told anew, the plate the same width',
    `a second later the plate tells ${said(later?.next)}, ${later?.w.toFixed(1)} px wide (was ${width.toFixed(1)})`);
  await runFor(lab, NEXT_LEFT);
  const gone = !groundDrops().some((d) => d.id === first.id);
  const then = floorPlate();
  tally.expect(gone && then?.next?.id === after.id && then.next.rarity === after.item.rarity,
    `at 0 it's gone and the next one told, in its colour (${after.item.rarity})`,
    `at 0 the plate tells ${said(then?.next)}${gone ? '' : ', the first still there'}, ${PLANT_LATEST} (` +
    `${after.item.rarity} ${after.id})`
  );
  for (const d of groundDrops()) setDropLeft(d.id, LASTS);
  await lab.step(SETTLE);
}

/** Every check, in the order a player meets them. */
async function checkAll(lab: Lab, tally: Tally): Promise<void> {
  const drops = groundDrops().length;
  tally.lines.push(`  floor: ${drops} drops`);
  await checkFolded(lab, tally, drops);
  const opened = await checkRarities(lab, tally);
  if (opened.length === 2) {
    await checkAngles(lab, tally, `${opened.join(' and ')} opened`, opened);
    await checkClosed(lab, tally, opened);
  }
  await checkExpanded(lab, tally, drops, 'mouse');
  await checkAngles(lab, tally, 'expanded', null);
  await checkWalkOff(lab, tally);
  await checkExpanded(lab, tally, drops, 'touch');
  await checkWalkOff(lab, tally);
  await hoverAt(lab, 2, 2);
  await checkNextToGo(lab, tally);
  await checkTagsOff(lab, tally);
  await checkFew(lab, tally);
  await throwPile(lab, THROWN);
}

const STATE: Steps = {
  order: 118,
  async open(lab) {
    FLOOR_PLANTS.tagsOnPlate = asked.canary;
    FLOOR_PLANTS.hoverFolded = asked.canary;
    FLOOR_PLANTS.plateLatest = asked.canary;
    setFloorTags(true, false);
    await throwPile(lab, THROWN);
  },
  close() {
    FLOOR_PLANTS.tagsOnPlate = false;
    FLOOR_PLANTS.hoverFolded = false;
    FLOOR_PLANTS.plateLatest = false;
    setFloorTags(true, false);
    clearGround();
  },
  async check(_canary, lab): Promise<Found> {
    const tally = new Tally();
    await checkAll(lab, tally);
    return { lines: tally.lines, problems: tally.problems };
  },
  canary: (found, state) => plantsCaught(found, state, [
    { name: PLANT_ON_PLATE, what: 'an opened rarity\'s tags laid on the plate' },
    { name: PLANT_HOVER, what: 'the folded pile\'s items hovered' },
    { name: PLANT_LATEST, what: 'the plate\'s clock telling the item lost last' },
  ]),
  /** each state the reviews name: folded, its next item to go a legendary 0:47 from it (its time in its colour), and
   *  an item hovered; two rarities open (one's tag hovered, its card), the
   * same over the shoulder, and expanded whole */
  async pictures(lab: Lab) {
    if (asked.canary) return [];
    const out: Pictured[] = [];
    const plate = floorPlate();
    if (!plate) return out;
    const legendary = groundDrops().find((d) => d.item.rarity === 'legendary');
    if (legendary) {
      setDropLeft(legendary.id, PICTURED_LEFT);
      await lab.step(SETTLE);
      out.push(await screenClear(lab, 'floorCrowd folded, the next to go a legendary'));
      setDropLeft(legendary.id, LASTS);
      await lab.step(SETTLE);
    }
    const at = dropOffPlate(plate);
    if (at) await hoverAt(lab, at.x, at.y);
    out.push(await screenClear(lab, 'floorCrowd folded, an item hovered'));
    await hoverAt(lab, 2, 2);
    const spots = raritySpots();
    for (const spot of [spots[0], spots[spots.length - 1]]) await pressAt(lab, spot.x, spot.y, 'mouse');
    out.push(await screenClear(lab, 'floorCrowd two rarities open'));
    const tag = floorTags()[0];
    if (tag) {
      await hoverAt(lab, tag.x + tag.w / 2, tag.y + tag.h / 2);
      out.push(await screenClear(lab, 'floorCrowd an opened tag hovered'));
      await hoverAt(lab, 2, 2);
    }
    await aimAt(lab, ANGLES[2]);
    out.push(await screenClear(lab, 'floorCrowd two rarities open, over the shoulder'));
    await aimAt(lab, LOBBY_VIEW);
    const title = titleOf();
    if (title) await pressAt(lab, title.x, title.y, 'mouse');
    out.push(await screenClear(lab, 'floorCrowd expanded'));
    return out;
  },
};
export default STATE;
