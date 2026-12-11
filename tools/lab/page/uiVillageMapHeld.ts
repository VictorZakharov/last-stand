// tools/lab ui `villageMapHeld`: the village's map unfolded in the hero's own hands, through his eyes
// (src/entities/heldMap.ts), read off his rig and the real sheet every other frame from M to open. From the owner, of
// thumbs bowed off the paper and fingers through it: "does this look like normal hands to you? lol ... or more like
// a horror movie ?", and of open hands sliding over a sheet that opened itself: "why are we making up new hands?".
// What it holds, each a thing that was seen wrong on the way:
//  - no finger before the paper: each finger's two outer joints and its tip, seen from his eyes, lie behind whatever
//    leaf they're seen against (a leaf turned back lies deeper than a hand laid in the sheet's plane, and a hand
//    not turned with its leaf stands through the leaf beside it);
//  - no arm at full stretch while its hand is on the sheet: a hand the arm can't take to its hold falls short of
//    it, toward the shoulder, and stands before the paper;
//  - each thumb's tip on the paper's face from the moment his hands have it to the end: seen against a leaf, before
//    it, and no further before it than a thumb is thick (a sheet nothing holds opens itself);
//  - the heel of each hand beside the sheet, or well behind it: his wrist and the root of his thumb, seen from his
//    eyes, aren't seen against a leaf from nearer behind it than a wrist is deep (the sheet lies a finger's
//    thickness before his palm: held a third of a leaf in, the ball of each thumb and the wrist under it stood
//    through the map, a review's "two-pronged claw on a pink stump"; held by its edge, the thumb's root a
//    centimetre outside it, they're beside the sheet and the thumb comes round its edge);
//  - each thumbnail towards his eye once the sheet is open: the nail's way off the line from it to the eye. Rolled
//    part way onto its side (to keep the web between thumb and index from folding), its nail faced across the
//    paper, and a thumb with no nail to be seen read as a sausage (from play: "hands need nails pointing in the
//    proper direction, this is the biggest fail now").
// On a screen whose sheet is too narrow for two hands (a phone held upright) the map opens before his eyes instead,
// and what it holds there is that no hand came to it.
// Run it for each hero (`--class`): their hands and arms differ. Its canaries: his hands left unturned while the
// concertina is closed between them, their fingers through its leaves; and his hold put a third of a leaf in from the
// sheet's ends, his thumbs through it; and each thumb rolled onto its pad no further than 0.7 rad, its nail
// sideways (the hold of 374e02c7f).
import { mapFitsHands, setVillageMap } from '../../../src/ui/villageMap';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { viewMode } from '../../../src/core/renderer';
import { holdHour } from '../../../src/game/clock';
import { picturedAt, SWING_FRAMES } from './uiMapSwap';
import { G } from '../../../src/state';
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import type { Digit, Hand } from '../../../src/entities/models/hands';
import type { Lab, Pictured, ViewName } from './lab';
import { armSkinLines, armSkinProblems, armSkinReads } from './uiArmSkin';
import {
  blackOf, darkLine, darkPictured, darkProblems, readsOf, skinDark, stepsLine, stepsOf, stepsProblems,
  type SkinPlant,
} from './uiSkinDark';
import type { DarkFrames } from './uiSkinDark';
import type { SkinDark } from './uiSkinDark';
import type { TouchFound } from './uiTouch';
import {
  handTurns, THUMB_TWIST_CANARY, turnsLine, turnsProblems, WRIST_RANGE_CANARY,
} from './uiVillageMapTurns';
import type { HandTurns, Side } from './uiVillageMapTurns';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_HELD_CANARY = {
  name: 'before the paper',
  what: 'his hands not turned with the leaves they hold',
};
/** the second canary's problem, and what it plants: the hold nearly half a leaf in from the sheet's ends (a third,
 *  the hold as it was, read through the map; the hold went in to its end's very edge from the owner's "can you
 *  slide the map further into hands", and the warrior's third read through nothing) */
export const VILLAGE_MAP_THROUGH_CANARY = {
  name: 'through the map',
  what: 'his hold nearly half a leaf in from the sheet\'s ends',
};
const HELD_IN = { in: [0.45, 0.45], splay: [0.3, 0.3] };
/** the wrist canary's palm roll (rad, towards the sheet's middle): turned away from it, as square to his eyes
 *  (0) kept the warrior's wrist in its range once his hold went in to the sheet's edge */
const SQUARE_ROLL = -0.4;
/** the third canary's problem, and what it plants */
export const VILLAGE_MAP_NAIL_CANARY = {
  name: 'its nail away from his eye',
  what: 'each thumb rolled onto its pad 0.7 rad at the most',
};
const NAIL_SIDEWAYS = 0.7;
/** a thumbnail lies on its last bone's +z (`handShape.ts` `nail`); the most it may face off his eye (deg), and the
 *  frame from which the sheet is open in his hands */
const NAIL = new Vec3(0, 0, 1);
const NAIL_OFF_MOST = 50;
/** each of `frames` counted on past his arms' swing down out of sight (`SWING_FRAMES`, `villageMapSwap`'s), as
 *  the map's frames into the unfolding are */
const pastSwing = (frames: number[]): number[] => frames.map((frame) => SWING_FRAMES + frame);
const [OPEN_FROM] = pastSwing([64]);
/** frames for the map to unfold in his hands or fold away (`LOWER_TIME` and `HELD_TIME` in `ui/villageMap.ts`, and
 *  some), between two reads, and the frame from which his hands are on the sheet (before it they swing what he holds
 *  down out of sight and go down for the sheet) */
const [HELD_FRAMES] = pastSwing([80]);
const READ_EVERY = 2;
/** the frames its hands' skin is read off the frame (three draws a hand each): the unfolding's middle, where
 *  the thumbs spread most off the palms, and the sheet open */
const DARK_AT = pastSwing([28, 32, 36, 40, 80]);
const [HANDS_ON_FROM] = pastSwing([20]);
/** the frames into the unfolding each picture is taken at (the swing before them is `villageMapSwap`'s), and the
 *  frame the state stands at for its own picture */
const PICTURED_AT = pastSwing([20, 28, 36, 42, 48, 54, 80]);
const [STANDS_AT] = pastSwing([44]);
/** the frames into the folding away pictured: the sheet going (what he held coming back is `villageMapSwap`'s) */
const FOLDED_AT = [20, 40, 56];
/** the hour the village is held at while the state runs: it follows the player's clock, and the skin's readings
 *  went with it (by day the mage's hands read 152 and 108 lit in steps, at night under a lamp's light 362 and 226) */
const HELD_HOUR = 12;
/** each hand pictured from round it once the sheet is open: the views (turned by his facing) and how far off (m) */
const AROUND_VIEWS: ViewName[] = ['above', 'below', 'left', 'right', 'back', 'leftHigh', 'rightHigh'];
const AROUND_DISTANCE = 0.4;
/** most presses of V to reach the view through his eyes, and frames for the camera to glide there */
const VIEW_PRESSES = 3;
const GLIDE = 90;
/** how far before a leaf a finger's middle may be seen (m: the lab's own rounding) and the most of its reach an arm
 *  may be stretched to with its hand on the sheet */
const BEFORE_MOST = 0.001;
const STRETCH_MOST = 0.995;
/** the furthest before the paper a thumb's tip (its bone's end, inside the pad) may be and still lie on it (m) */
const THUMB_OFF = 0.03;
/** how far behind the paper the heel of a hand (its wrist, its thumb's root) must be where it's seen against it
 *  (m): a wrist's half-depth and what's worn round it */
const HEEL_DEEP = 0.035;
/** the name the sheet's node goes by in his model (`buildSheet` in `ui/villageMapLeaves.ts`) */
const SHEET_NODE = 'village map leaves';

/** A side of him. */
const SIDES: Side[] = ['left', 'right'];

/** What one read of his hands on the sheet found. */
interface HeldRead {
  frame: number;
  /** each hand's finger point furthest before the paper: how far (m, negative behind it), and which finger */
  before: Record<Side, { by: number; finger: number }>;
  /** each arm's stretch: its shoulder to its wrist over its bones' lengths */
  stretch: Record<Side, number>;
  /** each thumb's tip: how far before the paper (m), or null where it's seen against none of it */
  thumb: Record<Side, number | null>;
  /** the heel of each hand (its wrist, its thumb's root): how far before the paper the nearer of them is (m,
   *  negative behind it), or null where neither is seen against it */
  heel: Record<Side, number | null>;
  /** each thumbnail's way off the line from it to his eye (deg) */
  nail: Record<Side, number>;
  /** each hand's turn on its forearm, and its thumb's last joint's on its bone */
  turns: Record<Side, HandTurns>;
  /** each hand's skin turned over on itself */
  dark?: Record<Side, SkinDark>;
}

const _ray = new Vec3();
const _across = new Vec3();
const _up = new Vec3();
const _normal = new Vec3();
const _hit = new Vec3();

/** The sheet's node in his model: his eyes are at its origin. None while it isn't in his hands. */
function sheetNode(): Node | null {
  let found: Node | null = null;
  G.player.model.root.traverse((node) => {
    if (node.name === SHEET_NODE && node.visible) found = node;
  });
  return found;
}

/** Where a point is seen against a panel: how far along the line of sight the panel is met (the point at 1), and
 *  how far off the panel's plane the point stands on the eye's side (m, negative behind it). */
interface Against {
  met: number;
  off: number;
}

/** Where the point `at` is seen against the panel `corners` from `eye`, or null where the line of sight to it
 *  passes the panel by. */
function againstPanel(eye: Vec3, at: Vec3, corners: Vec3[]): Against | null {
  const [low, lowRight, , upLeft] = corners;
  _ray.subVectors(at, eye);
  _across.subVectors(lowRight, low);
  _up.subVectors(upLeft, low);
  _normal.crossVectors(_across, _up).normalize();
  const facing = _normal.dot(_ray);
  if (Math.abs(facing) < 1e-9) return null;
  const toPlane = _normal.dot(_hit.subVectors(low, eye));
  const met = toPlane / facing;
  if (met <= 0) return null;
  _hit.copy(eye).addScaledVector(_ray, met).sub(low);
  const along = _hit.dot(_across) / _across.lengthSq();
  const high = _hit.dot(_up) / _up.lengthSq();
  if (along < 0 || along > 1 || high < 0 || high > 1) return null;
  return { met, off: Math.abs(toPlane) * (1 - 1 / met) };
}

/** How far before the paper `at` is seen from `eye`: off the plane of the leaf nearest the eye on the line of
 *  sight to it, the one it's seen against or hidden by (m, negative behind it); null against none. A leaf further
 *  off, behind that one, is out of sight there (a leaf of the closed concertina behind the one his hand is on). */
function beforePaper(eye: Vec3, at: Vec3, panels: Vec3[][]): number | null {
  let nearest: Against | null = null;
  for (const corners of panels) {
    const against = againstPanel(eye, at, corners);
    if (against && (!nearest || against.met < nearest.met)) nearest = against;
  }
  return nearest ? nearest.off : null;
}

/** A digit's tip in the world: the end of its last bone, which runs down its joint's -y. */
function tipOf(digit: Digit): Vec3 {
  const last = digit.j.length - 1;
  return digit.j[last].localToWorld(new Vec3(0, -digit.len[last], 0));
}

/** The heel of a hand against the paper: its wrist and its thumb's root, whichever is seen nearer the paper's face
 *  (m before it, negative behind); null where neither is seen against a leaf. */
function heelAgainst(eye: Vec3, wrist: Node, thumb: Digit, panels: Vec3[][]): number | null {
  let nearest: number | null = null;
  for (const joint of [wrist, thumb.j[0]]) {
    const by = beforePaper(eye, joint.getWorldPosition(new Vec3()), panels);
    if (by !== null && (nearest === null || by > nearest)) nearest = by;
  }
  return nearest;
}

/** How far `thumb`'s nail faces off the line from its tip to `eye` (deg). */
function nailOff(eye: Vec3, thumb: Digit): number {
  const last = thumb.j[thumb.j.length - 1];
  const facing = NAIL.clone().applyQuaternion(last.getWorldQuaternion(new Quat()));
  const toEye = eye.clone().sub(tipOf(thumb)).normalize();
  return (Math.acos(Math.min(1, Math.max(-1, facing.dot(toEye)))) * 180) / Math.PI;
}

/** The points a finger is read at: its two outer joints and its tip. */
function fingerPoints(finger: Digit): Vec3[] {
  const joints = finger.j.slice(1).map((joint) => joint.getWorldPosition(new Vec3()));
  return [...joints, tipOf(finger)];
}

/** `hand`'s finger point furthest before the paper. */
function fingersBefore(eye: Vec3, hand: Hand, panels: Vec3[][]): { by: number; finger: number } {
  const worst = { by: -Infinity, finger: 0 };
  hand.f.forEach((finger, index) => {
    for (const point of fingerPoints(finger)) {
      const by = beforePaper(eye, point, panels);
      if (by !== null && by > worst.by) Object.assign(worst, { by, finger: index });
    }
  });
  return worst;
}

/** An arm's stretch: its shoulder to its wrist over its two bones' lengths. */
function stretchOf(shoulder: Node, elbow: Node, wrist: Node): number {
  const from = shoulder.getWorldPosition(new Vec3());
  const mid = elbow.getWorldPosition(new Vec3());
  const to = wrist.getWorldPosition(new Vec3());
  return from.distanceTo(to) / (from.distanceTo(mid) + mid.distanceTo(to));
}

/** His hands on the sheet this frame; null while the sheet isn't in them. */
function readHeld(frame: number): HeldRead | null {
  const sheet = sheetNode();
  const panels = leavesShown();
  const model = G.player.model;
  if (!sheet || !panels.length || !model.hands || !model.joints) return null;
  model.root.updateMatrixWorld(true);
  const eye = sheet.getWorldPosition(new Vec3());
  const joints = model.joints;
  const hands = { left: model.hands.L, right: model.hands.R };
  const arms = {
    left: [joints.shoulderL, joints.elbowL, joints.handL],
    right: [joints.shoulderR, joints.elbowR, joints.handR],
  };
  const turns = handTurns(model);
  const read = { frame, before: {}, stretch: {}, thumb: {}, heel: {}, nail: {}, turns } as HeldRead;
  for (const side of SIDES) {
    const [shoulder, elbow, wrist] = arms[side];
    read.before[side] = fingersBefore(eye, hands[side], panels);
    read.stretch[side] = stretchOf(shoulder, elbow, wrist);
    read.thumb[side] = beforePaper(eye, tipOf(hands[side].thumb), panels);
    read.heel[side] = heelAgainst(eye, wrist, hands[side].thumb, panels);
    read.nail[side] = nailOff(eye, hands[side].thumb);
  }
  return read;
}

/** The view through his eyes taken as the player takes it (V), glided into: whether it was reached. */
async function throughHisEyes(lab: Lab): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== 'first'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  return viewMode() === 'first';
}

/** the unplanted check's darkest read of his hands' skin and its frame, pictured with the unfolding's moments */
let darkest: { frame: number; frames: DarkFrames } | null = null;
/** and its read most lit in steps */
let steppiest: { frame: number; frames: DarkFrames } | null = null;

/** The map put away and taken out again, read every `READ_EVERY` frames till it's open, and its hands' skin off
 *  the frame at `DARK_AT`, the darkest of those kept with `keep`; with `blacken`, that hand's skin coloured black
 *  as it's read (its canary). */
async function heldRead(lab: Lab, plant?: SkinPlant, keep = false): Promise<HeldRead[]> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  const reads: HeldRead[] = [];
  for (let frame = READ_EVERY; frame <= HELD_FRAMES; frame += READ_EVERY) {
    await lab.step(READ_EVERY);
    const read = readHeld(frame);
    if (!read) continue;
    const hands = G.player.model.hands;
    if (hands && DARK_AT.includes(frame)) {
      const frames = skinDark(lab, { left: hands.L, right: hands.R }, plant);
      read.dark = readsOf(frames);
      if (keep && (!darkest || blackOf(frames) >= blackOf(darkest.frames))) darkest = { frame, frames };
      if (keep && (!steppiest || stepsOf(frames) >= stepsOf(steppiest.frames))) steppiest = { frame, frames };
    }
    reads.push(read);
  }
  return reads;
}

const mm = (metres: number): string => `${(metres * 1000).toFixed(0)} mm`;
/** How far before the paper, or behind it, in words. */
const placed = (by: number): string => (by > 0 ? `${mm(by)} before` : `${mm(-by)} behind`);
/** Whether a thumb's tip, `by` before the paper, lies on its face. */
const onFace = (by: number | null): boolean => by !== null && by >= 0 && by <= THUMB_OFF;
/** Whether the heel of a hand, `by` before the paper where it's seen against it, stands through the map. */
const heelThrough = (by: number | null): boolean => by !== null && by > -HEEL_DEEP;
const FINGERS = ['first', 'middle', 'ring', 'little'];

/** What's wrong with one hand over the unfolding. */
function handProblems(side: Side, reads: HeldRead[]): string[] {
  const problems: string[] = [];
  const on = reads.filter((read) => read.frame >= HANDS_ON_FROM);
  const before = on.filter((read) => read.before[side].by > BEFORE_MOST);
  if (before.length) {
    const worst = before.reduce((a, b) => (a.before[side].by > b.before[side].by ? a : b));
    const { by, finger } = worst.before[side];
    problems.push(`${VILLAGE_MAP_HELD_CANARY.name}: his ${side} hand's ${FINGERS[finger]} finger is seen ${mm(by)} `
      + `before the paper at frame ${worst.frame} (${before.length} of ${on.length} reads)`);
  }
  const stretched = on.filter((read) => read.stretch[side] > STRETCH_MOST);
  if (stretched.length) {
    problems.push(`his ${side} arm is at full stretch at frame ${stretched[0].frame} (${stretched.length} reads): `
      + 'its hand falls short of its hold');
  }
  const loose = on.filter((read) => !onFace(read.thumb[side]));
  if (loose.length) {
    const first = loose[0];
    const thumb = first.thumb[side];
    const where = thumb === null ? 'off the sheet' : `${placed(thumb)} the paper`;
    const reads = `${loose.length} of ${on.length} reads`;
    problems.push(`his ${side} thumb's tip is ${where} at frame ${first.frame} (${reads}): `
      + 'the hand has let go of its corner');
  }
  const through = on.filter((read) => heelThrough(read.heel[side]));
  if (through.length) {
    const worst = through.reduce((a, b) => ((a.heel[side] ?? 0) > (b.heel[side] ?? 0) ? a : b));
    problems.push(`${VILLAGE_MAP_THROUGH_CANARY.name}: the heel of his ${side} hand is seen against the paper, `
      + `${placed(worst.heel[side] ?? 0)} it, at frame ${worst.frame} (${through.length} of ${on.length} reads): `
      + 'his wrist and the ball of his thumb stand through the map');
  }
  const open = reads.filter((read) => read.frame >= OPEN_FROM);
  const away = open.filter((read) => read.nail[side] > NAIL_OFF_MOST);
  if (away.length) {
    const worst = away.reduce((a, b) => (a.nail[side] > b.nail[side] ? a : b));
    const off = worst.nail[side].toFixed(0);
    const share = `${away.length} of ${open.length} reads open, ${NAIL_OFF_MOST} at the most`;
    problems.push(`${VILLAGE_MAP_NAIL_CANARY.name}: his ${side} thumbnail faces ${off} degrees `
      + `off his eye at frame ${worst.frame} (${share})`);
  }
  return problems;
}

/** what the check says where the sheet is too narrow for his hands */
const NARROW = '  the sheet too narrow on this screen for his two hands: it opens before his eyes';

/** Whether a check's lines say the sheet was too narrow for his hands (its canary has no hold to spoil there). */
export function heldTooNarrow(lines: string[]): boolean {
  return lines.includes(NARROW);
}

/** What the reads say on a screen whose sheet is too narrow for his hands: none should have come to it. */
function narrowFound(reads: HeldRead[]): TouchFound {
  if (!reads.length) return { lines: [NARROW], problems: [] };
  return { lines: [NARROW], problems: ['villageMapHeld: his hands came to a sheet too narrow to hold'] };
}

/** What an unfolding's reads say, and what of it is wrong. */
function heldFound(reads: HeldRead[]): TouchFound {
  if (!mapFitsHands()) return narrowFound(reads);
  if (!reads.length) return { lines: [], problems: ['villageMapHeld: the map never came into his hands'] };
  const on = reads.filter((read) => read.frame >= HANDS_ON_FROM);
  const turned = (side: Side) => on.map((read) => ({ frame: read.frame, turn: read.turns[side] }));
  const darkOf = (side: Side) => (read: HeldRead) => (read.dark ? [{ frame: read.frame, dark: read.dark[side] }] : []);
  const darkened = (side: Side) => on.flatMap(darkOf(side));
  const problems = SIDES.flatMap((side) => [
    ...handProblems(side, reads), ...turnsProblems(side, turned(side)), ...darkProblems(side, darkened(side)),
    ...stepsProblems(side, darkened(side)),
  ]).map((problem) => `villageMapHeld: ${problem}`);
  const lines = SIDES.map((side) => {
    const nearest = Math.max(...on.map((read) => read.before[side].by));
    const stretch = Math.max(...on.map((read) => read.stretch[side]));
    const thumb = reads[reads.length - 1].thumb[side];
    const onPaper = thumb === null ? 'off the sheet' : `${placed(thumb)} the paper`;
    const against = on.filter((read) => read.heel[side] !== null).length;
    const heel = against
      ? `seen against the paper in ${against} of ${on.length} reads`
      : 'beside the sheet throughout';
    const nail = reads[reads.length - 1].nail[side].toFixed(0);
    return `  his ${side} hand: its fingers at the nearest ${placed(nearest)} the paper, its arm stretched `
      + `${(stretch * 100).toFixed(1)}% at the most, its thumb's tip ${onPaper} once open, its nail ${nail} degrees `
      + `off his eye, its heel ${heel}`;
  });
  lines.push(...SIDES.map((side) => turnsLine(side, turned(side).map(({ turn }) => turn))));
  lines.push(...SIDES.map((side) => darkLine(side, darkened(side))));
  lines.push(...SIDES.map((side) => stepsLine(side, darkened(side))));
  return { lines, problems };
}

/** Through his eyes, the map unfolding in his hands, motion let run, stood half drawn apart. */
export async function openVillageMapHeld(lab: Lab): Promise<void> {
  holdHour(HELD_HOUR);
  await lab.reduceMotion(false);
  if (!await throughHisEyes(lab)) throw new Error('lab: villageMapHeld: the view through his eyes wasn\'t reached');
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  await lab.step(STANDS_AT);
}

/** The unfolding read again with the game's tunables `tunes` set (each a name and its numbers), then put back. */
async function plantedFound(lab: Lab, tunes: [string, number[]][]): Promise<TouchFound> {
  if (!window.__tune || !window.__tuned) throw new Error('lab: villageMapHeld: this game can\'t be tuned');
  const kept = tunes.map(([name]) => window.__tuned!(name));
  for (const [name, numbers] of tunes) window.__tune(name, numbers);
  const planted = heldFound(await heldRead(lab));
  tunes.forEach(([name], index) => window.__tune!(name, kept[index]));
  return planted;
}

/** His two hands, by side. */
function heldHands(): Record<Side, Hand> {
  const hands = G.player.model.hands;
  if (!hands) throw new Error('lab: villageMapHeld: his hands were not found');
  return { left: hands.L, right: hands.R };
}

/** The unfolding in his hands read; with the canary, again with his hands left unturned, again with his hold a
 *  third of a leaf in from the sheet's ends, and again with his thumbs rolled onto their pads part way. */
export async function villageMapHeldCheck(canary: boolean, lab: Lab): Promise<TouchFound> {
  darkest = null;
  steppiest = null;
  const held = heldFound(await heldRead(lab, undefined, true));
  const arms = armSkinReads(lab, heldHands());
  const armProblems = armSkinProblems(arms).map((problem) => `villageMapHeld: ${problem}`);
  const found = {
    lines: [...held.lines, ...armSkinLines(arms)],
    problems: [...held.problems, ...armProblems],
  };
  if (!canary) return found;
  const unturned = await plantedFound(lab, [['mapHold.turned', [0]]]);
  const heldIn = await plantedFound(lab, [['mapHold.in', HELD_IN.in], ['mapHold.splay', HELD_IN.splay]]);
  const sideways = await plantedFound(lab, [['sheetThumb.rollMost', [NAIL_SIDEWAYS]]]);
  const twisted = await plantedFound(lab, [['sheetThumb.rootRoll', [0]], ['sheetThumb.tipRoll', [1]]]);
  const square = await plantedFound(lab, [['mapHold.roll', [SQUARE_ROLL]]]);
  const blackened = heldFound(await heldRead(lab, { side: 'right', spoil: 'black' }));
  const faceted = heldFound(await heldRead(lab, { side: 'left', spoil: 'faceted' }));
  const plainArms = armSkinProblems(armSkinReads(lab, heldHands(), true));
  const planted = [
    ...unturned.problems, ...heldIn.problems, ...sideways.problems, ...twisted.problems, ...square.problems,
    ...blackened.problems, ...faceted.problems, ...plainArms,
  ];
  return { lines: found.lines, problems: [...found.problems, ...planted] };
}

/** The unfolding in his hands pictured at its moments, the whole screen. */
export async function villageMapHeldPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  const pictured = await picturedAt(lab, PICTURED_AT, 'in his hands');
  if (darkest) pictured.push(darkPictured(darkest.frames, `skin dark, frame ${darkest.frame}`));
  if (steppiest && steppiest !== darkest) {
    pictured.push(darkPictured(steppiest.frames, `skin in steps, frame ${steppiest.frame}`));
  }
  const putBack = await namesTakenOff(lab);
  for (const side of SIDES) pictured.push(handAround(lab, side));
  putBack();
  await lab.madeWhole();
  setVillageMap(false);
  pictured.push(...await picturedAt(lab, FOLDED_AT, 'folding away'));
  setVillageMap(true);
  await lab.step(STANDS_AT);
  return pictured;
}

/** The map's names and his mark taken off the page and the frame drawn without them, and how to put them back where
 *  they were: the kit draws them over the frame where the eye sees them, from the page's elements (its own rules,
 *  not the page's styles, so hidden by a style they were still drawn), and they covered the hands seen from round
 *  them. */
async function namesTakenOff(lab: Lab): Promise<() => void> {
  const layers = [...document.querySelectorAll<HTMLElement>('#vmap .vm-names, #vmap .vm-you')];
  const places = layers.map((layer) => ({ layer, parent: layer.parentNode!, next: layer.nextSibling }));
  for (const layer of layers) layer.remove();
  await lab.madeWhole();
  return () => {
    for (const { layer, parent, next } of places.reverse()) parent.insertBefore(layer, next);
  };
}

/** A hand on the open sheet from round it, framed on the middle of its wrist and its thumb's root: through his eyes
 *  alone a hand bent back or wrung at the wrist was missed, review after review (from the owner: "when you're doing
 *  adversarial, are you doing it from multiple angles ? you should"). */
function handAround(lab: Lab, side: Side): Pictured {
  const model = G.player.model;
  if (!model.hands || !model.joints) throw new Error('lab: villageMapHeld: his hands weren\'t found');
  model.root.updateMatrixWorld(true);
  const wrist = (side === 'left' ? model.joints.handL : model.joints.handR).getWorldPosition(new Vec3());
  const root = (side === 'left' ? model.hands.L : model.hands.R).thumb.j[0].getWorldPosition(new Vec3());
  const at = wrist.add(root).multiplyScalar(0.5);
  const note = `his ${side} hand on the open sheet, from round it (${AROUND_DISTANCE} m off)`;
  return lab.picture(`${side} hand around`, AROUND_VIEWS, [note], { at, distance: AROUND_DISTANCE });
}

/** The map put away, the view from above again, and motion reduced again. */
export async function closeVillageMapHeld(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== 'top'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  await lab.reduceMotion(true);
  holdHour(null);
}
