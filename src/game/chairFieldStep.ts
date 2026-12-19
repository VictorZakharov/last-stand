// The chair field's step in the game's frame (PR 1537's demonstration): all of its game the page's main bundle holds.
// Its way in, the tape's countdown back and the chairs as obstacles (game/chairFieldGo.ts and what it steps) are a
// chunk of their own, fetched where the address asks for the field, or as its room's build begins (its life's `ahead`,
// world/roomLives/chairs.ts, so the chairs stand in his way from his first step in).
import { G } from '../state';
import { chairFieldWanted } from '../engine/chairFieldGate';

type Go = typeof import('./chairFieldGo');

let go: Go | null = null;
let coming: Promise<void> | null = null;

/** The field's game fetched, once: kept when it comes. */
export function chairFieldGame(): Promise<void> {
  coming ??= import('./chairFieldGo').then((module) => { go = module; });
  return coming;
}

/** A frame of the game (main.ts): the field's own step, once its module is here. */
export function stepChairField(dt: number): void {
  if (!coming && (G.arena.room === 'chairs' || chairFieldWanted())) {
    chairFieldGame().catch((error: unknown) => console.error('chair field: its way in and out never came:', error));
  }
  go?.stepChairFieldGo(dt);
}
