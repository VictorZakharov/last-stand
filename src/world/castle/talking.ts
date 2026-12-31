// Which of the castle's folk the hero is talking to (told by ui/screens/talk as a talk opens and ends; company.ts reads it:
// they stop where they are and look into the talk's camera), and where each of them is. A module of its own, so the talk
// brings none of the castle with it.
import type { SpeechPose } from '../../audio/hollis/poses';
import type { CastleSpeaker } from '../../data/castle';
import type { Node } from '../../engine/api/index.ts';

/** the id of the one talked to (data/castle.ts), or anyone else's, or null */
export const castleTalk: { with: string | null; voice?: (who: CastleSpeaker, dt?: number) => SpeechPose } = { with: null };

/** each of them by id, once they're in their place: the talk's camera follows them (game/folkPlaces.ts) */
export const castleBodies = new Map<string, Node>();
/** Voice positions follow the head, including on stairs and while seated. */
export const castleHeads = new Map<string, Node>();
