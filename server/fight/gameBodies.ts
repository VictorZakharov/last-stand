// `measure.ts` run while building or testing, on the native fight's modules or with the Patch build's own passes.
import { deflateRawSync } from 'node:zlib';
import { RolldownMagicString } from 'rolldown';
import { parseSync, Visitor } from 'rolldown/utils';
import type { CompiledPose } from '../../src/entities/models/pose/script.ts';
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
export async function measured(withRigs = false): Promise<Record<string, string>> {
  const [bodies, stumps] = await Promise.all([gameBodies(), stumpSizes()]);
  return { ...bodyTables(bodies, withRigs), __STUMP_SIZES__: JSON.stringify(stumps) };
}

export function bodyTables(bodies: typeof import('./measure.ts'), withRigs: boolean): Record<string, string> {
  const poses: Record<string, CompiledPose> = {};
  const rigs: Record<string, import('./measure.ts').Skeleton> = {};
  const reaches = bodies.reaches(poses, withRigs ? rigs : undefined);
  const data = JSON.stringify({ actions: bodies.poseActionNames(), poses }, (_, value) =>
    value instanceof Float64Array ? Array.from(value) : Object.is(value, -0) ? '-0' : value);
  const packed = deflateRawSync(data, { level: 9 }).toString('base64');
  const define: Record<string, string> = {
    __REACHES__: JSON.stringify(reaches), __ROOM_POSES__: JSON.stringify(packed),
  };
  if (withRigs) define.__ROOM_RIGS__ = JSON.stringify(rigs);
  return define;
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
      if (id.endsWith('/src/entities/models/pose/script.ts')) {
        return `export { compilePose } from ${JSON.stringify(resolve(import.meta.dirname, 'prepared.ts'))};`;
      }
      if (!id.endsWith('/src/engine/pkg/bulwark.js')) return;
      // Both server targets run the same flow and pose code. Keep the module in
      // the room script so a fight never needs network or filesystem access.
      const binding = readFileSync(id, 'utf8').split('// Generated simulation bindings.')[1];
      const binary = /^const binary = '([A-Za-z0-9+/=]+)';\nconst bytes = [^\n]+;/m.exec(binding);
      if (!binary) throw Error('Missing generated room Wasm');
      const data = deflateRawSync(Buffer.from(binary[1], 'base64'), { level: 9 }).toString('base64');
      return `import { inflateSync } from 'fflate/browser';\n` + binding.replace(binary[0],
        `const bytes = inflateSync(Uint8Array.from(atob('${data}'), c => c.charCodeAt(0)));`);
    },
    transform(code, id) {
      if (!id.includes('/src/entities/models/') || !code.includes('foePose(')) return;
      // Each body's pose is already compiled and indexed by its model id.
      const edited = new RolldownMagicString(code);
      new Visitor({
        CallExpression(node) {
          if (node.callee.type !== 'Identifier') return;
          if (node.callee.name === 'foePose' || node.callee.name === 'compilePose') {
            const text = node.arguments[0];
            edited.overwrite(text.start, text.end, "''");
          } else if (node.callee.name === 'treantPose') edited.overwrite(node.start, node.end, "''");
        },
      }).visit(parseSync(id, code).program);
      const map = this.environment.config.build.sourcemap
        ? edited.generateMap({ source: id, hires: 'boundary', includeContent: true }).toString() : null;
      return { code: edited.toString(), map };
    },
  };
}
