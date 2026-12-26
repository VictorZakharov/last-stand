// `lab village --only leftClickWalks` (from the owner: "in village it used to be possible to navigate in top down view
// using left click. now it says cannot cast skills outside of training yard, lets suppress that message for LMB"):
// the hero stood on the square, outside the training yard, in the top view, and the mouse's left button clicked on
// the ground a few metres off, as a mouse clicks it (its pointer and mouse events through the DevTools protocol), with
// the bag shut and then open. Each click must walk him there (within `ARRIVED` m in `WALK_MOST` frames) and say
// nothing of the training yard (`Player.unarmedSaid` unchanged); with the bag open a skill's key must still say it
// (only the left button is quiet). Out of the yard the click casts nothing; in the yard's middle it casts the left
// button's skill (its `skillUsed`) and walks him nowhere. Said: how far each click left him from where it pointed,
// the notes said and the casts. Then the button held down on the ground and dragged 4 m or more to another spot
// over half a second, and held there: he must end at the spot it was dragged to, not where it went down (from the
// owner: "it should be possible to drag to another location while holding LMB... and the character should move
// there instead"), each frame's way-finding (`Player.routeStep`) under `STEER_MOST_MS`. `canary` holds the click's
// walk (`holdClickWalks` in game/village.ts, the game before the fix) and then the drag's following alone, and both
// must be found.
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Lab, PagePoint } from './lab';
import { G } from '../../../src/state';
import { viewMode } from '../../../src/core/renderer';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import type { SkillKey } from '../../../src/types';
import { inYard, VILLAGE_OBJECTS, yardToWorld } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { overPanels } from '../../../src/core/input';
import { stands, walkLength } from '../../../src/world/walkPath';
import * as villageGame from '../../../src/game/village';
import { on } from '../../../src/events';
import { Player } from '../../../src/entities/player';
import { timeCalls } from './timing';

/** where he stands on the square, outside the yard (practice's and the lens's spot) */
const SQUARE: [number, number] = [0, 4.5];
/** how far off the clicked ground is (m), and the ways round him tried for it (a way is kept if he can walk there
 *  straight and the click lands on the game's view, not on the bag's panel) */
const CLICK_OFF = 4;
const WAYS = 16;
/** how far a clicked spot keeps from the village's objects out of doors (m): a click on one walks him to it to use it,
 *  and the training yard made larger put the first open way's spot 0.6 m from the ghost by its gate */
const OFF_OBJECTS = 2;
/** a way to the clicked spot no longer than this share of the straight line counts as straight */
const STRAIGHT = 1.15;
/** frames he's left to settle, the most he's given to walk there, and how near counts as there (m) */
const SETTLE = 20;
const WALK_MOST = 300;
export const ARRIVED = 0.6;
/** frames a held button is dragged over, and the most a frame's way-finding may take as it follows (ms) */
const DRAG = 30;
const STEER_MOST_MS = 4;
/** frames a press in the yard is watched for a walk, and the views V goes through at most */
const WATCHED = 30;
const VIEWS_ROUND = 3;

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null }

/** One click's outcome: how far from where it pointed he ended, the notes of the yard it brought, and the left
 *  button's skill cast meanwhile, and where the click sent him. */
interface Clicked { left: number; said: number; cast: number; how: string; sent: Vec3 | null }

/** The canary's hold on the click's walk, where the tree has it (an A/B runs this module on main's game, which
 *  hasn't). */
function holdWalks(on: boolean, drag = false): void {
  const hold = (villageGame as { holdClickWalks?: (on: boolean, drag?: boolean) => void }).holdClickWalks;
  hold?.(on, drag);
}

/** The game's view made the top one as the player makes it, by V. */
export async function toTopView(lab: Lab): Promise<void> {
  for (let press = 0; press < VIEWS_ROUND && viewMode() !== 'top'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(1);
  }
  if (viewMode() !== 'top') throw new Error(`clickWalk: V never brought the top view (it shows ${viewMode()})`);
}

/** The hero stood at (x, z), still, settled. */
export async function standAt(lab: Lab, [x, z]: [number, number]): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), 0);
  await lab.step(SETTLE);
}

/** The bag opened or shut by I, as the player does it. */
async function bagOpen(lab: Lab, open: boolean): Promise<void> {
  if (G.player.inBag === open) return;
  await lab.step(1, () => ({ keys: ['i'] }));
  await lab.step(SETTLE);
  if (G.player.inBag !== open) throw new Error(`clickWalk: I never ${open ? 'opened' : 'shut'} the bag`);
}

/** Where `point` of the world is on the page (css px). */
function onPage(point: Vec3): PagePoint {
  const ndc = point.clone().project(G.camera);
  return { x: (ndc.x + 1) / 2 * innerWidth, y: (1 - ndc.y) / 2 * innerHeight };
}

/** Whether a click at `at` lands on the game's view (not on a panel over it: the page's, or one the engine draws on
 *  its canvas, as the bag's are, which the page's own lookup takes for the canvas). */
function onTheView(at: PagePoint): boolean {
  const inside = at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight;
  const canvas = inside && document.elementFromPoint(at.x, at.y) === G.renderer.domElement;
  return canvas && !overPanels.at(at.x, at.y);
}

/** Whether (x, z) is clear of every object of the village out of doors, by `OFF_OBJECTS`. */
export function clearOfObjects(x: number, z: number): boolean {
  const outdoors = VILLAGE_OBJECTS.filter((object) => !object.room);
  return outdoors.every((object) => Math.hypot(object.at[0] - x, object.at[1] - z) >= OFF_OBJECTS);
}

/** The spots `CLICK_OFF` m from him, in the yard or out of it as he stands, that he walks to straight and a click on
 *  the view reaches, in the order of their ways round him. */
function groundsToClick(): Vec3[] {
  const hero = G.player;
  const yard = inYard(hero.pos.x, hero.pos.z);
  const spots: Vec3[] = [];
  for (let way = 0; way < WAYS; way++) {
    const round = (way / WAYS) * Math.PI * 2;
    const x = hero.pos.x + Math.sin(round) * CLICK_OFF;
    const z = hero.pos.z + Math.cos(round) * CLICK_OFF;
    if (inYard(x, z) !== yard || !stands(x, z, hero.radius) || !clearOfObjects(x, z)) continue;
    if (walkLength(hero.pos.x, hero.pos.z, x, z, hero.radius) > CLICK_OFF * STRAIGHT) continue;
    const spot = new Vec3(x, groundHeight(x, z), z);
    if (onTheView(onPage(spot))) spots.push(spot);
  }
  if (!spots.length) throw new Error('clickWalk: no open ground round him that a click on the view reaches');
  return spots;
}

/** The first spot of `groundsToClick`. */
const groundToClick = (): Vec3 => groundsToClick()[0];

/** A drag's two spots: where the button goes down, and one at least `CLICK_OFF` m from it that it's dragged to. */
function dragSpots(): [Vec3, Vec3] {
  const spots = groundsToClick();
  const to = spots.find((spot) => spot.distanceTo(spots[0]) >= CLICK_OFF);
  if (!to) throw new Error('clickWalk: no two spots round him far enough apart to drag between');
  return [spots[0], to];
}

/** A held drag's outcome: how far he ended from where it was dragged to and from where it went down, how many times
 *  his walk was turned, and the most a frame's way-finding took (ms, the browser's clock). */
interface Dragged { fromEnd: number; fromStart: number; turns: number; mostMs: number }

/** The left button pressed on the ground at one spot, dragged to another over `DRAG` frames and held there while he
 *  walks, then let go: where he ended. */
export async function dragGround(lab: Lab, spots = dragSpots()): Promise<Dragged> {
  const [from, to] = spots;
  const aimAt = new Vec3();
  const routing = timeCalls(Player.prototype as unknown as Record<string, unknown>, 'routeStep');
  let walk = G.player.walkTo;
  let turns = 0;
  let mostMs = 0;
  const watch = (): void => {
    mostMs = Math.max(mostMs, routing.lap());
    if (G.player.walkTo === walk) return;
    walk = G.player.walkTo;
    if (walk) turns++;
  };
  const flat = (spot: Vec3): number => Math.hypot(G.player.pos.x - spot.x, G.player.pos.z - spot.z);
  try {
    await lab.mouseDown(onPage(from));
    await lab.step(DRAG, (frame) => ({ m0: true, aim: aimAt.lerpVectors(from, to, (frame + 1) / DRAG) }), watch);
    for (let frame = 0; frame < WALK_MOST && flat(to) > ARRIVED; frame++) {
      await lab.step(1, () => ({ m0: true, aim: to }), watch);
    }
    await lab.mouseUp(onPage(to));
    await lab.step(SETTLE, () => ({ aim: to }), watch);
  } finally {
    routing.stop();
  }
  return { fromEnd: flat(to), fromStart: flat(from), turns, mostMs };
}

/** The drag case: stood on the square, the bag shut, the button held and dragged; its line and problems. */
async function dragCase(lab: Lab, lines: string[], problems: string[]): Promise<boolean> {
  await standAt(lab, SQUARE);
  const { fromEnd, fromStart, turns, mostMs } = await dragGround(lab);
  lines.push(`left button held and dragged 4 m or more across the square: ${fromEnd.toFixed(2)} m from where it was `
    + `dragged to, ${fromStart.toFixed(2)} m from where it went down, his walk turned ${turns} times`);
  const followed = fromEnd <= ARRIVED;
  if (!followed) problems.push(`left button dragged: he walked to where it went down, not where it was dragged to`);
  if (mostMs > STEER_MOST_MS) {
    problems.push(`left button dragged: a frame's way-finding took ${mostMs.toFixed(1)} ms (at most ${STEER_MOST_MS})`);
  }
  return followed;
}

/** A place on the ground, as a line says it (m). */
const placeSaid = (at: Vec3): string => `${at.x.toFixed(1)},${at.z.toFixed(1)}`;

/** The ground at `spot` clicked by the mouse's left button, and he let walk: where he ended against it. */
export async function clickGround(lab: Lab, spot: Vec3): Promise<Clicked> {
  const said = G.player.unarmedSaid;
  const casts = castsOfLeftButton();
  const from = G.player.pos.clone();
  await lab.click(onPage(spot));
  let sent: Vec3 | null = null;
  const flat = (): number => Math.hypot(G.player.pos.x - spot.x, G.player.pos.z - spot.z);
  for (let frame = 0; frame < WALK_MOST && flat() > ARRIVED; frame++) {
    sent ??= G.player.walkTo?.clone() ?? null;
    await lab.step(1, () => ({ aim: spot }));
  }
  const how = `from ${placeSaid(from)} to ${placeSaid(spot)} in the ${viewMode()} view, `
    + `sent ${sent ? `to ${placeSaid(sent)}` : 'nowhere'}`;
  await lab.step(SETTLE, () => ({ aim: spot }));
  casts.stop();
  const ended = `${how}, ended at ${placeSaid(G.player.pos)}`;
  return { left: flat(), said: G.player.unarmedSaid - said, cast: casts.count(), how: ended, sent };
}

/** A count of the left button's skill cast from now (`skillUsed`), and its stop. */
interface CastCount { count: () => number; stop: () => void }

/** The left button's skill counted as the game says it's cast, from now until `stop`. */
function castsOfLeftButton(): CastCount {
  const impl = G.player.skillAt('mouse0')?.def.impl;
  if (!impl) throw new Error(`clickWalk: the ${G.player.cls.id} has no skill on the left button`);
  let cast = 0;
  const stop = on('skillUsed', (used) => {
    if (used === impl) cast++;
  });
  return { count: () => cast, stop };
}

/** A skill's key pressed with the bag open on the square: the notes of the yard it brought. */
async function keyPressed(lab: Lab, key: SkillKey): Promise<number> {
  const said = G.player.unarmedSaid;
  await lab.step(1, () => ({ keys: [key] }));
  await lab.step(SETTLE);
  return G.player.unarmedSaid - said;
}

/** The first skill on a key of the keyboard (the mouse's buttons left out), or none. */
function keyboardSkill(): SkillKey | null {
  return SKILL_KEYS.find((key) => !key.startsWith('mouse') && G.player.skillAt(key)) ?? null;
}

/** One case: stood on the square, the bag shut or open, the ground clicked; its line and problems. */
async function clickCase(lab: Lab, open: boolean, lines: string[], problems: string[]): Promise<boolean> {
  await standAt(lab, SQUARE);
  await bagOpen(lab, open);
  const name = open ? 'the bag open' : 'the bag shut';
  const { left, said, cast, how } = await clickGround(lab, groundToClick());
  lines.push(`left click on the square's ground, ${name}: ${left.toFixed(2)} m from the spot after, ${said} notes, `
    + `${cast} casts`);
  const walked = left <= ARRIVED;
  if (!walked) problems.push(`left click, ${name}: walked him nowhere (${left.toFixed(2)} m from the spot; ${how})`);
  if (said) problems.push(`left click, ${name}: said skills are cast in the training yard`);
  if (cast) problems.push(`left click, ${name}: cast the left button's skill out of the yard`);
  return walked;
}

/** In the yard's middle, the ground clicked: the left button's skill must be cast, and he walked nowhere. */
async function yardCase(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  await standAt(lab, yardToWorld(0, 0));
  const casts = castsOfLeftButton();
  await lab.click(onPage(groundToClick()));
  const walks = await lab.step(WATCHED, undefined, () => G.player.walkTo !== null);
  casts.stop();
  const walked = walks.some(Boolean);
  const skill = G.player.skillAt('mouse0')?.def.name;
  lines.push(`left click in the training yard: ${casts.count()} casts of ${skill}, `
    + `${walked ? 'walks him' : 'walks him nowhere'}`);
  if (casts.count() < 1) problems.push(`a left click in the training yard cast no ${skill}`);
  if (walked) problems.push('a left click in the training yard walked him (it is the basic attack there)');
}

/** A left click on the ground from above walks him there and says nothing; a skill's key still says it, and in the
 *  yard the click casts the left button's skill and walks him nowhere. With `canary`, the click's walk held, which
 *  must be found. */
export async function leftClickWalks(lab: Lab, canary: boolean): Promise<Checked> {
  const lines: string[] = [];
  const problems: string[] = [];
  holdWalks(canary);
  let walkedEvery = true;
  let caughtBoth = false;
  try {
    await toTopView(lab);
    walkedEvery = await clickCase(lab, false, lines, problems) && walkedEvery;
    walkedEvery = await clickCase(lab, true, lines, problems) && walkedEvery;
    await bagOpen(lab, false);
    // (the drag's canary is its own: the click walks, its walk doesn't follow the pointer)
    holdWalks(canary, true);
    const followed = await dragCase(lab, lines, problems);
    holdWalks(false);
    caughtBoth = !walkedEvery && !followed;
    await bagOpen(lab, true);
    const key = keyboardSkill();
    if (!key) throw new Error(`clickWalk: the ${G.player.cls.id} has no skill on a key of the keyboard`);
    const said = await keyPressed(lab, key);
    lines.push(`the bag open on the square, ${key} pressed: ${said} notes of the training yard`);
    if (said < 1) problems.push(`${key} with the bag open on the square no longer says where skills are cast`);
    await bagOpen(lab, false);
    await standAt(lab, yardToWorld(0, 0));
    await yardCase(lab, lines, problems);
  } finally {
    holdWalks(false);
    G.player.walkTo = null;
  }
  if (!canary) return { lines, problems, caught: null };
  return { lines, problems: [], caught: caughtBoth };
}
