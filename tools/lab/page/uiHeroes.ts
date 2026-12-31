// tools/lab ui `heroes`: the hero selection screen (src/ui/heroSelect.ts) over the hall of heroes (src/game/hall.ts),
// opened as a player opens it, by the lobby's Change hero clicked with the mouse, and pictured once the camera has
// come to the hero and his showcase is over. Checked: the screen and the hall up, the hero in focus the lobby's own,
// his card shown and every other hidden, the hero standing in the room the panel leaves (his middle on the screen,
// clear of the panel, the arrows and the heroes' names, his feet clear of the panel, head to feet within the window,
// and tall enough to read); the screen's parts within the window and none over another; the choice within reach, its
// words within it; the save slot clicked, the save slots over the screen and Esc taking them alone away; the hero
// beside him clicked and in focus as he would be; each hero's name clicked in turn, the card's parts and the choice
// keeping their places in the panel (a shift as the hero changed); and the screen closed by Esc, the lobby back with
// its hero. Read through the page and the scene alone (the heroes by their names, `hero <class>`): main's side of an
// A/B has no such screen, and says so. Then the panel's pages (`uiHeroPages.ts`), a finger dragged across the scene
// (the camera following it, and the hero it carried the row to in focus as it lifts) and save slot 2 played from the
// screen (the screen still up on its heroes). The canary lays Back over the heroes' names and pushes a card's
// traits down, which must be found.
import { G } from '../../../src/state';
import { hallFocus, hallReady, hallSlots } from '../../../src/game/hall';
import { CLASSES } from '../../../src/data/classes';
import { col, particles } from '../../../src/fx/particles';
import * as menus from '../../../src/ui/menus';
import { boxOf as drawnBox, realWait, scrollMoreOf, seenOf, type Lab, type Pictured } from './lab';
import type { Node, Vec3 } from './sceneApi.ts';
import { buttonRead, SPILL_SLACK } from './uiButtonRead';

/** The choice's harness hold, where the commit has it (an A/B's other side may not: a named import of an export it
 *  hasn't got stops the page loading there). */
interface ChoicePlace { CHOICE_PLACE?: { aside: number } }
const HERO_SELECT = Object.values(import.meta.glob<ChoicePlace>('../../../src/ui/heroSelect.ts', { eager: true }))[0];

/** frames run after Change hero is clicked: the camera's flight in, the hero's showcase over (s at 60 a second) */
const SETTLE_FRAMES = 300;
/** the most frames the screen is waited for once asked for, and the wait between them by the page's own time (ms): it
 *  opens once its heroes are prepared, on the browser's clock and its workers' replies (a mouse's click gave it that
 *  time; asked for without one, it wasn't up yet as its parts were clicked) */
const OPEN_FRAMES = 600;
const OPEN_WAIT_MS = 5;
/** frames run after another hero is clicked: the camera on its way to him */
const FOCUS_FRAMES = 30;
/** the least height of the hero in focus on the screen, a share of the window's (he's who the screen is about) */
const HERO_TALL = 0.4;
/** how far a box may reach past the window, or into another, and still be within it (css px: rounding) */
const SLACK = 0.5;

/** What the state found: lines for its report, and its problems. */
interface Found {
  lines: string[];
  problems: string[];
}

/** Where a hero shows on the screen: his middle, and his head's and feet's heights (css px). */
interface Placed {
  x: number;
  y: number;
  top: number;
  bottom: number;
}

/** what `openHeroes` saw: the hero the lobby had, and whether the tree has the screen at all */
let opened: { before: string; screen: boolean } | null = null;

const screenOf = (): HTMLElement | null => document.getElementById('heroes');
/** whether `element` is shown: where the kit draws it, its panel seen (the screen is fixed: it has no
 *  `offsetParent`) */
const shown = (element: Element | null): boolean => !!element && seenOf(element);

/** What the lobby's Change hero asks (src/ui/menus.ts), or none in a tree from before it. */
const changeHero = (): (() => void) | undefined => (menus as { changeHero?: () => void }).changeHero;

/**
 * The hero selection screen asked for from the lobby: what the hall's dais asks (its way in, used by E there in
 * `lab village`), with the hero left where he stands, so the screen opens on his own class; a pause menu left up is
 * resumed first, as the game asks nothing while paused. Whether anything was asked.
 */
export async function askForHeroes(_lab: Lab): Promise<boolean> {
  const ask = changeHero();
  if (!ask) return false;
  if (shown(document.getElementById('pause'))) document.getElementById('btn-resume')!.click();
  ask();
  return true;
}

/** The screen asked for, and the camera's flight and the hero's showcase played out. */
export async function openHeroes(lab: Lab): Promise<void> {
  const before = G.player.cls.id;
  const asked = await askForHeroes(lab);
  opened = { before, screen: asked && !!screenOf() };
  if (!asked) return;
  for (let frame = 0; frame < OPEN_FRAMES && screenOf() && (!shown(screenOf()) || !hallReady()); frame++) {
    await lab.step(1);
    if (!shown(screenOf()) || !hallReady()) await realWait(OPEN_WAIT_MS);
  }
  await lab.step(SETTLE_FRAMES);
}

/** The screen closed by its Back, as a player goes back to the lobby (Esc opens the pause menu over it: it closed
 *  the screen once, and this pressed it and found the screen still up). */
export async function closeHeroes(lab: Lab): Promise<void> {
  const screen = screenOf();
  if (!opened?.screen || !shown(screen)) return;
  const back = screen?.querySelector<HTMLElement>('.hs-back');
  if (!back) throw new Error('lab: ui: heroes: the screen has no Back');
  await lab.clickOn(back);
  await lab.step(1);
}

/** The heroes the hall shows: the scene's heroes drawn (the lobby's own is hidden while it's up), by class. */
function hallHeroes(): Map<string, Node> {
  const heroes = new Map<string, Node>();
  for (const object of G.scene.children) {
    if (object.visible && object.name.startsWith('hero ')) heroes.set(object.name.slice(5), object);
  }
  // The focused model can finish first. Read the plinths left to right for both drag distance and direction.
  return new Map([...heroes].sort(([, a], [, b]) => a.position.x - b.position.x));
}

/** Where `hero` shows on the screen. */
function onScreen(hero: Node): Placed {
  const height = G.player.model.height;
  const to = (up: number) => {
    const point = hero.position.clone().setY(hero.position.y + up).project(G.camera);
    return { x: (point.x * 0.5 + 0.5) * innerWidth, y: (-point.y * 0.5 + 0.5) * innerHeight };
  };
  const middle = to(height / 2);
  return { x: middle.x, y: middle.y, top: to(height).y, bottom: to(0).y };
}

/** The screen's parts that mustn't lie over one another, by name, as laid out. */
function parts(screen: HTMLElement): [string, DOMRect][] {
  const named: [string, string][] = [
    ['the title', '.hs-top'], ['the panel', '.hs-panel'], ['the previous arrow', '.hs-prev'],
    ['the next arrow', '.hs-next'], ['the heroes\' names', '.hs-tabs'], ['Back', '.hs-back'],
  ];
  const boxes: [string, DOMRect][] = [];
  for (const [name, selector] of named) {
    const element = screen.querySelector(selector);
    if (shown(element)) boxes.push([name, boxOf(element!)]);
  }
  return boxes;
}

/** Where `element` is drawn: the heroes' names are a row across the room the panel leaves that takes no pointer, so
 *  the names themselves. */
function boxOf(element: Element): DOMRect {
  if (!element.classList.contains('hs-tabs')) return drawnBox(element);
  const names = [...element.children].map((name) => drawnBox(name));
  const left = Math.min(...names.map((box) => box.left)), right = Math.max(...names.map((box) => box.right));
  const top = Math.min(...names.map((box) => box.top)), bottom = Math.max(...names.map((box) => box.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - SLACK && b.left < a.right - SLACK && a.top < b.bottom - SLACK && b.top < a.bottom - SLACK;
}

function within(box: DOMRect): boolean {
  const across = box.left >= -SLACK && box.right <= innerWidth + SLACK;
  return across && box.top >= -SLACK && box.bottom <= innerHeight + SLACK;
}

const percent = (value: number, whole: number): string => (value / whole * 100).toFixed(1);

/** The hero in focus where the screen leaves him room: problems where he isn't. */
function heroPlaced(id: string, boxes: [string, DOMRect][]): Found {
  const hero = hallHeroes().get(id);
  if (!hero) return { lines: [], problems: [`heroes: the ${id} in focus isn't drawn`] };
  const at = onScreen(hero);
  const tall = (at.bottom - at.top) / innerHeight;
  const where = `${percent(at.x, innerWidth)},${percent(at.y, innerHeight)}`;
  const lines = [`  the ${id} at ${where}% of the window, ${percent(tall, 1)}% of its height`];
  const problems: string[] = [];
  if (tall < HERO_TALL) problems.push(`heroes: the ${id} stands ${percent(tall, 1)}% of the window tall`);
  for (const [name, box] of boxes) {
    if (name === 'the title') continue;
    if (at.x > box.left && at.x < box.right && at.y > box.top && at.y < box.bottom) {
      problems.push(`heroes: the ${id}'s middle is under ${name}`);
    }
    // (his feet too: aimed at his chest, an upright screen's panel stood over his legs, his middle still clear)
    const feetUnder = at.x > box.left && at.x < box.right && at.bottom > box.top + SLACK && at.bottom < box.bottom;
    if (name === 'the panel' && feetUnder) problems.push(`heroes: the ${id}'s feet are under the panel`);
  }
  const off = at.x < 0 || at.x > innerWidth || at.y < 0 || at.y > innerHeight;
  if (off) problems.push(`heroes: the ${id} is off the screen`);
  else if (at.top < 0 || at.bottom > innerHeight) problems.push(`heroes: the ${id}'s head or feet are past the window`);
  return { lines, problems };
}

/** Whether `hero`'s middle shows on the screen, clear of the panel. */
function clickable(hero: Node): boolean {
  const at = onScreen(hero);
  const element = document.querySelector('.hs-panel');
  const panel = element ? drawnBox(element) : null;
  return at.x > 0 && at.x < (panel?.left ?? innerWidth) && at.y > 0 && at.y < innerHeight;
}

/** The hero beside the one in focus clicked where he stands, as a player picks him: whether the focus came to him
 *  (the screen's card and name), then the one before clicked back by his name. */
async function clickBeside(lab: Lab, id: string): Promise<Found> {
  const heroes = hallHeroes();
  const other = [...heroes.keys()].find((key) => key !== id && clickable(heroes.get(key)!));
  if (!other) return { lines: ['  no other hero on the screen to click'], problems: [] };
  await lab.click(onScreen(heroes.get(other)!));
  await lab.step(FOCUS_FRAMES);
  const card = document.querySelector<HTMLElement>('.hs-card.active')?.dataset.c;
  const name = document.querySelector<HTMLElement>('.hs-tabs .active')?.dataset.c;
  const back = document.querySelector<HTMLElement>(`.hs-tabs [data-c="${id}"]`);
  if (back) await lab.clickOn(back);
  await lab.step(1);
  const lines = [`  the ${other} beside him clicked: the ${card ?? 'no'} card and the ${name ?? 'no'} name shown`];
  const problems = card === other && name === other ? [] : [`heroes: the ${other} clicked, the ${card} in focus`];
  return { lines, problems };
}

/** how near the lobby's hidden hero's hand a glow counts as his (m) */
const HAND_REACH = 0.6;
/** where the hidden hero is stood while his hand's glows are counted: open ground, well clear of the hall's heroes
 *  (the middle of the row stands where he stood, and its hero's own effects were counted as his) */
const ASIDE = { x: 30, z: 0 };
/** frames he stands there: longer than a mote lives (0.8 s) */
const ASIDE_FRAMES = 60;

/** A point's place to the centimetre (m). */
const xyz = (at: { x: number; y: number; z: number }): string =>
  [at.x, at.y, at.z].map((value) => value.toFixed(2)).join(',');

/** A pool of glows as an A/B's other tree may have it: main's on the CPU (each one's place and life), this tree's
 *  moved by the engine on the GPU (where each was born). */
interface AnyPool {
  born?: () => number[];
  count?: number;
  pos?: ArrayLike<number>;
  life?: ArrayLike<number>;
}

/** Where each live glow is (or was born, where the engine moves them), x, y, z each. */
function glowPlaces(pool: AnyPool): number[] {
  if (pool.born) return pool.born();
  const places: number[] = [];
  for (let index = 0; index < (pool.count ?? 0); index++) {
    if ((pool.life?.[index] ?? 0) <= 0) continue;
    places.push(pool.pos![index * 3], pool.pos![index * 3 + 1], pool.pos![index * 3 + 2]);
  }
  return places;
}

/** The live glows within `HAND_REACH` of `hand`. */
function glowsNear(hand: Vec3): number {
  const places = glowPlaces(particles.glow as unknown as AnyPool);
  let near = 0;
  for (let at = 0; at < places.length; at += 3) {
    if (Math.hypot(places[at] - hand.x, places[at + 1] - hand.y, places[at + 2] - hand.z) < HAND_REACH) near++;
  }
  return near;
}

/** The glows by the lobby's own hero's hand while the screen hides him (`canary`: one put there first): a mage's
 *  motes went on rising from his hand where he stood, among the hall's heroes ("mage's hand glowing near warrior").
 *  He's stood aside on open ground for a second and his hand's glows counted there, then put back: where he stood,
 *  the hall's middle hero stands, and his own effects were counted as the hidden hero's. A hero with none says so. */
async function hiddenHandGlows(lab: Lab, canary: boolean): Promise<Found> {
  const player = G.player;
  const stood = player.pos.clone();
  const facing = player.facing;
  player.place(stood.clone().set(ASIDE.x, 0, ASIDE.z), facing);
  await lab.step(ASIDE_FRAMES);
  const hand = player.palmPoint;
  if (canary) particles.glow.spawn({ x: hand.x, y: hand.y, z: hand.z, life: 1, color: col(0xffffff) });
  const near = glowsNear(hand);
  player.place(stood, facing);
  await lab.step(1);
  const motes = player.cls.aura.motes ? 'his motes' : 'no motes of his';
  const lines = [`  the lobby's ${player.cls.id} hidden (${motes}), stood aside: ${near} glows by his hand`];
  if (near) lines.push(`    his hand at ${xyz(hand)}`);
  const problems = near ? [`heroes: ${near} glows by the hidden lobby ${player.cls.id}'s hand`] : [];
  return { lines, problems };
}

/** how far aside of the hero's middle the choice may stand, as a share of his height on screen */
const ASIDE_OF_HIM = 0.15;
/** frames for the choice's place to reach the engine's drawing, planted or put back (the kit lays it out a frame
 *  after the page changes) */
const PLANT_FRAMES = 3;

/** The choice on the hero in focus (`canary`: moved aside of him first), and seen as the mouse comes over
 *  him and not once it has left him for the backdrop (on a screen with no hover, always seen). */
async function choiceOnHero(lab: Lab, screen: HTMLElement, id: string, canary: boolean): Promise<Found> {
  const hero = hallHeroes().get(id);
  const choice = screen.querySelector<HTMLElement>('.hs-choose')!;
  if (!hero) return { lines: [], problems: [] };
  const at = onScreen(hero);
  const tall = at.bottom - at.top;
  // (moved by the game's own hold, `CHOICE_PLACE`: it places the choice by its transform every frame (`placeChoice`),
  // and the kit reads its place from that transform alone, so a transform or a `translate` planted on the page was put
  // back or never drawn. Moved by half his height, past the check's reach (`ASIDE_OF_HIM`) on any screen: a fixed
  // 60 px stayed in reach of the hero drawn at 58% of the window's height)
  const hold = HERO_SELECT?.CHOICE_PLACE;
  if (canary && hold) hold.aside = tall * 0.5;
  if (canary) await lab.step(PLANT_FRAMES);
  const box = drawnBox(choice);
  if (canary && hold) hold.aside = 0;
  if (canary) await lab.step(PLANT_FRAMES);
  const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const problems: string[] = [];
  const onHim = Math.abs(middle.x - at.x) < tall * ASIDE_OF_HIM && middle.y > at.top && middle.y < at.bottom;
  if (!onHim) problems.push(`heroes: the choice stands off the ${id} (${middle.x.toFixed(0)},${middle.y.toFixed(0)})`);
  const up = ((at.bottom - middle.y) / tall * 100).toFixed(0);
  const noHover = matchMedia('(hover: none)').matches;
  await lab.mouseTo({ x: at.x + tall * 0.1, y: at.y });
  await lab.step(1);
  const overHim = screen.classList.contains('over-hero') || noHover;
  const coloured = await labelColoured(lab, choice, id, canary);
  // On an upright phone the hover area reaches the top edge, and the neighbours' weapons reach
  // in from both sides. Aim above the gap between plinths, clear of all three heroes.
  const gap = at.x - heroSpacing() / 2;
  const x = innerHeight > innerWidth && gap > 4 ? gap : at.x;
  await lab.mouseTo({ x, y: Math.max(4, at.top - tall * 0.4) });
  await lab.step(1);
  const away = screen.classList.contains('over-hero') || noHover;
  if (!overHim) problems.push(`heroes: the mouse over the ${id}, and his choice hidden`);
  if (away && !noHover) problems.push(`heroes: the mouse off every hero, and the choice still shown`);
  const how = noHover ? 'always shown (no hover)' : `shown over him: ${overHim}, off every hero: ${away}`;
  const lines = [`  the choice on the ${id}, ${up}% up him; ${how}`, ...coloured.lines];
  problems.push(...coloured.problems);
  if (!noHover) {
    const beside = await labelOnNeighbour(lab, screen, choice, id);
    lines.push(...beside.lines);
    problems.push(...beside.problems);
  }
  return { lines, problems };
}

/** The mouse over a hero beside the one in focus: the label shown on him, saying a click selects him (from play:
 *  "missing label for non current hero"). A hero with none beside him on the screen says so. */
async function labelOnNeighbour(lab: Lab, screen: HTMLElement, choice: HTMLElement, id: string): Promise<Found> {
  const heroes = hallHeroes();
  const other = [...heroes.keys()].find((key) => key !== id && clickable(heroes.get(key)!));
  if (!other) return { lines: ['  no other hero on the screen to hover'], problems: [] };
  const at = onScreen(heroes.get(other)!);
  await lab.mouseTo({ x: at.x, y: at.y });
  await lab.step(2);
  const shown = screen.classList.contains('over-hero');
  const said = choice.textContent?.trim() ?? '';
  const box = choice.getBoundingClientRect();
  const offBy = Math.abs((box.left + box.right) / 2 - at.x);
  const onHim = offBy < (at.bottom - at.top) * 0.15;
  const problems: string[] = [];
  if (!shown) problems.push(`heroes: the mouse over the ${other}, and no label shown`);
  if (!said.startsWith('Select the')) problems.push(`heroes: the label on the ${other} not in focus says "${said}"`);
  if (!onHim) problems.push(`heroes: the label for the ${other} stands ${offBy.toFixed(0)} px off him`);
  const coloured = await labelColoured(lab, choice, other, false);
  problems.push(...coloured.problems);
  const lines = [`  the mouse over the ${other}: "${said}" shown on him: ${shown && onHim}`, ...coloured.lines];
  return { lines, problems };
}

/** the labels on the heroes as the mouse was over each, pictured by the last check (`heroLabelPictures`) */
let labelPictures: Pictured[] = [];

/** The labels `heroes` pictured on the heroes under the mouse, handed over once. */
/** A picture of the screen a page's check takes (`uiHeroPages.ts`: the Look page with a look picked), shown with the
 *  labels' pictures. */
export function addHeroPicture(picture: Pictured): void {
  labelPictures.push(picture);
}

/** Collect pictures of the hero selection labels. */
export function heroLabelPictures(): Pictured[] {
  const pictures = labelPictures;
  labelPictures = [];
  return pictures;
}

/** `#rrggbb` as the browser computes a colour (`rgb(r, g, b)`). */
function rgbOf(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  const channels = [value >> 16, (value >> 8) & 255, value & 255];
  return `rgb(${channels.join(', ')})`;
}

/** The label on the hero `id` in his own colour, the one his name below is lit in as he's chosen (his class's
 *  accent; from play: "match color of label on hero on hover to the hero color we are using below (mage in cyan
 *  etc)"), and pictured as the player sees it. `canary`: the label's old gold, which must be caught. */
async function labelColoured(lab: Lab, choice: HTMLElement, id: string, canary: boolean): Promise<Found> {
  if (canary) choice.style.color = '#ffe7b0';
  const colour = getComputedStyle(choice).color;
  const wanted = rgbOf(CLASSES[id].accent);
  labelPictures.push(await lab.screen(`heroes: the label on the ${id}`, [`"${choice.textContent}" in ${colour}`]));
  if (canary) choice.style.color = '';
  const problems: string[] = [];
  if (colour !== wanted) problems.push(`heroes: the label on the ${id} in ${colour}, not his colour ${wanted}`);
  return { lines: [`  the label on the ${id} in ${colour} (his: ${wanted})`], problems };
}

/** The save slot under the title clicked, as a player clicks it to switch slots (`canary`: held off first): the
 * save slots over the screen; then Esc, the save slots gone and the screen still up. */
async function slotOpens(lab: Lab, screen: HTMLElement, canary: boolean): Promise<Found> {
  const slot = screen.querySelector<HTMLButtonElement>('.hs-slot');
  const saves = document.getElementById('saves');
  if (!slot || !saves) return { lines: ['  no save slot to click'], problems: [] };
  // (held off: the kit draws the slot and takes its press, so the page's `pointer-events` are none of its)
  if (canary) slot.disabled = true;
  await lab.clickOn(slot);
  await lab.step(1);
  slot.disabled = false;
  const opened = shown(saves);
  if (opened) await lab.step(1, () => ({ keys: ['escape'] }));
  const problems: string[] = [];
  if (!opened) problems.push('heroes: the save slot clicked, and no save slots came');
  if (opened && shown(saves)) problems.push('heroes: Esc left the save slots up');
  if (!shown(screen)) problems.push('heroes: Esc over the save slots closed the hero selection screen');
  const line = `  "${slot.textContent}" clicked: the save slots ${opened ? 'came' : 'never came'}, `
    + `Esc: ${shown(saves) ? 'still up' : 'gone'}, the screen ${shown(screen) ? 'still up' : 'closed'}`;
  return { lines: [line], problems };
}

/** frames run after a save slot is played: the switch waits for nothing the lab's boot hasn't warmed */
const SWITCH_FRAMES = 30;

/** The save slots opened from the screen again and slot 2 played, as a player switches slots there: the screen still
 *  up over the hall, on slot 2, its three heroes drawn and the lobby's new hero hidden. */
async function slotSwitched(lab: Lab, screen: HTMLElement): Promise<Found> {
  const slot = screen.querySelector<HTMLElement>('.hs-slot');
  if (!slot) return { lines: [], problems: [] };
  await lab.clickOn(slot);
  await lab.step(1);
  const play = document.querySelectorAll<HTMLElement>('#saves .sv-play')[1];
  if (!play) return { lines: [], problems: ['heroes: no second save slot to play'] };
  await lab.clickOn(play);
  await lab.step(SWITCH_FRAMES);
  const drawn = [...hallHeroes().keys()];
  const problems: string[] = [];
  if (!slot.textContent?.includes('2')) problems.push(`heroes: slot 2 played, the screen says "${slot.textContent}"`);
  if (shown(document.getElementById('saves'))) problems.push('heroes: slot 2 played, and the save slots stayed up');
  if (!shown(screen)) problems.push('heroes: slot 2 played, and the hero selection screen closed');
  if (drawn.length !== 3) problems.push(`heroes: slot 2 played, ${drawn.length} heroes drawn in the hall`);
  if (G.player.obj.visible) problems.push("heroes: slot 2 played, and the lobby's new hero drawn over the hall");
  const line = `  slot 2 played from it: the screen ${shown(screen) ? 'up' : 'closed'} on "${slot.textContent}", `
    + `${drawn.join(', ')} drawn, the lobby's hero ${G.player.obj.visible ? 'drawn' : 'hidden'}`;
  return { lines: [line], problems };
}

/** The parts laid out (`canary`: Back laid over the heroes' names first), and those over another or past the
 *  window. */
function partsPlaced(screen: HTMLElement, canary: boolean): { boxes: [string, DOMRect][]; problems: string[] } {
  const boxes = parts(screen);
  // (Back's box laid over the names' as read: the kit draws Back by its rules, which an inline style never moves)
  const back = boxes.find(([name]) => name === 'Back');
  const names = boxes.find(([name]) => name === "the heroes' names");
  if (canary && back && names) back[1] = new DOMRect(names[1].x, names[1].y, back[1].width, back[1].height);
  const problems: string[] = [];
  for (const [name, box] of boxes) if (!within(box)) problems.push(`heroes: ${name} reaches past the window`);
  for (const [i, [name, box]] of boxes.entries()) {
    for (const [other, its] of boxes.slice(i + 1)) {
      if (overlaps(box, its)) problems.push(`heroes: ${name} lies over ${other}`);
    }
  }
  return { boxes, problems };
}

/**
 * The screen as it opened (`openHeroes`), checked; then the hero beside clicked, each hero's name in turn (the
 * panel's parts kept in their places) and the scene dragged. `canary`: Back laid over the heroes' names, and a card's
 * traits pushed down, which must both be found.
 */
export async function heroesShown(canary: boolean, lab: Lab): Promise<Found> {
  if (!opened?.screen) return { lines: ['  no hero selection screen in this tree'], problems: [] };
  const screen = screenOf()!;
  const id = opened.before;
  if (!shown(screen)) return { lines: [], problems: ['heroes: Change hero clicked, and no screen came'] };
  const { boxes, problems } = partsPlaced(screen, canary);
  const drawn = [...hallHeroes().keys()];
  const card = screen.querySelector<HTMLElement>('.hs-card.active')?.dataset.c;
  const cards = [...screen.querySelectorAll('.hs-card')];
  const visible = cards.filter((each) => getComputedStyle(each).visibility === 'visible').length;
  const lines = [`  the hall: ${drawn.join(', ')} drawn; the ${card ?? 'no'} card shown (${visible} visible)`];
  if (card !== id) problems.push(`heroes: opened from the ${id}, the ${card} in focus`);
  if (visible !== 1) problems.push(`heroes: ${visible} cards visible`);
  if (G.player.obj.visible) problems.push('heroes: the lobby\'s hero drawn over the hall');
  const cardsBox = screen.querySelector<HTMLElement>('.hs-cards')!;
  const scrolls = scrollMoreOf(cardsBox) > 1;
  const choose = screen.querySelector('.hs-choose')!;
  lines.push(`  the card ${scrolls ? 'scrolls in' : 'fits'} the panel; the choice says "${choose.textContent}"`);
  const read = buttonRead(choose as HTMLElement);
  if (!within(read.box)) problems.push('heroes: the choice reaches past the window');
  if (read.spill > SPILL_SLACK) problems.push("heroes: the choice's words reach its edges");
  const placed = heroPlaced(id, boxes);
  const onHim = await choiceOnHero(lab, screen, id, canary);
  const hand = await hiddenHandGlows(lab, canary);
  const slot = await slotOpens(lab, screen, canary);
  const clicked = await clickBeside(lab, id);
  const steady = await cardsSteady(lab, screen, canary);
  // (loaded here alone: it imports the screen's modules, which main's side of an A/B hasn't got)
  const { heroPages } = await import('./uiHeroPages');
  const pages = await heroPages(lab, screen, canary);
  const swept = await dragged(lab, screen);
  const zoom = await wheeled(lab, screen, canary);
  const switched = await slotSwitched(lab, screen);
  for (const found of [placed, onHim, hand, slot, clicked, steady, pages, swept, zoom, switched]) {
    lines.push(...found.lines);
    problems.push(...found.problems);
  }
  return { lines, problems };
}

/** the card's parts that must stand in the same place whichever hero's card is shown, and the choice */
const STEADY_PARTS: [string, string][] = [
  ['traits', '.hs-card.active .hs-traits'], ['skills', '.hs-card.active .hs-skills'],
  ['records', '.hs-card.active .hs-records'],
];

/** Where `element`'s box is drawn within `root`'s (css px): the kit draws no card's entrance, so its drawn box is
 *  where it's laid out. */
function laidOutIn(element: HTMLElement, root: HTMLElement): { x: number; y: number; height: number } {
  const box = drawnBox(element);
  const round = drawnBox(root);
  return { x: box.x - round.x, y: box.y - round.y, height: box.height };
}

/** The most `selector`'s parts move on the screen over the animations the card in focus starts as it's shown, from
 *  their start to their end (css px), each held there and finished after: a card that slides in reads as the panel
 *  shifting as the hero changes ("like its adjusting font"), though laid out it stands still. */
function entranceMoves(screen: HTMLElement): number {
  const card = screen.querySelector<HTMLElement>('.hs-card.active');
  const animations = card?.getAnimations({ subtree: true }) ?? [];
  const parts = STEADY_PARTS.map(([, selector]) => screen.querySelector<HTMLElement>(selector)).filter((e) => !!e);
  const boxes = (): DOMRect[] => parts.map((part) => drawnBox(part!));
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = 0;
  }
  const from = boxes();
  for (const animation of animations) {
    animation.currentTime = Number(animation.effect?.getComputedTiming().endTime ?? 0);
  }
  const to = boxes();
  for (const animation of animations) animation.finish();
  return Math.max(0, ...from.map((box, i) => Math.max(Math.abs(box.x - to[i].x), Math.abs(box.y - to[i].y))));
}

/** A line of the role's put before `element`, as the page would show it, pushing it down: the canary's plant. */
function plantBefore(element: HTMLElement): HTMLElement {
  const line = document.createElement('div');
  line.className = 'hs-role';
  line.textContent = 'canary';
  element.before(line);
  return line;
}

/** The heroes' names in the row's order from the one after the hero in focus round to him: each click brings
 *  another hero into focus. (The name of the hero in focus clicked chooses him and closes the screen: in the row's
 *  own order, the mage's opening a check that began on him closed it, and every check after it threw.) */
function namesFromNext(screen: HTMLElement): HTMLElement[] {
  const names = [...screen.querySelectorAll<HTMLElement>('.hs-tabs [data-c]')];
  const focused = names.findIndex((name) => name.classList.contains('active'));
  return [...names.slice(focused + 1), ...names.slice(0, focused + 1)];
}

/** Each hero's name clicked in turn, as a player goes through them, with the page's motion on: the panel's parts
 *  where his card lays them out, and how far its entrance moves them. One that stands elsewhere for another hero, or
 *  moves as he's shown, is a layout shift (`canary`: the second card's traits pushed down). */
async function cardsSteady(lab: Lab, screen: HTMLElement, canary: boolean): Promise<Found> {
  const panel = screen.querySelector<HTMLElement>('.hs-panel')!;
  const names = namesFromNext(screen);
  // (a line put before the second card's traits, as its rules draw it: an inline style is none of the kit's)
  const traits = canary ? screen.querySelectorAll<HTMLElement>('.hs-card .hs-traits')[1] : undefined;
  const planted = traits ? plantBefore(traits) : undefined;
  const places = new Map<string, Map<string, { x: number; y: number; height: number }>>();
  const entrances: string[] = [];
  const problems: string[] = [];
  await lab.reduceMotion(false);
  for (const name of names) {
    await lab.clickOn(name);
    const moved = entranceMoves(screen);
    entrances.push(`${name.dataset.c} ${moved.toFixed(1)}`);
    if (moved > SLACK) problems.push(`heroes: the ${name.dataset.c}'s card moved ${moved.toFixed(1)} px as it came in`);
    await lab.step(2);
    const parts = new Map<string, { x: number; y: number; height: number }>();
    for (const [part, selector] of STEADY_PARTS) {
      const element = screen.querySelector<HTMLElement>(selector);
      if (element && shown(element)) parts.set(part, laidOutIn(element, panel));
    }
    places.set(name.dataset.c!, parts);
  }
  await lab.reduceMotion(true);
  planted?.remove();
  const [first, ...rest] = [...places.entries()];
  for (const [hero, parts] of rest) {
    for (const [part, at] of parts) {
      const was = first[1].get(part);
      if (!was) continue;
      const moved = Math.max(Math.abs(at.x - was.x), Math.abs(at.y - was.y), Math.abs(at.height - was.height));
      if (moved <= SLACK) continue;
      problems.push(`heroes: the ${part} moved ${moved.toFixed(1)} px from the ${first[0]}'s card to the ${hero}'s`);
    }
  }
  const verdict = problems.length ? `${problems.length} parts moved` : 'every part kept its place';
  const lines = [`  each hero's name clicked in turn (${[...places.keys()].join(', ')}): ${verdict}; each card's `
    + `entrance moved it (px): ${entrances.join(', ')}`];
  return { lines, problems };
}

/** how far a drag carries the scene, in the heroes' spacing on the screen, and the frames it's moved over */
const DRAG_HEROES = 1.6;
const DRAG_FRAMES = 10;
/** how far clear of a button a drag starts and ends (css px) */
const DRAG_CLEAR = 12;
/** how far the camera must have gone with the finger by the drag's middle, a share of the drag (it glides after) */
const DRAG_FOLLOW = 0.3;
/** how far the camera may move along the row in a frame and be at rest (heroes: its slow drift round him is half
 *  of it), and the frames it may take to get there */
const REST_STEP = 0.004;
const REST_FRAMES = 300;

/** The heroes' spacing on the screen (css px): from the first to the second as the camera shows them. */
function heroSpacing(): number {
  const [first, second] = [...hallHeroes().values()].map((hero) => onScreen(hero).x);
  return Math.abs(second - first);
}

/** The camera's place along the row, in heroes from the first (the scene's own: where it stands over the row). */
function cameraAlongRow(): number {
  const xs = [...hallHeroes().values()].map((hero) => hero.position.x);
  return (G.camera.position.x - xs[0]) / (xs[1] - xs[0]);
}

/** Frames run until the camera has come to rest on the hero in focus: a drag begun as it glides to him reads its
 *  glide as the drag's (the names clicked in turn before it end on another hero than the screen opened on). */
async function cameraAtRest(lab: Lab): Promise<void> {
  let last = cameraAlongRow();
  const still = (): boolean => {
    const now = cameraAlongRow();
    const moved = Math.abs(now - last);
    last = now;
    return moved < REST_STEP;
  };
  await lab.until(still, REST_FRAMES, 'the camera at rest on the hero in focus');
}

/** A finger dragged across the scene towards the first hero, held still, and lifted, as a player pans to a hero:
 *  the camera following it as it moves, and the hero in focus where it carried the row to (`DRAG_HEROES`, short of
 *  the room the panel leaves). */
async function dragged(lab: Lab, screen: HTMLElement): Promise<Found> {
  const ids = [...hallHeroes().keys()];
  const before = ids.indexOf(screen.querySelector<HTMLElement>('.hs-card.active')?.dataset.c ?? '');
  const spacing = heroSpacing();
  const panel = drawnBox(screen.querySelector('.hs-panel')!);
  // (the room the panel leaves: beside it, up to it; over an upright screen's, the window's width)
  const room = panel.top < innerHeight * 0.4 ? panel.left : innerWidth;
  // (in the open scene: over an upright screen's panel, half way down the room above it, clear of the names)
  // (and clear of the previous hero's arrow, a button: on a phone held upright, 360 px wide, 15% across was on it)
  const arrow = screen.querySelector('.hs-prev')!.getBoundingClientRect();
  const fromX = Math.max(room * 0.15, arrow.right + DRAG_CLEAR);
  const from = { x: fromX, y: panel.top < innerHeight * 0.4 ? innerHeight * 0.5 : panel.top * 0.45 };
  const across = Math.min(DRAG_HEROES * spacing, room * 0.7, room - fromX - DRAG_CLEAR);
  const expected = Math.max(0, Math.min(ids.length - 1, Math.round(before - across / spacing)));
  await cameraAtRest(lab);
  const start = cameraAlongRow();
  await lab.touchDown(from);
  let midway = start;
  for (let frame = 1; frame <= DRAG_FRAMES; frame++) {
    await lab.touchMove({ x: from.x + across * frame / DRAG_FRAMES, y: from.y });
    await lab.step(1);
    if (frame === DRAG_FRAMES / 2) midway = cameraAlongRow();
  }
  await lab.step(DRAG_FRAMES);
  await lab.touchUp();
  await lab.step(FOCUS_FRAMES);
  const landed = screen.querySelector<HTMLElement>('.hs-card.active')?.dataset.c;
  const followed = (start - midway) / (across / spacing / 2);
  const line = `  dragged ${(across / spacing).toFixed(2)} heroes' spacing from the ${ids[before]}: the camera went `
    + `${(followed * 100).toFixed(0)}% of the way with the finger by its middle, landed on the ${landed ?? 'none'}`;
  const problems: string[] = [];
  if (followed < DRAG_FOLLOW) problems.push(`heroes: the camera went ${(followed * 100).toFixed(0)}% of a drag's way`);
  if (landed !== ids[expected]) problems.push(`heroes: dragged to the ${ids[expected]}, landed on the ${landed}`);
  return { lines: [line], problems };
}

/** A plant of the canary's: what it plants, and the words of the problem it must cause (any one of them). */
interface HeroesPlant {
  what: string;
  words: string[];
}

/** the canary's plants */
const HEROES_PLANTS: HeroesPlant[] = [
  { what: 'wheel held back', words: ['wheel missed'] },
  { what: 'Back over the heroes\' names', words: ['Back lies over', 'lies over Back'] },
  { what: 'a card\'s traits moved', words: [' moved '] },
  { what: 'the choice off the hero', words: ['choice stands off'] },
  { what: 'the label not in his colour', words: ['not his colour'] },
  { what: 'a glow by the hidden hero\'s hand', words: ['glows by the hidden'] },
  { what: 'an item of his draggable', words: ['can be dragged'] },
  { what: 'the save slot held off', words: ['no save slots came'] },
];

/** Roll over the displayed hero with the browser's wheel, then return to the row. */
async function wheeled(lab: Lab, screen: HTMLElement, canary: boolean): Promise<Found> {
  await cameraAtRest(lab);
  const panel = drawnBox(screen.querySelector('.hs-panel')!);
  const side = panel.top < innerHeight * 0.4;
  const at = { x: (side ? panel.left : innerWidth) / 2, y: (side ? innerHeight : panel.top) / 2 };
  // Measure depth only. The camera also drifts sideways while the hall stands open.
  const start = G.camera.position.z;
  if (!canary) for (let i = 0; i < 8; i++) await lab.wheel(at, -100);
  await lab.step(60);
  const closer = start - G.camera.position.z;
  const problems: string[] = [];
  if (!canary && !document.body.classList.contains('touch')) {
    const before = hallFocus(), count = hallSlots().length;
    const menus: MouseEvent[] = [];
    const record = (e: MouseEvent) => { if (e.isTrusted) menus.push(e); };
    window.addEventListener('contextmenu', record, true);
    try {
      await lab.mouseDown(at, 'right');
      await lab.mouseTo({ x: at.x + 80, y: at.y });
      await lab.step(4);
      await lab.mouseUp({ x: at.x + 80, y: at.y }, 'right');
    } finally {
      window.removeEventListener('contextmenu', record, true);
    }
    if (!menus.length || menus.some(e => !e.defaultPrevented)) problems.push('heroes: RMB menu not suppressed');
    const swipe = async (dx: number, frames: number, hold = 0) => {
      await lab.mouseDown(at);
      await lab.step(frames);
      const end = { x: at.x + dx, y: at.y };
      await lab.mouseTo(end);
      if (hold) await lab.step(hold);
      await lab.mouseUp(end);
      await lab.step(2);
    };
    await swipe(96, 15);
    await swipe(-96, 2, 10);
    if (hallFocus() !== before) problems.push('heroes: a slow or held pan switched heroes');
    await swipe(-96, 2);
    if (hallFocus() !== (before + 1) % count) problems.push('heroes: left flick missed');
    await swipe(96, 2);
    if (hallFocus() !== before) problems.push('heroes: right flick missed');
  }
  for (let i = 0; i < 8; i++) await lab.wheel(at, 100);
  await lab.step(60);
  const back = Math.abs(start - G.camera.position.z);
  const line = `wheel moved ${closer.toFixed(2)} m, returned within ${back.toFixed(2)} m`;
  if (!(closer > 1 && back < 0.25)) problems.push(`heroes: wheel missed: ${line}`);
  return { lines: [line], problems };
}

/** The canary's plants not found among `problems` (each named by what it plants): none when all were caught. */
export const heroesCanaryMissed = (problems: string[]): string[] => HEROES_PLANTS
  .filter((plant) => !problems.some((problem) => plant.words.some((words) => problem.includes(words))))
  .map((plant) => plant.what);

/** After the screen closed by Esc: the lobby back, its hero drawn. */
export function heroesClosed(): Found {
  if (!opened?.screen) return { lines: [], problems: [] };
  const problems: string[] = [];
  if (shown(screenOf())) problems.push('heroes: Back left the screen up');
  if (!G.player.obj.visible) problems.push('heroes: the lobby\'s hero stayed hidden');
  if (!shown(document.getElementById('menu'))) problems.push('heroes: the lobby\'s panels never came back');
  const back = problems.length ? 'not all of the lobby back' : 'the lobby back with its hero';
  return { lines: [`  closed by Back: ${back}`], problems };
}
