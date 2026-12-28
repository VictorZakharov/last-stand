import { createKit } from '../../core/materials';
import { CASTLE_FOLK, CASTLE_HANDS } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { KEEP_FOLK, KEEP_HANDS } from '../../data/castleKeep';
import { handSkin } from '../../entities/models/head';
import { markRoom } from '../roomMarks';
import type { Order } from './clothes.worker';
import type { Cut } from './dress';
import { DARK, LOOKS } from './looks';
import { ARCHERS_POST, HALL_WATCH_POST, PORTER_POST, postOf, PRACTICE, type Role, SUPPLY_POST } from './outfit';

const keyOf = (id: Role, post: number, colour?: number) => `${id}/${post}/${colour ?? 0}`;
const ready = new Map<string, Cut>();
const wanted = new Set<string>();
let worker: Worker | undefined;
let indoors = false, keepQueued = false;
let used = 0, asked = 0;

/** Queue the keep behind the ward's dressing. Neither room waits for a late
 *  pattern, and each gets its own cuts even when the roles overlap. */
export function cutClothes(keep = false): void {
  if (typeof Worker === 'undefined' || navigator.hardwareConcurrency < 6) return;
  if (worker) {
    if (keep && !indoors) keepQueued = true;
    return;
  }
  indoors = keep;
  const orders: Order[] = [];
  const order = (id: Role, post: number, colour?: number) => {
    const key = keyOf(id, post, colour);
    if (wanted.has(key)) return;
    const { head } = LOOKS[id];
    const skin = head ? handSkin(createKit(0xffc27a), head.who).color.getHex() : DARK;
    wanted.add(key);
    orders.push({ id, post, colour, key, skin });
  };
  if (keep) order('guard', HALL_WATCH_POST);
  else for (const colour of PRACTICE) order('recruit', 0, colour);
  for (const { livery, round, up = 0, bow } of keep ? KEEP_HANDS : CASTLE_HANDS) {
    order(livery, bow ? ARCHERS_POST : postOf(livery, round[0].at[0], up, round.length > 1, keep));
  }
  for (const { id, round, up = 0 } of keep ? KEEP_FOLK : [...CASTLE_FOLK, ...GARDEN_FOLK]) {
    order(id, postOf(id, round[0].at[0], up, round.length > 1, keep));
  }
  if (!keep) {
    order('stablehand', SUPPLY_POST);
    order('chronicler', SUPPLY_POST);
  }
  for (const id of ['carrier', 'quartermaster'] as const) {
    order(id, keep ? PORTER_POST.kitchen : PORTER_POST.ward);
  }
  try {
    worker = new Worker(new URL('./clothes.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { key, cut } }: MessageEvent<{ key: string; cut: Cut }>) => {
      if (wanted.has(key)) ready.set(key, cut);
    };
    worker.onerror = worker.onmessageerror = () => finishClothes(keep);
    worker.postMessage(orders);
  } catch { finishClothes(keep); }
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

export function finishClothes(keep = false): void {
  if (keep !== indoors) {
    if (keep) keepQueued = false;
    return;
  }
  if (worker) markRoom(keep ? 'castleKeep' : 'castle', `clothes prepared ${used}/${asked}`);
  used = asked = 0;
  worker?.terminate();
  worker = undefined;
  wanted.clear();
  ready.clear();
  if (keepQueued) {
    keepQueued = false;
    cutClothes(true);
  }
}
