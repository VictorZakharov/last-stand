// What holds a hero to a book (the library's studies, game/study.ts), asked by the player's input and pose
// (entities/player.ts): while he reads he stands where he is, and his arms, head and back are laid over his model's pose
// as he holds the book and reads it. A module that imports nothing at run time, so the player needn't bring the
// study's code in: its module sets its own as it loads.
import type { Player } from './player';
import type { Relaxed } from '../world/seats';

export const heroReading: {
  /** whether hero `p` stands reading (his keys move and cast nothing: they ask whether he leaves his studies) */
  holds(p: Player): boolean;
  /** whether hero `p` keeps the way his reading faces him, the view through his eyes turning him not at all (#964) */
  keepsFacing(p: Player): boolean;
  /** his reading laid over the pose his model has just taken (`dt` the time it was posed for) */
  pose(p: Player, dt: number): void;
  /** what hero `p` stands nearer than his body's room while he studies (the cases' fronts, as near as Hollis), or none */
  relaxed(p: Player): Relaxed | null;
} = { holds: () => false, keepsFacing: () => false, pose: () => undefined, relaxed: () => null };
