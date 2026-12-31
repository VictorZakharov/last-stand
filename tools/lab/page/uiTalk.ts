// tools/lab ui `talk` and `talkTouch`: the talk with the library's Brother Hollis (src/ui/talk.ts) at each screen size,
// on the briefing of his hunt for a hero past wave 10 (the most he says), by
// the mouse's screen and on touch, in his library. The screen and every reply
// within the window, each reply the element at its
// middle, his name and words shown; on touch each reply a finger's height. Its canary makes the talk twice the
// window's height, which must be found.
import { closeTalk, openTalk } from '../../../src/ui/screens/talk/talk';
import { portrait, portraitMade } from '../../../src/ui/guide/portraits';
import { boxOf, elementUnder, realWait } from './lab';
import { plantLayout } from './kitPlant';
import { G } from '../../../src/state';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { goTo } from '../../../src/game/village';
import type { Lab } from './lab';
import { touchMode, type TouchFound } from './uiTouch';
import type { FolkId } from '../../../src/ui/guide/folkPortraits';

/** the canary's problem, and what it plants */
export const TALK_CANARY = { name: 'the talk leaves the window', what: 'the talk twice the window\'s height' };
/** the most frames his library may take to open, and those the talk's camera is given to fly to him */
const ROOM_FRAMES = 600;
const FLOWN = 90;
/** the least height of a reply on touch (css px): a finger's */
const FINGER_PX = 32;
/** the most real time his portrait may take to be made behind the lobby (ms): its compile and encoding run on the
 *  browser's own time, between the lab's frames */
const PORTRAIT_MS = 20000;

/** Frames on, each with a little of the browser's own time, till `id`'s portrait is made behind the lobby (Brother
 *  Hollis's, or another of the folk's); how many. */
export async function portraitWaited(lab: Lab, id: FolkId = 'scholar'): Promise<number> {
  const giveUp = window.__labClock.realNow() + PORTRAIT_MS;
  // (asked for, as walking into his room asks for it: a state opening his card from elsewhere waited on nothing)
  void portrait(id);
  let frames = 0;
  while (!portraitMade(id)) {
    if (window.__labClock.realNow() > giveUp)
      throw new Error(`lab: his portrait was never made (${PORTRAIT_MS / 1000} s)`);
    await lab.step(1);
    await realWait(5);
    frames++;
  }
  return frames;
}

/** The talk opened as a hero past wave 10 opens it; on touch, in touch mode first. */
export async function openTalkState(lab: Lab, touch: boolean): Promise<void> {
  if (touch) {
    await touchMode(lab);
    // (the tap that puts the page in touch mode walks him to what it lands on in the village: the Party Board, whose
    // co-op dialog then opened over the talk and asked the relay's health. He stays where he stands.)
    goTo(G.player.pos.x, G.player.pos.z);
  }
  // (in his library, whose room the talk's camera is in)
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', ROOM_FRAMES, 'the library never opened');
  delete G.profile.talk;
  Object.assign(G.profile.records, {
    runs: Math.max(1, G.profile.records.runs),
    bestWave: Math.max(10, G.profile.records.bestWave),
  });
  openTalk('scholar');
  // (the camera flown to him)
  await lab.step(FLOWN);
}

/** Close the villager conversation fixture. */
export function closeTalkState(): void {
  closeTalk();
  leaveRoom();
}

/** The screen, his words and every reply checked; with the canary, again with it twice the window's height. */
export async function talkShown(state: string, canary: boolean, lab: Lab): Promise<TouchFound> {
  const found = laidOut(state, state === 'talkTouch');
  if (!canary) return found;
  const box = document.querySelector<HTMLElement>('#talk .tk-box')!;
  const putBack = await plantLayout(lab, box, { height: innerHeight * 2 });
  const planted = laidOut(state, false);
  await putBack();
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

function laidOut(state: string, touch: boolean): TouchFound {
  const problems: string[] = [];
  const within = (r: DOMRect) =>
    r.width > 0 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  const box = boxOf(document.querySelector('#talk .tk-box')!);
  if (!within(box))
    problems.push(
      `${state}: ${TALK_CANARY.name} (${box.left.toFixed(0)},${box.top.toFixed(0)} to ${box.right.toFixed(0)},` +
      `${box.bottom.toFixed(0)})`
    );
  for (const what of ['.tk-name', '.tk-says']) {
    if (!within(boxOf(document.querySelector(`#talk ${what}`)!)))
      problems.push(`${state}: ${what} isn't shown within the window`);
  }
  // (a phone held sideways has the × for its way out, Leave drawn nowhere)
  const replies = [...document.querySelectorAll<HTMLElement>('#talk .tk-reply')]
    .filter((b) => !b.classList.contains('leave') || boxOf(b).width > 0);
  // (with a greeting of one line, the replies came up under the × in the card's corner)
  const close = boxOf(document.querySelector('#talk .tk-close')!);
  let shortest = Infinity;
  for (const b of replies) {
    const r = boxOf(b), name = b.querySelector('.tx')?.textContent ?? '';
    shortest = Math.min(shortest, r.height);
    if (r.left < close.right && r.right > close.left && r.top < close.bottom - 0.5 && r.bottom > close.top) {
      problems.push(`${state}: the reply "${name}" lies under the ×`);
    }
    if (!within(r)) problems.push(`${state}: the reply "${name}" leaves the window`);
    else if (elementUnder(r.left + r.width / 2, r.top + r.height / 2)?.closest('.tk-reply') !== b) {
      problems.push(`${state}: the reply "${name}" isn't the element at its middle`);
    }
    if (touch && r.height < FINGER_PX)
      problems.push(
        `${state}: the reply "${name}" is ${r.height.toFixed(0)} css px tall (a finger's ${FINGER_PX})`
      );
  }
  if (!replies.length) problems.push(`${state}: no reply offered to a hero with the hunt to take`);
  const lines = [
    `  the screen ${box.width.toFixed(0)}x${box.height.toFixed(0)} css px at ${box.left.toFixed(0)},` +
    `${box.top.toFixed(0)}, ` +
      `${replies.length} replies, the shortest ${shortest.toFixed(0)} css px tall`,
  ];
  return { lines, problems };
}
