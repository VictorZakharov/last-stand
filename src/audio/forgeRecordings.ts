import { effectsBus } from '../core/audio';
import { on } from '../events';
import { FAREWELL, TALK } from '../world/swordTalk';
import { ForgeDialogue } from './forgeDialogue';
import { VoiceRoom } from './voiceRoom';
import { spaceAt } from './voiceSpace';

const recordings = import.meta.glob<string>('./forge/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });
export const forgeDialogue = new ForgeDialogue([...TALK, ...FAREWELL], recordings, effectsBus,
  (room, out) => new VoiceRoom(room, room ? spaceAt(room, 0, 0, 0) ?? null : null, out));
on('roomShown', () => forgeDialogue.stop());
on('hallShown', () => forgeDialogue.stop());
on('biomeChanged', () => forgeDialogue.stop());
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) forgeDialogue.stop(); });
}
