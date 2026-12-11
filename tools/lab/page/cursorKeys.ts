// `lab cursor --parts keys`: Cmd and the keys held with it, as a Mac's browser hands them over (#535, from play:
// "Pressing Ctrl+S, Command+S, or Ctrl/Command with another key can sometimes leave movement stuck. The character
// keeps walking after all keys have been released"). With Cmd held, a Mac's browser sends the page no other key's
// keyup: W let go while Cmd is down, and the S of Cmd+S, are never heard let go. Played here: W held, Cmd pressed, S
// pressed with it, then W and S let go unheard and Cmd let go. Nothing may be left held, and S, a shortcut's, may
// never be held at all; W pressed again after is held as ever. The canary reads Cmd as before (`readMetaAsBefore`):
// S held under Cmd and both left held must be caught.
import { input, readMetaAsBefore } from '../../../src/core/input';

/** A key as the keyboard sends it to the page: its code, its key, whether Cmd is down with it. */
function send(type: 'keydown' | 'keyup', code: string, key: string, metaKey: boolean): void {
  window.dispatchEvent(new KeyboardEvent(type, { code, key, metaKey, bubbles: true }));
}

/** what the canary's plant must leave, named in the problem it causes */
export const KEYS_CANARY = 'left held after Cmd';

/** The part's lines and problems: read as each event is heard, with no frame of the lab's between them (its frames
 *  set the keys held to their own, `lab.ts`, and would let go of what the game left held). */
export function keysPart(canary: boolean): { text: string; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  readMetaAsBefore(canary);
  try {
    send('keydown', 'KeyW', 'w', false);
    const walking = input.down.has('w');
    send('keydown', 'MetaLeft', 'Meta', true);
    send('keydown', 'KeyS', 's', true);
    const sUnderCmd = input.down.has('s');
    // (W and S let go with Cmd down: a Mac's browser sends no keyup for either)
    send('keyup', 'MetaLeft', 'Meta', false);
    const left = [...input.down].filter((k) => k === 'w' || k === 's');
    send('keydown', 'KeyW', 'w', false);
    const again = input.down.has('w');
    send('keyup', 'KeyW', 'w', false);
    if (!walking) problems.push('keys: W pressed was never held');
    if (sUnderCmd) problems.push('keys: the S of Cmd+S held as a step while Cmd was down');
    if (left.length) problems.push(`keys: ${left.join(' and ').toUpperCase()} ${KEYS_CANARY} was let go`);
    if (!again) problems.push('keys: W pressed again after Cmd was never held');
    lines.push(`keys: W held, Cmd+S, Cmd let go: ${left.length ? `${left.join(', ')} still held` : 'nothing held'}`
      + `${sUnderCmd ? ', S held under Cmd' : ''}; W again ${again ? 'held' : 'not held'}`);
  } finally {
    readMetaAsBefore(false);
    input.down.clear();
    input.pressed.clear();
  }
  return { text: lines.join('\n'), problems };
}
