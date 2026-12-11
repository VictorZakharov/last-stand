// `lab village`'s door pressed (#924, from play: "to enter a house by click, should still need to hold the click, same
// like E"; the issue is for the phone): a house's door pressed by the mouse and by a finger, sent as the browser gets
// them (`lab.mouseDown`, `lab.touchDown`), must be held as E is. For each input: a tap takes him nowhere, a press let
// go at half its time takes him nowhere, a press slid off the door takes him nowhere, a press held its whole time
// takes him through (the hold's share read and pictured part way); and for a finger a cancelled pointer (the browser
// taking a press as a scroll), and a second finger on the move pad while the first holds the door (two fingers are the
// camera's pinch, which lets the stick go by design: the door must still open). `canary` makes the hold a press (0 s), which the tap must be found taking him in.
import type { Lab, PagePoint, Pictured } from './lab';
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import type { VillageObject } from '../../../src/data/village';
import { HOLD_TO_USE, holdShare, objectPointedNow, setHoldToUse, usedByHolding } from '../../../src/game/village';
import { Vec3 } from './sceneApi.ts';
import { standAt } from './villageFog';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the lab's frames a second, and the frames a hold of `share` of the door's time takes */
const FRAMES_A_SECOND = 60;
const framesFor = (share: number): number => Math.ceil(HOLD_TO_USE * share * FRAMES_A_SECOND) + 1;
/** the frames a tap is held, those let pass after a press that must have done nothing, and the most a hold may take */
const TAP = 3;
const AFTER = 60;
const SPARE = 600;
/** how far a press is slid off the door (css px): past the hold's slop, well within a thumb's reach */
const SLID = 90;
/** the shares of the hold pictured as it fills (the clip's frames) */
const FILM = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9];

type Kind = 'mouse' | 'touch';

/** The first house door outside, its object. */
function aDoor(): VillageObject {
  const door = HOUSE_OBJECTS.find((o) => o.use === 'enter' && !o.room);
  if (!door) throw new Error('lab: village: no house door');
  return door;
}

/** Where the door is on the screen (css px): a point on its leaf, a little above the ground. */
function screenOf(door: VillageObject): PagePoint {
  const ground = G.player.pos.y;
  const point = new Vec3(door.at[0], ground + 1.1, door.at[1]).project(G.camera);
  return { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight };
}

/** One input's presses at `at`: down, held, moved and up as a mouse or a finger does them. */
function pointer(lab: Lab, kind: Kind) {
  return {
    down: (at: PagePoint) => (kind === 'mouse' ? lab.mouseDown(at) : lab.touchDown(at)),
    move: (at: PagePoint) => (kind === 'mouse' ? lab.mouseTo(at) : lab.touchMove(at)),
    up: (at: PagePoint) => (kind === 'mouse' ? lab.mouseUp(at) : lab.touchUp()),
  };
}

/** The hero stood by the door (inside its reach), the hold at rest. */
async function standByDoor(lab: Lab, door: VillageObject): Promise<void> {
  const [x, z] = door.stand;
  await standAt(lab, x, z, 0);
  await lab.step(20);
}

/** Whether he's still where he was (in the village, not in a room). */
const stillOutside = (): boolean => !G.arena.room;

/** One kind of input's cases: its lines, its problems and its pictures. */
async function played(lab: Lab, kind: Kind, door: VillageObject, moments: Pictured[]): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const p = pointer(lab, kind);
  const shot = (name: string, notes: string[]) => lab.screen(`doorpress-${kind}-${name}`, notes).then((m) => moments.push(m));

  // a tap
  await standByDoor(lab, door);
  const at = screenOf(door);
  if (kind === 'mouse') {
    await lab.mouseTo(at);
    await lab.step(2);
    const on = objectPointedNow();
    if (on !== door) problems.push(`mouse: the pointer at ${at.x.toFixed(0)}, ${at.y.toFixed(0)} is on ${on?.id ?? 'nothing'}, not ${door.id}`);
  }
  const under = document.elementFromPoint(at.x, at.y);
  lines.push(`${kind}: the door at ${at.x.toFixed(0)}, ${at.y.toFixed(0)} of ${innerWidth}x${innerHeight}, under it ${under?.id || under?.tagName}`);
  await p.down(at);
  await lab.step(TAP);
  await p.up(at);
  await lab.step(AFTER);
  if (!stillOutside()) problems.push(`${kind}: a tap on ${door.id} took him through it`);
  await shot('tap', [`${kind}: a tap, the hold ${holdShare().toFixed(2)}, he's outside: ${stillOutside()}`]);

  // let go at half its time
  await standByDoor(lab, door);
  await p.down(at);
  await lab.step(framesFor(0.5));
  const half = holdShare();
  await p.up(at);
  await lab.step(AFTER);
  lines.push(`${kind}: let go at half, the hold read ${half.toFixed(2)}, ${holdShare().toFixed(2)} after`);
  if (half < 0.35) problems.push(`${kind}: held half its time, the hold read ${half.toFixed(2)}`);
  if (!stillOutside()) problems.push(`${kind}: a press let go at half its time took him through ${door.id}`);
  if (holdShare() !== 0) problems.push(`${kind}: let go, the hold stayed at ${holdShare().toFixed(2)}`);

  // slid off the door
  await standByDoor(lab, door);
  await p.down(at);
  await lab.step(framesFor(0.3));
  await p.move({ x: at.x + SLID, y: at.y });
  await lab.step(framesFor(1) + AFTER);
  await p.up({ x: at.x + SLID, y: at.y });
  await lab.step(5);
  if (!stillOutside()) problems.push(`${kind}: a press slid ${SLID} px off ${door.id} still took him through it`);

  // a cancelled pointer (the browser taking the press for a scroll)
  if (kind === 'touch') {
    await standByDoor(lab, door);
    let id = -1;
    const listen = (e: PointerEvent) => { if (e.pointerType === 'touch') id = e.pointerId; };
    window.addEventListener('pointerdown', listen, true);
    await p.down(at);
    window.removeEventListener('pointerdown', listen, true);
    await lab.step(framesFor(0.3));
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch' }));
    await lab.step(framesFor(1) + AFTER);
    if (id < 0) problems.push('touch: no pointer id was heard');
    if (!stillOutside()) problems.push('touch: a cancelled press still took him through the door');
    await p.up(at);
    await lab.step(5);
  }

  // held through, pictured as it fills
  await standByDoor(lab, door);
  await p.down(at);
  let shown = 0;
  let from = 0;
  for (const share of FILM) {
    await lab.step(Math.max(1, framesFor(share) - from));
    from = framesFor(share);
    await shot(`hold-${Math.round(share * 100)}`, [`${kind}: held, the ring ${holdShare().toFixed(2)}`]);
    shown = Math.max(shown, holdShare());
  }
  lines.push(`${kind}: held, the ring read up to ${shown.toFixed(2)}`);
  if (shown < 0.7) problems.push(`${kind}: held to 0.9 of its time, the ring read ${shown.toFixed(2)}`);
  await lab.step(framesFor(1) + SPARE, undefined);
  const through = !stillOutside();
  await p.up(at);
  await lab.step(30);
  if (!through) problems.push(`${kind}: held through its whole time, he never went through ${door.id}`);
  else await shot('inside', [`${kind}: inside ${G.arena.room}`]);
  return { lines, problems };
}

/** Leaves the room he went into, back at the village (the next case stands by the door). */
async function backOut(lab: Lab): Promise<void> {
  const room = G.arena.room;
  if (!room) return;
  const entered = HOUSE_OBJECTS.find((o) => o.use === 'leave' && o.room === room);
  if (entered) await standAt(lab, entered.stand[0], entered.stand[1], 0);
  const { goUse } = await import('../../../src/game/village');
  if (entered) goUse(entered);
  await lab.step(framesFor(1) + 30);
}

/** A second finger on the move pad while the first holds the door: the pair is the camera's pinch, which lets the
 *  stick go as designed; the door must still open. */
async function secondFinger(lab: Lab, door: VillageObject): Promise<{ line: string; problems: string[] }> {
  const problems: string[] = [];
  await standByDoor(lab, door);
  const at = screenOf(door);
  await lab.touchDown(at, 0);
  await lab.step(framesFor(0.2));
  const pad: PagePoint = { x: innerWidth * 0.12, y: innerHeight * 0.75 };
  await lab.touchDown(pad, 1);
  await lab.touchMove({ x: pad.x + 60, y: pad.y }, 1);
  await lab.step(5);
  const push = Math.hypot(input.stick.x, input.stick.y);
  await lab.step(framesFor(1) + SPARE);
  const through = !stillOutside();
  await lab.touchUp(1);
  await lab.touchUp(0);
  await lab.step(30);
  if (!through) problems.push('touch: the first finger held the door through a second one on the pad, and he never went in');
  return { line: `touch: a second finger on the pad (the stick's push ${push.toFixed(2)}, a pinch lets it go), the door opened: ${through}`, problems };
}

/** The door pressed by the mouse and by a finger: held as E is. */
export async function doorPressed(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const door = aDoor();
  if (!usedByHolding(door)) throw new Error(`lab: village: ${door.id} isn't held`);
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  if (canary) setHoldToUse(0);
  try {
    for (const kind of ['mouse', 'touch'] as Kind[]) {
      const done = await played(lab, kind, door, moments);
      lines.push(...done.lines);
      problems.push(...done.problems);
      await backOut(lab);
    }
    const second = await secondFinger(lab, door);
    lines.push(second.line);
    problems.push(...second.problems);
    await backOut(lab);
  } finally {
    setHoldToUse(HOLD_TO_USE);
  }
  if (canary) return { lines, problems: [], caught: problems.some((p) => p.includes('a tap on')), moments };
  return { lines, problems, caught: null, moments };
}
