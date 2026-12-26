// The mouth a track gives, by Bulwark's own people module, as the game plays it (`SpokenLine`, src/audio/lips.ts).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initSync, SpokenLine, mouth_parts } from '../../src/engine/pkg-people/people.js';

const WASM = fileURLToPath(new URL('../../src/engine/pkg-people/people_bg.wasm', import.meta.url));
let ready = false;

/** `track`, read by the engine. */
export function spokenBy(track: string): SpokenLine {
  if (!ready) initSync({ module: readFileSync(WASM) });
  ready = true;
  return new SpokenLine(track);
}

/** How far `track`'s mouth is `part` of the way ("open", "round"...) at a moment (s), 0 to 1. */
export function curveOf(track: string, part: string): (seconds: number) => number {
  const spoken = spokenBy(track);
  const at = mouth_parts().indexOf(part);
  if (at < 0) throw new Error(`lips: a mouth has no "${part}"`);
  return (seconds) => spoken.at(seconds)[at];
}
