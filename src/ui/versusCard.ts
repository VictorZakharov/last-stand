// What a portal's card says in a Versus room (ui/villageCard.ts): the mode the run will be and who plays it, in
// numbers (from play: "portal dialog/pane should say something like Play Versus against AI, or whatever the currently
// selected option is, maybe we need to show some stats who is playing against whom there, at least numbers"). The
// heroes are the room's hero players, and its AI heroes fill the places they leave, as the run's start fills them
// (net/session.ts's `takePortal` reply); the foes' side is the room's foe players.
import { AI_LEVELS } from '../data/aiHeroes';
import { VERSUS, onMobSide, sideOf, versusOn, versusRoom } from '../net/versus';
import { session } from '../net/session';

/** How many of the room play each side now, this game's player counted. */
export interface VersusSides {
  /** the room's players on the heroes' side */
  heroes: number;
  /** the AI heroes the run would bring, filling the heroes' places left */
  ai: number;
  /** the room's players on the foes' side */
  foes: number;
}

/** The room's sides as a run begun now would have them. */
export function versusSides(): VersusSides {
  let heroes = sideOf() === 'hero' ? 1 : 0;
  let foes = 1 - heroes;
  for (const peer of session.peers.values()) {
    if (onMobSide(peer.id)) foes++;
    else heroes++;
  }
  const ai = Math.max(0, Math.min(versusRoom.ai, VERSUS.heroes - heroes));
  return { heroes, ai, foes };
}

/** `count` of `one`, its plural an s (a hero, 2 heroes). */
const counted = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

/** The card's line for a Versus room (null: not in one), as "Versus against AI: 4 foe players against 1 AI hero". */
export function versusCardLine(): string | null {
  if (!versusOn()) return null;
  const { heroes, ai, foes } = versusSides();
  const level = AI_LEVELS[versusRoom.level].label;
  const mode = heroes === 0 && ai > 0 ? 'Versus against AI' : 'Versus';
  const side: string[] = [];
  if (heroes) side.push(counted(heroes, 'hero player'));
  if (ai) side.push(`${counted(ai, 'AI hero', 'AI heroes')} (${level})`);
  const heroSide = side.join(' and ') || 'no heroes';
  return `${mode}: ${heroSide} against ${foes ? counted(foes, 'foe player') : 'the foes alone'}.`;
}
