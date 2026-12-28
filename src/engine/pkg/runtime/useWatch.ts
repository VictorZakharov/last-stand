// Track dependencies of live resources. A change can affect both a resource and any
// number of owners of that resource. No background scan of unchanged resources.
/** What a watch needs to know of what it watches. */
export interface WatchRules<Owner, Part> {
  /** whether it's looked at every frame, whatever changed */
  polled: (owner: Owner) => boolean;
  /** optional transient polling condition (e.g. awaiting async texture paint); re-checked each frame only for owners
   *  that matched it on `add`/`track`, avoiding per-frame polling checks on permanently polled owners */
  transientPolled?: (owner: Owner) => boolean;
  /** its parts, whose changes make it looked at */
  partsOf: (owner: Owner) => Part[];
}

export class UseWatch<Owner extends object, Part extends object> {
  /** what's in use */
  private readonly inUse = new Set<Owner>();
  /** what of it is looked at every frame (permanently, until dropped or re-tracked) */
  private readonly polled = new Set<Owner>();
  /** what of it is looked at every frame only until `transientPolled(owner)` turns false */
  private readonly transient = new Set<Owner>();
  /** each part's owners in use, and each owner's parts as it was last tracked */
  private readonly owners = new Map<Part, Set<Owner>>();
  private readonly parts = new Map<Owner, Part[]>();
  /** everything looked at on the next frame (the engine's own were forgotten) */
  private all = true;
  private readonly visiting = new Set<Owner>();

  private readonly rules: WatchRules<Owner, Part>;

  constructor(rules: WatchRules<Owner, Part>) { this.rules = rules; }

  /** Number of owners represented, for comparing visits with a full scan. */
  get size(): number { return this.inUse.size; }

  /** `owner` in use from now on. */
  add(owner: Owner): void {
    if (this.inUse.has(owner)) return;
    this.inUse.add(owner);
    this.track(owner);
  }

  /** `owner` no longer in use. */
  drop(owner: Owner): void {
    if (!this.inUse.delete(owner)) return;
    this.polled.delete(owner);
    this.transient.delete(owner);
    this.visiting.delete(owner);
    this.untrack(owner);
  }

  /** Whether `owner` is looked at every frame (`WatchRules.polled` or `transientPolled`). */
  isPolled(owner: Owner): boolean {
    return this.polled.has(owner) || this.transient.has(owner);
  }

  /** Everything looked at on the next frame. */
  lookAtAll(): void {
    this.all = true;
  }

  /** Read before the next call. Even a full refresh must rebind changed owners' parts. */
  toVisit(changed: ReadonlySet<object>, force = false): ReadonlySet<Owner> {
    const visiting = this.visiting;
    visiting.clear();
    for (const what of changed) this.changed(what, visiting);
    if (this.all || force) {
      this.all = false;
      for (const owner of this.inUse) visiting.add(owner);
      return visiting;
    }
    for (const owner of this.polled) visiting.add(owner);
    if (this.transient.size) {
      const check = this.rules.transientPolled;
      for (const owner of this.transient) {
        visiting.add(owner);
        if (!check || !check(owner)) this.transient.delete(owner);
      }
    }
    return visiting;
  }

  /** What `what`'s change makes the frame look at: an owner in use (tracked again: its parts may have changed), or
   *  a part's owners. */
  private changed(what: object, visiting: Set<Owner>): void {
    const owner = what as Owner;
    if (this.inUse.has(owner)) {
      this.track(owner);
      visiting.add(owner);
    }
    const owners = this.owners.get(what as Part);
    if (owners) for (const user of owners) visiting.add(user);
  }

  /** `owner`'s parts and whether it's polled, as it stands now (skips untrack/re-add when parts are identical). */
  private track(owner: Owner): void {
    if (this.rules.polled(owner)) {
      this.polled.add(owner);
      this.transient.delete(owner);
    } else {
      this.polled.delete(owner);
      if (this.rules.transientPolled?.(owner)) this.transient.add(owner);
      else this.transient.delete(owner);
    }
    const next = this.rules.partsOf(owner);
    const prev = this.parts.get(owner);
    if (prev && prev.length === next.length) {
      let same = true;
      for (let i = 0; i < prev.length; i++) {
        if (prev[i] !== next[i]) { same = false; break; }
      }
      if (same) return;
    }
    if (prev) this.untrack(owner);
    this.parts.set(owner, next);
    for (let i = 0; i < next.length; i++) {
      const part = next[i];
      let owners = this.owners.get(part);
      if (!owners) this.owners.set(part, owners = new Set());
      owners.add(owner);
    }
  }

  /** `owner` off its parts' lists. */
  private untrack(owner: Owner): void {
    const prev = this.parts.get(owner);
    if (!prev) return;
    for (let i = 0; i < prev.length; i++) {
      const part = prev[i];
      const owners = this.owners.get(part);
      if (!owners) continue;
      owners.delete(owner);
      if (!owners.size) this.owners.delete(part);
    }
    this.parts.delete(owner);
  }
}
