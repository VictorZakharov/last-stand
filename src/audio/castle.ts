// Highwarden's conversations share the voice channel with the village. Only the selected line is fetched.
import { CASTLE_SPEAKERS } from '../data/castleTalk';
import { lineName } from './castle/line';
import { rest } from './hollis/poses';
import type { Said } from './lips';
import { hush, playVoice } from './speech';
import { voiceFiles } from './voiceDecode';

const urls = import.meta.glob<string>('./castle/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });

/** their mouths keep still: none of their recordings has a track yet (lips.ts) */
const STILL: Said = { pose: () => rest, words: () => null };

export function castleReply(id: string, caption?: string): void {
  if (!caption || !Object.hasOwn(CASTLE_SPEAKERS, id)) return hush('talk');
  const path = `./castle/${lineName(id, caption)}`;
  const files = voiceFiles(urls, path);
  if (!files.url) return hush('talk');
  playVoice(id as keyof typeof CASTLE_SPEAKERS, 'talk', { ...files, said: STILL });
}
