// Which of the castle's folk the hero is talking to (told by ui/screens/talk as a talk opens and ends; life.ts reads it:
// they stop where they are and face him). A module of its own, so the talk's screen brings none of the castle with it.
import type { CastleSpeaker } from '../../data/castle';
import type { Sitter } from '../../ui/guide/folkPortraits';

/** the id of the one talked to (data/castle.ts), or anyone else's, or null */
export const castleTalk: { with: string | null } = { with: null };

/** How one of them is built for their portrait (ui/guide/folkPortraits.ts), given by the castle as it seats them
 *  (company.ts): null till then, and for one whose head isn't made yet. */
export const castleSitters: { of: ((id: CastleSpeaker) => Generator<void, Sitter, undefined> | null) | null } = { of: null };
