// The engine's materials that the game's alike share, each known by what it's made with (`Materials`). One made with a map that has
// been let go of is never asked for again (handed over anew, a map is another picture: `handedAs.ts`), so it goes as well, once
// nothing is drawn with it. Kept for good, it kept the map's picture on the GPU: the large map's folding sheet's, 6.5 MB.

interface Shared {
  id: number;
  signature: string;
  maps: readonly number[];
  /** how many of the game's materials are drawn with it */
  users: number;
  /** one of its maps has been let go of */
  spent: boolean;
}

/** The shared materials, `drop` taking one off the engine. */
export class SharedMaterials {
  private readonly bySignature = new Map<string, Shared>();
  private readonly byId = new Map<number, Shared>();
  private readonly byMap = new Map<number, Set<Shared>>();
  private readonly drop: (id: number) => void;

  constructor(drop: (id: number) => void) {
    this.drop = drop;
  }

  /** The one of `signature`, for one more of the game's: `make`'s, made with `maps` (0: none), where there's none yet. */
  take(signature: string, maps: Iterable<number>, make: () => number): number {
    let shared = this.bySignature.get(signature);
    if (!shared) {
      shared = { id: make(), signature, maps: [...new Set(maps)].filter((map) => map > 0), users: 0, spent: false };
      this.bySignature.set(signature, shared);
      this.byId.set(shared.id, shared);
      for (const map of shared.maps) this.withMap(map).add(shared);
    }
    shared.users++;
    return shared.id;
  }

  /** `id` drawn with by one of the game's no more; nothing where it isn't a shared one. */
  leave(id: number): void {
    const shared = this.byId.get(id);
    if (!shared) return;
    shared.users--;
    this.dropSpent(shared);
  }

  /** The map `map` let go of. */
  mapGone(map: number): void {
    for (const shared of this.byMap.get(map) ?? []) {
      shared.spent = true;
      this.dropSpent(shared);
    }
    // (the engine gives its id to another)
    this.byMap.delete(map);
  }

  private withMap(map: number): Set<Shared> {
    let all = this.byMap.get(map);
    if (!all) this.byMap.set(map, (all = new Set()));
    return all;
  }

  private dropSpent(shared: Shared): void {
    if (!shared.spent || shared.users > 0) return;
    this.bySignature.delete(shared.signature);
    this.byId.delete(shared.id);
    for (const map of shared.maps) this.byMap.get(map)?.delete(shared);
    if (shared.id) this.drop(shared.id);
  }
}
