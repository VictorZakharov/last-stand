// Odo's talk as `lab merchant` and `lab decor` go through it (data/talk.ts `ODO`; from Victor's review of #1076:
// his trade and his curios are reached through his talk, a curio on his stand used walking the hero to his counter to
// ask of it): his lines shown to their end by the game's own frames, then a reply picked by its words, clicked where
// it's drawn, as a player picks it.
import type { Lab } from './lab';
import { talkAnswerable, talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';

/** the most frames his lines may take to show, and the frames a reply is given after it's clicked */
const REVEAL_MOST = 900;
const AFTER_PICK = 6;

/** What his talk shows now: whether it's up, the node it's at, his lines and the replies offered. */
export interface TalkShown {
  open: boolean;
  node: string;
  says: string[];
  replies: string[];
}

/** The talk as it shows now. */
export function talkShown(): TalkShown {
  const says = [...document.querySelectorAll('#talk .tk-says p')].map((p) => p.textContent ?? '');
  const replies = [...document.querySelectorAll('#talk button[data-reply]')].map((b) => b.textContent ?? '');
  return { open: talkOpen(), node: talkNode(), says, replies };
}

/** His lines stepped through to their end; false where they never all showed. */
export async function talkRevealed(lab: Lab): Promise<boolean> {
  let frames = 0;
  while (talkOpen() && !talkAnswerable() && frames < REVEAL_MOST) {
    await lab.step(1);
    frames++;
  }
  return talkAnswerable();
}

/** The reply whose words hold `words` clicked where it's drawn, once his lines have all shown; false where there's
 *  none such. */
export async function pickReply(lab: Lab, words: string): Promise<boolean> {
  if (!(await talkRevealed(lab))) return false;
  const button = [...document.querySelectorAll<HTMLElement>('#talk button[data-reply]')]
    .find((b) => (b.textContent ?? '').includes(words));
  if (!button) return false;
  await lab.clickOn(button);
  await lab.step(AFTER_PICK);
  return true;
}
