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
// there instead"), each frame's way-finding (`Player.routeStep`) under `STEER_MOST_MS`. No walk may take him more than
// `PAST_MOST` past its spot, and a pointer held `HELD_AHEAD` m before him, as the camera takes a still mouse on with
// him, must leave him his full speed. All of it by the Warrior, who stops slower than the others (`WEIGHTY` in
// entities/movement.ts), and by the Ranger, whoever the checks before this left in play (`heroInPlace.ts`). `canary`
// holds the click's walk (`holdClickWalks` in game/village.ts, the game before the fix), then the drag's following
// alone, then slows his walk over its last metre alone, then brakes for the pointer held ahead: each must be found, by
// each hero.
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { viewMode } from '../../../src/core/renderer';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import type { SkillKey } from '../../../src/types';
import { yardToWorld } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import * as villageGame from '../../../src/game/village';
import { on } from '../../../src/events';
import { Player } from '../../../src/entities/player';
import { heroInPlace } from './heroInPlace';
import { timeCalls } from './timing';
import { dragSpots, groundToClick, onPage, openWay } from './villageClickSpots';
import { brakesForAll, PastSpot, slowsLate } from './walkPast';

/** who walks: the heavy hero, and one on the feet all the others have */
const WALKERS = ['warrior', 'ranger'];

/** where he stands on the square, outside the yard (practice's and the lens's spot) */
export const SQUARE: [number, number] = [0, 4.5];
/** frames he's left to settle, the most he's given to walk there, and how near counts as there (m) */
const SETTLE = 20;
const WALK_MOST = 300;
const ARRIVED = 0.6;
/** how far past a spot he may go before he stands on it (m), and the frames he's watched for it once he's there */
const PAST_MOST = 0.15;
const REST = 60;
/** a pointer held this far ahead of him (m) for so many frames, the last of them, when he is up to his run, and the
 *  least share of his speed he must have then */
const HELD_AHEAD = 2;
const HELD_FRAMES = 60;
const AT_A_RUN = 10;
const FULL_SPEED = 0.95;
/** frames a held button is dragged over, and the most a frame's way-finding may take as it follows (ms) */
const DRAG = 30;
const STEER_MOST_MS = 4;
/** frames a press in the yard is watched for a walk, and the views V goes through at most */
const WATCHED = 30;
const VIEWS_ROUND = 3;

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null; moments?: Pictured[] }

/** One click's outcome: how far from where it pointed he ended, the most he went past it, the notes of the yard it
 *  brought, and the left button's skill cast meanwhile. */
interface Clicked { left: number; past: number; said: number; cast: number; how: string }

/** What a case goes by: whose walk it is, and where its lines and problems are said. */
interface Case { lab: Lab; who: string; lines: string[]; problems: string[] }

/** What a walk's stop came to: he got there, and he stopped on it. */
interface Stopped { walked: boolean; stopped: boolean }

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

/** A held drag's outcome: how far he ended from where it was dragged to and from where it went down, the most he went
 *  past the first, how many times his walk was turned, and the most a frame's way-finding took (ms, the browser's
 *  clock). */
interface Dragged { fromEnd: number; past: number; fromStart: number; turns: number; mostMs: number }

/** The left button pressed on the ground at one spot, dragged to another over `DRAG` frames and held there while he
 *  walks, then let go: where he ended. */
export async function dragGround(lab: Lab, spots = dragSpots()): Promise<Dragged> {
  const [from, to] = spots;
  const aimAt = new Vec3();
  const routing = timeCalls(Player.prototype as unknown as Record<string, unknown>, 'routeStep');
  let walk = G.player.walkTo;
  let turns = 0;
  let mostMs = 0;
  const gone = new PastSpot(to);
  const watch = (): void => {
    gone.read();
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
    const ended = { fromEnd: flat(to), fromStart: flat(from) };
    await lab.step(REST, () => ({ aim: to }), watch);
    return { ...ended, past: gone.most, turns, mostMs };
  } finally {
    routing.stop();
  }
}

/** The drag case: stood on the square, the bag shut, the button held and dragged; its line and problems. */
async function dragCase({ lab, who, lines, problems }: Case): Promise<Stopped> {
  await standAt(lab, SQUARE);
  const { fromEnd, past, fromStart, turns, mostMs } = await dragGround(lab);
  lines.push(`${who}: left button held and dragged 4 m or more across the square: ${fromEnd.toFixed(2)} m from where `
    + `it was dragged to, ${past.toFixed(2)} m past it at the most, ${fromStart.toFixed(2)} m from where it went down, `
    + `his walk turned ${turns} times`);
  const walked = fromEnd <= ARRIVED;
  const stopped = past <= PAST_MOST;
  if (!walked) {
    problems.push(`${who}: left button dragged: he ended ${fromEnd.toFixed(2)} m from where it was dragged to, `
      + `${fromStart.toFixed(2)} m from where it went down`);
  }
  if (!stopped) problems.push(`${who}: left button dragged: he went ${past.toFixed(2)} m past where it was dragged to`);
  if (mostMs > STEER_MOST_MS) {
    problems.push(`${who}: left button dragged: a frame's way-finding took ${mostMs.toFixed(1)} ms `
      + `(at most ${STEER_MOST_MS})`);
  }
  return { walked, stopped };
}

/** The button held with the pointer `HELD_AHEAD` m before him all along, as a still mouse's is while the camera goes
 *  with him: he must be up to his full speed. Its line and problems; whether he was. */
async function heldAheadCase({ lab, who, lines, problems }: Case): Promise<boolean> {
  await standAt(lab, SQUARE);
  const way = openWay();
  const pointer = (): Vec3 => G.player.pos.clone().addScaledVector(way, HELD_AHEAD);
  const speeds: number[] = [];
  const leads: number[] = [];
  await lab.mouseDown(onPage(pointer()));
  await lab.step(HELD_FRAMES, () => ({ m0: true, aim: pointer() }), () => {
    speeds.push(Math.hypot(G.player.vel.x, G.player.vel.z));
    leads.push(Math.hypot(input.ground.x - G.player.pos.x, input.ground.z - G.player.pos.z));
  });
  const through = speeds.map((speed, frame) => `${speed.toFixed(1)} at ${leads[frame].toFixed(1)} m`)
    .filter((_, frame) => frame % AT_A_RUN === AT_A_RUN - 1).join(', ');
  const last = pointer();
  await lab.mouseUp(onPage(last));
  const gone = new PastSpot(G.player.walkTo ?? last);
  await lab.step(REST, () => ({ aim: last }), () => gone.read());
  G.player.walkTo = null;
  const run = speeds.slice(-AT_A_RUN).reduce((sum, speed) => sum + speed, 0) / AT_A_RUN;
  const full = G.player.stats.moveSpeed;
  lines.push(`${who}: left button held with the pointer ${HELD_AHEAD} m ahead of him: ${run.toFixed(1)} m/s of his `
    + `${full.toFixed(1)}, and ${gone.most.toFixed(2)} m past it once let go at that`);
  const ran = run >= full * FULL_SPEED;
  if (!ran) {
    problems.push(`${who}: left button held just ahead of him: slowed to ${run.toFixed(1)} m/s (${through})`);
  }
  return ran;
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
  const flat = (): number => Math.hypot(G.player.pos.x - spot.x, G.player.pos.z - spot.z);
  const gone = new PastSpot(spot);
  const walk = (frames: number): Promise<unknown> => lab.step(frames, () => ({ aim: spot }), () => gone.read());
  for (let frame = 0; frame < WALK_MOST && flat() > ARRIVED; frame++) await walk(1);
  await walk(SETTLE);
  const left = flat();
  const ended = `${how}, ended at ${placeSaid(G.player.pos)}`;
  await walk(REST);
  casts.stop();
  return { left, past: gone.most, said: G.player.unarmedSaid - said, cast: casts.count(), how: ended };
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
async function clickCase({ lab, who, lines, problems }: Case, open: boolean): Promise<Stopped> {
  await standAt(lab, SQUARE);
  await bagOpen(lab, open);
  const name = `${who}: left click, the bag ${open ? 'open' : 'shut'}`;
  const { left, past, said, cast, how } = await clickGround(lab, groundToClick());
  lines.push(`${name}: ${left.toFixed(2)} m from the spot after, ${past.toFixed(2)} m past it at the most, `
    + `${said} notes, ${cast} casts`);
  const walked = left <= ARRIVED;
  const stopped = past <= PAST_MOST;
  if (!walked) problems.push(`${name}: he isn't where he was sent (${left.toFixed(2)} m from the spot; ${how})`);
  if (!stopped) problems.push(`${name}: he went ${past.toFixed(2)} m past the spot (at most ${PAST_MOST}; ${how})`);
  if (said) problems.push(`${name}: said skills are cast in the training yard`);
  if (cast) problems.push(`${name}: cast the left button's skill out of the yard`);
  return { walked, stopped };
}

/** In the yard's middle, the ground clicked: the left button's skill must be cast, and he walked nowhere. */
async function yardCase({ lab, who, lines, problems }: Case): Promise<void> {
  await standAt(lab, yardToWorld(0, 0));
  const casts = castsOfLeftButton();
  await lab.click(onPage(groundToClick()));
  const walks = await lab.step(WATCHED, undefined, () => G.player.walkTo !== null);
  casts.stop();
  const walked = walks.some(Boolean);
  const skill = G.player.skillAt('mouse0')?.def.name;
  lines.push(`${who}: left click in the training yard: ${casts.count()} casts of ${skill}, `
    + `${walked ? 'walks him' : 'walks him nowhere'}`);
  if (casts.count() < 1) problems.push(`${who}: a left click in the training yard cast no ${skill}`);
  if (walked) problems.push(`${who}: a left click in the training yard walked him (it is the basic attack there)`);
}

/** The bag open on the square, a skill's key must still say where skills are cast. */
async function keyCase({ lab, who, lines, problems }: Case): Promise<void> {
  await standAt(lab, SQUARE);
  await bagOpen(lab, true);
  const key = keyboardSkill();
  if (!key) throw new Error(`clickWalk: the ${who} has no skill on a key of the keyboard`);
  const said = await keyPressed(lab, key);
  lines.push(`${who}: the bag open on the square, ${key} pressed: ${said} notes of the training yard`);
  if (said < 1) problems.push(`${who}: ${key} with the bag open on the square no longer says where skills are cast`);
  await bagOpen(lab, false);
}

/** Every case by the hero in play. */
async function walksRight(walk: Case): Promise<void> {
  await clickCase(walk, false);
  await clickCase(walk, true);
  await bagOpen(walk.lab, false);
  await dragCase(walk);
  await heldAheadCase(walk);
  await keyCase(walk);
  await yardCase(walk);
}

/** The faults planted one at a time on the hero in play: those that went unseen, by name. */
async function faultsUnseen(walk: Case): Promise<string[]> {
  const unseen: string[] = [];
  const planted = async (name: string, plant: () => () => void, seen: () => Promise<boolean>): Promise<void> => {
    const undo = plant();
    try {
      if (!await seen()) unseen.push(`${walk.who}: ${name}`);
    } finally {
      undo();
    }
  };
  const held = (drag: boolean) => (): (() => void) => {
    holdWalks(true, drag);
    return () => holdWalks(false);
  };
  await planted('a click that walks him nowhere', held(false), async () => {
    const shut = await clickCase(walk, false);
    const open = await clickCase(walk, true);
    await bagOpen(walk.lab, false);
    return !shut.walked && !open.walked;
  });
  await planted('a drag his walk doesn\'t follow', held(true), async () => !(await dragCase(walk)).walked);
  await planted('a walk slowed over its last metre alone', slowsLate, async () => {
    const clicked = await clickCase(walk, false);
    const dragged = await dragCase(walk);
    return !clicked.stopped && !dragged.stopped;
  });
  await planted('a pointer held ahead braked for', brakesForAll, async () => !await heldAheadCase(walk));
  return unseen;
}

/** A left click on the ground from above walks him there, stops him on it and says nothing; a skill's key still says
 *  it, and in the yard the click casts the left button's skill and walks him nowhere: by each of `WALKERS`. With
 *  `canary`, each fault planted, which must be found; with `film`, the Warrior's walk filmed after. */
export async function leftClickWalks(lab: Lab, canary: boolean, film = false): Promise<Checked> {
  const lines: string[] = [];
  const problems: string[] = [];
  const unseen: string[] = [];
  await toTopView(lab);
  for (const who of WALKERS) {
    const putBack = heroInPlace(who);
    try {
      const walk = { lab, who, lines, problems };
      if (canary) unseen.push(...await faultsUnseen(walk));
      else await walksRight(walk);
    } finally {
      holdWalks(false);
      G.player.walkTo = null;
      await bagOpen(lab, false);
      putBack();
    }
  }
  if (film) {
    const { filmClickedWalk } = await import('./villageClickFilm');
    return { lines, problems, caught: null, moments: await filmClickedWalk(lab) };
  }
  if (!canary) return { lines, problems, caught: null };
  return { lines: [...lines, ...unseen.map((name) => `unseen: ${name}`)], problems: [], caught: !unseen.length };
}
