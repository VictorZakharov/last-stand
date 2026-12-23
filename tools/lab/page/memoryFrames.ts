// `lab memory --frames n`: whether the engine's own memory grows with the frames it draws, where nothing comes or
// goes. A WebAssembly memory only grows and ends at 4 GB, where the engine stops with nothing said but "unreachable",
// and every call after it is refused: the village's checks died so on WebGL2, and a long movement check on WebGPU.
// The hero stands where the boot left him, in the village, while the frames are drawn two ways: with the browser let
// go between them, as a player's is, and held, as a measure that steps its frames holds it. What a frame hands the
// graphics card is let go as the card says it's done with it, and the card's word only comes to a page that lets the
// browser go.
import type { Lab, Report } from './lab';
import { RUST } from '../../../src/engine';

/** What `lab memory --frames` is asked for. */
export interface MemoryFramesOptions {
  /** how many frames are drawn each way */
  frames: number;
  /** memory kept each frame, which the measure must catch */
  canary?: boolean;
}

/** the frames drawn before the reading: what a view needs is made in its first ones */
const SETTLE_FRAMES = 240;
/** the engine's memory is read this many times each way */
const READINGS = 8;
/** the most it may grow a frame (KB): less than a run of an hour at 144 frames a second needs to fill it */
const GROWTH_MOST_KB = 2;
/** what the canary keeps a frame (KB) */
const CANARY_KB = 64;
/** a page of a WebAssembly memory (bytes) */
const WASM_PAGE = 65536;

const heldMb = (): number => (RUST.bridge?.memoryBytes ?? 0) / 2 ** 20;

/** The frames drawn, the engine's memory read as they go (MB). */
async function drawn(lab: Lab, frames: number, letGo: boolean, canary: boolean): Promise<number[]> {
  const readings = [heldMb()];
  const every = Math.ceil(frames / READINGS);
  for (let frame = 1; frame <= frames; frame++) {
    await lab.step(1);
    if (canary) keepSome();
    if (letGo) await window.__labClock.realFrame();
    if (frame % every === 0) readings.push(heldMb());
  }
  return readings;
}

/** The canary: the engine's memory grown by a page of its own, never given back. */
function keepSome(): void {
  const core = (RUST.bridge as unknown as { core: { wasm: { memory: WebAssembly.Memory } } }).core;
  core.wasm.memory.grow(Math.ceil((CANARY_KB * 1024) / WASM_PAGE));
}

const round = (value: number): string => value.toFixed(value < 10 ? 2 : 0);

/** The engine's memory over frames drawn with the browser let go between them and held, each growth judged. */
export async function memoryFrames(lab: Lab, { frames, canary = false }: MemoryFramesOptions): Promise<Report> {
  for (let frame = 0; frame < SETTLE_FRAMES; frame++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  const lines: string[] = [];
  const problems: string[] = [];
  const ways = [{ name: 'the browser let go between frames', letGo: true }, { name: 'held', letGo: false }];
  for (const { name, letGo } of ways) {
    const readings = await drawn(lab, frames, letGo, canary);
    // (the later half's: the frames on their way at once are held whatever comes after)
    const half = READINGS / 2;
    const grown = readings[readings.length - 1] - readings[readings.length - 1 - half];
    const perFrame = (grown * 1024) / (half * Math.ceil(frames / READINGS));
    lines.push(`${name}: ${readings.map(round).join(', ')} MB over ${frames} frames, `
      + `${round(perFrame)} KB a frame over the later half`);
    const over = perFrame > GROWTH_MOST_KB;
    if (over && !canary) {
      problems.push(`the engine's memory grows ${round(perFrame)} KB a frame, ${name} (most ${GROWTH_MOST_KB})`);
    }
    if (!over && canary) problems.push(`the canary's ${CANARY_KB} KB a frame went unseen, ${name}`);
  }
  return { text: lines.join('\n'), problems };
}
