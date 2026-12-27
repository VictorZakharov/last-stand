import type { Node } from '../../engine/api/index.ts';
import { markRoom } from '../roomMarks';
import { dress, type Shell } from './dressing';
import type { Yard } from './kit';
import { furnishings } from './place';
import { rest } from './rest';
import { restore, type Batch } from './sceneryData';
import { prepare } from './wardPrep';

let pending: Promise<Batch | null> | undefined;

let available: Batch | null = null;

export function decorAhead(): void {
  if (pending || typeof Worker === 'undefined') return;
  const task = pending = prepare('decor');
  void task.then(batch => { if (pending === task) available = batch; });
}

/** Only the detached children cross. Use the original builders for any
 *  interactive pieces and for the whole job if the worker was refused. */
export type Stock = Map<string, Node>;
export function* dressAhead(yard: Yard, shell: Shell): Generator<void, Stock> {
  // Never stall entry on a late speculative worker.
  const batch = available;
  available = null;
  pending = undefined;
  const stock: Stock = new Map();
  if (batch) {
    try {
      const { group } = yield* restore(batch, yard.mats, undefined, undefined, true);
      for (const piece of group.children) stock.set(piece.userData.orderInKeep, piece);
    } catch (error) {
      console.warn('Highwarden furnishings:', error);
    }
  }
  const count = stock.size;
  yield* withDecor(yard, stock, 'lower', dress(yard, shell));
  markRoom('castleKeep', 'furnishings from worker ' + (count - stock.size));
  return stock;
}

export function* withDecor(yard: Yard, stock: Stock, section: 'lower' | 'pages' | 'guests',
    steps: Generator<void>): Generator<void> {
  let index = 0;
  if (stock.size) furnishings.set(yard.mats, node => {
    const key = section + index++;
    const piece = stock.get(key);
    if (!piece || piece.name !== node.name) return;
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
  try { yield* steps; }
  finally { furnishings.delete(yard.mats); }
}
