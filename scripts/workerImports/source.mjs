// What one module's source says to the worker-imports gate: the modules it loads (type-only imports load nothing)
// and the page's globals it names (the DOM, storage), read from its code with comments and strings left out.

/** The page's globals a worker has none of: the DOM and the page's storage. */
export const DOM_NAMES = ['document', 'window', 'localStorage', 'sessionStorage'];

// a name as code reads it: never a property (`options.window`) nor an object's key (`{ window: 0.16 }`, a foe's
// attack's: before a colon, where a ternary's `? window :` stands after its `?`)
const DOM_PATTERN = new RegExp(`(?<![.\\w$])(${DOM_NAMES.join('|')})(?![\\w$])`, 'g');
const AS_KEY = /^\s*:/;
// a class's field of the same name (`window = 0;`, a foot's stride window in models/ik.ts): first on its line, set by
// `=` and never compared; the page's own is never assigned whole
const AS_FIELD = /^\s*=(?!=)/;

// where code may change what it is: a comment, a string, a template literal, a brace
const IN_CODE = /[/'"`{}]/g;
// where a quoted string may end: an escape passed over, its quote, its line's end
const IN_QUOTED = { "'": /\\[^\n]|'|\n/g, '"': /\\[^\n]|"|\n/g };
// where a template literal's text may end: an escape passed over, its backtick, a `${`
const IN_TEMPLATE = /\\[\s\S]|`|\$\{/g;

/** Text with every character but its line ends made a space. */
const spaces = (text) => text.replace(/[^\n]/g, ' ');

/** The next match of a global pattern at or after `from`, or null. */
function nextMatch(pattern, text, from) {
  pattern.lastIndex = from;
  return pattern.exec(text);
}

/**
 * The source with its comments blanked (or, with `strings`, its string literals' contents too), each line kept
 * where it was. A quote string ends at its line's end at the latest, so a quote inside a regex literal costs one
 * line of reading at most.
 * @param {string} text the module's source
 * @param {{ strings?: boolean }} [options] blank string literals' contents too
 * @returns {string}
 */
export function blanked(text, options = {}) {
  const out = [];
  // (each open template literal's brace depth at its `${`, innermost last)
  const templates = [];
  let depth = 0;
  let index = 0;
  const literal = (from, to) => out.push(options.strings ? spaces(text.slice(from, to)) : text.slice(from, to));

  /** Reads a string's contents from `index`, its opening quote already out; stops after its closing one. */
  function readQuoted(quote) {
    let match = nextMatch(IN_QUOTED[quote], text, index);
    while (match !== null && match[0].length === 2) match = nextMatch(IN_QUOTED[quote], text, match.index + 2);
    const stop = match === null ? text.length : match.index;
    literal(index, stop);
    index = stop;
    if (match !== null && match[0] === quote) {
      out.push(quote);
      index += 1;
    }
  }

  /** Reads a template literal's text from `index`; stops after its backtick or a `${`. */
  function readTemplateText() {
    let match = nextMatch(IN_TEMPLATE, text, index);
    while (match !== null && match[0][0] === '\\') match = nextMatch(IN_TEMPLATE, text, match.index + 2);
    const stop = match === null ? text.length : match.index;
    literal(index, stop);
    index = stop;
    if (match === null) return;
    out.push(match[0]);
    index += match[0].length;
    if (match[0] === '${') {
      templates.push(depth);
      depth += 1;
    }
  }

  while (index < text.length) {
    const match = nextMatch(IN_CODE, text, index);
    const at = match === null ? text.length : match.index;
    out.push(text.slice(index, at));
    index = at;
    if (match === null) break;
    const char = match[0];
    const next = text[at + 1];
    if (char === '/' && (next === '/' || next === '*')) {
      const close = next === '/' ? text.indexOf('\n', at) : text.indexOf('*/', at + 2);
      const stop = close < 0 ? text.length : close + (next === '/' ? 0 : 2);
      out.push(spaces(text.slice(at, stop)));
      index = stop;
      continue;
    }
    out.push(char);
    index += 1;
    if (char === '\'' || char === '"') {
      readQuoted(char);
    } else if (char === '`') {
      readTemplateText();
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (templates.length && templates[templates.length - 1] === depth) {
        templates.pop();
        readTemplateText();
      }
    }
  }
  return out.join('');
}

// `import ... from 'x'` and `export ... from 'x'`, their clause (group 2) read for `type`
const FROM = /(?<![\w$.])(import|export)\s+([^;'"`]*?)\s*from\s*(['"])([^'"\n]+)\3/dg;
// `import 'x'`, for its effects alone
const BARE = /(?<![\w$.])import\s*(['"])([^'"\n]+)\1/dg;
// `import('x')`, loaded when it runs: still loaded. Group 1 is a `typeof ` before it, group 4 a name after it:
// either makes it a type (`import('x').Engine`, `typeof import('x')`), which loads nothing
const DYNAMIC = /(typeof\s+)?(?<![\w$.])import\s*\(\s*(['"])([^'"\n]+)\2\s*\)(\s*\.\s*[\w$]+)?/dg;
const PROMISE_METHODS = /\.\s*(then|catch|finally)$/;

/** Whether an `import(...)` match names a type, never loading its module. */
function typeImport(match) {
  if (match[1]) return true;
  return match[4] !== undefined && !PROMISE_METHODS.test(match[4]);
}

/**
 * Whether an import's clause loads nothing: `import type`, `export type`, or braces naming types alone.
 * @param {string} clause what stands between `import`/`export` and `from`
 * @returns {boolean}
 */
export function typeOnly(clause) {
  const trimmed = clause.trim();
  if (/^type\b/.test(trimmed)) return true;
  const braces = /^\{([^}]*)\}$/.exec(trimmed);
  if (!braces) return false;
  const members = braces[1].split(',').map((member) => member.trim()).filter(Boolean);
  return members.length > 0 && members.every((member) => /^type\s/.test(member));
}

/**
 * The specifiers a module loads, in the order written: its static imports and re-exports that aren't type-only,
 * its bare imports and its dynamic ones.
 * @param {string} text the module's source
 * @returns {string[]}
 */
export function importsOf(text) {
  // (the imports are found in the code with its strings blanked, so one written in a string is none, and each
  // specifier is read from the code with them kept, at the same place: blanking keeps every character's place)
  const code = blanked(text);
  const bare = blanked(text, { strings: true });
  const specAt = (match, group) => code.slice(...match.indices[group]);
  const found = [];
  for (const match of bare.matchAll(FROM)) {
    if (!typeOnly(match[2])) found.push({ at: match.index, spec: specAt(match, 4) });
  }
  for (const match of bare.matchAll(BARE)) found.push({ at: match.index, spec: specAt(match, 2) });
  for (const match of bare.matchAll(DYNAMIC)) {
    if (!typeImport(match)) found.push({ at: match.index, spec: specAt(match, 3) });
  }
  return found.sort((a, b) => a.at - b.at).map((entry) => entry.spec);
}

// `import.meta.glob` up to the `(` its patterns open (a type argument before it may hold brackets of its own)
const GLOB = /(?<![\w$])import\s*\.\s*meta\s*\.\s*glob\b[^;]*?\(\s*(?=['"[])/g;
// a quoted pattern
const QUOTED = /(['"])([^'"\n]+)\1/g;

/**
 * The patterns of every `import.meta.glob` a module calls, in the order written: each loads what it matches (a lazy
 * glob when it runs, as a dynamic import does), `!` before one leaving out what it matches.
 * @param {string} text the module's source
 * @returns {string[][]} each call's patterns
 */
export function globsOf(text) {
  const code = blanked(text);
  const bare = blanked(text, { strings: true });
  const calls = [];
  for (const match of bare.matchAll(GLOB)) {
    const open = match.index + match[0].length;
    const close = code[open] === '[' ? code.indexOf(']', open) + 1 : bare.indexOf(code[open], open + 1) + 1;
    const argument = code.slice(open, close);
    calls.push([...argument.matchAll(QUOTED)].map((quoted) => quoted[2]));
  }
  return calls;
}

/**
 * The page's globals a module's code names (`DOM_NAMES`), each once, never a property of the same name
 * (`options.window`) nor a word in a comment or a string.
 * @param {string} text the module's source
 * @returns {string[]}
 */
export function domNamesIn(text) {
  const code = blanked(text, { strings: true });
  const named = [...code.matchAll(DOM_PATTERN)];
  const used = named.filter((match) => !asKey(code, match) && !asField(code, match));
  return [...new Set(used.map((match) => match[1]))];
}

/** Whether a name followed by a colon is an object's key, never code's use of it (`cond ? window : other`). */
function asKey(code, match) {
  const after = code.slice(match.index + match[0].length);
  return AS_KEY.test(after) && !/\?\s*$/.test(code.slice(0, match.index));
}

/** Whether a name is a class's field declared at the start of its line (`window = 0;`). */
function asField(code, match) {
  const lineStart = code.lastIndexOf('\n', match.index - 1) + 1;
  const before = code.slice(lineStart, match.index);
  return /^\s*$/.test(before) && AS_FIELD.test(code.slice(match.index + match[0].length));
}
