/** Live combat ids. A replaced foe can still be dissolving when its replacement arrives. */
export class EnemyIndex<T extends { id: number; removed: boolean }> {
  private readonly entries = new Map<number, T>();

  /** Register wave spawns at entry, including each member of a burst in one tick. */
  enter(foe: T): void {
    this.entries.set(foe.id, foe);
  }

  /** Deferred disposal must never erase a new occupant of the same id. */
  leave(foe: T): void {
    if (this.entries.get(foe.id) === foe) this.entries.delete(foe.id);
  }

  /** A checkpoint already holds the foes. Rebuild the derived index once, before the next spawn. */
  rebuild(list: readonly T[]): void {
    this.entries.clear();
    for (const foe of list) if (!foe.removed) this.enter(foe);
  }

  /** A stand-in or replay can enter the list directly, even at the same clock and count. */
  get(id: number, list: readonly T[]): T | undefined {
    const hit = this.entries.get(id);
    if (hit && !hit.removed && hit.id === id) return hit;
    const last = list[list.length - 1];
    if (hit || (last && this.entries.get(last.id) !== last)) {
      this.rebuild(list);
      return this.entries.get(id);
    }
    return undefined;
  }
}
