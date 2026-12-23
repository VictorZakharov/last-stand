// Shared reference-counted + bounded LRU pool of overlay Labels for UI panels: identical pictures (item icons,
// placeholders, padlocks) and short strings (`▲`, stash counts, bar labels) share one atlas slot and stay warm across
// rapid swaps (equip <-> stash, style toggles) instead of destroying, repainting, and re-uploading on every swap.
import { Label, onAtlasDrain, type LabelArt } from '../overlay/layer';
import type { TextStyle } from '../overlay/paint';
import type { Scaled } from './panel';

/** A pooled Label shared across panels with the same key and scale. */
export interface PooledLabel {
  readonly key: string;
  readonly label: Label;
  /** live panels holding a reference to this entry (seen or hidden) */
  refs: number;
  /** currently visible (`seen`) panels holding this entry's atlas slot */
  seenRefs: number;
}

/** maximum idle (unseen) entries kept warm in the atlas before evicting oldest-first: 1024 keeps a full 40-item
 *  inventory's tooltip lines warm across sweeps, while `onAtlasDrain` still frees all idle slots before any repack */
const IDLE_MOST = 1024;

const pool = new Map<string, PooledLabel>();
/** entries with `seenRefs === 0` that still hold a painted atlas slot, oldest first */
const idle = new Map<string, PooledLabel>();

/** Serialises `style` into a compact, collision-free cache key without JSON.stringify. */
export function textStyleKey(style: TextStyle): string {
  let k = `${style.face}|${style.size}|${style.weight ?? ''}|${style.italic ? 1 : 0}|${style.underline ? 1 : 0}|${style.color}|${style.spacing ?? ''}|${style.upper ? 1 : 0}|${style.line ?? ''}`;
  if (style.shadows?.length) {
    for (const s of style.shadows) k += `|${s.x},${s.y},${s.blur},${s.color}`;
  }
  return k;
}

/** Acquires (or creates) a pooled Label for `key` at `scaled`. Does not increment `seenRefs` until shown. */
export function acquireLabel(key: string, scaled: Scaled, art: LabelArt): PooledLabel {
  let entry = pool.get(key);
  if (entry) {
    entry.refs++;
    idle.delete(key);
    return entry;
  }
  const label = new Label(0);
  label.sizedBy = scaled;
  if (import.meta.env.DEV) label.about = key.slice(0, 160);
  label.show(art);
  entry = { key, label, refs: 1, seenRefs: 0 };
  pool.set(key, entry);
  return entry;
}

/** Notes that one panel referencing `entry` is now visible (`seen`). */
export function markPoolSeen(entry: PooledLabel): void {
  entry.seenRefs++;
  idle.delete(entry.key);
}

/** Notes that one panel referencing `entry` is no longer visible (`seen`). Keeps its slot warm in the LRU if unused. */
export function markPoolHidden(entry: PooledLabel): void {
  if (entry.seenRefs > 0) entry.seenRefs--;
  if (entry.seenRefs === 0) parkOrDrop(entry);
}

/** Releases a panel's reference to `entry` (panel removed, silenced, or switched to another key). */
export function releaseLabel(entry: PooledLabel, wasSeen: boolean): void {
  if (entry.refs > 0) entry.refs--;
  if (wasSeen && entry.seenRefs > 0) entry.seenRefs--;
  if (entry.seenRefs === 0) parkOrDrop(entry);
}

/** Moves an unseen entry into the warm LRU if it holds an atlas slot, or drops it immediately if unreferenced. */
function parkOrDrop(entry: PooledLabel): void {
  if (entry.label.slot) {
    idle.delete(entry.key);
    idle.set(entry.key, entry);
    while (idle.size > IDLE_MOST) {
      const oldest = idle.values().next().value!;
      idle.delete(oldest.key);
      oldest.label.release();
      if (oldest.refs === 0) {
        oldest.label.remove();
        pool.delete(oldest.key);
      }
    }
    return;
  }
  idle.delete(entry.key);
  if (entry.refs === 0) {
    entry.label.remove();
    pool.delete(entry.key);
  }
}

/** Pre-warms a pooled Label into the idle LRU at `paintRatio` so first-time swaps (e.g. switching weapon styles)
 *  hit the atlas without painting or uploading on the swap frame. Returns true if it painted this call. */
export function warmPooledLabel(key: string, scaled: Scaled, art: LabelArt, paintRatio: number): boolean {
  if (paintRatio <= 0) return false;
  let entry = pool.get(key);
  if (entry?.label.slot && entry.label.painted === paintRatio) return false;
  if (!entry) {
    const label = new Label(0);
    label.sizedBy = scaled;
    if (import.meta.env.DEV) label.about = key.slice(0, 160);
    label.show(art);
    entry = { key, label, refs: 0, seenRefs: 0 };
    pool.set(key, entry);
  }
  entry.label.paint(paintRatio);
  if (entry.seenRefs === 0) parkOrDrop(entry);
  return entry.label.painted === paintRatio;
}

/** Frees all warm idle slots before an atlas repack or resize so unused cache entries never crowd or move on repack. */
export function drainIdleLabels(): void {
  if (!idle.size) return;
  for (const entry of idle.values()) {
    entry.label.release();
    if (entry.refs === 0) {
      entry.label.remove();
      pool.delete(entry.key);
    }
  }
  idle.clear();
}

onAtlasDrain(drainIdleLabels);
