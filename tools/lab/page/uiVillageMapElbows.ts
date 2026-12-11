// tools/lab ui `villageMapElbows`: his elbows as the village's map comes into his hands and goes, through his eyes.
// From the owner, with a picture of a gloved hand on the half-open map's rim, its forearm run in under the sheet
// along the screen's foot and bent back on itself at the wrist: "can you see this ? lol". Each palm was held
// slanted on the sheet as it is once the sheet lies flat (`HOLD.roll` in src/entities/heldMap.ts) while its leaf
// was still turned edge on to his eyes, and with the hand turned so the places round its circle an elbow could be
// within the arm's ranges parted in two: in under the sheet alone as the packet came up, out beside it alone once
// it was drawn apart. As the ranger's hands rose his elbows stayed in before his chest for a dozen frames, 22 cm
// inside his wrists, each wrist bent 60 degrees, then jumped 50 cm out to their place in one frame as the ranges
// gave out. M pressed again mid-way reads the same as one clean coming and going (tried: 60 presses at seeded
// gaps, every range the same), so one of each is read, every frame the hold stands (`STANDS_AFTER`):
//  - each elbow on its own side of its wrist as his eyes see it (the view's space, the sheet's node at his eyes): no
//    further inside it than `IN_MOST`;
//  - no wrist past its range for it (`handTurns`): an elbow pinned to its place wrings the wrist instead;
//  - no elbow jumping: its move from its wrist in a frame differs from the frame before's by `JUMP_MOST` at most.
// Its lines map each arm's swivel as the map comes (`uiVillageMapSwivel.ts`): the places round its circle an elbow
// is within its ranges at, frame by frame, with the palm's slant the hold chose and where his elbow is and would
// rather be. Read it before changing the hold: a fault here is a run of dots that ends with no other beside it.
// Run it for each hero (`--class`): their arms differ. Its canary puts each elbow's own place in under the sheet
// (the slant held at its most, `--tune mapHold.eased=0`, is the fault itself on the mage and the ranger, and none
// on the fighter, whose arms have room either way).
import { viewMode } from '../../../src/core/renderer';
import * as heldMapModule from '../../../src/entities/heldMap';
import { holdHour } from '../../../src/game/clock';
import { G } from '../../../src/state';
import { HELD_TIME, setVillageMap } from '../../../src/ui/villageMap';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import { SWING_FRAMES } from './uiMapSwap';
import { swivelLine, swivelOf } from './uiVillageMapSwivel';
import { handTurns } from './uiVillageMapTurns';
import type { Side } from './uiVillageMapTurns';
import type { Found } from './uiKit';
import type { Lab, Pictured } from './lab';

/** the canary's problems, and what it plants */
export const MAP_ELBOW_CANARY = {
  name: 'inside its wrist',
  what: "each elbow's own place in under the sheet",
};

/** the held map's module, with what a commit before the slant's was solved hasn't got: each palm's slant on the
 *  sheet now (rad, towards the sheet's middle) */
const heldMap: { MAP_ARMS?: Record<Side, { slant: number; pole: Vec3 }> } = heldMapModule;

/** the state's name, in its problems */
const STATE = 'villageMapElbows';
/** the name the sheet's node goes by in his model (`buildSheet` in `ui/villageMapLeaves.ts`) */
const SHEET_NODE = 'village map leaves';
const SIDES: Side[] = ['left', 'right'];
type Way = 'coming' | 'going';
const WAYS: Way[] = ['coming', 'going'];
/** V's presses to come round to any view, the frames a view's glide takes, and the map's to come or go whole */
const VIEW_PRESSES = 3;
const GLIDE = 90;
const WHOLE_FRAMES = 160;
/** the frames after his arms' swing, as the map comes, before the hold stands on its own (his arms are part way
 *  from the swing's pose to it till then), and as many before the swing back as it goes */
const STANDS_AFTER = 14;
const FRAME_RATE = 60;
const COMING_FROM = SWING_FRAMES + STANDS_AFTER;
const GOING_UNTIL = Math.round(HELD_TIME * FRAME_RATE) - STANDS_AFTER;
/** the furthest inside its wrist an elbow may be seen (m), and the most its move from its wrist in a frame may
 *  differ from its move in the frame before (`largestJump`): 1 cm now; the fault's jump was 50, and with the
 *  wrist's bend weighed in the elbow's choice 9 */
const IN_MOST = 0.06;
const JUMP_MOST = 0.05;
/** the canary's plant: the elbow's own place round its circle (`mapHold.swivel`), mirrored in under the sheet */
const ELBOW_PLACE = 'mapHold.swivel';
/** the frames of the coming that are pictured, and the hour */
const PICTURED_AT = [44, 48, 52, 56, 60, 64];
const HOUR = 12;

/** A frame with his hands up at the sheet: where each elbow is from its wrist as his eyes see it (m: `out` to the
 *  arm's own side, `under` below it, `near` towards his eyes), and each wrist's bend (degrees). */
interface ElbowRead {
  way: Way;
  frame: number;
  from: Record<Side, Vec3>;
  out: Record<Side, number>;
  bent: Record<Side, number>;
  /** each wrist's angles past their ranges (`handTurns`) */
  past: Record<Side, string[]>;
}

/** The sheet's node in his model: his eyes are at its origin. None while it isn't in his hands. */
function sheetNode(): Node | null {
  let found: Node | null = null;
  G.player.model.root.traverse((node) => {
    if (node.name === SHEET_NODE && node.visible) found = node;
  });
  return found;
}

/** The view taken as the player takes it (V), glided into: whether it was reached. */
async function viewTaken(lab: Lab, view: ReturnType<typeof viewMode>): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  return viewMode() === view;
}

/** His arms read now; null while the sheet isn't in his hands or the hold doesn't stand yet, or no longer. */
function readNow(way: Way, frame: number): ElbowRead | null {
  const stands = way === 'coming' ? frame >= COMING_FROM : frame <= GOING_UNTIL;
  if (!stands) return null;
  const sheet = sheetNode();
  const model = G.player.model;
  if (!sheet || !leavesShown().length || !model.hands || !model.joints) return null;
  model.root.updateMatrixWorld(true);
  const joints = model.joints;
  const arms = { left: [joints.elbowL, joints.handL], right: [joints.elbowR, joints.handR] };
  const turns = handTurns(model);
  const read = { way, frame, from: {}, out: {}, bent: {}, past: {} } as ElbowRead;
  for (const side of SIDES) {
    const [elbow, wrist] = arms[side].map((joint) => sheet.worldToLocal(joint.getWorldPosition(new Vec3())));
    read.from[side] = elbow.sub(wrist);
    read.out[side] = read.from[side].x * (side === 'left' ? -1 : 1);
    read.bent[side] = turns[side].flexion;
    read.past[side] = turns[side].past;
  }
  return read;
}

/** The map put away, then taken out and put away once, every frame read. */
async function readWhole(lab: Lab): Promise<ElbowRead[]> {
  setVillageMap(false);
  await lab.step(WHOLE_FRAMES);
  const reads: ElbowRead[] = [];
  for (const way of WAYS) {
    setVillageMap(way === 'coming');
    for (let frame = 1; frame <= WHOLE_FRAMES; frame++) {
      await lab.step(1);
      const read = readNow(way, frame);
      if (read) reads.push(read);
    }
  }
  return reads;
}

const cm = (metres: number): string => `${(metres * 100).toFixed(0)} cm`;

/** An arm's largest jump and where: how far its elbow's move from its wrist in a frame differs from its move in
 *  the frame before (three frames one after the other). An arm rising fast moves as far a frame and jumps nowhere. */
function largestJump(side: Side, reads: ElbowRead[]): { by: number; at: ElbowRead | null } {
  let largest = { by: 0, at: null as ElbowRead | null };
  const move = new Vec3();
  const moveBefore = new Vec3();
  for (let index = 2; index < reads.length; index++) {
    const [earlier, before, now] = [reads[index - 2], reads[index - 1], reads[index]];
    if (earlier.way !== now.way || now.frame !== earlier.frame + 2) continue;
    move.copy(now.from[side]).sub(before.from[side]);
    moveBefore.copy(before.from[side]).sub(earlier.from[side]);
    const by = move.distanceTo(moveBefore);
    if (by > largest.by) largest = { by, at: now };
  }
  return largest;
}

/** What the reads say of his arms, and what of them is wrong. */
function elbowsFound(reads: ElbowRead[]): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  if (!reads.length) problems.push(`${STATE}: no frame read: his hands were never up at the sheet`);
  for (const side of SIDES) {
    const inside = reads.filter((read) => read.out[side] < -IN_MOST);
    const inmost = reads.reduce((a, b) => (b.out[side] < a.out[side] ? b : a), reads[0]);
    const jump = largestJump(side, reads);
    const bends = reads.map((read) => read.bent[side]);
    const least = inmost?.out[side] ?? 0;
    const inMost = `${cm(-least)} inside its wrist at the most`;
    const outLeast = `${cm(least)} out from its wrist at the least`;
    const where = least < 0 ? inMost : outLeast;
    lines.push(`  his ${side} elbow over ${reads.length} frames: ${where} (${cm(IN_MOST)} inside at the most), `
      + `further in ${inside.length}; jumped ${cm(jump.by)} at the most (${cm(JUMP_MOST)}); `
      + `its wrist bent ${Math.min(...bends).toFixed(0)} to ${Math.max(...bends).toFixed(0)} degrees`);
    const past = reads.filter((read) => read.past[side].length);
    if (past.length) {
      problems.push(`${STATE}: his ${side} wrist is past its range, ${past[0].way}, frame ${past[0].frame} `
        + `(${past.length} of ${reads.length} frames): ${past[0].past[side].join(', ')}`);
    }
    if (inside.length) {
      problems.push(`${STATE}: his ${side} elbow is ${cm(-inmost.out[side])} inside its wrist as his eyes see `
        + `it, ${inmost.way}, frame ${inmost.frame} (${inside.length} of ${reads.length} frames past ${cm(IN_MOST)}): `
        + `his forearm runs in under the sheet, its wrist bent ${inmost.bent[side].toFixed(0)} degrees`);
    }
    if (jump.at && jump.by > JUMP_MOST) {
      problems.push(`${STATE}: his ${side} elbow jumps ${cm(jump.by)} from its wrist's side in one frame, `
        + `${jump.at.way}, frame ${jump.at.frame} (${cm(JUMP_MOST)} at the most)`);
    }
  }
  return { lines, problems };
}

/** The frames of the coming each arm's swivel is mapped at: from the hold's standing on, till the sheet is all but
 *  flat. */
const MAPPED_AT = [44, 46, 48, 50, 52, 54, 56, 58, 60, 64, 68, 72, 80, 90];

/** Each arm's swivel as the map comes (`uiVillageMapSwivel.ts`): a line a frame, an arm after the other. */
async function swivelLines(lab: Lab): Promise<string[]> {
  setVillageMap(false);
  await lab.step(WHOLE_FRAMES);
  setVillageMap(true);
  const lines: Record<Side, string[]> = { left: [], right: [] };
  let frame = 0;
  for (const at of MAPPED_AT) {
    await lab.step(at - frame);
    frame = at;
    const sheet = sheetNode();
    if (!sheet) continue;
    G.player.model.root.updateMatrixWorld(true);
    for (const side of SIDES) {
      const said = heldMap.MAP_ARMS?.[side];
      const label = said ? `frame ${at}, palm slanted ${said.slant.toFixed(2)}` : `frame ${at}`;
      lines[side].push(swivelLine(label, swivelOf(G.player.model, side, sheet, said?.pole)));
    }
  }
  await lab.step(WHOLE_FRAMES - frame);
  const head = '  where round its circle each elbow is within its ranges as the map comes (-180 to 165 degrees, 0 '
    + 'under the line from shoulder to wrist, 90 out to its own side; a digit the tens of degrees past a range, '
    + "then which: p the forearm's turn, f the wrist's bend back or forth, r to a side):";
  return [head, '   his left arm', ...lines.left, '   his right arm', ...lines.right];
}

/** The coming and going read and each arm's swivel mapped; with the canary, read again with each elbow's place
 *  mirrored. */
export async function villageMapElbowsCheck(canary: boolean, lab: Lab): Promise<Found> {
  const found = [elbowsFound(await readWhole(lab))];
  found[0].lines.push(...await swivelLines(lab));
  if (canary) {
    if (!window.__tune || !window.__tuned) throw new Error(`lab: ${STATE}: this game can't be tuned`);
    const kept = window.__tuned(ELBOW_PLACE);
    if (!kept) throw new Error(`lab: ${STATE}: this game has no ${ELBOW_PLACE} to mirror`);
    window.__tune(ELBOW_PLACE, kept.map((angle) => -angle));
    found.push(elbowsFound(await readWhole(lab)));
    window.__tune(ELBOW_PLACE, kept);
  }
  return { lines: found.flatMap((each) => each.lines), problems: found.flatMap((each) => each.problems) };
}

/** The coming pictured at its moments. */
export async function villageMapElbowsPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(WHOLE_FRAMES);
  setVillageMap(true);
  const pictured: Pictured[] = [];
  let frame = 0;
  for (const at of PICTURED_AT) {
    await lab.step(at - frame);
    frame = at;
    pictured.push(await lab.screen(`coming into his hands, frame ${at}`));
  }
  await lab.step(WHOLE_FRAMES - frame);
  return pictured;
}

/** The state opened: through his eyes, motion let run, the hour held. */
export async function openVillageMapElbows(lab: Lab): Promise<void> {
  holdHour(HOUR);
  await lab.reduceMotion(false);
  if (!await viewTaken(lab, 'first')) throw new Error(`lab: ${STATE}: the view through his eyes wasn't reached`);
}

/** The map put away, the view from above again, and motion reduced again. */
export async function closeVillageMapElbows(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(WHOLE_FRAMES);
  await viewTaken(lab, 'top');
  await lab.reduceMotion(true);
  holdHour(null);
}
