// `lab coop --scenarios down-touch`' raiser on its page (node/coopTouchRevive.mjs): the host, on a touch screen, walks
// by the move stick to the guest a foe brought down and holds a finger on the revive button the engine draws
// (`#btn-revive`, `followRevive` in src/ui/downedPanels.ts), never the E key: `down` and `down-host` hold E alone, and
// a phone's revive was never played (#1140). The finger goes down where the button is drawn as it shows, and is
// lifted as it goes. Its canary lets the held button go before every frame, as a game that never heard it would.
// It imports only what main has too, as `--ab` plays this page on main's tree.
import { G } from '../../../src/state';
import { holdRevive, touchReviving } from '../../../src/ui/coop';
import { boxOf, middleOf, type Lab } from './lab';
import { touchMode } from './uiTouch';

/** the finger held on the button (none of the game's other touches use it) */
const FINGER = 7;
/** where the mouse moves to end touch mode after the scenario, as shares of the window (two moves: one that moves) */
const MOUSE_AT = [{ x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 }];

/** What the raiser's game shows of the touch revive in a frame. */
export interface TouchReviveSample {
  /** the drawn revive button shows */
  shown: boolean;
  /** the game counts the button held (`touchReviving`) */
  held: boolean;
  /** the lab's finger is down on it */
  finger: boolean;
}

/** whether this page raises by touch in the scenario playing now */
let raising = false;
/** whether the lab's finger is down on the button */
let fingerDown = false;
/** the canary's hook, letting the button go before each frame */
let forgetting: (() => void) | null = null;

/** The drawn revive button's element, or null when the engine draws none now. */
function shownButton(): HTMLElement | null {
  const button = document.getElementById('btn-revive');
  if (!button) return null;
  const box = boxOf(button);
  return box.width > 0 && box.height > 0 ? button : null;
}

/**
 * This page set up for the scenario: `raiser`, it raises by touch, put in touch mode by a finger's tap on the world
 * as a player's first touch puts it; `canary`, the held button is let go before every frame.
 */
export async function touchReviveSetUp(lab: Lab, { raiser, canary }: { raiser: boolean; canary: boolean }) {
  raising = raiser;
  if (!raiser) return;
  await touchMode(lab);
  // (a tap on the world may set him walking to it)
  G.player.walkTo = null;
  if (!canary) return;
  forgetting = () => holdRevive(false);
  lab.beforeFrame.push(forgetting);
}

/** Before a turn's frames: the finger put down on the button as it shows, lifted as it goes. */
export async function touchReviveTurn(lab: Lab): Promise<void> {
  if (!raising) return;
  const button = shownButton();
  if (button && !fingerDown) {
    await lab.touchDown(middleOf(button), FINGER);
    fingerDown = true;
  } else if (!button && fingerDown) {
    await lab.touchUp(FINGER);
    fingerDown = false;
  }
}

/** What the raiser's game shows of it this frame (null on a page that doesn't raise by touch). */
export function touchReviveNow(): TouchReviveSample | null {
  if (!raising) return null;
  return { shown: shownButton() !== null, held: touchReviving(), finger: fingerDown };
}

/** After the scenario: the finger lifted, the canary's hook taken out and the page out of touch mode, by the mouse. */
export async function touchReviveEnd(lab: Lab): Promise<void> {
  if (!raising) return;
  raising = false;
  if (fingerDown) await lab.touchUp(FINGER);
  fingerDown = false;
  const at = forgetting ? lab.beforeFrame.indexOf(forgetting) : -1;
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  forgetting = null;
  for (const share of MOUSE_AT) await lab.mouseTo({ x: innerWidth * share.x, y: innerHeight * share.y });
}
