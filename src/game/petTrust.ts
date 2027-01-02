// The same small set travels with a save like a discovered place. A fright only outlasts a short walk.
import { G } from '../state';
import type { Player } from '../entities/player';
import type { Animal } from '../data/villageAnimals';
import { saveKey, saveSlot } from '../loot/saveSlots';
import { cloudTouched } from '../loot/cloud';
import { writeSeen } from '../loot/slotData';
import { onMessages } from '../net/messages';
import { heroesOutdoors, tellOutdoors } from '../net/villageLink';

const KEY = 'last-stand.pet-friends';
const names = ['dog', 'cat-0', 'cat-1'];
let loaded = 0;
let known = new Set<string>();
const scared = new WeakMap<Player, Map<string, number>>();
const visitors = new WeakMap<Player, { friends: number; wary: number; expires: number }>();
let nextNews = 0;

/** Coats distinguish the two cats even if their home or the order of animals changes. */
export function petId(a: Animal): string {
  return a.kind === 'dog' ? 'dog' : a.kind === 'cat' ? 'cat-' + a.coat : '';
}

function friends(): Set<string> {
  if (loaded === saveSlot()) return known;
  loaded = saveSlot();
  known = new Set();
  try {
    const list: unknown = JSON.parse(localStorage.getItem(saveKey(KEY, loaded)) ?? '[]');
    if (Array.isArray(list)) for (const name of names) if (list.includes(name)) known.add(name);
  } catch { /* a private window can still make friends for this visit */ }
  return known;
}

addEventListener('storage', (event) => {
  if (event.key === null || (loaded && event.key === saveKey(KEY, loaded))) loaded = 0;
});

/** Called only once a stroke or a game of fetch has actually happened. */
export function befriend(a: Animal): void {
  const id = petId(a), list = friends();
  if (!id || list.has(id)) return;
  list.add(id);
  writeSeen(KEY, saveSlot(), JSON.stringify([...list]));
  if (saveSlot() === 1) cloudTouched();
  nextNews = 0;
}

function heard(p: Player, id: string, field: 'friends' | 'wary'): boolean {
  const news = visitors.get(p);
  return !!news && news.expires > G.time && !!(news[field] & (1 << names.indexOf(id)));
}

/** Never infer a partner's friendships from this device's save. */
export function familiar(p: Player, a: Animal): boolean {
  const id = petId(a);
  return !!id && (p === G.player ? friends().has(id) : heard(p, id, 'friends'));
}

/** A temporary fear belongs to the animal and the hero who ran at it. */
export function frighten(p: Player, a: Animal): void {
  const times = scared.get(p) ?? new Map<string, number>();
  times.set(petId(a), G.time + 120);
  scared.set(p, times);
  nextNews = 0;
}

function afraid(p: Player, id: string): boolean {
  return (scared.get(p)?.get(id) ?? 0) > G.time;
}

/** A friendship is still there after the fright wears off. */
export function wary(p: Player, a: Animal): boolean {
  const id = petId(a);
  return !!id && (afraid(p, id) || (p !== G.player && heard(p, id, 'wary')));
}

/** Refresh on a new outdoor party, on a change, or after a short interval for a returning peer. */
export function shareTrust(): void {
  if (G.players.length < 2 || G.time < nextNews) return;
  nextNews = G.time + 2;
  let bonds = 0, fear = 0;
  names.forEach((name, i) => {
    if (friends().has(name)) bonds |= 1 << i;
    if (afraid(G.player, name)) fear |= 1 << i;
  });
  tellOutdoors({ t: 'petTrust', bonds, fear });
}

onMessages(['petTrust'], ({ bonds, fear }, _, by) => {
  if (!by || !heroesOutdoors().includes(by) || typeof bonds !== 'number' || typeof fear !== 'number') return;
  visitors.set(by, { friends: bonds & 7, wary: fear & 7, expires: G.time + 5 });
});
