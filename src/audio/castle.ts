// Highwarden's conversations share the voice channel with the village. Only the selected line is fetched.
import { CASTLE_SPEAKERS } from '../data/castleTalk';
import { lineName } from './castle/line';
import { rest } from './hollis/poses';
import { hush, playVoice } from './speech';

const urls = import.meta.glob<string>('./castle/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });

export function castleReply(id: string, caption?: string): void {
  if (!caption || !Object.hasOwn(CASTLE_SPEAKERS, id)) return hush('talk');
  const path = `./castle/${lineName(id, caption)}`;
  const url = urls[path + '.mp3'], opus = urls[path + '.webm'];
  if (!url) return hush('talk');
  playVoice(id as keyof typeof CASTLE_SPEAKERS, 'talk', { url, opus, pose: () => () => rest });
}
