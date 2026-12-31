// `lab decor`'s display spots used in the player's house (src/ui/screens/curioSpot; from Victor's review of #1076:
// "also where is (E) inspect" and "and dialog to place something new there"). Stood at a filled spot, its object is
// the one near and says the curio's name and Inspect; E opens its card (the curio's name and story). A stored curio
// chosen makes the main button Replace and says first what goes where, nothing moved till it's pressed; pressed, the
// curio stands there and the one before is in storage. A curio out on another spot chosen makes it Swap, and the two
// change places. Put away leaves the spot empty, its object saying Place a curio, and a curio placed there fills it.
// The box, its cards' area and its buttons keep their places through all of it (no layout shift). Then on every
// screen the UI is checked at (`decorMenuText.ts`' list, the last four by a finger): the box and everything in it
// inside the window, no curio's name cut, its cards a finger's height on touch and chosen by a tap; Esc puts it away.
// `--canary` names a filled spot as an empty one, and sizes the main button to its word.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import {
  DECOR, DECOR_IDS, DISPLAY_SPOTS, spotObjectId, spotStack, type DecorId, type SpotId,
} from '../../../src/data/decor';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { arrangementOf, keepArrangement } from '../../../src/loot/decor';
import { goUse, labelSays, objectNear, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { aloftAt, groundHeight, onStorey } from '../../../src/world/ground';
import type { VillageObject } from '../../../src/data/village';
import { LOFT } from '../../../src/data/houses/home';
import { homeToWorld, showHomeDecor } from '../../../src/world/homeDecor';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { cutIn, SCREENS } from './decorMenuText';
import { boxOf, elementUnder, revealOf } from './lab';
import { closedRead, flightCanaries, flightRead, framedRead } from './decorSpotFlight';
import { clickRead } from './decorSpotClick';
import { circletRead } from './decorCirclet';
import { standingSpots } from './standingSpots';

/** the spot the dialog is read at, and the other spot a curio is set out on for the swap */
const SPOT: SpotId = 'mantel-1';
const OTHER: SpotId = 'desk';
/** how far a box may move and still count as kept (px: rounding), and the least a card is tall on touch (css px) */
const SLACK = 1;
const FINGER = 44;
/** frames stepped after a screen is changed or a finger tapped */
const LAID_OUT = 3;
/** where in the room a spot is clicked from (x, z: the floor before the hearth and the loft's stair), and the most
 *  frames a walk to it may take (a loft spot's up the stair too) */
const MIDDLE: readonly [number, number] = [0, 1.2];
const WALK_MOST = 900;
/** frames the camera is given to fly on between the arrows' presses */
const STEP_FLIGHT = 40;

const box = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;
const open = (): boolean => !document.getElementById('curio-spot')!.classList.contains('hidden');
const textOf = (sel: string): string => box().querySelector(sel)?.textContent ?? '';
const cardOf = (id: DecorId): HTMLButtonElement =>
  box().querySelector<HTMLButtonElement>(`.cs-item[data-curio="${id}"]`)!;
const button = (sel: string): HTMLButtonElement => box().querySelector<HTMLButtonElement>(sel)!;
const arranged = (): string => JSON.stringify([...arrangementOf(G.profile)]);

/** Where the box and its parts that must keep their places stand, as one string to compare. */
function placesOf(): string {
  return ['', '.cs-top', '.cs-pieces', '.cs-said', '.cs-row', '.cs-store', '.cs-place', '.cs-close'].map((sel) => {
    const element = sel ? box().querySelector(sel)! : box();
    const at = boxOf(element);
    return [at.left, at.top, at.width, at.height].map((v) => Math.round(v / SLACK) * SLACK).join(',');
  }).join(' | ');
}

/** The slot given four curios, the first on the spot read and the second on the other spot, shown in the room. */
function arrangeForTheCheck(): DecorId[] {
  const ids = DECOR_IDS.slice(0, 4) as DecorId[];
  G.profile.decor = [...ids];
  const shown = new Map<SpotId, DecorId>([[SPOT, ids[0]], [OTHER, ids[1]]]);
  keepArrangement(G.profile, shown);
  showHomeDecor(shown);
  return ids;
}

/** A curio's card chosen by a click, then the main button pressed after reading what it says it will do: its word, the
 *  line said before, and whether anything moved before the press. */
async function chooseThenPlace(lab: Lab, id: DecorId): Promise<{ word: string; line: string; early: boolean }> {
  const before = arranged();
  await lab.clickOn(cardOf(id));
  await lab.step(2);
  const word = textOf('.cs-place');
  const line = textOf('.cs-said');
  const early = arranged() !== before;
  await lab.clickOn(button('.cs-place'));
  await lab.step(SETTLE);
  return { word, line, early };
}

/** Each place the box or a part of it moved to since `first`, said; empty where none moved. */
function shifted(first: string, now: string, when: string): string[] {
  return first === now ? [] : [`the spot's dialog moved ${when} (${first} -> ${now})`];
}

/** the places round a spot looked at for one a body stands on (its turns, and its rings from its reach's edge in), and
 *  how far off the spot's floor's height one may be (m) */
const ROUND = 24;
const RINGS = [0.85, 0.7, 0.55];
const LEVEL = 0.3;
/** how far off an object's floor's height the hero may stand and still be near it (game/village.ts `LEVEL`) */
const NEAR_LEVEL = 0.9;

/** Whether a body stands at (x, z) at `floor`'s height, as the body is held when he walks (clear of the obstacles
 *  and the wall's outlines by his radius alone). */
function standsAt(x: number, z: number, floor: number): boolean {
  return onStorey(aloftAt(floor), () => standsOn(x, z, floor));
}
/** `standsAt` on the floor the bodies stand on now. */
function standsOn(x: number, z: number, floor: number): boolean {
  const radius = G.player.radius;
  if (Math.abs(groundHeight(x, z) - floor) > LEVEL) return false;
  if (G.arena.obstacles.some((ob) => ob.h >= 0.3 && Math.hypot(x - ob.x, z - ob.z) < ob.r + radius)) return false;
  const at = { x, z };
  G.arena.wall.keepIn(at, radius);
  return Math.hypot(at.x - x, at.z - z) < 0.01;
}

/** The room's object nearest (x, z) within its reach at that floor's height, as E takes it from above. */
function nearestAt(x: number, z: number): VillageObject | null {
  let best: VillageObject | null = null;
  let bestOff = Infinity;
  for (const o of HOUSE_OBJECTS) {
    if (o.room !== 'home' || Math.abs(groundHeight(x, z) - (o.floor ?? groundHeight(o.at[0], o.at[1]))) > NEAR_LEVEL) {
      continue;
    }
    const off = Math.hypot(x - o.at[0], z - o.at[1]);
    if (off < o.reach && off < bestOff) {
      best = o;
      bestOff = off;
    }
  }
  return best;
}

/** A place within `o`'s reach where the hero's body stands, the one in front of it first, round from there; with
 *  `nearest`, only where `o` is the object nearest. Null where there's none. */
function placeWithin(o: VillageObject, facing: number, nearest = false): [number, number] | null {
  for (const ring of RINGS) {
    for (let k = 0; k < ROUND; k++) {
      // (from in front of it, then either side in turn)
      const side = k % 2 ? -1 : 1;
      const turn = facing + side * Math.ceil(k / 2) * (Math.PI * 2 / ROUND);
      const x = o.at[0] + Math.sin(turn) * o.reach * ring;
      const z = o.at[1] + Math.cos(turn) * o.reach * ring;
      if (!standsAt(x, z, o.floor ?? 0)) continue;
      if (nearest && onStorey(aloftAt(o.floor ?? 0), () => nearestAt(x, z)) !== o) continue;
      return [x, z];
    }
  }
  return null;
}

/** The spot an object at `spot` opens: the highest of its stack with a curio on it, else the highest. */
const opensAt = (spot: SpotId): SpotId =>
  spotStack(spot).find((other) => arrangementOf(G.profile).has(other)) ?? spotStack(spot)[0];

/** Where spot `spot` is across the screen as the camera stands now (css px), or null behind it. */
function acrossScreen(spot: SpotId): number | null {
  const point = new Vec3(...DISPLAY_SPOTS[spot].at);
  const ndc = homeToWorld(point).project(G.camera);
  return ndc.z < 1 ? ((ndc.x + 1) / 2) * innerWidth : null;
}

/** Whether a step from `a` to `b` goes between the loft and the room's
 * floor (the camera moves down or up, not across) */
const changesFloor = (a: SpotId, b: SpotId): boolean =>
  DISPLAY_SPOTS[a].at[1] > LOFT.top !== DISPLAY_SPOTS[b].at[1] > LOFT.top;

/** Every spot in the room stepped through by the Right arrow from the one open, round to it again: the spots it
 *  showed, in turn, and how many steps went left on the screen (each read the frame after its press, the camera
 *  still where it stood: the next spot right of the one it left, where both are before it). */
async function steppedThrough(lab: Lab): Promise<{ seen: SpotId[]; leftward: string[] }> {
  const seen: SpotId[] = [];
  const leftward: string[] = [];
  const standing = standingSpots().length;
  for (let k = 0; k < standing; k++) {
    const was = curioSpotShown()!;
    await lab.step(1, () => ({ keys: ['arrowright'] }));
    await lab.step(1);
    const now = curioSpotShown()!;
    const [a, b] = [acrossScreen(was), acrossScreen(now)];
    if (a !== null && b !== null && b < a - 1 && !changesFloor(was, now)) leftward.push(`${was} to ${now}`);
    seen.push(now);
    await lab.step(STEP_FLIGHT);
  }
  return { seen, leftward };
}

/** Spot `spot`'s object used by E from above, stood where it's the nearest object: whether its dialog opened for the
 *  spot it shows (a problem where it opened another), null where there's no such place. The first time a piece of
 *  furniture's dialog opens, its arrows are stepped through its spots: each must come once, back to the first. */
async function usedByE(lab: Lab, f: Findings, spot: SpotId, stepped: Set<string>): Promise<boolean | null> {
  const o = villageObject(spotObjectId(spot))!;
  const place = placeWithin(o, DISPLAY_SPOTS[spot].turn, true);
  if (!place) return null;
  await standAt(lab, place[0], place[1], Math.atan2(o.at[0] - place[0], o.at[1] - place[1]), 'top', o.floor ?? 0);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  const wanted = opensAt(spot);
  const came = curioSpotShown() === wanted;
  if (!came) {
    f.problems.push(`E at ${spot} from ${place[0].toFixed(2)}, ${place[1].toFixed(2)} opened `
      + `${curioSpotShown() ?? 'nothing'}, not ${wanted} (the object near: ${objectNear()?.id ?? 'none'})`);
  }
  // (the first dialog opened: its arrows round the whole room, from Victor's review of #1076, "left/right should cycle
  // through ALL places in the living room", clockwise, "press left, goes right")
  if (came && !stepped.size) {
    stepped.add('room');
    const { seen, leftward } = await steppedThrough(lab);
    const each = standingSpots().every(other => seen.filter(one => one === other).length === 1);
    f.lines.push(
      `the arrows round the room from ${wanted}: ${seen.join(', ')}; ${leftward.length} step(s) left on screen`
    );
    if (!each || seen[seen.length - 1] !== wanted) {
      f.problems.push(`the arrows didn't step through each spot in the room once (${seen.join(', ')})`);
    }
    if (leftward.length) f.problems.push(`the Right arrow went left on the screen: ${leftward.join('; ')}`);
  }
  if (open()) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(2);
  return came;
}

/** Spot `spot` clicked from the room's middle (`goUse`), as a player clicks it from above: whether he walked there and
 *  its dialog opened within `WALK_MOST` frames, at the spot of its stack it opens (`opensAt`, as E's is: the open
 *  shelf's, read against its first board, were said not walked to though he came and the dialog opened). */
async function walkedTo(lab: Lab, spot: SpotId): Promise<boolean> {
  const o = villageObject(spotObjectId(spot))!;
  await standAt(lab, MIDDLE[0], MIDDLE[1], Math.PI, 'top');
  goUse(o);
  const came = await lab.until(() => curioSpotShown() === opensAt(spot), WALK_MOST, '').then(() => true, () => false);
  // (Esc only where a dialog is up: with none it opens the pause menu, which holds the next walk)
  if (open()) await lab.step(1, () => ({ keys: ['escape'] }));
  G.player.walkTo = null;
  await lab.step(2);
  return came;
}

/** Every spot reached: by E at its object, stood where that's the nearest, or by the arrows of a piece of furniture
 *  E opened (a problem where a spot is reached neither way); and every spot clicked from the room's middle, said
 *  alone: the hero's walk finds its way over a grid that keeps a body a margin off every line (world/walkPath.ts), and
 *  over the loft's stair to the loft's spots (since #1076's review, each walked to: the lane between the stair and
 *  the west wall's furniture a body's width and the margin's). */
async function everySpotUsed(lab: Lab, f: Findings): Promise<void> {
  const stepped = new Set<string>();
  const byE: SpotId[] = [];
  const noPlace: SpotId[] = [];
  const spots = standingSpots();
  for (const spot of spots) {
    if (spotObjectId(spot) !== `curioSpot-${spot}`) continue;
    const came = await usedByE(lab, f, spot, stepped);
    if (came === null) noPlace.push(spot);
    else if (came) byE.push(...spotStack(spot));
  }
  const byArrows = spots.filter((spot) => !byE.includes(spot) && stepped.has('room'));
  const unreached = spots.filter((spot) => !byE.includes(spot) && !byArrows.includes(spot));
  f.lines.push(`every spot: ${byE.length} of ${spots.length} by E at its object, ${byArrows.length} by its `
    + `arrows round the room${noPlace.length ? ` (nowhere it's the nearest: ${noPlace.join(', ')})` : ''}`);
  if (unreached.length) f.problems.push(`spots reached neither by E nor by the arrows: ${unreached.join(', ')}`);
  const unwalked: SpotId[] = [];
  for (const spot of spots) {
    if (spotObjectId(spot) === `curioSpot-${spot}` && !await walkedTo(lab, spot)) unwalked.push(spot);
  }
  f.lines.push(
    `every spot's object clicked from the room's middle: ` +
    `${unwalked.length ? `not walked to: ${unwalked.join(', ')}` : 'each walked to'}`
  );
}

/** The spot's dialog read through a filled spot's inspect, a replace, a swap, a put away and a place. */
async function movesRead(lab: Lab, f: Findings, ids: DecorId[], canary: boolean): Promise<void> {
  const [first, second, third, fourth] = ids;
  const o = villageObject(spotObjectId(SPOT))!;
  const verb = Object.getOwnPropertyDescriptor(o, 'verb')!;
  if (canary) Object.defineProperty(o, 'verb', { get: () => 'Place a curio', configurable: true });
  // (stood within its reach looking at it through the eyes: the mantel's spots are a hand apart, so from above E takes
  // the nearest, and in the close views the one looked at)
  const [x, z] = placeWithin(o, DISPLAY_SPOTS[SPOT].turn) ?? [o.stand[0], o.stand[1]];
  await standAt(lab, x, z, Math.atan2(o.at[0] - x, o.at[1] - z), 'first');
  const said = labelSays(o).says;
  f.lines.push(`at ${SPOT} (the ${first} on it), looking at it from ${x.toFixed(2)}, ${z.toFixed(2)}: the object near `
    + `is ${objectNear()?.id ?? 'none'}, saying "${said}"`);
  if (objectNear() !== o) f.problems.push(`at ${SPOT} the object near is ${objectNear()?.id ?? 'none'}`);
  if (!said.includes('Inspect') || !said.includes(DECOR[first].name)) {
    f.problems.push(`a filled spot doesn't say Inspect and its curio's name: "${said}"`);
  }
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  const name = textOf('.cs-name');
  const line = textOf('.cs-line');
  f.lines.push(`E: the dialog ${open() ? 'open' : 'shut'}, its card "${name}": "${line}"`);
  if (!open()) {
    f.problems.push(`E at ${SPOT} opened no dialog`);
    return;
  }
  if (name !== DECOR[first].name || line !== DECOR[first].line) f.problems.push(`the card isn't the ${first}'s`);
  if (canary) button('.cs-place').style.minWidth = '0px';
  const placed = placesOf();
  f.moments.push(await lab.screen('decor-spot-inspect', [`E at ${SPOT}: the ${first}'s card`], '#curio-spot .cs-box'));
  // (a stored curio: Replace, the one there to storage)
  const replace = await chooseThenPlace(lab, third);
  const afterReplace = arrangementOf(G.profile);
  const firstStored = ![...afterReplace.values()].includes(first);
  f.lines.push(
    `the ${third} chosen: "${replace.word}", "${replace.line}"; pressed: ${SPOT} holds ` +
      `${afterReplace.get(SPOT) ?? 'nothing'}, the ${first} ${firstStored ? 'in storage' : 'still out'}`
  );
  if (replace.word !== 'Replace')
    f.problems.push(`a stored curio onto a filled spot says "${replace.word}", not Replace`);
  if (!replace.line.includes(DECOR[first].name) || !replace.line.includes(DECOR[third].name)) {
    f.problems.push(`the line before a replace doesn't name both curios: "${replace.line}"`);
  }
  if (replace.early) f.problems.push('a curio moved as its card was chosen, before the button was pressed');
  if (afterReplace.get(SPOT) !== third || !firstStored) f.problems.push(`Replace didn't put the ${third} on ${SPOT}`);
  f.moments.push(await lab.screen('decor-spot-replaced', [`the ${third} placed: the ${first} to storage`],
    '#curio-spot .cs-box'));
  // (a curio out on another spot: Swap, the two changing places)
  const swap = await chooseThenPlace(lab, second);
  const afterSwap = arrangementOf(G.profile);
  f.lines.push(`the ${second} (on ${OTHER}) chosen: "${swap.word}"; pressed: ${SPOT} holds `
    + `${afterSwap.get(SPOT) ?? 'nothing'}, ${OTHER} ${afterSwap.get(OTHER) ?? 'nothing'}`);
  if (swap.word !== 'Swap') f.problems.push(`a curio from another spot says "${swap.word}", not Swap`);
  if (afterSwap.get(SPOT) !== second || afterSwap.get(OTHER) !== third)
    f.problems.push("Swap didn't change the two over");
  // (Put away: the spot empty, its object saying Place a curio; then a curio placed there)
  await lab.clickOn(button('.cs-store'));
  await lab.step(SETTLE);
  const emptied = !arrangementOf(G.profile).has(SPOT);
  const emptySays = labelSays(o).says;
  f.lines.push(`Put away: ${SPOT} ${emptied ? 'empty' : 'still filled'}, the card "${textOf('.cs-name')}", the object `
    + `"${emptySays}"`);
  if (!emptied) f.problems.push(`Put away left ${SPOT} filled`);
  if (!emptySays.includes('Place a curio')) f.problems.push(`an empty spot doesn't say Place a curio: "${emptySays}"`);
  const empty = placesOf();
  f.moments.push(await lab.screen('decor-spot-empty', [`${SPOT} emptied`], '#curio-spot .cs-box'));
  const place = await chooseThenPlace(lab, fourth);
  f.lines.push(
    `the ${fourth} chosen: "${place.word}"; pressed: ${SPOT} holds ${arrangementOf(G.profile).get(SPOT) ?? 'nothing'}`
  );
  if (place.word !== 'Place here')
    f.problems.push(`a curio onto an empty spot says "${place.word}", not Place here`);
  if (arrangementOf(G.profile).get(SPOT) !== fourth)
    f.problems.push(`Place here didn't put the ${fourth} on ${SPOT}`);
  const shifts = [
    ...shifted(placed, empty, 'as the spot was emptied'),
    ...shifted(placed, placesOf(), 'by the end'),
  ];
  f.lines.push(`the box and its parts through it all: ${shifts.length ? 'moved' : 'kept their places'}`);
  f.problems.push(...shifts);
  if (canary) button('.cs-place').style.minWidth = '';
  Object.defineProperty(o, 'verb', verb);
}

/** Why the box or a part of it leaves the window, a name in a card is cut, or a card is short of a finger, if so. */
function fitProblems(touch: boolean): string[] {
  const out: string[] = [];
  for (const element of [
    box(),
    ...box().querySelectorAll<HTMLElement>('.cs-top, .cs-head, .cs-pieces, .cs-said, .btn, .link'),
  ]) {
    const at = boxOf(element);
    if (at.left < -SLACK || at.top < -SLACK || at.right > innerWidth + SLACK || at.bottom > innerHeight + SLACK) {
      out.push(`${element.className.split(' ')[0] || 'its box'} leaves the window`);
    }
  }
  for (const card of box().querySelectorAll<HTMLElement>('.cs-item')) {
    const at = boxOf(card);
    for (const part of card.querySelectorAll<HTMLElement>('.cs-iname, .cs-where')) {
      const why = cutIn(part, at);
      if (why) out.push(`"${part.textContent}" cut: ${why}`);
    }
    if (touch && at.height < FINGER - SLACK) out.push(`a card ${Math.round(at.height)} px tall, short of a finger`);
  }
  return out;
}

/** The dialog read on each screen, a card chosen by a tap on the touch ones; the screen and the mouse put back. */
async function screensRead(lab: Lab, f: Findings, ids: DecorId[]): Promise<void> {
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(LAID_OUT);
    const size = `${screen.width}x${screen.height}`;
    let tapped = '';
    if (touch) {
      // (the page in touch mode first, as a player who tapped Use has it, by a tap on the spot's name, which does
      // nothing: the first finger's press lays the panel out for touch, its band and cards taller, and a card read
      // before it moved from under the finger)
      const name = boxOf(box().querySelector<HTMLElement>('.cs-spot-name')!);
      await lab.tap({ x: name.left + name.width / 2, y: name.top + name.height / 2 });
      await lab.step(LAID_OUT);
      const card = cardOf(ids[2]);
      revealOf(card);
      await lab.step(LAID_OUT);
      await window.__labClock.realFrame();
      const at = boxOf(card);
      await lab.tap({ x: at.left + at.width / 2, y: at.top + at.height / 2 });
      await lab.step(LAID_OUT);
      tapped = cardOf(ids[2]).classList.contains('picked') ? ', a card chosen by a tap' : ', a tap chose nothing';
      // (what the finger met there named, so a miss says what took it)
      const met = elementUnder(at.left + at.width / 2, at.top + at.height / 2);
      const metSaid = met
        ? `${met.tagName.toLowerCase()}${met.id ? '#' + met.id : ''}.${[...met.classList].join('.')}`
        : 'nothing';
      if (!tapped.includes('chosen'))
        f.problems.push(`the spot's dialog at ${size}: a tap on a card chose nothing (met ${metSaid})`);
    }
    const problems = fitProblems(touch);
    f.lines.push(`the spot's dialog at ${size}${touch ? ' by touch' : ''}: ${problems.length} problems${tapped}`);
    for (const each of problems) f.problems.push(`the spot's dialog at ${size}: ${each}`);
    f.moments.push(await lab.screen(`decor-spot-${size}`, [`the spot's dialog at ${size}`], '#curio-spot .cs-box'));
    await framedRead(lab, f, SPOT, size);
    if (touch) {
      // (the card let go again, so the next screen starts as this one did)
      const card = cardOf(ids[2]);
      const at = boxOf(card);
      await lab.tap({ x: at.left + at.width / 2, y: at.top + at.height / 2 });
      await lab.step(LAID_OUT);
    }
  }
  await lab.showOn(was);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.step(LAID_OUT);
}

/** The display spots' objects and dialog read; Esc puts it away at the end. */
export async function spotRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const kept = { decor: G.profile.decor, decorShown: G.profile.decorShown };
  await goInto(lab, 'home');
  const ids = arrangeForTheCheck();
  await movesRead(lab, f, ids, canary);
  // (the camera on the spot and a stored curio shown there before it's placed: the first, put away by the replace)
  if (open()) await flightRead(lab, f, SPOT, ids[0], canary);
  // (another spot picked by a click on the room, as the arrows would step there)
  if (open()) await clickRead(lab, f, box(), canary);
  // (Hollis's Circlet, the hunt done: in the list in its own colour, placed, glowing)
  if (open()) await circletRead(lab, f, box(), canary);
  if (open()) await screensRead(lab, f, ids);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  f.lines.push(`Esc: the spot's dialog ${open() ? 'still up' : 'away'}`);
  if (open()) f.problems.push('Esc left the spot\'s dialog up');
  closedRead(f);
  await everySpotUsed(lab, f);
  G.profile.decor = kept.decor;
  G.profile.decorShown = kept.decorShown;
  showHomeDecor(arrangementOf(G.profile));
}

/** Whether each planted fault of the spot's dialog was caught. */
export function spotCanaries(f: Findings): Record<string, boolean> {
  return {
    'a filled spot named as empty': f.problems.some((p) => p.includes('doesn\'t say Inspect')),
    'the main button sized to its word': f.problems.some((p) => p.includes('spot\'s dialog moved')),
    'the hunt undone: no circlet': f.problems.some((p) => p.startsWith('circlet: the hunt done, its card')),
    'a click wide of the spot': f.problems.some((p) => p.startsWith('click a spot: clicking')),
    ...flightCanaries(f),
  };
}
