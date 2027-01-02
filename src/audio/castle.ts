// Highwarden's conversations share the voice channel with the village. Only the selected line is fetched.
import { CASTLE_SPEAKERS } from '../data/castleTalk';
import { captionPose } from '../game/neighbourSpeech';
import { castleTalk } from '../world/castle/talking';
import { lineName } from './castle/line';
import { dialogueReader } from './dialogueReader';
import { said, type TrackOf } from './lips';
import { hush, playVoice, speechPose, type Recording } from './speech';
import { audioFiles } from './recording';

const urls = import.meta.glob<string>('./castle/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });

// The on-stage body reads only the currently playing voice's clock, including
// the delay while a line downloads or a cancelled question falls silent.
castleTalk.voice = speechPose;

export function castleRecording(stem: string): Recording | undefined {
  const path = `./castle/${stem}`;
  const files = audioFiles(urls, path);
  if (!files.url) return;
  const take = said('castle', stem as TrackOf<'castle'>, [0.26, 0.08]);
  return { ...files, said: take };
}

export function castleReply(id: string, caption?: string): void {
  castleTalk.voice = speechPose;
  if (!caption || !Object.hasOwn(CASTLE_SPEAKERS, id)) return hush('talk');
  const recording = castleRecording(lineName(id, caption));
  if (!recording) {
    const pose = captionPose(caption, () => dialogueReader.active('talk') ? dialogueReader.progress('talk', 0) : undefined);
    castleTalk.voice = (who, dt = 0) => who === id ? pose(dt) : speechPose(who);
    return hush('talk');
  }
  playVoice(id as keyof typeof CASTLE_SPEAKERS, 'talk', recording);
}
