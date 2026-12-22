// The AI heroes a room's host asks for (`aiHeroSpecs` in game/aiHeroes.ts), made in Node for the checks and the lab.
import { resolve } from 'node:path';
import { runnerImport } from 'vite';
import type * as AiHeroes from '../../src/game/aiHeroes';
import type { AiLevelId } from '../../src/data/aiHeroes';
import fight from '../fight/whole.config.ts';
import { omitPresentation } from './presentation.ts';

const { module } = await runnerImport<typeof AiHeroes>(resolve(import.meta.dirname, '../../src/game/aiHeroes.ts'), {
  root: fight.root,
  logLevel: 'error',
  plugins: [...fight.plugins!, omitPresentation()],
  resolve: fight.resolve,
  define: fight.define,
});

/** `count` heroes at `level` for a run at `wave`, the same every time: their gear is rolled from the seed too. */
export function aiSpecs(count: number, wave: number, level: AiLevelId, seed: number): AiHeroes.AiHeroSpec[] {
  const { random } = Math;
  let at = seed;
  Math.random = () => (at = (Math.imul(at, 1103515245) + 12345) & 0x7fffffff) / 0x80000000;
  try {
    return module.aiHeroSpecs(count, wave, level, seed);
  } finally {
    Math.random = random;
  }
}
