import { effectsBus } from '../core/audio';
import { FAREWELL, TALK } from '../world/swordTalk';
import { ForgeDialogue } from './forgeDialogue';

const recordings = import.meta.glob<string>('./forge/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });
export const forgeDialogue = new ForgeDialogue([...TALK, ...FAREWELL], recordings, effectsBus);
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) forgeDialogue.stop(); });
}
