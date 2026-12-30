// Compile once, instantiate per room. Patch shares a module between rooms, while the native game has
// one G, page shim and seeded Math.random per worker. Put the entire dependency graph inside the factory.
import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { minifySync } from 'rolldown/utils';
import { mergeConfig, transformWithOxc, type Plugin } from 'vite';
import { PROTOCOL } from '../../src/net/protocol.ts';
import fight from '../fight/whole.config.ts';
import { liftClosures } from './closures.ts';
import { measured, simulation } from '../fight/gameBodies.ts';
import { shareKeys } from './keys.ts';
import { packTables } from './packTables.ts';
import { courtShapes, omitPresentation } from './presentation.ts';
import { quietEffects } from './quiet.ts';
import { roomRoles } from './roles.ts';
import { dropUnnamed } from './unnamed.ts';
import { weighed } from './weigh.ts';

/** What the host takes for a room's server, all its files together. */
const MOST_BYTES = 1_000_000;

const pageNames = [
  'window', 'location', 'document', 'localStorage', 'sessionStorage', 'innerWidth', 'innerHeight',
  'devicePixelRatio', 'addEventListener', 'removeEventListener', 'matchMedia', 'requestAnimationFrame',
  'cancelAnimationFrame', 'OffscreenCanvas', 'getComputedStyle', 'ImageData',
];

function roomModule(): Plugin {
  return {
    name: 'patch-room-factory',
    enforce: 'post',
    async config() {
      const [define, shapes] = await Promise.all([measured(true), courtShapes()]);
      return { define: { ...define, __COURT__: JSON.stringify(shapes()) } };
    },
    async generateBundle(_, bundle) {
      const chunk = bundle['fight.js'];
      if (chunk?.type !== 'chunk' || chunk.imports.length || chunk.dynamicImports.some(id => id !== chunk.fileName)
        || Object.keys(bundle).length !== 1) {
        this.error('The Patch fight must be self-contained: ' + JSON.stringify(Object.values(bundle).map(
          file => file.type === 'chunk' ? [file.fileName, file.imports, file.dynamicImports] : file.fileName)));
      }
      chunk.code = [
        'export function createFight(wire) {',
        'const __page = Object.create(null), __roll = { random: Math.random };',
        chunk.code,
        'return simulation.openPeer(wire);',
        '}',
      ].join('\n');
      if (process.env.FIGHT_READABLE !== '1') chunk.code = shareKeys(chunk.code);
      // Never replay an old room under changed simulation rules or a different input layout.
      let sources = chunk.code;
      for (const name of ['room.js', 'match.js', 'recovery.js', 'route.js', 'frames.ts']) {
        const code = readFileSync(resolve(import.meta.dirname, name), 'utf8');
        const fileName = name.replace(/\.ts$/, '.js');
        const js = name.endsWith('.ts') ? (await transformWithOxc(code, name)).code : code;
        const source = minifySync(fileName, js).code;
        this.emitFile({ type: 'asset', fileName, source });
        sources += source;
      }
      chunk.code += `\nexport const buildId = "${hash('sha256', sources).slice(0, 24)}", protocol = ${PROTOCOL};`;
    },
    writeBundle(_, bundle) {
      if (process.env.FIGHT_READABLE === '1') return;
      const bytes = Object.values(bundle).reduce((n, file) =>
        n + Buffer.byteLength(file.type === 'chunk' ? file.code : file.source), 0);
      if (bytes > MOST_BYTES) this.error(`Patch server uses ${bytes} bytes, ${bytes - MOST_BYTES} over its ${MOST_BYTES}`);
      console.log(`Patch server uses ${bytes} bytes, ${MOST_BYTES - bytes} bytes spare`);
    },
  };
}

/** Before the closures' pass, which reads what's left. */
function unnamedLeftOut(): Plugin {
  return {
    name: 'patch-unnamed',
    renderChunk: (code) => ({ code: dropUnnamed(code).code, map: null }),
  };
}

/** The fight's closures made from a table, so a save can write them down (closures.ts, freeze.ts). */
function savedClosures(): Plugin {
  return {
    name: 'patch-saved-closures',
    renderChunk: (code) => ({ code: packTables(liftClosures(code, process.env.FIGHT_READABLE === '1').code), map: null }),
  };
}

export default mergeConfig(fight, {
  plugins: [simulation(), omitPresentation(), quietEffects(), roomRoles(), unnamedLeftOut(), savedClosures(), weighed(), roomModule()],
  resolve: { alias: { './stumpPool': resolve(import.meta.dirname, '../fight/stumps.ts') } },
  define: {
    'import.meta.env.PATCH_ROOM': 'true',
    'import.meta.url': JSON.stringify('about:blank'),
    globalThis: '__page',
    ...Object.fromEntries(pageNames.map(name => [name, '__page.' + name])),
    'Math.random': '__roll.random',
    'Date.now': 'wire.date',
    'performance.now': 'wire.now',
  },
  build: {
    ssr: 'server/patch/entry.ts',
    outDir: resolve(import.meta.dirname, 'dist/server'),
    target: 'es2023',
    sourcemap: false,
    rollupOptions: { output: { format: 'iife', name: 'simulation', codeSplitting: false, entryFileNames: 'fight.js' } },
  },
});
