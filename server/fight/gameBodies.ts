// `measure.ts` run while building or testing, on the native fight's modules or with the Patch build's own passes.
import { deflateRawSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';
import fight from './whole.config.ts';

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

/** The girth and height of each of the forest's sculpted stumps (stumps.ts). */
async function stumpSizes() {
  const { module } = await runnerImport<typeof import('../../src/world/stumpPool.ts')>(
    resolve(import.meta.dirname, '../../src/world/stumpPool.ts'));
  return module.stumpPool().map(({ girth, height }) => ({ girth, height }));
}

/** What is measured of the game's models as the server is built, as the build's constants. */
export async function measured(): Promise<Record<string, string>> {
  const [bodies, stumps] = await Promise.all([gameBodies(), stumpSizes()]);
  return { ...bodyTables(bodies), __STUMP_SIZES__: JSON.stringify(stumps) };
}

export function bodyTables(bodies: typeof import('./measure.ts')): Record<string, string> {
  return { __REACHES__: JSON.stringify(bodies.reaches()) };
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

/** Only the measured builds use the small engine. The whole reference worker
 *  and the build's model measurements still run the original pose compiler. */
export function simulation(): Plugin {
  return {
    name: 'room-simulation',
    enforce: 'pre',
    apply: 'build',
    load(id) {
      if (!id.endsWith('/src/engine/pkg/bulwark.js')) return;
      // Both server targets use the same navigation code. Keep the module in
      // the room script so a fight never needs network or filesystem access.
      const binding = readFileSync(id, 'utf8').split('// Generated simulation bindings.')[1];
      const binary = /^const binary = '([A-Za-z0-9+/=]+)';\nconst bytes = [^\n]+;/m.exec(binding);
      if (!binary) throw Error('Missing generated room Wasm');
      const bytes = Buffer.from(binary[1], 'base64');
      // Tree shaking a JS wrapper cannot remove code already linked into its Wasm.
      const functions = WebAssembly.Module.exports(new WebAssembly.Module(bytes));
      if (functions.some(entry => entry.name.includes('scriptpose'))) {
        throw Error('Pose execution belongs in the browser Wasm, outside the fight');
      }
      const data = deflateRawSync(bytes, { level: 9 }).toString('base64');
      return `import { inflateSync } from 'fflate/browser';\n` + binding.replace(binary[0],
        `const bytes = inflateSync(Uint8Array.from(atob('${data}'), c => c.charCodeAt(0)));`);
    },
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const [path, info] of Object.entries(chunk.modules)) {
          if (info.renderedLength && /\/src\/entities\/models\/pose\/(run|script)\.ts$/.test(path)) {
            this.error('Enemy pose code reached the server: ' + path);
          }
        }
      }
    },
  };
}
