// A made thing's file as the game takes it (`lab join make`, src/dev/agentMakes.ts): a TypeScript or JavaScript
// module that exports `build(kit)`, its types taken off and its imports and exports turned into the plain form the
// page runs without a loader (CommonJS: `require('src/engine/api')` is answered there with the game's own scene
// API, as `require('three')` was with its three, and a module of the game's with the game's own,
// src/dev/gameModules.ts). A relative import is written as its path from
// the repository's root (`../props` in a file under src/world/places becomes `src/world/props`): the page has no
// folder to read it against. The file isn't type checked here, only parsed: a
// syntax error is said with its line before anything is
// sent, and `npm run typecheck` checks a file kept under `tools/lab/examples`. It's transpiled by rolldown, Vite's
// bundler, the module alone (every import left as written): TypeScript 7, a native compiler, has no `transpileModule`.
import { readFileSync } from 'node:fs';
import { rolldown } from 'rolldown';
import { dirname, relative, resolve } from 'node:path';
import { labError } from './errors.mjs';
import { REPO } from './paths.mjs';

/** the names a made thing goes by in the game */
export const MAKE_NAME = /^[\w-]{1,40}$/;
/** the engine's scene API's module, from the repository's root, and the name the page answers it by
 *  (src/dev/agentMakes.ts) */
const API_MODULE = 'src/engine/api/index';
const API_NAME = 'src/engine/api';

/** A relative import of `file`'s as its path from the repository's root, which must be the game's (`src/...`). */
function fromRoot(file, asked) {
  const path = relative(REPO, resolve(dirname(resolve(file)), asked)).replaceAll('\\', '/').replace(/\.ts$/, '');
  if (!path.startsWith('src/')) {
    throw labError(`make: ${file} imports "${asked}", which isn't under src: `
      + 'a made thing imports the engine\'s API and the game\'s modules');
  }
  // (the API's module is the API as the page answers it, in a preview too: `require('src/engine/api')`)
  return path === API_MODULE ? API_NAME : path;
}

/** `code`'s relative `require`s written from the repository's root. */
export function importsFromRoot(code, file) {
  return code.replace(/\brequire\("(\.{1,2}\/[^"]*)"\)/g, (_all, asked) => `require("${fromRoot(file, asked)}")`);
}

/** the made thing's module as rolldown is handed it: a name of its own, its text given by `madeModule` */
const MADE = '\0made-thing';
/** colour codes in rolldown's messages */
const COLOURS = /\u001b\[[0-9;]*m/g;

/** A rolldown plugin that gives `source` as the made module and leaves every import it asks for as written. */
function madeModule(source, file) {
  return {
    name: 'made-thing',
    resolveId: (id) => (id === MADE ? id : { id, external: true }),
    load: (id) => (id === MADE ? { code: source, moduleType: file.endsWith('.js') ? 'js' : 'ts' } : null),
  };
}

/** `source` as CommonJS, its types taken off; rolldown's own error if it doesn't parse. */
async function asCommonJs(source, file) {
  const bundle = await rolldown({
    input: MADE,
    logLevel: 'silent',
    makeAbsoluteExternalsRelative: false,
    plugins: [madeModule(source, file)],
  });
  try {
    const { output } = await bundle.generate({ format: 'cjs', exports: 'named' });
    return output[0].code;
  } finally {
    await bundle.close();
  }
}

/** A rolldown error as a line: the file, the line it names and what's wrong. */
function errorLine(error, file) {
  const first = error.errors?.[0] ?? error;
  const line = first.loc?.line;
  const text = String(first.message ?? error).replace(COLOURS, '').split('\n')[0].replace(/^\[[A-Z_]+\]\s*/, '');
  return `make: ${file}${line ? `:${line}` : ''}: ${text}`;
}

/** `source` (the text of `file`) as the module text the game runs. Throws naming the first syntax error. */
export async function moduleText(source, file) {
  let code;
  try {
    code = await asCommonJs(source, file);
  } catch (error) {
    throw labError(errorLine(error, file));
  }
  if (!/\bexports\.(build|default)\b/.test(code)) {
    throw labError(`make: ${file} exports no build(kit): export function build(kit: MakeKit) { ... }`);
  }
  return importsFromRoot(code, file);
}

/** What the `make` step is sent for `name` from `file`, placed by the command's options if they say where. */
export async function makeArgs(name, file, options) {
  if (!name || !MAKE_NAME.test(name))
    throw labError('make takes a name (letters, digits, - and _): join make <name> --file path');
  if (!file) throw labError('make needs its module: join make <name> --file path/to/thing.ts');
  const args = { name, code: await moduleText(readFileSync(file, 'utf8'), file) };
  if (options.at) {
    const at = options.at.map(Number);
    if (at.length !== 3 || at.some((n) => !Number.isFinite(n))) throw labError('--at is three numbers, x,y,z (m)');
    args.at = at;
  }
  if (options.turn !== undefined) args.turn = options.turn;
  return args;
}

/** A made thing as a line: its name, where it stands, what it holds. */
export function madeLine(thing) {
  const size = `${thing.meshes} meshes, ${thing.triangles} triangles`;
  const moves = thing.updaters ? `, ${thing.updaters} updater${thing.updaters === 1 ? '' : 's'}` : '';
  const stands = thing.obstacles ? `, ${thing.obstacles} obstacle${thing.obstacles === 1 ? '' : 's'} named` : '';
  const state = thing.error
    ? `  [its updaters stopped: ${thing.error}]`
    : thing.shown === false
      ? '  [hidden: not this place]'
      : '';
  return `${thing.name}: in ${thing.place} at ${thing.at.join(', ')} (${size}${moves}${stands})${state}`;
}
