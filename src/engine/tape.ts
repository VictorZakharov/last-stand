// A tape: everything the bridge hands the engine for one frame, written down call by call, so the engine's own
// harness draws the same frame with no browser (the engine's `replay`, its tape.rs, which says the tape's layout).
import type { Engine } from './pkg/bulwark';

type TapeArg = number | boolean | string | Float32Array | Uint32Array | Uint16Array | Uint8Array | Uint8ClampedArray;

/** the engine's calls a tape keeps, by their op (tape.rs) */
const OPS: Record<string, number> = {
  add_mesh: 1, add_texture: 2, add_material: 3, add_shader: 4, add_custom_material: 5, set_instances: 6, set_sprites: 7, add_volume: 9,
};
const FRAME = 8;
/** the calls a streamed tape keeps too (`recording`'s `streamed`): written in place and let go, which a frame captured
 *  alone never names (tape.rs) */
const STREAMED_OPS: Record<string, number> = {
  set_mesh_vertices: 10, drop_mesh: 11, drop_texture: 12, drop_material: 13, drop_instances: 14, set_mover_faces: 16,
};
/** a lamp's face of its shadow baked, with the records, bones and globals it's baked from (`Tape.lampFace`) */
const LAMP_FACE = 15;
/** a stream's setting: a `set_*` call of the engine's by its name, then its arguments (the level's samples, the air,
 *  the grade's look...), which a frame drawn natively is drawn by as the page's was */
const SETTING = 17;
const KIND = { number: 0, floats: 1, words: 2, shorts: 3, bytes: 4, text: 5 };

/** `pageOnly`: a frame's tape holds the page's own records alone, as it did before it held what the engine drew (a lab canary's) */
export const TAPE = { pageOnly: false };

export class Tape {
  private parts: Uint8Array[] = [];

  constructor(width: number, height: number) {
    this.parts.push(new TextEncoder().encode('BWK2'), this.words(width, height));
  }

  private words(...values: number[]): Uint8Array {
    return new Uint8Array(Uint32Array.from(values).buffer);
  }

  /** An argument's kind and its bytes, copied (most are views of memory written again next frame). */
  private bytesOf(arg: TapeArg): [number, Uint8Array] {
    if (typeof arg === 'number' || typeof arg === 'boolean') return [KIND.number, new Uint8Array(Float64Array.of(Number(arg)).buffer)];
    if (typeof arg === 'string') return [KIND.text, new TextEncoder().encode(arg)];
    const kind = arg instanceof Float32Array ? KIND.floats : arg instanceof Uint32Array ? KIND.words
      : arg instanceof Uint16Array ? KIND.shorts : KIND.bytes;
    return [kind, new Uint8Array(arg.buffer, arg.byteOffset, arg.byteLength).slice()];
  }

  call(op: number, args: readonly TapeArg[]): void {
    this.parts.push(this.words(op, args.length));
    for (const arg of args) {
      const [kind, bytes] = this.bytesOf(arg);
      this.parts.push(this.words(kind, bytes.length), bytes);
      const pad = (4 - bytes.length % 4) % 4;
      if (pad) this.parts.push(new Uint8Array(pad));
    }
  }

  /**
   * The frame itself: its records and bones, the globals the bridge wrote, the colour it's cleared to, and the foes'
   * bodies drawn as one (four floats each: the engine's `plan.bodies`) where the engine said what it drew.
   */
  frame(records: Float32Array, bones: Float32Array, globals: Float32Array, clear: readonly number[], bodies?: Float32Array): void {
    const args: TapeArg[] = [records, bones, globals, Float32Array.from(clear)];
    if (bodies) args.push(bodies);
    this.call(FRAME, args);
  }

  /** A lamp's face of its shadow baked into `layer` of the maps from `records` and `bones`, its view in `globals`
   *  (`bake_lamp_face`, which reads them from the engine's memory: a stream's alone, as its maps are kept). */
  lampFace(layer: number, records: Float32Array, bones: Float32Array, globals: Float32Array): void {
    this.call(LAMP_FACE, [layer, records, bones, globals]);
  }

  /** The tape whole, as a file's parts. */
  blob(): Blob {
    return new Blob(this.parts as BlobPart[]);
  }
}

/** `engine`, each call a tape keeps written on `tape` with what it returned (a number, an id made); `streamed`, a
 *  stream's tapes', with what's written in place and let go too. */
export function recording(engine: Engine, tape: Tape, streamed = false): Engine {
  return new Proxy(engine, {
    get(target, name) {
      const value = Reflect.get(target, name) as unknown;
      if (typeof value !== 'function') return value;
      const op = OPS[name as string] ?? (streamed ? STREAMED_OPS[name as string] : undefined);
      const setting = streamed && !op && typeof name === 'string' && name.startsWith('set_');
      return (...args: TapeArg[]) => {
        const result = (value as (...given: TapeArg[]) => unknown).apply(target, args);
        if (op) tape.call(op, typeof result === 'number' ? [...args, result] : args);
        else if (setting) tape.call(SETTING, [name, ...args]);
        return result;
      };
    },
  });
}
