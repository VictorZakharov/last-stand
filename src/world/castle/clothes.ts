import { createKit } from '../../core/materials';
import { CASTLE_FOLK, CASTLE_HANDS } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { handSkin } from '../../entities/models/head';
import { markRoom } from '../roomMarks';
import type { Order } from './clothes.worker';
import type { Cut } from './dress';
import { DARK, LOOKS } from './looks';
import { ARCHERS_POST, postOf, PRACTICE, type Role } from './outfit';

const keyOf = (id: Role, post: number, colour?: number) => `${id}/${post}/${colour ?? 0}`;
const ready = new Map<string, Cut>();
const wanted = new Set<string>();
let worker: Worker | undefined;
let used = 0, asked = 0;

/** A single batch overlaps the scenery. Never wait for a late pattern. The same recipe runs on
 *  the page for a missing piece, the studio, and the keep's own people. */
export function cutClothes(): void {
  if (typeof Worker === 'undefined' || navigator.hardwareConcurrency < 6 || worker) return;
  const orders: Order[] = [];
  const order = (id: Role, post: number, colour?: number) => {
    const key = keyOf(id, post, colour);
    if (wanted.has(key)) return;
    const { head } = LOOKS[id];
    const skin = head ? handSkin(createKit(0xffc27a), head.who).color.getHex() : DARK;
    wanted.add(key);
    orders.push({ id, post, colour, key, skin });
  };
  for (const colour of PRACTICE) order('recruit', 0, colour);
  for (const { livery, round, up = 0, bow } of CASTLE_HANDS) {
    order(livery, bow ? ARCHERS_POST : postOf(livery, round[0].at[0], up, round.length > 1, false));
  }
  for (const { id, round } of [...CASTLE_FOLK, ...GARDEN_FOLK]) order(id, postOf(id, round[0].at[0], 0, round.length > 1, false));
  try {
    worker = new Worker(new URL('./clothes.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { key, cut } }: MessageEvent<{ key: string; cut: Cut }>) => {
      if (wanted.has(key)) ready.set(key, cut);
    };
    worker.onerror = worker.onmessageerror = finishClothes;
    worker.postMessage(orders);
  } catch { finishClothes(); }
}

export function takeClothes(id: Role, post: number, colour?: number): Cut | undefined {
  const key = keyOf(id, post, colour);
  wanted.delete(key);
  const cut = ready.get(key);
  if (worker) {
    asked++;
    if (cut) used++;
  }
  return cut;
}

export function finishClothes(): void {
  if (worker) markRoom('castle', `clothes prepared ${used}/${asked}`);
  used = asked = 0;
  worker?.terminate();
  worker = undefined;
  wanted.clear();
  ready.clear();
}
