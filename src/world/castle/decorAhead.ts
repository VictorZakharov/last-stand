import type { Node } from '../../engine/api/index.ts';
import { markRoom } from '../roomMarks';
import { dress, type Shell } from './dressing';
import type { Yard } from './kit';
import { furnishings } from './place';
import { rest } from './rest';
import { restore, type Batch } from './sceneryData';
import { prepare } from './wardPrep';

let available: Batch[] | undefined;

export function decorAhead(): void {
  if (available || typeof Worker === 'undefined') return;
  const parts: Batch[] = [];
  available = parts;
  void prepare('decor', batch => { if (available === parts) parts.push(batch); });
}

/** Only the detached children cross. Use the original builders for any
 *  interactive pieces and for the whole job if the worker was refused. */
export type Stock = Map<string, Node>;
export function* takeDecor(yard: Yard, stock: Stock, last = false): Generator<void> {
  // Never stall entry on a late speculative worker.
  const batches = available?.splice(0) ?? [];
  markRoom('castleKeep', 'decor worker consumed ' + batches.length);
  if (last) available = undefined;
  for (const batch of batches) {
    try {
      const { group } = yield* restore(batch, yard.mats, undefined, undefined, true);
      for (const piece of group.children) stock.set(piece.userData.orderInKeep, piece);
    } catch (error) {
      markRoom('castleKeep', 'decor worker restore failed');
      console.warn('Highwarden furnishings:', error);
    }
    yield;
  }
}

export function* dressAhead(yard: Yard, shell: Shell, stock: Stock): Generator<void> {
  yield* takeDecor(yard, stock, true);
  const count = stock.size;
  yield* withDecor(yard, stock, 'lower', dress(yard, shell));
  markRoom('castleKeep', 'furnishings from worker ' + (count - stock.size));
}

export function* withDecor<T>(yard: Yard, stock: Stock, section: 'hall' | 'knights' | 'lower' | 'pages' | 'castellan' | 'guests' | 'riders' | 'beds' | 'linen' | 'music' | 'gallery',
    steps: Generator<void, T>): Generator<void, T> {
  let index = 0;
  if (stock.size) furnishings.set(yard.mats, (node, _builds, solid) => {
    const key = section + index++;
    const piece = stock.get(key);
    if (!piece || piece.name !== node.name) return;
    if (!!solid !== !!piece.userData.keepCircles) return;
    if ((solid || piece.userData.keepBounds) &&
        (!piece.position.equals(node.position) || Math.abs(piece.quaternion.dot(node.quaternion)) < 0.999999)) return;
    stock.delete(key);
    if (piece.userData.fixedSeat) {
      rest(node, piece.userData.fixedSeat);
      delete piece.userData.fixedSeat;
    }
    node.scale.copy(piece.scale);
    delete piece.userData.orderInKeep;
    Object.assign(node.userData, piece.userData);
    for (const part of [...piece.children]) node.add(part);
    return 'placed';
  });
  try { return yield* steps; }
  finally { furnishings.delete(yard.mats); }
}
