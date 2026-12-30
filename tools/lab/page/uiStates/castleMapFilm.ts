// `lab ui`'s `castleMapFilm` state (`../uiKit.ts` `Steps`): Highwarden's large map filmed at 30 frames a second, for a
// PR's clip: unfolded by M and folded away in the ward and in the keep's hall, from above and in his own hands, and
// in the hall both ways brought closer by the wheel, drawn along, put away so and opened again, as close with him in
// its middle, and let back.
// Its check holds that it lay flat in each take. (`castleMap` reads the map itself: a run of every state
// leaves this out.)
import { G } from '../../../../src/state';
import { placeSheetHere } from '../../../../src/ui/placeSheets';
import { forgetMapZoom } from '../../../../src/ui/villageMapGestures';
import type { ViewMode } from '../../../../src/core/renderer';
import { standAt } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { atItsPace } from '../mapSharp';
import { castleStands, goToCastleStand, leaveCastle, paintedWhole } from '../minimapCastleStands';
import { caught, asked, type Steps } from '../uiKit';

/** the lab's 60 frames a second, one in two of them kept */
const STEPS_EACH = 2;
/** a take's frames before M, unfolding and flat, and folding away and after */
const BEFORE = 12;
const OPEN = 66;
const AFTER = 34;
/** frames for his map to be painted ahead, the browser let go each */
const AHEAD = 240;

/** the wheel's turns in, then out (px each), and the frames kept of each and of the rest after them */
const TURN = 120;
const TURNS = 4;
const TURN_KEPT = 5;
const REST = 24;
/** where it's brought closer (shares of the window), and how far it's then drawn along, in how many moves (css px) */
const CLOSER_AT = { x: 0.47, y: 0.36 };
const DRAWN = { x: -260, y: -110, moves: 22 };

const TAKES: readonly { stand: string; view: ViewMode; closer?: boolean }[] = [
  { stand: 'Highwarden, its ward by the arch', view: 'top' },
  { stand: "Highwarden, the keep's hall", view: 'top' },
  { stand: "Highwarden, the keep's hall", view: 'top', closer: true },
  { stand: "Highwarden, the keep's hall", view: 'first', closer: true },
];
const NEVER_FLAT = { name: 'never lay flat', what: 'M never pressed' };

const frames: Pictured[] = [];
const lines: string[] = [];
const problems: string[] = [];

/** `count` frames kept, the browser given a frame's time for each: its place is drawn in a worker, in its own. */
async function film(lab: Lab, count: number): Promise<void> {
  for (let nth = 0; nth < count; nth++) {
    await atItsPace(lab, STEPS_EACH);
    frames.push(await lab.screenNow(`map-${String(frames.length).padStart(3, '0')}`));
  }
}

/** The map brought closer by the wheel, drawn along by the mouse, put away and opened again, and let back whole. */
async function filmCloser(lab: Lab): Promise<void> {
  const at = { x: Math.round(innerWidth * CLOSER_AT.x), y: Math.round(innerHeight * CLOSER_AT.y) };
  for (let turn = 0; turn < TURNS; turn++) {
    await lab.wheel(at, -TURN);
    await film(lab, TURN_KEPT);
  }
  await film(lab, REST);
  await lab.mouseDown(at);
  for (let move = 1; move <= DRAWN.moves; move++) {
    const share = move / DRAWN.moves;
    await lab.mouseTo({ x: Math.round(at.x + DRAWN.x * share), y: Math.round(at.y + DRAWN.y * share) });
    await film(lab, 1);
  }
  const end = { x: at.x + DRAWN.x, y: at.y + DRAWN.y };
  await lab.mouseUp(end);
  await film(lab, REST);
  await lab.press('KeyM');
  await film(lab, AFTER);
  await lab.press('KeyM');
  await film(lab, OPEN + REST);
  for (let turn = 0; turn < TURNS; turn++) {
    await lab.wheel(end, TURN);
    await film(lab, TURN_KEPT);
  }
  await film(lab, REST);
}

/** One take: he stands there, his map painted, M, brought closer where it's asked, M again. */
async function take(lab: Lab, { stand: name, view, closer }: (typeof TAKES)[number]): Promise<void> {
  const stand = castleStands().find((one) => one.name === name)!;
  await goToCastleStand(lab, stand);
  await standAt(lab, stand.x, stand.z, stand.facing, view, stand.floor);
  await paintedWhole(lab);
  for (let frame = 0; frame < AHEAD; frame++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  forgetMapZoom();
  lines.push(`  ${name}, ${view}: from frame ${frames.length}`);
  await film(lab, BEFORE);
  if (!asked.canary) await lab.press('KeyM');
  await film(lab, OPEN);
  const open = Number(document.querySelector<HTMLElement>('#vmap')!.style.getPropertyValue('--vm-open'));
  if (!placeSheetHere() || !(open >= 1)) problems.push(`castleMapFilm: ${NEVER_FLAT.name}: ${name}, ${view}`);
  if (closer) await filmCloser(lab);
  if (!asked.canary) await lab.press('KeyM');
  await film(lab, AFTER);
}

const STATE: Steps = {
  order: 135,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = lines.length = problems.length = 0;
    await lab.reduceMotion(false);
    G.player.walkTo = null;
    for (const one of TAKES) await take(lab, one);
    await lab.reduceMotion(true);
  },
  async close(lab) {
    leaveCastle();
    forgetMapZoom();
    await lab.step(STEPS_EACH);
  },
  check: () => ({ lines, problems }),
  pictures: async () => frames,
  canary: caught(NEVER_FLAT),
};
export default STATE;
