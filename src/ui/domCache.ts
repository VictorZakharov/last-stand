// Cached `document.getElementById` lookups for static HUD/screen roots, avoiding per-frame CSS selector parsing
// (`document.querySelector`) while remaining safe if a test harness ever replaces a node (`isConnected` check).

const byId = new Map<string, { el: HTMLElement; list: DOMTokenList }>();

/** Returns the static element with `id`, caching the reference while it remains connected to the document. */
export function cachedId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  const hit = byId.get(id);
  if (hit && hit.el.isConnected) return hit.el as T;
  const el = document.getElementById(id);
  if (el) byId.set(id, { el, list: el.classList });
  else if (hit) byId.delete(id);
  return el as T | null;
}

/** Whether the static root `#id` is currently shown (connected and without the `.hidden` class). */
export function idOpen(id: string): boolean {
  const hit = byId.get(id);
  if (hit && hit.el.isConnected) return !hit.list.contains('hidden');
  const el = document.getElementById(id);
  if (!el) {
    if (hit) byId.delete(id);
    return false;
  }
  const list = el.classList;
  byId.set(id, { el, list });
  return !list.contains('hidden');
}
