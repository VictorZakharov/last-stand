// Damage shown by the guest, awaiting the simulator's cumulative acknowledgement.
interface Hit {
  seq: number;
  id: number;
  amount: number;
  total: number;
}

/** The newest outstanding hit for each foe carries its balance. Reuse slots as acknowledgements arrive. */
export class PendingDamage {
  private readonly newest = new Map<number, Hit>();
  private readonly hits: Hit[] = [];
  private first = 0;
  private end = 0;

  get length(): number { return this.end - this.first; }

  /** Hits arrive in local sequence order, including multiple hits on a single foe. */
  add(seq: number, id: number, amount: number): void {
    const total = this.on(id) + amount;
    const hit = this.hits[this.end] ??= { seq, id, amount, total };
    this.end++;
    hit.seq = seq;
    hit.id = id;
    hit.amount = amount;
    hit.total = total;
    this.newest.set(id, hit);
  }

  /** Only newly acknowledged hits change the balances. Never leave rounding residue after the last. */
  acknowledge(seq: number): void {
    while (this.first < this.end && this.hits[this.first].seq <= seq) {
      const hit = this.hits[this.first++];
      const last = this.newest.get(hit.id)!;
      if (last === hit) this.newest.delete(hit.id);
      else last.total -= hit.amount;
    }
    if (this.first === this.end) this.first = this.end = 0;
    else if (this.first >= this.length) {
      // Rotate the live suffix into freed slots, keeping the pool bounded by twice peak occupancy.
      const count = this.length;
      for (let i = 0; i < count; i++) {
        const free = this.hits[i];
        this.hits[i] = this.hits[this.first + i];
        this.hits[this.first + i] = free;
      }
      this.first = 0;
      this.end = count;
    }
  }

  /** Total damage the latest snapshot cannot include yet. */
  on(id: number): number { return this.newest.get(id)?.total ?? 0; }

  /** A new simulator starts with its own acknowledgements. */
  clear(): void {
    this.first = this.end = 0;
    this.newest.clear();
  }
}
