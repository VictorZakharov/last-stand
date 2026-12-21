// Only URLs and pose cues ship in the bundle. A missing clip leaves the card and game usable.
import { articulate, playVoice, speechPose, type Recording } from './speech';
export { hush, speechPose } from './speech';
import type { TalkContext } from '../data/talk';
import { performanceOf } from './hollis/poses';

export const clips = {
  accept: new URL('./hollis/accept.mp3', import.meta.url).href,
  again: new URL('./hollis/again.mp3', import.meta.url).href,
  arrive1: new URL('./hollis/arrive1.mp3', import.meta.url).href,
  arrive2: new URL('./hollis/arrive2.mp3', import.meta.url).href,
  arrive3: new URL('./hollis/arrive3.mp3', import.meta.url).href,
  black: new URL('./hollis/black.mp3', import.meta.url).href,
  brilliant: new URL('./hollis/brilliant.mp3', import.meta.url).href,
  castle: new URL('./hollis/castle.mp3', import.meta.url).href,
  challengeHand: new URL('./hollis/challengeHand.mp3', import.meta.url).href,
  challenges: new URL('./hollis/challenges.mp3', import.meta.url).href,
  check: new URL('./hollis/check.mp3', import.meta.url).href,
  checked: new URL('./hollis/checked.mp3', import.meta.url).href,
  chess: new URL('./hollis/chess.mp3', import.meta.url).href,
  decline: new URL('./hollis/decline.mp3', import.meta.url).href,
  draw: new URL('./hollis/draw.mp3', import.meta.url).href,
  full: new URL('./hollis/full.mp3', import.meta.url).href,
  fullHand: new URL('./hollis/fullHand.mp3', import.meta.url).href,
  goodbye: new URL('./hollis/goodbye.mp3', import.meta.url).href,
  hold1: new URL('./hollis/hold1.mp3', import.meta.url).href,
  hold2: new URL('./hollis/hold2.mp3', import.meta.url).href,
  hunt: new URL('./hollis/hunt.mp3', import.meta.url).href,
  leave1: new URL('./hollis/leave1.mp3', import.meta.url).href,
  leave2: new URL('./hollis/leave2.mp3', import.meta.url).href,
  leave3: new URL('./hollis/leave3.mp3', import.meta.url).href,
  lost: new URL('./hollis/lost.mp3', import.meta.url).href,
  mate: new URL('./hollis/mate.mp3', import.meta.url).href,
  none: new URL('./hollis/none.mp3', import.meta.url).href,
  promote: new URL('./hollis/promote.mp3', import.meta.url).href,
  queen: new URL('./hollis/queen.mp3', import.meta.url).href,
  quest: new URL('./hollis/quest.mp3', import.meta.url).href,
  questDone: new URL('./hollis/questDone.mp3', import.meta.url).href,
  questHand: new URL('./hollis/questHand.mp3', import.meta.url).href,
  ready: new URL('./hollis/ready.mp3', import.meta.url).href,
  resign: new URL('./hollis/resign.mp3', import.meta.url).href,
  rumour: new URL('./hollis/rumour.mp3', import.meta.url).href,
  self: new URL('./hollis/self.mp3', import.meta.url).href,
  stones: new URL('./hollis/stones.mp3', import.meta.url).href,
  take: new URL('./hollis/take.mp3', import.meta.url).href,
  trade: new URL('./hollis/trade.mp3', import.meta.url).href,
  village: new URL('./hollis/village.mp3', import.meta.url).href,
  white: new URL('./hollis/white.mp3', import.meta.url).href,
};
export type HollisLine = keyof typeof clips;

export function reply(node: string, c: TalkContext): HollisLine | null {
  const full = c.challengeCount === c.challengeNeed;
  switch (node) {
    case 'quest': return c.questStarted ? 'hunt' : 'quest';
    case 'challengeHand': return full ? 'fullHand' : 'challengeHand';
    case 'challenges': return c.challengeDone ? (full ? 'full' : 'stones') : c.challengeReady ? 'ready' : 'challenges';
    case 'none': case 'questHand': case 'questDone': case 'chess':
    case 'self': case 'village': case 'rumour': return node;
    default: return null;
  }
}

export const articulation = (buffer: AudioBuffer, line: HollisLine) => articulate(buffer, performanceOf(line));
export const mouthOpen = (): number => speechPose().open;
export const recording = (line: HollisLine): Recording => ({ url: clips[line], pose: buffer => articulation(buffer, line) });

export function speak(scene: 'talk' | 'chess', line: HollisLine | null, after?: HollisLine): void {
  playVoice('scholar', scene, line && recording(line), after && recording(after));
}
