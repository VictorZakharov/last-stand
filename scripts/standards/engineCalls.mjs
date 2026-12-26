// The engine's calls are named whole where they're made (`engine.set_quality(...)`), never by a name put together as
// the page runs (`engine[name](...)`). What the game asks of the engine is then in its source: a search finds every
// use of a call, and Bulwark's build can leave out the calls a game never names (docs/agents/engine-build.md).
//
// TypeScript refuses `engine[name]` where `name` is any string. This refuses the ways round it (the engine's type cast
// away, a key typed `keyof Engine`, `Reflect`), and the same in the scripts TypeScript doesn't read.
import { blanked } from '../workerImports/source.mjs';

/** what the code calls the engine and its module, where no type in the file says so */
const USUAL_NAMES = ['engine', 'bulwark'];
/** the path of a build's module or types, in its quotes */
const BUILD_PATH = String.raw`['"][^'"]*\/pkg(?:-webgl)?\/bulwark[^'"]*['"]`;
/** an import of a build's own module or types, its names the first group */
const FROM_BUILD = new RegExp(String.raw`\bimport\s+(?:type\s+)?([^;'"]*?)\s+from\s+${BUILD_PATH}`, 'g');
/** a value typed by a build's module where it's declared, its name the first group */
const TYPED_IN_PLACE = new RegExp(String.raw`(\w+)[?!]?\s*:\s*import\(\s*${BUILD_PATH}\s*\)\.\w+\b(?!\s*\[)`, 'g');
/** what the engine's type is cast to for any name to be asked of it */
const ANY_NAMES = String.raw`(?:unknown\s+as\s+)?(?:any\b|object\b|Record\b|unknown\b(?!\s+as\b)|\{\s*\[)`;
/** a key made as the page runs: one written out in quotes is in the source like any other */
const MADE_KEY = String.raw`\[(?!\s*(['"])[^'"]*\1\s*\])`;
/** a file with none of these words holds nothing of the engine's (a build's path has the last) */
const MENTIONED = /\b(?:engine|Engine|bulwark)\b/;
/** the files whose words are the game's calls, as Bulwark's build reads them */
const SOURCE = /\.(?:tsx?|jsx?|mjs|html)$/;
const BUILDS = /^src\/engine\/pkg/;

/** Whether `file` may call the engine: any script of the repository but the engine's builds. */
export function mayCallEngine(file) {
  return SOURCE.test(file) && !BUILDS.test(file);
}

/** What a file imports of a build: its types' names there, and the names its whole module goes by. */
function importedFrom(code) {
  const types = new Set();
  const modules = new Set();
  for (const [, names] of code.matchAll(FROM_BUILD)) {
    for (const [, name] of names.matchAll(/\*\s*as\s+(\w+)/g)) modules.add(name);
    const listed = /\{([^}]*)\}/.exec(names)?.[1] ?? '';
    for (const name of listed.split(',')) {
      const own = name.trim().split(/\s+as\s+/).pop().replace(/^type\s+/, '');
      if (own) types.add(own);
    }
  }
  return { types, modules };
}

/** The names a file holds the engine's objects by, and those of their types. */
function namesIn(code) {
  const { types, modules } = importedFrom(code);
  const held = new Set([...USUAL_NAMES, ...modules]);
  for (const [, name] of code.matchAll(TYPED_IN_PLACE)) held.add(name);
  if (types.size) {
    // (a list of them, `Legs[]`, is read by its index)
    const typed = new RegExp(String.raw`(\w+)(?:\(\))?[?!]?\s*:\s*(?:${[...types].join('|')})\b(?!\s*\[)`, 'g');
    for (const [, name] of code.matchAll(typed)) held.add(name);
  }
  return { held: [...held].join('|'), types: ['Engine', ...types, ...modules].join('|') };
}

/** Each way a call's name can go unwritten: what it looks like, and what to say of it. */
function waysRound({ held, types }) {
  return [
    {
      pattern: String.raw`\b(?:${held})\b(?:\(\))?!?\s*(?:\?\.)?\s*${MADE_KEY}`,
      said: 'a call of the engine\'s by a name made as the page runs',
    },
    {
      pattern: String.raw`\b(?:${held})\b!?\s+as\s+${ANY_NAMES}`,
      said: 'the engine\'s type cast away, so any name can be asked of it',
    },
    {
      pattern: String.raw`\bkeyof\s+(?:typeof\s+)?(?:${types})\b`,
      said: 'a key that may be any call of the engine\'s',
    },
    {
      pattern: String.raw`\bReflect\.\w+\(\s*(?:\w+[!?]?\.)*(?:${held})\b`,
      said: 'the engine\'s calls reached by Reflect',
    },
  ];
}

/** Every call of the engine's a file may make without writing its name, as `{ line, message }`. */
export function unnamedEngineCalls(source) {
  if (!MENTIONED.test(source)) return [];
  const names = namesIn(blanked(source));
  const code = blanked(source, { strings: true });
  return waysRound(names).flatMap(({ pattern, said }) => [...code.matchAll(new RegExp(pattern, 'g'))].map((found) => ({
    line: code.slice(0, found.index).split('\n').length,
    message: `${said}: write each call whole, engine.set_quality(...) (docs/agents/engine-build.md)`,
  })));
}
