// `lab trophies`' plaques and cards: each beaten boss's trophy labelled by a brass plaque bearing its short name
// (`TrophyDef.plaque`), an unbeaten place none; and the card a trophy pointed at shows (`src/ui/trophyCard.ts`), opened
// by the mouse's hover from above and by a finger's tap, naming the boss whose trophy it is. Each reads what the page
// shows (the plaque's mesh shown with its words, the tooltip's box and its text) and carries its canary: a beaten
// trophy's plaque hidden, and the boss's name changed under the card, each of which must be caught.
import { Box3, boundsOf, Node, Raycaster, Vec2, Vec3 } from './sceneApi.ts';
import type { Lab, PagePoint, Pictured } from './lab';
import { G } from '../../../src/state';
import { ENEMIES } from '../../../src/data/enemies';
import { TROPHIES } from '../../../src/data/houses';
import { FOE_NOTES } from '../../../src/data/guide';
import type { TrophyPlaceShown } from '../../../src/world/rooms';
import { builtRoom } from './roomFrame';

/** the card's module where the tree has it (main before the cards has none: its measures are skipped there) */
type CardModule = typeof import('../../../src/ui/trophyCard');
const CARD = Object.values(import.meta.glob<CardModule>('../../../src/ui/trophyCard.ts', { eager: true }))[0];

/** the frames a hover or a tap is given to show its card, and those the view from above is given to settle (it eases
 *  in after the hero is placed: a point read at once was off the trophy by the time it was hovered) */
const CARD_FRAMES = 3;
const VIEW_SETTLES = 90;
/** the close-up's distance from a wall plaque and a cabinet one (m) */
const PLAQUE_CLOSE: Record<TrophyPlaceShown['kind'], number> = { wall: 1.4, cabinet: 1.0 };
/** where a finger taps before its tap on a trophy (the game's first touch is what puts it in touch mode, from the
 *  next frame), and after it to put its card away: low on the move stick's pad, which walks him only when dragged.
 *  At the top of the screen's middle a phone's tap took the room's ledger and opened its card over the cabinet */
const FIRST_TOUCH = { x: 0.12, y: 0.85 };

/** Whether `object` and all over it are shown, and it's in the scene (a mesh a merge took is in none). */
function shownAll(object: Node): boolean {
  let top: Node = object;
  for (let o: Node | null = object; o; o = o.parent) {
    if (!o.visible) return false;
    top = o;
  }
  return top === G.scene;
}

/** Each place's plaque against the bosses beaten (`beaten`): what's wrong, and a line a place. */
export function plaquesRead(places: TrophyPlaceShown[], beaten: boolean): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const place of places) {
    const shown = !!place.plate && shownAll(place.plate);
    const words = shown ? place.label : undefined;
    lines.push(`${place.place}: plaque ${shown ? `"${words ?? ''}"` : 'none'}`);
    const want = beaten && place.boss ? TROPHIES[place.boss]?.plaque : undefined;
    if (want && !shown) problems.push(`${place.place}: ${place.boss}'s trophy beaten with no label`);
    else if (want && words !== want) problems.push(`${place.place}: its plaque reads "${words}", not "${want}"`);
    if (!want && shown) problems.push(`${place.place}: a plaque shown with no boss beaten there ("${words}")`);
  }
  return { lines, problems };
}

/** The canary's plant: a beaten trophy's plaque hidden (the Cantor's). */
export function hidePlaque(places: TrophyPlaceShown[]): void {
  places.find((p) => p.boss === 'cantor')?.plate?.traverse((part) => { part.visible = false; });
}

/** Each beaten boss's plaque close up, from its front. */
export function plaquePictures(lab: Lab, places: TrophyPlaceShown[], moments: Pictured[]): void {
  for (const kind of ['wall', 'cabinet'] as const) {
    const place = places.find((p) => p.kind === kind && p.boss && p.plate?.visible);
    if (!place?.plate) continue;
    G.player.facing = Math.atan2(place.out.x, place.out.z);
    const at = place.plate.getWorldPosition(new Vec3());
    const notes = [`${place.place}: ${place.boss}'s plaque, "${place.label}"`];
    moments.push(lab.picture(`trophies-plaque-${kind}`, ['front'], notes, { at, distance: PLAQUE_CLOSE[kind] }));
  }
}

/** the grid of the trophy's box on the screen a point on it is looked for in, a side */
const LOOKED_ACROSS = 24;

/** The page point (css px) that projects `world` through the game's camera, and whether it's in the view. */
function onScreen(world: Vec3): { at: PagePoint; inView: boolean } {
  const p = world.clone().project(G.camera);
  const inView = p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
  return { at: { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }, inView };
}

/** Where a ray from the game's camera through `at` meets `trophy` (its faces as the game's own pick meets them), or
 *  null where it passes by. */
function meets(trophy: Node, at: PagePoint): Vec3 | null {
  const ray = new Raycaster();
  ray.setFromCamera(new Vec2((at.x / innerWidth) * 2 - 1, 1 - (at.y / innerHeight) * 2), G.camera);
  return ray.intersectObject(trophy, true)[0]?.point ?? null;
}

/** What of the page lies over `at`, by its id, else its tag and classes. */
function pageAt(at: PagePoint): string {
  const there = document.elementFromPoint(at.x, at.y);
  if (!there) return 'nothing';
  if (there.id) return `#${there.id}`;
  const named = typeof there.className === 'string' && there.className;
  const classes = named ? `.${there.className.split(' ').join('.')}` : '';
  const holder = there.parentElement?.id ? `#${there.parentElement.id}` : 'the page';
  return `${there.tagName.toLowerCase()}${classes} in ${holder}`;
}

/** The middle of `trophy`'s box on the screen, or null where it's out of the view. */
function middleOn(trophy: Node): PagePoint | null {
  const box = boundsOf(trophy, new Box3());
  const { at, inView } = onScreen(box.getCenter(new Vec3()));
  return inView ? at : null;
}

/** Whether nothing of the page's lies over `at` but the world (the game's canvas, or the move stick's pad, which
 *  takes a tap through to it): on a phone's screen the touch controls lie over a trophy from above, and a tap there
 *  is theirs, as a player's would be. */
function uncovered(at: PagePoint): boolean {
  const there = document.elementFromPoint(at.x, at.y);
  return there === G.renderer.domElement || there?.id === 'touch-pad';
}

/** A point on a trophy: where it is on the page, and in the world (where the lab's frames aim the mouse: a frame's
 *  input puts the mouse over its aim, `Lab.pointAt`, whatever the mouse's own last move was). */
interface OnTrophy { at: PagePoint; world: Vec3 }

/** A point of the page on trophy `trophy` as the game's camera draws it: of a grid over its box on the screen, the
 *  point nearest the box's middle that nothing of the page covers and whose ray meets the trophy (its middle may be
 *  the air between its parts, a face turned away is met by no ray); null where none is, or the trophy is out of the
 *  view. */
function pointOn(trophy: Node): OnTrophy | null {
  G.camera.updateMatrixWorld();
  trophy.updateWorldMatrix(true, true);
  const box = boundsOf(trophy, new Box3());
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let corner = 0; corner < 8; corner++) {
    const world = new Vec3(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y,
      corner & 4 ? box.max.z : box.min.z);
    const { at, inView } = onScreen(world);
    if (!inView) return null;
    left = Math.min(left, at.x);
    right = Math.max(right, at.x);
    top = Math.min(top, at.y);
    bottom = Math.max(bottom, at.y);
  }
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  let best: OnTrophy | null = null;
  let bestApart = Infinity;
  for (let i = 0; i <= LOOKED_ACROSS; i++) {
    for (let j = 0; j <= LOOKED_ACROSS; j++) {
      const at = { x: left + ((right - left) * i) / LOOKED_ACROSS, y: top + ((bottom - top) * j) / LOOKED_ACROSS };
      const apart = Math.hypot(at.x - middle.x, at.y - middle.y);
      const world = apart < bestApart && uncovered(at) ? meets(trophy, at) : null;
      if (world) {
        best = { at, world };
        bestApart = apart;
      }
    }
  }
  return best;
}

/** The tooltip's title (its card's name line alone: its foot names the trophy, which holds the boss's name too) and
 *  whether its box lies within the window; no title where it's hidden. */
function tooltipRead(): { title: string | null; within: boolean } {
  const tooltip = document.getElementById('tooltip');
  if (!tooltip || tooltip.classList.contains('hidden')) return { title: null, within: false };
  const box = tooltip.getBoundingClientRect();
  const within = box.left >= 0 && box.top >= 0 && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5;
  return { title: tooltip.querySelector('.tt-name')?.textContent ?? '', within };
}

/** What a card opened by `how` shows, against the id it should name (`id`: a boss, or the circlet) and the
 *  title it should read (`name`): a line, and what's wrong. */
function cardJudged(how: string, id: string, name: string,
  opened: { shown: string | null; pinned: boolean; said?: string }): {
  line: string; problems: string[];
} {
  const { title, within } = tooltipRead();
  const problems: string[] = [];
  if (opened.shown !== id) {
    const why = opened.said ? ` (${opened.said})` : '';
    const card = opened.shown ? `named ${opened.shown}` : 'never opened';
    problems.push(`${how} on ${id}'s card: its card ${card}${why}`);
  }
  if (title !== name) {
    problems.push(`${how} on ${id}'s card: the card doesn't name "${name}" (it reads "${title}")`);
  }
  if (title !== null && !within) problems.push(`${how} on ${id}'s card: the card lies past the window's edge`);
  if (how === 'tap' && !opened.pinned) problems.push(`tap on ${id}'s card: it wasn't pinned`);
  const shows = title === null ? 'none' : `"${title}", ${within ? 'within the window' : 'off it'}`;
  return { line: `${how} on ${id}'s card: card ${shows}${opened.pinned ? ', pinned' : ''}`, problems };
}

/** the card as shown now, by the id it should name (`id`: a boss, or the circlet): main's `trophyCardShown` names a
 *  boss's card alone and never the circlet's, so the circlet's is read off the tooltip it opened (its title naming
 *  the artifact). Curio support is untouched: curios are not trophies and are never passed here. */
function cardShownAs(id: string, name: string): { shown: string | null; pinned: boolean; said: string } {
  const shown = CARD.trophyCardShown();
  if (shown.boss) return { shown: shown.boss, pinned: shown.pinned, said: shown.said };
  const { title } = tooltipRead();
  return { shown: title === name ? id : null, pinned: shown.pinned, said: shown.said };
}

/** The cards' check: the trophy of `boss` hovered by the mouse (from above) and tapped by a finger, its card read each
 *  time and pictured as the player sees it. `stand` puts the hero where the trophy is in view from above. */
export async function cardsRead(lab: Lab, kind: TrophyPlaceShown['kind'], stand: () => Promise<void>,
  moments: Pictured[], canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  if (!CARD) return { lines: ['no trophy cards in this tree'], problems: [] };
  await stand();
  await lab.step(VIEW_SETTLES);
  // (the first of the kind's trophies shown that a player can point at from the stand on this screen: on a phone's,
  // the touch buttons lie over the cabinet's top shelf from above, and its low shelf is off the screen)
  const shown = builtRoom('records').trophyPlaces!().filter((p) => p.kind === kind && p.trophy?.visible && p.boss);
  const found = shown.map((p) => ({ place: p, on: pointOn(p.trophy!) })).find((f) => f.on);
  if (!found?.on || !found.place.boss) {
    const covers = shown.map((p) => {
      const middle = middleOn(p.trophy!);
      return `${p.boss} ${middle ? `under ${pageAt(middle)}` : 'out of the view'}`;
    });
    const problem = `no ${kind} trophy can be pointed at from its stand on this screen (${covers.join('; ')})`;
    return { lines: [], problems: [problem] };
  }
  const { place, on } = found;
  const boss = place.boss!;
  const lines: string[] = [];
  const def = ENEMIES[boss as keyof typeof ENEMIES];
  const was = def.name;
  const name = def.pair ?? def.name;
  // (the canary: the boss's name changed under the card, which must then be found not naming it)
  if (canary) def.name = 'Someone Else';
  const problems: string[] = [];
  try {
    const at = on.at;
    // (the mouse's hover)
    await lab.mouseTo({ x: at.x + 1, y: at.y + 1 });
    await lab.mouseTo(at);
    await lab.step(CARD_FRAMES, () => ({ aim: on.world }));
    const hover = cardJudged('hover', boss, name, cardShownAs(boss, name));
    hover.problems = hover.problems.map((p) => `${p} [hovered at ${Math.round(at.x)}, ${Math.round(at.y)}]`);
    lines.push(hover.line);
    problems.push(...hover.problems);
    moments.push(await lab.screen(`trophies-card-hover-${boss}`, [hover.line]));
    // (the mouse off it, onto the floor before the hero: the card put away)
    const floor = G.player.pos.clone();
    await lab.mouseTo({ x: 4, y: innerHeight - 4 });
    await lab.step(CARD_FRAMES, () => ({ aim: floor }));
    if (cardShownAs(boss, name).shown) problems.push(`hover off ${boss}'s trophy: its card stayed open`);
    // (a finger's tap: the first touch puts the game in touch mode, the tap on the trophy pins its card)
    await lab.tap({ x: innerWidth * FIRST_TOUCH.x, y: innerHeight * FIRST_TOUCH.y });
    await lab.step(CARD_FRAMES);
    const tapAt = pointOn(place.trophy!)?.at ?? at;
    await lab.tap(tapAt);
    await lab.step(CARD_FRAMES);
    const tap = cardJudged('tap', boss, name, cardShownAs(boss, name));
    lines.push(tap.line);
    problems.push(...tap.problems);
    moments.push(await lab.screen(`trophies-card-tap-${boss}`, [tap.line]));
    await lab.tap({ x: innerWidth * FIRST_TOUCH.x, y: innerHeight * FIRST_TOUCH.y });
    await lab.step(CARD_FRAMES);
    await lab.mouseTo({ x: 4, y: innerHeight - 4 });
    await lab.step(CARD_FRAMES);
  } finally {
    def.name = was;
  }
  return { lines, problems };
}

/** the hunt's pages where the tree has them (main before the hunt has none: the circlet's measure is skipped there) */
type QuestDataModule = {
  PARCHMENTS: readonly { id: string }[];
  HOLLIS_QUEST: { rewardItem: string };
};
const QUESTDATA = Object.values(
  import.meta.glob<QuestDataModule>('../../../src/data/quests/hollis.ts', { eager: true })
)[0];

/** the hunt's keeping as the profile keeps it */
interface HuntKept { started: boolean; collected: string[]; done: boolean }

/** the circlet on its cushion in the scene, shown while the hunt is done, else null */
function circletInScene(): Node | null {
  let found: Node | null = null;
  G.scene.traverse((o) => { if (!found && o.name === 'hollis-circlet') found = o; });
  return found && shownAll(found) ? found : null;
}

/** The circlet's card: hovered by the mouse (from above) and tapped by a finger with the hunt done, its card read
 *  each time and pictured as the player sees it. `stand` puts the hero where the cabinet is in view from above. */
export async function circletCardRead(lab: Lab, stand: () => Promise<void>,
  moments: Pictured[], canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  if (!CARD || !QUESTDATA) return { lines: ['no circlet card in this tree'], problems: [] };
  const kept = (G.profile as unknown as { questHollis?: HuntKept }).questHollis;
  const wasQuest = kept ? { started: kept.started, collected: [...kept.collected], done: kept.done } : undefined;
  const name = QUESTDATA.HOLLIS_QUEST.rewardItem;
  // (the canary: the circlet's name changed under the card, which must then be found not naming it)
  if (canary) QUESTDATA.HOLLIS_QUEST.rewardItem = 'Someone Else';
  (G.profile as unknown as { questHollis?: HuntKept }).questHollis =
    { started: true, collected: QUESTDATA.PARCHMENTS.map((p) => p.id), done: true };
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    await stand();
    await lab.step(VIEW_SETTLES);
    const trophy = circletInScene();
    if (!trophy) return { lines, problems: ['with the hunt done, no circlet is shown to point at'] };
    const on = pointOn(trophy);
    if (!on) return { lines, problems: ['the circlet is shown but no point on it can be pointed at'] };
    const at = on.at;
    // (the mouse's hover)
    await lab.mouseTo({ x: at.x + 1, y: at.y + 1 });
    await lab.mouseTo(at);
    await lab.step(CARD_FRAMES, () => ({ aim: on.world }));
    const hover = cardJudged('hover', 'circlet', name, cardShownAs('circlet', name));
    hover.problems = hover.problems.map((p) => `${p} [hovered at ${Math.round(at.x)}, ${Math.round(at.y)}]`);
    lines.push(hover.line);
    problems.push(...hover.problems);
    moments.push(await lab.screen('trophies-card-hover-circlet', [hover.line]));
    // (the mouse off it, onto the floor before the hero: the card put away)
    const floor = G.player.pos.clone();
    await lab.mouseTo({ x: 4, y: innerHeight - 4 });
    await lab.step(CARD_FRAMES, () => ({ aim: floor }));
    if (cardShownAs('circlet', name).shown) problems.push("hover off the circlet: its card stayed open");
    // (a finger's tap: the first touch puts the game in touch mode, the tap on the circlet pins its card)
    await lab.tap({ x: innerWidth * FIRST_TOUCH.x, y: innerHeight * FIRST_TOUCH.y });
    await lab.step(CARD_FRAMES);
    const tapAt = pointOn(trophy)?.at ?? at;
    await lab.tap(tapAt);
    await lab.step(CARD_FRAMES);
    const tap = cardJudged('tap', 'circlet', name, cardShownAs('circlet', name));
    lines.push(tap.line);
    problems.push(...tap.problems);
    moments.push(await lab.screen('trophies-card-tap-circlet', [tap.line]));
    await lab.tap({ x: innerWidth * FIRST_TOUCH.x, y: innerHeight * FIRST_TOUCH.y });
    await lab.step(CARD_FRAMES);
    await lab.mouseTo({ x: 4, y: innerHeight - 4 });
    await lab.step(CARD_FRAMES);
  } finally {
    QUESTDATA.HOLLIS_QUEST.rewardItem = name;
    (G.profile as unknown as { questHollis?: HuntKept }).questHollis = wasQuest;
  }
  return { lines, problems };
}

/** The words of a card, by line: its name, its part, where it comes, its description and its foot. */
function cardLines(html: string): { name: string; text: string; desc: string; foot: string; boss: string } {
  const card = new DOMParser().parseFromString(html, 'text/html').querySelector('.tt-card');
  const part = (selector: string): string => card?.querySelector(selector)?.textContent ?? '';
  return {
    name: part('.tt-name'), desc: part('.tt-desc'), foot: part('.tt-foot'), boss: card?.getAttribute('data-boss') ?? '',
    text: [part('.tt-type'), part('.tt-stat'), part('.tt-desc')].join(' '),
  };
}

/** What is wrong with `html` as boss `boss`'s trophy card: its title not its own (the pair's name for a pair), its
 *  foot not its trophy's name, its words not naming the boss (each of a pair) or naming another trophy's boss. */
function cardTextProblems(boss: string, html: string): string[] {
  const def = ENEMIES[boss as keyof typeof ENEMIES];
  const trophy = TROPHIES[boss as keyof typeof TROPHIES];
  const card = cardLines(html);
  const problems: string[] = [];
  const own = [def.name, ...(def.shares ? [ENEMIES[def.shares as keyof typeof ENEMIES].name] : [])];
  if (card.boss !== boss) problems.push(`${boss}'s card is marked for "${card.boss}"`);
  if (card.name !== (def.pair ?? def.name)) problems.push(`${boss}'s card is titled "${card.name}"`);
  if (!card.foot.includes(trophy?.name ?? '?'))
    problems.push(`${boss}'s card's foot doesn't name its trophy: "${card.foot}"`);
  // (a pair's card names each of the pair: Slab's note alone is of Slab alone)
  if (def.pair) {
    for (const name of own)
      if (!card.text.includes(name)) problems.push(`${boss}'s card's words never name ${name}: "${card.text}"`);
  }
  // (its description is its own foe's words: its note's, or the trophy's own card's, never another's)
  const note = FOE_NOTES[boss as keyof typeof FOE_NOTES];
  const says = (trophy?.card?.does ?? note?.does ?? '').replace(/\s+/g, ' ');
  if (!says.startsWith(card.desc.replace(/\s+/g, ' ').replace(/[.!?]+$/, '')) || !card.desc) {
    problems.push(`${boss}'s card's description isn't its own foe's words: "${card.desc}"`);
  }
  return problems;
}

/** Every trophy's tooltip text against its own foe (data only: the card each trophy opens, read as the page builds it),
 *  from `trophyCardOf`. Its canary reads the first trophy's card as the second's, which must be found. */
export function cardTextsRead(canary: boolean): { lines: string[]; problems: string[] } {
  if (!CARD) return { lines: ['no trophy cards in this tree'], problems: [] };
  const bosses = Object.keys(TROPHIES);
  const lines: string[] = [];
  const problems: string[] = [];
  for (const boss of bosses) {
    const wrong = cardTextProblems(boss, CARD.trophyCardOf(boss as never, 1).html);
    lines.push(`${boss}'s card text: ${wrong.length ? 'WRONG' : 'its own foe\'s'}`);
    problems.push(...wrong);
  }
  if (canary) {
    const found = cardTextProblems(bosses[1], CARD.trophyCardOf(bosses[0] as never, 1).html);
    if (!found.length) problems.push('canary: the first trophy\'s card read as the second\'s was not found wrong');
    else problems.push(...found.map((p) => `card text wrong: ${p}`));
  }
  return { lines, problems };
}
