// `measure.ts` run while building or testing, on the native fight's modules or with the Patch build's own passes.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import fight from '../fight/vite.config.ts';

const MODELS = resolve(import.meta.dirname, '../../src/entities/models');

/** Every action name a model's source compares its action with. */
function posedActions(): string[] {
  const names = new Set<string>();
  for (const file of readdirSync(MODELS).filter((name) => name.endsWith('.ts'))) {
    const source = readFileSync(resolve(MODELS, file), 'utf8');
    for (const [, name] of source.matchAll(/(?:\ba|\baction|\bact)\??\.name === '(\w+)'/g)) names.add(name);
  }
  return [...names].sort();
}

export async function gameBodies(plugins: Plugin[] = [], define: Record<string, string> = {}) {
  const { module } = await runnerImport<typeof import('./measure.ts')>(resolve(import.meta.dirname, 'measure.ts'), {
    root: fight.root,
    logLevel: 'error',
    plugins: [...fight.plugins!, ...plugins],
    resolve: fight.resolve,
    define: { ...fight.define, __POSED_ACTIONS__: JSON.stringify(posedActions()), ...define },
  });
  return module;
}
