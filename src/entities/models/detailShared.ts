// A geometry's fewer triangles shared by every geometry that holds the same: its points, looks and corners, hashed
// whole (`shadowDetail.ts` asks). Each hero is built with geometries of his own, and the fewer triangles were kept by
// the geometry: with 63 partners the game's worker made 54,005, 96% of them for a content made before, in 25 s on the
// lent 4080, each hero drawn whole till his were made (`npm run lab -- perf --village --partners 63 --detail-worker`).
// What's made is held only while a geometry keeps it (a weak reference): a hero let go takes his with him.

/** A view of numbers whose bytes are hashed. */
type Numbers = ArrayBufferView;

/** Two 32-bit hashes of `numbers`' bytes, carried on from `a` and `b` (FNV-1a's and a multiply-rotate's). */
function hashInto(numbers: Numbers, a: number, b: number): [number, number] {
  const { buffer, byteOffset, byteLength } = numbers;
  const aligned = byteOffset % 4 === 0 && byteLength % 4 === 0;
  const words = aligned
    ? new Uint32Array(buffer, byteOffset, byteLength / 4)
    : new Uint8Array(buffer, byteOffset, byteLength);
  for (let at = 0; at < words.length; at++) {
    const word = words[at];
    a = Math.imul(a ^ word, 0x01000193);
    b = Math.imul(b + word, 0x9e3779b1);
    b = (b << 13) | (b >>> 19);
  }
  return [a, b];
}

/** A key for `parts` (each a list of numbers, or a number such as a size), the same for the same numbers alone. */
export function contentKey(parts: (Numbers | number | null)[]): string {
  let a = 0x811c9dc5;
  let b = 0x2545f491;
  const sizes: (number | string)[] = [];
  for (const part of parts) {
    if (part === null) {
      sizes.push('-');
    } else if (typeof part === 'number') {
      sizes.push(part);
    } else {
      sizes.push(part.byteLength);
      [a, b] = hashInto(part, a, b);
    }
  }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}.${sizes.join(',')}`;
}

/** What was made for each key: fewer triangles held weakly, or `null` for none worth making (held whole). */
export class SharedDetail {
  private made = new Map<string, WeakRef<Uint32Array> | null>();
  private gone = new FinalizationRegistry<string>((key) => {
    const held = this.made.get(key);
    if (held && !held.deref()) this.made.delete(key);
  });

  /** What was made for `key`: fewer triangles, `null` for none worth it, or `undefined` where none is held. */
  get(key: string): Uint32Array | null | undefined {
    const held = this.made.get(key);
    if (held === null) return null;
    return held?.deref();
  }

  /** `fewer` kept for `key`, while something else holds it. */
  set(key: string, fewer: Uint32Array | null): void {
    if (!fewer) {
      this.made.set(key, null);
      return;
    }
    this.made.set(key, new WeakRef(fewer));
    this.gone.register(fewer, key);
  }

  /** How many keys are held. */
  get size(): number {
    return this.made.size;
  }
}
