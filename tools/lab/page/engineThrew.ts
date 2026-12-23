// The first call of the engine's that threw, named. A call that throws half-way (a WebGL call refused, a panic) leaves
// the engine held, and every call after it is refused with "recursive use of an object": what a check then reports is
// the refusal, a frame or a minute after what broke. The lab watches the engine's calls so it can say what did.
import { RUST } from '../../../src/engine';

type Call = (...values: unknown[]) => unknown;

/** how much of a panic's message is kept: where and why, without the stack under it */
const PANIC_CHARS = 700;

let first: string | null = null;
let watched: object | null = null;
/** the engine's memory as the command began (MB) */
let heldAtFirst = 0;
/** the panic the engine said last (its hook logs it as an error, and throws only "unreachable") */
let panic = '';

/** The engine's calls watched from now on, once an engine: the first that throws is kept. */
export function watchEngineThrows(): void {
  const engine = (RUST.bridge as unknown as { core: { engine: object } } | null)?.core.engine;
  const calls = engine && (Object.getPrototypeOf(engine) as Record<string, unknown>);
  if (!calls || calls === watched) return;
  watched = calls;
  hearPanics();
  for (const name of Object.getOwnPropertyNames(calls)) {
    const call = Object.getOwnPropertyDescriptor(calls, name)?.value;
    if (name === 'constructor' || typeof call !== 'function') continue;
    calls[name] = watching(name, call as Call);
  }
}

/** The engine's own memory now (MB): one that can't be given more stops the engine with no word said. */
const heldNow = (): number => Math.round((RUST.bridge?.memoryBytes ?? 0) / 1e6);

/** What the engine says as it panics kept, and logged all the same. */
function hearPanics(): void {
  const log = console.error.bind(console);
  console.error = (...values: unknown[]) => {
    const said = values.map(String).join(' ');
    if (said.includes('panicked at')) panic = said.slice(0, PANIC_CHARS);
    log(...values);
  };
}

/** `call` as it is, what it first throws kept under `name`. */
function watching(name: string, call: Call): Call {
  return function (this: unknown, ...values: unknown[]): unknown {
    try {
      return call.apply(this, values);
    } catch (error) {
      first ??= `${name}: ${error instanceof Error ? error.message : String(error)}${panic && `, ${panic}`}`
        + ` (its memory ${heldNow()} MB, ${heldAtFirst} as the command began)`;
      throw error;
    }
  };
}

/** A command begins: the engine's memory as it does, for what its failure says of it. */
export function noteEngineHeld(): void {
  heldAtFirst = heldNow();
}

/** What the engine's first failed call was and what it threw, if one has. */
export const engineThrew = (): string | null => first;
