// `lab ui`'s `guideHeroes` state: every hero's page of the guide in every one of his ways to fight
// (`src/ui/guide/heroes.ts`, `guideHeroSheet.ts`). The page is one screen with every part of it sized by hand, so a
// longer name or one more line of words runs out of its place: each part is read where the kit draws it and held
// inside the part it stands in, the wall's eight tiles are one size, and he is drawn himself, his spinner gone.
// Pictured: each hero in his first way, and one of each turn of the card.
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { waysOf } from '../../../src/ui/guide/heroWays';
import { closeGuide, openGuide } from '../../../src/ui/guide/index';
import { pauseTheGame, resumeTheGame } from './uiPause';
import { boxOf, type Lab, type Pictured } from './lab';
import { plantLayout } from './kitPlant';
import { mouseBack, touchMode } from './uiTouch';
import type { Found, Planted } from './uiKit';
import { allInGuide, guideUp, inGuide } from './guideShown';

/** css px a part may reach past its place and still count as inside it (Blink and the kit round apart) */
const SLACK = 1.5;
/** frames the kit takes to draw a page opened, and one with another way chosen */
const OPEN_FRAMES = 12;
const WAY_FRAMES = 6;
/** the most frames a page clicked takes to be the one shown */
const TURNED_FRAMES = 60;
/** the most turns waited for a hero's large picture, and how long the browser is given between two (ms) */
const PICTURE_TURNS = 1500;
const REST_MS = 1;
/** the pixels a css px from which a screen is taken for a phone's or a tablet's */
const HANDHELD_RATIO = 2;
/** how many skills the wall shows, whatever the way */
const TILES = 8;

/** The parts held inside others: each part's selector under its place's, and the css px it keeps from its edge. */
const PLACES: [place: string, parts: string, margin?: number][] = [
  ['.gd-page', '.gh-scene, .gh-main, .gh-card'],
  ['.gd-entry', '.gd-mini, .gd-entry-name, b, span'],
  ['.gh-scene', '.gh-name, .gh-role, .gh-foot'],
  ['.gh-fig', 'small, .gh-num'],
  ['.gh-tab', '.gh-arms, b'],
  ['.gh-tab', 'b', 2],
  // (words a pixel or two off the strip's edge read as running over)
  ['.gh-way', '.gh-how h3, .gh-how p, .gh-spell, .gh-side li', 4],
  ['.gh-how', 'h3, p, .gh-spell'],
  ['.gh-traits', '.gh-trait small, .gh-trait em', 4],
  ['.gh-side', 'li'],
  ['.gh-tile', 'b, small, .gd-key'],
  ['.gh-combo', 'b'],
  ['.gh-turn', ':scope'],
  // (the card's own: a combo's steps, the gear's slots)
  ['.gh-step', '.gh-shot, .gh-does b, .gh-does small'],
  ['.gh-slot', 'h4, small, .gh-wear'],
  ['.gh-wear', '.gh-item, .gh-worn'],
];

/** The cards read in every way beside the one it opens on, by what picks each. */
const CARDS = ['combo:0', 'gear'];

/** The canary's plant: a trait's name stood below its strip. (Never a tile's name: its own rules give its place, and
 *  the kit takes a plant there back as it follows the page, `kitPlant.ts`.) */
export const GUIDE_HEROES_CANARY: Planted = {
  name: 'outside its .gh-traits',
  what: 'a trait\'s name moved out of its strip',
};
const PLANT_DOWN = 60;

const all = (selector: string, under?: ParentNode): HTMLElement[] =>
  (under ? [...under.querySelectorAll<HTMLElement>(selector)] : allInGuide(selector));

/** Whether the kit draws `box` at all. */
const drawn = (box: DOMRect): boolean => box.width > 0 && box.height > 0;

/** How far `inner` reaches out of `outer`'s two sides (css px). */
const acrossPast = (inner: DOMRect, outer: DOMRect): number =>
  Math.max(outer.left - inner.left, inner.right - outer.right);

/** How far `inner` reaches out of `outer`, the most of its four sides (css px). */
function past(inner: DOMRect, outer: DOMRect): number {
  const down = Math.max(outer.top - inner.top, inner.bottom - outer.bottom);
  return Math.max(acrossPast(inner, outer), down);
}

/** Every part that runs out of its place, said once a kind. */
function partsOut(page: string): string[] {
  const problems: string[] = [];
  for (const [place, parts, margin = 0] of PLACES) {
    for (const holder of all(place)) {
      const room = boxOf(holder);
      if (!drawn(room)) continue;
      for (const part of all(parts, holder)) {
        const box = boxOf(part);
        const out = past(box, room) + margin;
        if (!drawn(box) || out <= SLACK) continue;
        // (an upright screen's page scrolls, to the card as it's picked: held across alone)
        if (place === '.gd-page' && scrolls() && acrossPast(box, room) <= SLACK) continue;
        const words = (part.textContent ?? '').trim().slice(0, 30);
        problems.push(`${page}: "${words}" (${part.className || part.tagName}) `
          + `${out.toFixed(0)} px outside its ${place}${margin ? ` less its margin of ${margin}` : ''}`);
      }
    }
  }
  return problems;
}

/** Whether the page is the upright screen's, which scrolls. */
function scrolls(): boolean {
  const [scene, main] = ['.gh-scene', '.gh-main'].map((selector) => boxOf(all(selector)[0]));
  return main.top >= scene.bottom - SLACK;
}

/** The wall's tiles: how many, and one size. */
function wallProblems(page: string): { size: string; problems: string[] } {
  const tiles = all('.gh-tile').map(boxOf);
  const [widths, heights] = [tiles.map((box) => box.width), tiles.map((box) => box.height)];
  const spread = (values: number[]): number => Math.max(...values) - Math.min(...values);
  const problems: string[] = [];
  if (tiles.length !== TILES) problems.push(`${page}: ${tiles.length} skills on the wall, not ${TILES}`);
  if (spread(widths) > SLACK || spread(heights) > SLACK) {
    problems.push(`${page}: the wall's tiles are of different sizes`);
  }
  return { size: `${Math.min(...widths).toFixed(0)}x${Math.min(...heights).toFixed(0)}`, problems };
}

/** The hero's large picture waited for: null once it's drawn, else what's wrong. */
async function heroDrawn(lab: Lab, page: string): Promise<string | null> {
  const waits = (): boolean => !!inGuide('.gh-hero.waiting');
  for (let turn = 0; turn < PICTURE_TURNS && waits(); turn++) {
    await lab.step(1);
    // (his picture is read off the card on the browser's own time)
    await new Promise((done) => setTimeout(done, REST_MS));
  }
  return waits() ? `${page}: he was never drawn, his spinner still turning` : null;
}

/** The guide opened on the first hero's page, by a finger on a phone or a tablet: its skills show no keys there. */
export async function openGuideHeroes(lab: Lab): Promise<void> {
  if (devicePixelRatio >= HANDHELD_RATIO) await touchMode(lab);
  // (over the game held as its own pause holds it: the guide opens over the pause menu)
  pauseTheGame();
  openGuide({ section: 'heroes', entry: CLASS_IDS[0] });
  await guideUp(lab, OPEN_FRAMES);
}

/** The guide shut, and the page back under the mouse. */
export async function closeGuideHeroes(lab: Lab): Promise<void> {
  closeGuide();
  resumeTheGame();
  await mouseBack(lab);
}

/** `cls`'s page opened, on his way `way`, once it's the one shown (a page not made yet leaves the last up). */
async function show(lab: Lab, cls: string, way: string): Promise<void> {
  openGuide({ section: 'heroes', entry: cls });
  await guideUp(lab);
  await clickedUp(lab, `[data-gw="${way}"]`);
}

/** The control `selector` names clicked, and what it asks for waited for till it's shown. */
async function clickedUp(lab: Lab, selector: string): Promise<void> {
  inGuide(selector)!.click();
  await lab.step(WAY_FRAMES);
  for (let frame = 0; frame < TURNED_FRAMES && !inGuide(`${selector}.active`); frame++) await lab.step(1);
  if (!inGuide(`${selector}.active`)) throw new Error(`guide heroes: ${selector} was clicked and never shown`);
}

/** What `card` tells put on the card, where this way has it. */
async function pick(lab: Lab, card: string): Promise<void> {
  const control = `[data-gp="${card}"]`;
  if (inGuide(control)) await clickedUp(lab, control);
}

/** A way clicked and then, before its page is up, a card on the page it replaces: both must be shown. (The second click
 *  took the player back to the way before.) */
async function bothKept(lab: Lab): Promise<string[]> {
  const [cls] = CLASS_IDS;
  const [first, , , last] = waysOf(CLASSES[cls]);
  await show(lab, cls, first.id);
  inGuide(`[data-gw="${last.id}"]`)!.click();
  inGuide('[data-gp="gear"]')!.click();
  await lab.step(TURNED_FRAMES);
  const [way, card] = ['.gh-tab.active', '.gh-turn.active'].map((selector) => inGuide(selector)?.dataset);
  if (way?.gw === last.id && card?.gp === 'gear') return [];
  return [`${cls}: ${last.id} clicked and then its gear, ${way?.gw} and ${card?.gp} shown`];
}

/** Every hero in every way, each part of his page inside its place; with the canary, one trait's name moved first. */
export async function guideHeroesShown(canary: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  const unplant = canary ? await plantLayout(lab, all('.gh-trait small')[0], { down: PLANT_DOWN }) : null;
  try {
    if (canary) return { lines, problems: partsOut('the first hero') };
    for (const id of CLASS_IDS) {
      const sizes = new Set<string>();
      let out = 0;
      const ways = waysOf(CLASSES[id]);
      for (const way of ways) {
        await show(lab, id, way.id);
        const page = `${id}, ${way.tab}`;
        const wall = wallProblems(page);
        sizes.add(wall.size);
        const past = new Set(partsOut(page));
        for (const card of CARDS) {
          await pick(lab, card);
          for (const problem of partsOut(page)) past.add(problem);
        }
        out += past.size;
        problems.push(...wall.problems, ...past);
      }
      const undrawn = await heroDrawn(lab, id);
      if (undrawn) problems.push(undrawn);
      const tiles = [...sizes].join(' and ');
      lines.push(`  ${id}: ${ways.length} ways, ${out} parts out of their places, tiles ${tiles} px`);
    }
    problems.push(...await bothKept(lab));
    return { lines, problems };
  } finally {
    await unplant?.();
  }
}

/** what is pictured: a hero, his way, and what's told on the card (none: as it opens) */
const PICTURES: [cls: string, way: string, card?: string][] = [
  ['warrior', 'shield', 'skill:cleave'],
  ['mage', 'fire', 'play'],
  ['mage', 'arcane', 'skill:voidLance'],
  ['ranger', 'bow', 'combo:0'],
  ['warrior', 'bare', 'gear'],
];

/** The pages of `PICTURES`, each once its hero is drawn. */
export async function guideHeroesPictures(lab: Lab): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  for (const [cls, way, card] of PICTURES) {
    await show(lab, cls, way);
    if (card) await pick(lab, card);
    await heroDrawn(lab, cls);
    pictures.push(await lab.screen(`guide-${cls}-${way}`, [], '#guide .gd-box'));
  }
  return pictures;
}
