// Named cuts of a procedural rig. Store the immutable inputs to binding, before
// a sculpt mutates, merges or discards them. A second instance can use the same
// packet while keeping its own writable streams and material instances.
type Values = Int8Array | Uint8Array | Uint8ClampedArray | Int16Array | Uint16Array
  | Int32Array | Uint32Array | Float32Array | Float64Array;
interface Channel { array: Values; itemSize: number; normalized: boolean }
interface Surface {
  attributes: Record<string, Channel>;
  index: { array: Values } | null;
}
export interface RigSurface {
  channels: Record<string, Channel>;
  index?: Values;
  slot?: number;
}
export type RigParts = Map<string, RigSurface>;

/** The cuts are copies, never the arrays still in use by the worker's model. */
export function cutBuffers(parts: RigParts): ArrayBuffer[] {
  const buffers: ArrayBuffer[] = [];
  for (const { channels, index } of parts.values()) {
    if (index) buffers.push(index.buffer as ArrayBuffer);
    for (const channel of Object.values(channels)) buffers.push(channel.array.buffer as ArrayBuffer);
  }
  return buffers;
}

/** Record around a synchronous build, or replay around individual generator turns.
 * Nested builds restore their caller. No active packet survives a yield. */
export class RigCuts<G extends Surface> {
  private reading?: RigParts;
  private writing?: RigParts;
  private readonly restore: (surface: RigSurface) => G;

  constructor(restore: (surface: RigSurface) => G) { this.restore = restore; }

  record(build: () => void): RigParts {
    const previous = this.writing;
    const parts: RigParts = new Map();
    this.writing = parts;
    try { build(); } finally { this.writing = previous; }
    return parts;
  }

  *assemble<T, Y>(parts: RigParts, steps: Generator<Y, T, undefined>): Generator<Y, T, undefined> {
    for (;;) {
      const previous = this.reading;
      this.reading = parts;
      let step: IteratorResult<Y, T>;
      try { step = steps.next(); } finally { this.reading = previous; }
      if (step.done) return step.value;
      yield step.value;
    }
  }

  read(name: string): G | undefined {
    const surface = this.reading?.get(name);
    return surface && this.restore(surface);
  }

  get recording(): boolean { return !!this.writing; }

  /** Final, merged surfaces in draw order. Resolve the material on the stage,
   * where shaders, tint and per-instance uniforms live. */
  mount<M>(name: string, slots: readonly M[], attach: (geometry: G, material: M) => void): boolean {
    if (!this.reading) return false;
    let i = 0;
    for (;;) {
      const next = this.reading.get(name + '/' + i);
      if (!next) return i > 0;
      if (next.slot === undefined || next.slot >= slots.length) throw Error('invalid material slot');
      attach(this.restore(next), slots[next.slot]);
      i++;
    }
  }

  keep(name: string, geometry: G, slot?: number): G {
    if (this.writing) {
      const channels: Record<string, Channel> = {};
      for (const [key, { array, itemSize, normalized }] of Object.entries(geometry.attributes)) {
        channels[key] = { array: array.slice(), itemSize, normalized };
      }
      this.writing.set(name, { channels, slot, index: geometry.index?.array.slice() });
    }
    return geometry;
  }

  cut(name: string, build: () => G): G {
    return this.read(name) ?? this.keep(name, build());
  }
}
