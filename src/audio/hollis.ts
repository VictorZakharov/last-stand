// Only URLs and pose cues ship in the bundle. A missing clip leaves the card and game usable.
import { playVoice, speechPose, type Recording } from './speech';
export { hush, speechPose } from './speech';
import type { TalkContext } from '../data/talk';
import { takes } from './hollis/poses';
import { said, type Take } from './lips';
import { voiceFiles } from './voiceDecode';

export type HollisLine = keyof typeof takes;
const urls = import.meta.glob<string>('./hollis/*.{mp3,webm}', { eager: true, query: '?url&no-inline', import: 'default' });
export const clips = Object.fromEntries(Object.keys(takes).map(id => [id, urls[`./hollis/${id}.webm`]]));

export function reply(node: string, c: TalkContext): HollisLine | null {
  const full = c.challengeCount === c.challengeNeed;
  switch (node) {
    case 'quest': return c.questStarted ? 'hunt' : 'quest';
    case 'challengeHand': return full ? 'fullHand' : 'challengeHand';
    case 'challenges': return c.challengeDone ? (full ? 'full' : 'stones') : c.challengeReady ? 'ready' : 'challenges';
    case 'ruins': return c.ruinsSeen ? 'ruinsSeen' : 'ruins';
    case 'ruinsOn': return c.trialsFound ? 'ruinsFound' : c.ruinsOpen ? 'ruinsOpen' : 'ruinsOn';
    // The key scene and the medallion story already use key and stones.
    case 'key': return 'sunkenKey';
    case 'stones': return 'wallStones';
    case 'below': case 'door': case 'hub': case 'keyGiven': case 'notYet':
    case 'pages': case 'pagesReward': case 'pagesWhere': case 'pen': case 'sealer':
    case 'none': case 'questHand': case 'questDone': case 'chess':
    case 'self': case 'village': case 'rumour': return node;
    default: return null;
  }
}

export const mouthOpen = (): number => speechPose().open;
export const recording = (line: HollisLine): Recording => ({
  ...voiceFiles(urls, `./hollis/${line}`),
  mood: (takes[line] as Take)[2],
  said: said('hollis', line, takes[line]),
});

export function speak(scene: 'talk' | 'chess', line: HollisLine | null, after?: HollisLine): void {
  playVoice('scholar', scene, line && recording(line), after && recording(after));
}
