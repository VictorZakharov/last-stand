// `lab fight`'s weighing of the server's code: the fight's build (server/fight/dist), each byte charged to the source
// module it was built from, read off the build's source maps. A room holds its code's source on its heap (V8 keeps a
// script's text for its lazy compiles), so a module the fight never runs still costs every room its bytes: this says
// what's in the build and fails on any part of Three.js, including its core.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { REPO } from './paths.mjs';

const MB = 1e6;
/** the most the server's code may weigh (MB of built source): 1.0 with three's node side and the heroes' models left
 *  out, 2.5 with them */
export const CODE_BUDGET_MB = 1.25;
/** the largest modules listed */
const LISTED = 12;
/** bytes no mapping covers, charged here */
export const UNMAPPED = '(unmapped)';

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** One segment of a source map's mappings, its numbers (each relative to the one before it). */
export function decodeSegment(segment) {
  const values = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = BASE64.indexOf(char);
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
      continue;
    }
    values.push(value & 1 ? -(value >> 1) : value >> 1);
    value = 0;
    shift = 0;
  }
  return values;
}

/** The bytes of `code` (a built file's text) charged to each of `map`'s sources, by its mappings: a segment's bytes
 *  run to the next segment or its line's end, and what comes before a line's first segment is `UNMAPPED`. */
export function bytesBySource(code, map) {
  const lines = code.split('\n');
  const bytes = new Map();
  const charge = (source, count) => bytes.set(source, (bytes.get(source) ?? 0) + count);
  const lineMappings = map.mappings.split(';');
  let source = 0;
  for (let line = 0; line < lines.length; line++) {
    const length = lines[line].length + 1;
    const segments = (lineMappings[line] ?? '').split(',').filter(Boolean);
    let column = 0;
    const starts = [];
    for (const segment of segments) {
      const values = decodeSegment(segment);
      column += values[0];
      if (values.length > 1) source += values[1];
      starts.push({ column, source: values.length > 1 ? map.sources[source] : UNMAPPED });
    }
    charge(UNMAPPED, starts.length ? starts[0].column : length);
    starts.forEach((start, at) => charge(start.source, (starts[at + 1]?.column ?? length) - start.column));
  }
  return bytes;
}

/** Rolldown emits no source map for an empty entry forwarding to the shared
 *  combat body chunk. Only permit relative imports and an empty export. */
export const forwardingOnly = code => /^(?:\s*import\s*["']\.\/[\w.-]+\.js["'];)*\s*export\s*\{\s*\};?\s*$/.test(code);

/** Every built file of the fight's build in `dir` (its chunks too, not the builds beside it) weighed by source, each
 *  source named from the repo's root: `{ total, bytes }`. */
export function codeOf(dir) {
  const bytes = new Map();
  let total = 0;
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!/\.(m?js|cjs)$/.test(name) || /^(contexts|whole)\b/.test(name)) continue;
    const file = join(dir, name);
    const code = readFileSync(file, 'utf8');
    total += code.length;
    if (!existsSync(`${file}.map`) && forwardingOnly(code)) {
      bytes.set(UNMAPPED, (bytes.get(UNMAPPED) ?? 0) + code.length);
      continue;
    }
    const map = JSON.parse(readFileSync(`${file}.map`, 'utf8'));
    for (const [source, count] of bytesBySource(code, map)) {
      const named = source === UNMAPPED ? source : relative(REPO, resolve(dirname(file), source)).replaceAll('\\', '/');
      bytes.set(named, (bytes.get(named) ?? 0) + count);
    }
  }
  return { total, bytes };
}

/** A source's group: a package's own name, or the game's top directory under src/. */
export function groupOf(source) {
  const inPackage = source.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
  if (inPackage) return inPackage[1];
  const inGame = source.match(/^src\/([^/]+)\//);
  return inGame ? `src/${inGame[1]}` : source;
}

const inMb = (bytes) => (bytes / MB).toFixed(2);

/** `code`'s lines for the report: its weight, by group, and its largest modules. */
export function codeLines(code) {
  const groups = new Map();
  for (const [source, count] of code.bytes) groups.set(groupOf(source), (groups.get(groupOf(source)) ?? 0) + count);
  const largest = (entries) => [...entries].sort((a, b) => b[1] - a[1]);
  const groupList = largest(groups).filter(([, count]) => count >= 0.02 * MB);
  const lines = [
    `the server's code: ${inMb(code.total)} MB, ${groupList.map(([g, c]) => `${g} ${inMb(c)}`).join(', ')}`,
  ];
  const modules = largest(code.bytes)
    .slice(0, LISTED)
    .map(([source, count]) => `${source} ${inMb(count)}`);
  lines.push(`  its largest modules (MB): ${modules.join(', ')}`);
  return lines;
}

/** What's wrong with `code`: what must never be in it, and its weight past the budget. */
export function judgeCode(code) {
  const problems = [...code.bytes].filter(([source]) => groupOf(source) === 'three')
    .map(([source, bytes]) => `the server's code holds ${source} (${inMb(bytes)} MB)`);
  if (code.total > CODE_BUDGET_MB * MB) {
    problems.push(`the server's code is ${inMb(code.total)} MB, past its ${CODE_BUDGET_MB} MB`);
  }
  return problems;
}
