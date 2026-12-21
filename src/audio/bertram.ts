// Bertram remembers his place in each story, including across visits on this save.
import type { Profile } from '../types';
import type { BrewId } from '../data/tavern';
import type { ChessLine } from '../chess/hollis';
import { recording, type BertramLine } from './bertram/poses';
import { playVoice } from './speech';

type Memory = NonNullable<Profile['talk']>[string];

export function nextTake(memory: Memory, topic: string, count: number): number {
  const next = memory.next ??= {};
  const i = next[topic] ?? 0;
  next[topic] = (i + 1) % count;
  return i;
}

export function tell(line: BertramLine): void {
  playVoice('bertram', 'talk', recording(line));
}

export function serve(memory: Memory, drink: BrewId): void {
  const variant = nextTake(memory, drink, 2) ? 2 : 1;
  playVoice('bertram', 'order', recording(`${drink}${variant}`));
}

// The commentator already limits each event to once per game. Rotate the common
// calls across games and skip alternate occurrences of one-off jokes.
export function atBoard(profile: Profile, event: ChessLine, offerRematch: boolean): void {
  const memory = (profile.talk ??= {}).keeper ??= { visits: 0, heard: [] };
  let line: BertramLine;
  switch (event) {
    case 'white': case 'black': case 'check': case 'checked': case 'mate': case 'lost':
      line = `${event}${nextTake(memory, event, 2) ? 2 : 1}`;
      break;
    case 'accept': case 'decline': case 'resign': case 'draw':
      line = event;
      break;
    default:
      if (nextTake(memory, event, 2)) return;
      line = event;
  }
  const again = offerRematch && !nextTake(memory, 'rematch', 2);
  playVoice('bertram', 'chess', recording(line),
    again ? recording(nextTake(memory, 'again', 2) ? 'again2' : 'again1') : undefined);
}
