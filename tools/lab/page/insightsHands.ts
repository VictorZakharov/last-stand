// `lab insights --hands`: where each hand sits across the open book as it's read, the hero's and Brother Hollis's, both
// held by one rule (entities/models/bookHold.ts). From Kenneth (#964, k7): "the hands should sit centred on the page
// covers, one on each side of the spine, evenly placed. Right now they are shifted to one side". Each hand's palm is
// read off its drawn joints (the middle of its wrist and its knuckles' roots) in the open book's own frame: how far
// across its own half it is from the spine (0 the spine, 1 the outer edge, a half's middle 0.5). Read over a stretch of
// the read, its page turns left out, and pictured from the front, through the eyes and on Hollis. Its canary puts the
// hands back where they were (`holdPlant.offCentre`), read at the same moment.
import { Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { HandJoints } from '../../../src/entities/models/hands';
import { G } from '../../../src/state';
import { goTo } from '../../../src/game/village';
import { leaveStudy, studying } from '../../../src/game/study';
import { readerOf, standWorld } from '../../../src/game/studyBooks';
import { openScale } from '../../../src/world/openBook';
import { study } from '../../../src/world/studyBooks';
import { OPEN_SIZE, holdPlant } from '../../../src/entities/models/bookHold';
import { intoView } from './insightsEyes';
import { turnedTo, worldYaw } from './insightsFilm';
import { readAtBook } from './insightsWalk';
import { builtRoom } from './roomFrame';

/** how far across its half a palm's middle may be from the half's own middle (a share of the half), and how far the
 *  two hands' shares may differ (evenly placed) */
const CENTRED = { off: 0.15, apart: 0.12 };
/** the frames the hold is read over (every `EVERY`th), once he's settled into reading, and the frames he settles */
const READ = { frames: 90, every: 6, settle: 40 };
/** the most frames a walk to the book or its take may take (Hollis's way to reading standing, twice that: some 2,400,
 *  and more where a hero stands in it, who he waits for) */
const WAIT = 3000;
/** the frames the arms are given to ease onto the hands' other places (the arm's solve glides to a new aim: at 2
 *  frames the old places still read as the new) */
const EASE = 45;
/** how far off the book the close pictures stand (m) */
const CLOSE = 1.6;
/** the name the room gives the open book Hollis holds standing (world/houses/library.ts) */
const HOLLIS_BOOK = 'library open held book';
/** what the canary's reading must say */
const CANARY_PROBLEM = 'off its half\'s middle';

/** A hand's place across the open book: its share of its half from the spine, and the side it's on. */
interface Across { share: number; side: 'left' | 'right' }

const at = (node: Node): Vec3 => node.getWorldPosition(new Vec3());
/** the hero's study's beat and his reader's, for a picture's note */
const beat = (): string => {
  const doing = readerOf(G.player)?.rounds.doing ?? 'no reader';
  return `${studying()?.phase ?? 'no study'}, ${doing}`;
};

/** `hand`'s palm's middle (world): the mean of its wrist and its fingers' roots, as drawn. */
function palmMiddle(hand: HandJoints): Vec3 {
  hand.vis.updateWorldMatrix(true, true);
  const middle = at(hand.vis);
  for (const digit of hand.f) middle.add(at(digit.j[0]));
  return middle.multiplyScalar(1 / (hand.f.length + 1));
}

/** `hand`'s palm's middle along `open`'s lines (its own frame: the spine at 0, his left the -x half). */
function alongLines(hand: HandJoints, open: Node): number {
  open.updateMatrixWorld(true);
  return open.worldToLocal(palmMiddle(hand)).x;
}

/** Where `hand` is across `open` (its x the book's lines, its spine at x 0, a half `OPEN_SIZE.x / 2` wide by the
 *  book's own scale: it's as large as the shut one he took). */
function acrossOf(hand: HandJoints, open: Node): Across {
  const x = alongLines(hand, open);
  return { share: Math.abs(x) / (OPEN_SIZE.x * openScale(open).x / 2), side: x < 0 ? 'left' : 'right' };
}

/** The mean of each hand's place over several reads. */
function meanOf(reads: Across[][]): Across[] {
  return reads[0].map((first, i) => {
    const share = reads.reduce((sum, read) => sum + read[i].share, 0) / reads.length;
    return { share, side: first.side };
  });
}

/** `who`'s hands judged centred on their halves, one each side of the spine and evenly; the line said. */
function judged(who: string, hands: Across[], problems: string[]): string {
  const [left, right] = hands;
  if (left.side === right.side) problems.push(`${who}'s hands both on the book's ${left.side} half`);
  for (const [name, hand] of [['left', left], ['right', right]] as const) {
    if (Math.abs(hand.share - 0.5) > CENTRED.off) {
      problems.push(`${who}'s ${name} hand ${CANARY_PROBLEM}: ${hand.share.toFixed(2)} of its half from the spine`);
    }
  }
  const apart = Math.abs(left.share - right.share);
  if (apart > CENTRED.apart) problems.push(`${who}'s hands placed unevenly: ${apart.toFixed(2)} of a half apart`);
  return `${who}: left hand ${left.share.toFixed(2)} of its half from the spine (${left.side}), right `
    + `${right.share.toFixed(2)} (${right.side}); 0.5 is the half's middle, ${apart.toFixed(2)} apart`;
}

/** Each of `hands` (left, right) across `open`, read every few frames over
 * the read, page turns (`turning`) left out. */
async function readOver(lab: Lab, hands: () => HandJoints[], open: Node,
  turning: () => boolean): Promise<Across[]> {
  const reads: Across[][] = [];
  for (let frame = 0; frame < READ.frames; frame += READ.every) {
    if (!turning()) reads.push(hands().map((hand) => acrossOf(hand, open)));
    await lab.step(READ.every);
  }
  if (!reads.length) throw new Error('lab: insights: every read of the hold fell in a page turn');
  return meanOf(reads);
}

/** Its canary: the hands put back where they were and read once at the same moment (after a frame to pose them). */
async function canaryCaught(lab: Lab, who: string, hands: () => HandJoints[], open: Node, lines: string[],
  problems: string[]): Promise<void> {
  holdPlant.offCentre = true;
  try {
    await lab.step(EASE);
    const planted: string[] = [];
    judged(who, hands().map((hand) => acrossOf(hand, open)), planted);
    const caught = planted.some((problem) => problem.includes(CANARY_PROBLEM));
    lines.push(`  canary (${who}'s hands where they were): ${caught ? 'caught' : 'MISSED'}`);
    if (!caught) problems.push(`canary missed: ${who}'s hands put back off the middle were found centred`);
  } finally {
    holdPlant.offCentre = false;
  }
  await lab.step(EASE);
}

/** The hero's hands while he reads a shelf's book (`begin` begins the study), pictured from the front and through
 *  his eyes. */
async function heroHands(lab: Lab, begin: () => boolean, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  if (!begin()) {
    problems.push('no study began with a shelf\'s book');
    return [];
  }
  const target = standWorld(studying()!.src);
  goTo(target.x, target.z);
  await lab.until(() => {
    readAtBook();
    return studying()?.phase === 'read';
  }, WAIT, 'never came to read');
  await lab.step(READ.settle);
  const k = G.player.slot % 4, open = study.open[k], model = G.player.model;
  const hands = (): HandJoints[] => [model.hands!.L, model.hands!.R];
  const turning = (): boolean => (readerOf(G.player)?.act.reachR ?? 1) < 0.99 || !open.visible;
  const mean = await readOver(lab, hands, open, turning);
  lines.push(judged(`the hero (${G.player.cls.id})`, mean, problems));
  if (canary) await canaryCaught(lab, 'the hero', hands, open, lines, problems);
  const moments: Pictured[] = [];
  // (with the canary, each picture taken with the hands where they were first, then where they are)
  const takes = canary ? [true, false] : [false];
  const said = (before: boolean): string => (before ? 'before' : 'now');
  for (const before of takes) {
    holdPlant.offCentre = before;
    await lab.step(EASE);
    moments.push(lab.picture(`insights-hands-front-${said(before)}`, ['front'],
      [`the hero from the front (${said(before)}): ${beat()}`], { at: at(open), distance: CLOSE }));
  }
  await intoView(lab, 'first');
  for (const before of takes) {
    holdPlant.offCentre = before;
    await lab.step(EASE);
    moments.push(await lab.screen(`insights-hands-eyes-${said(before)}`,
      [`through his eyes (${said(before)}): ${beat()}`]));
  }
  holdPlant.offCentre = false;
  await intoView(lab, 'third');
  leaveStudy();
  return moments;
}

/** Hollis's beats where he reads */
const AT_TABLE = 'reading at his table', STANDING = 'reading a book standing';

/** Hollis's rounds taken on till he's at one of `wanted`; what he did meanwhile is said where he never comes to it. */
async function untilDoing(lab: Lab, rounds: { doing: string }, ...wanted: string[]): Promise<void> {
  const beats: string[] = [];
  const there = (): boolean => {
    if (beats.at(-1) !== rounds.doing) beats.push(rounds.doing);
    return wanted.includes(rounds.doing);
  };
  try {
    await lab.until(there, WAIT * 2, `Hollis was never ${wanted.join(' or ')}`);
  } catch (error) {
    throw new Error(`${(error as Error).message}: ${beats.slice(-12).join(' > ')}`);
  }
}

/** Hollis's hands while he reads a book standing (his browse begun from his table), pictured from his front. */
async function hollisHands(lab: Lab, lines: string[], problems: string[], canary: boolean): Promise<Pictured[]> {
  const room = builtRoom('library'), rounds = room.rounds?.(), scholar = room.folk?.();
  const open = room.group.getObjectByName(HOLLIS_BOOK) as Node | undefined;
  if (!rounds || !scholar || !open) {
    problems.push('no Hollis, rounds or open book of his to read');
    return [];
  }
  rounds.hold = false;
  // (his day may have him up with a book already, and a second after it: he's taken as he reads whichever comes first)
  await untilDoing(lab, rounds, AT_TABLE, STANDING);
  if (rounds.doing === AT_TABLE) rounds.begin('browse');
  await untilDoing(lab, rounds, STANDING);
  await lab.step(READ.settle);
  // (his hands found by side: his list's order isn't the hero's)
  const sorted = (): HandJoints[] => [...scholar.hands].sort((a, b) => alongLines(a, open) - alongLines(b, open));
  const reading = (): boolean => rounds.doing !== 'reading a book standing';
  const mean = await readOver(lab, sorted, open, reading);
  lines.push(judged('Hollis', mean, problems));
  if (canary) await canaryCaught(lab, 'Hollis', sorted, open, lines, problems);
  const facing = worldYaw(rounds.at.yaw), moments: Pictured[] = [];
  for (const before of canary ? [true, false] : [false]) {
    holdPlant.offCentre = before;
    await lab.step(EASE);
    const when = before ? 'before' : 'now';
    const note = [`Hollis from his front (${when}): ${rounds.doing}`];
    moments.push(turnedTo(facing, () => lab.picture(`insights-hands-hollis-${when}`, ['front'], note,
      { at: at(open), distance: CLOSE })));
  }
  holdPlant.offCentre = false;
  return moments;
}

/** `--hands`: the hero's hands on the open book and Hollis's, each judged centred on its half, pictured. */
export async function handsOnBook(lab: Lab, begin: () => boolean, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  const moments = await heroHands(lab, begin, lines, problems, canary);
  moments.push(...(await hollisHands(lab, lines, problems, canary)));
  return moments;
}
