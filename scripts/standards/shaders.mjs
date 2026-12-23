// Shaders: no `smoothstep(a, b, x)` with `a >= b`, undefined in WGSL and GLSL (the root AGENTS.md's NaN rule:
// black lines and boxes smeared by bloom). Read in `.wgsl` and `.glsl` files whole, and in a script's template
// literals, where the game writes its shaders; the scripts' own `smoothstep` (the engine API's, defined either way)
// is left alone. Only edges written as numbers are judged: `1.0 - smoothstep(b, a, x)` is the fix.
//
// And no `switch`: Apple's GPUs draw a shader with one in it 6 to 18 times slower at 4 samples a pixel than the same
// ways picked by an `if` each (docs/agents/tiled-gpu.md; `lab samplecost` on a Mac shows it).

const NUMBER = String.raw`-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?[fh]?`;
const CALL = new RegExp(String.raw`\bsmoothstep\(\s*(${NUMBER})\s*,\s*(${NUMBER})\s*,`, 'g');
const SWITCH = /\bswitch\b[^;{}\n]*\{/g;

/** Whether `file` is a shader or a script that may hold one. */
export function readsShaders(file) {
  if (!file.startsWith('src/') || /^src\/engine\/pkg/.test(file)) return false;
  return /\.(wgsl|glsl|ts|js|mjs)$/.test(file) && !/\.test\.ts$/.test(file);
}

/** The parts of a script inside template literals, each its text and where it starts. */
export function templateLiterals(source) {
  const parts = [];
  /** the stack of what's open: 'tpl' a template's text, a number a `${` expression's open braces */
  const open = [];
  let start = -1;
  let index = 0;
  const inTemplate = () => open[open.length - 1] === 'tpl';
  while (index < source.length) {
    const char = source[index];
    if (inTemplate()) {
      if (char === '\\') {
        index += 2;
        continue;
      }
      if (char === '`' || (char === '$' && source[index + 1] === '{')) {
        parts.push({ at: start, text: source.slice(start, index) });
        if (char === '`') open.pop();
        else open.push(0);
        index += char === '`' ? 1 : 2;
        continue;
      }
      index++;
      continue;
    }
    if (char === '/' && source[index + 1] === '/') {
      index = source.indexOf('\n', index);
      if (index < 0) break;
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end < 0 ? source.length : end + 2;
      continue;
    }
    if (char === '\'' || char === '"') {
      index = endOfString(source, index);
      continue;
    }
    if (char === '`') {
      open.push('tpl');
      start = index + 1;
    } else if (char === '{' && open.length) {
      open[open.length - 1]++;
    } else if (char === '}' && open.length) {
      if (open[open.length - 1] === 0) {
        open.pop();
        start = index + 1;
      } else {
        open[open.length - 1]--;
      }
    }
    index++;
  }
  return parts;
}

/** Past the quoted string starting at `at`. */
function endOfString(source, at) {
  const quote = source[at];
  let index = at + 1;
  while (index < source.length && source[index] !== quote && source[index] !== '\n') {
    index += source[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

/** A file's shaders, each its text with its comments blanked and where it starts. */
function shadersIn(file, source) {
  const whole = /\.(wgsl|glsl)$/.test(file);
  const parts = whole ? [{ at: 0, text: source }] : templateLiterals(source);
  const blanked = (text) => text.replace(/\/\/[^\n]*/g, (comment) => ' '.repeat(comment.length));
  return parts.map(({ at, text }) => ({ at, text: blanked(text) }));
}

/** Every `switch` in a file's shaders, as `{ line, message }`. */
export function shaderSwitches(file, source) {
  return shadersIn(file, source).flatMap(({ at, text }) => [...text.matchAll(SWITCH)].map((found) => ({
    line: source.slice(0, at + found.index).split('\n').length,
    message: 'a switch in a shader: Apple\'s GPUs draw it many times slower at 4 samples a pixel, so pick by an if each',
  })));
}

/** Every reversed `smoothstep` in a file's text, as `{ line, message }`. */
export function reversedSmoothsteps(file, source) {
  const problems = [];
  for (const part of shadersIn(file, source)) {
    for (const call of part.text.matchAll(CALL)) {
      const low = parseFloat(call[1]);
      const high = parseFloat(call[2]);
      if (low < high) continue;
      const line = source.slice(0, part.at + call.index).split('\n').length;
      problems.push({ line, message: `smoothstep(${call[1]}, ${call[2]}, ...) has its edges reversed (undefined in ` +
        `WGSL and GLSL: NaN, black on screen): write 1.0 - smoothstep(${call[2]}, ${call[1]}, ...)` });
    }
  }
  return problems;
}
