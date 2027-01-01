// The scenes' recordings, which play outside a talk and hold several lines each: whose voice, where, and the words.
import { join, resolve } from 'node:path';
import { wordsOf, type Line } from './script.ts';

const AUDIO = resolve(import.meta.dirname, '../../src/audio');

const scene = (id: string, speaker: Line['speaker'], path: string, text: string): Line =>
  ({ speaker, id, path: join(AUDIO, path), ...wordsOf(text),
    fallback: path.endsWith('.webm') ? join(AUDIO, path.slice(0, -5) + '.mp3') : undefined });

/** The key's (`game/keyScene.ts`), the medallion's (`ui/screens/artifact/handOver.ts`) and Bertram's welcome
 *  (`ui/screens/talk/keeperWelcome.ts`). */
export const SCENES: readonly Line[] = [
  scene('key', 'hollis', 'sounds/hollis-dialogue.webm', 'Here you are. Oh, you thought this was the key? [chuckles] '
    + 'That one just opens the fireplace. This is the sunken key. When you turn it... stand back.'),
  scene('medallion', 'hollis', 'music/hollis-voice.mp3', "Forty winters, and no one's ever asked to borrow this book. "
    + "A good place for a vault, wouldn't you say? [chuckles] There you are. The Marshal's medallion. Watch the rim. "
    + 'It remembers your victories. Each new challenge won at the War Table lights one stone. Each stone gives all '
    + "your heroes one percent more maximum energy. Take it. You've earned that light."),
  scene('welcome', 'bertram', 'bertram-welcome.webm', 'Welcome, my friend. Lovely to see a new face in here. '
    + "You look like you could use a drink. It's on the house. Ale to keep you standing. Cider to keep you moving. "
    + 'Bitter if you mean to hit hard. My father called it bad business. I call it looking after my regulars.'),
];
