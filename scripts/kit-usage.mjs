// `npm run check:kit`: the game's UI is drawn through the UI kit (src/ui/kit: the engine draws it, not the page; #973,
// and from the owner, #1251: "we should have no native UI, only engine based by now"). What tells for sure is a drawn
// frame, `npm run lab -- ui`'s `page paints` line, which needs a WebGPU browser and so never runs in the PR checks;
// this holds what a script can, with no browser:
//
// 1. every element the page's markup puts in its body (play.html, the parts it names in src/ui/html, each screen's
//    in src/ui/screens/<id>/) is named, by its id, in a module that draws with the kit: one that imports the kit or
//    marks an element `kit-mirror` (kept on the page out of sight) or `kit-ghost` (laid out, painting nothing);
// 2. a module that puts an element on the page itself (`document.body.append(...)`) is listed here with what it adds:
//    ids held as the markup's are, or why what it adds is no UI;
// 3. every screen has a state of `lab ui` named after it (tools/lab/page/uiStates/<id>.ts), so `page paints` sees it
//    whenever the lab runs.
//
// It can't see what only a frame shows: an element added inside one that is no mirror, a rule that draws it wrong, a
// second element from a module listed already, a module that imports the kit for something else and names a panel
// the page paints. Those stay `lab ui`'s. Its own rules are tested on planted faults: `npm run checks:test`.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARTS_DIR = 'src/ui/html';
const SCREENS_DIR = 'src/ui/screens';
const STATES_DIR = 'tools/lab/page/uiStates';

/** what the page holds that the kit doesn't draw, each with why: an id, or a root with none by its first class */
// sorted
export const NOT_THE_KITS = new Map([
  ['.svg-defs', 'the logo\'s gradients and filters, of no size: nothing drawn'],
  ['game', 'where the engine\'s canvas stands'],
  ['loading', 'the loading screen shows before the engine has started (from the owner: "Leave loading for now")'],
  ['rust-fault', 'the notice that the engine failed, which the engine can\'t be asked to draw'],
]);

/** the modules that put an element on the page themselves, each with what it adds: the ids of what the kit draws
 *  (held as the markup's roots are), or why what it adds is no UI */
// sorted
export const PUT_BY_CODE = new Map([
  ['src/dev/agent.ts', { ids: ['dev-agent-ask', 'dev-agent-badge'] }],
  ['src/dev/agentDraw.ts', { ids: ['dev-agent-draw'] }],
  ['src/dev/panel.ts', { ids: ['dev-panel', 'dev-tab', 'dev-fly'] }],
  ['src/engine/said.ts', { ids: ['rust-fault'] }],
  ['src/landing.ts', { why: 'the home page logo zoom before navigation to the game' }],
  ['src/landingMagic.ts', { why: 'cursor light and particles on the public home page' }],
  ['src/ui/altForms.ts', { ids: ['alt-select'] }],
  ['src/ui/chat.ts', { ids: ['chat', 'btn-chat'] }],
  ['src/ui/clipboard.ts', { why: 'a field selected for a copy where the clipboard is refused, taken away at once' }],
  ['src/ui/itemIcons.ts', { why: 'the item icons\' svg definitions, of no size' }],
  ['src/ui/kit/lineHeight.ts', { why: 'a hidden span a line\'s height is measured in' }],
  ['src/ui/kit/safeArea.ts', { why: 'a hidden probe the safe-area insets are read from' }],
  ['src/ui/logoWind.ts', { why: 'the loading screen\'s logo blown away, a canvas of the loading screen\'s own' }],
  ['src/ui/photo.ts', { why: 'a download link clicked and taken away' }],
  ['src/ui/pvpMenu.ts', { ids: ['duel-ask'] }],
  ['src/ui/scoreboard.ts', { ids: ['scoreboard'] }],
  ['src/ui/training.ts', { ids: ['tut-ring'] }],
]);

/** the screens with no state of `lab ui` yet: none now (the eight the check first found have theirs,
 *  VictorZakharov/last-stand#1296). A new screen adds its state; one that can't yet is listed here with its issue,
 *  and leaves the list as it's given one */
// sorted
export const STATES_OWED = new Set([
]);

/** the elements that take no end tag */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track',
  'wbr']);
/** markup's pieces in turn: a comment, a script or a style whole, an end tag (2), a start tag (3) with its attributes
 *  (4) */
const PIECE = new RegExp([
  '<!--[\\s\\S]*?-->',
  '<(script|style)\\b[\\s\\S]*?<\\/\\1\\s*>',
  '<\\/([\\w-]+)\\s*>',
  '<([\\w-]+)((?:"[^"]*"|\'[^\']*\'|[^>"\'])*)>',
].join('|'), 'g');
/** a line that's a comment alone, or a block comment's line */
const COMMENT = /^\s*(?:\/\/|\/\*|\*)/;
/** a module's own use of the kit: an import from it, or an element marked as one the kit draws */
const USES_KIT = /from\s+['"][^'"]*\/kit\/[\w/]+['"]|kit-mirror|kit-ghost/;
/** an element put on the page by code */
const PUTS_ON_PAGE =
  /\bdocument\.body\.(?:append|appendChild|prepend|insertBefore|insertAdjacent\w+|replaceChildren)\s*\(/;

/** An attribute's value in a start tag's attributes, or none. */
function attribute(attributes, name) {
  const found = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return found ? (found[1] ?? found[2]) : '';
}

/**
 * The elements at the top of a piece of markup, in its order: each one's tag, id, first class and line. Scripts and
 * styles are passed over. An end tag closes the nearest element of its name left open, and one with none is ignored,
 * as a browser reads it.
 */
export function rootsOf(markup) {
  const roots = [];
  const open = [];
  for (const piece of markup.matchAll(PIECE)) {
    const [, , closed, tag, attributes = ''] = piece;
    if (closed) {
      const at = open.lastIndexOf(closed.toLowerCase());
      if (at >= 0) open.length = at;
      continue;
    }
    if (!tag) continue;
    const name = tag.toLowerCase();
    if (!open.length) {
      const line = markup.slice(0, piece.index).split('\n').length;
      const cls = attribute(attributes, 'class').split(/\s+/)[0];
      roots.push({ tag: name, id: attribute(attributes, 'id'), cls, line });
    }
    if (!VOID.has(name) && !attributes.trimEnd().endsWith('/')) open.push(name);
  }
  return roots;
}

/** What's inside a page's `<body>`, the lines before it kept blank so a line there is the page's own. */
export function bodyOf(page) {
  const start = page.indexOf('>', page.search(/<body[\s>]/)) + 1;
  const end = page.lastIndexOf('</body>');
  return page.slice(0, start).replace(/[^\n]/g, '') + page.slice(start, end < 0 ? page.length : end);
}

/** A module's code alone: its lines that aren't a comment's. */
const codeOf = (text) => text.split('\n').filter((line) => !COMMENT.test(line)).join('\n');

/** Whether a module draws with the kit: its code imports it or marks an element as the kit's. */
export const drawsWithKit = (text) => USES_KIT.test(codeOf(text));

/** Whether a module's code names the element `id`: in quotes, or as `#id` in a selector. */
export function names(text, id) {
  const literal = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:['"\`]|#)${literal}(?![\\w-])`).test(codeOf(text));
}

/** Whether a module's code puts an element on the page itself. */
export const putsOnPage = (text) => PUTS_ON_PAGE.test(codeOf(text));

/** Whether some module of `sources` (path to text) that draws with the kit names `id`. */
const drawnByKit = (id, sources) => [...sources.values()].some((text) => drawsWithKit(text) && names(text, id));

/**
 * The roots of the page's markup that no module drawing with the kit names. `markup` is each file's path and text
 * (play.html's given as its body), `sources` each module's.
 */
export function unportedRoots(markup, sources, notTheKits = NOT_THE_KITS) {
  const problems = [];
  for (const [path, text] of markup) {
    for (const root of rootsOf(text)) {
      const known = root.id || (root.cls ? `.${root.cls}` : '');
      if (notTheKits.has(known)) continue;
      const shown = `${path}:${root.line}: <${root.tag}${root.id ? ` id="${root.id}"` : ''}>`;
      if (!root.id) problems.push(`${shown} has no id for a module of the kit to name it by`);
      else if (!drawnByKit(root.id, sources)) problems.push(`${shown} is named by no module that draws with the kit`);
    }
  }
  return problems;
}

/**
 * What's wrong with the elements code puts on the page: a module that does and isn't listed, one listed that no
 * longer does, an id listed that its module doesn't name, or one no module drawing with the kit names.
 */
export function codeProblems(sources, putByCode = PUT_BY_CODE, notTheKits = NOT_THE_KITS) {
  const problems = [];
  for (const [path, text] of sources) {
    if (putsOnPage(text) && !putByCode.has(path)) {
      problems.push(`${path} puts an element on the page (document.body) and isn't in PUT_BY_CODE`);
    }
  }
  for (const [path, added] of putByCode) {
    const text = sources.get(path);
    if (text === undefined || !putsOnPage(text)) {
      problems.push(`${path} is in PUT_BY_CODE and puts nothing on the page: take it out of the list`);
      continue;
    }
    for (const id of added.ids ?? []) {
      if (!names(text, id)) problems.push(`${path} is listed as adding #${id}, which it doesn't name`);
      else if (!notTheKits.has(id) && !drawnByKit(id, sources)) {
        problems.push(`${path} adds #${id}, which no module that draws with the kit names`);
      }
    }
  }
  return problems;
}

/** Whether a state of `lab ui` is a screen's: named after it (`talk`, `talkTouch`). */
const stateOf = (screen, state) => state.startsWith(screen) && !/^[a-z0-9]/.test(state.slice(screen.length));

/** The screens with no state of `lab ui`, and those listed as owing one that have one or are gone. */
export function stateProblems(screens, states, owed = STATES_OWED) {
  const problems = [];
  for (const screen of screens) {
    const seen = states.some((state) => stateOf(screen, state));
    const state = `${STATES_DIR}/${screen}.ts`;
    if (!seen && !owed.has(screen)) {
      problems.push(`the screen ${screen} has no state of lab ui (${state}): page paints never sees it`);
    }
    if (seen && owed.has(screen)) {
      problems.push(`the screen ${screen} has its state of lab ui: take it out of STATES_OWED`);
    }
  }
  for (const screen of owed) {
    if (screens.includes(screen)) continue;
    problems.push(`${screen} is in STATES_OWED and is no screen: take it out of the list`);
  }
  return problems;
}

/** A file's text, by its path from the root. */
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

/** Every file under `dir` (from the root) whose name `keep` takes, by its path from the root. */
function filesUnder(dir, keep) {
  const found = [];
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) found.push(...filesUnder(path, keep));
    else if (keep(entry.name)) found.push(path);
  }
  return found;
}

/** The page's markup as the build puts it together: play.html's body, the parts it names, every screen's. */
function pageMarkup() {
  const index = read('play.html');
  const parts = [...index.matchAll(/^ {2}<!-- part: ([\w-]+) -->$/gm)].map((named) => `${PARTS_DIR}/${named[1]}.html`);
  const screens = filesUnder(SCREENS_DIR, (name) => name.endsWith('.html'));
  return new Map([['play.html', bodyOf(index)], ...[...parts, ...screens].map((path) => [path, read(path)])]);
}

/** The game's modules, each path's text. */
function gameSources() {
  const paths = filesUnder('src', (name) => name.endsWith('.ts') && !name.endsWith('.d.ts'));
  return new Map(paths.map((path) => [path, read(path)]));
}

/** The names of a folder's entries that `keep` takes. */
function namesIn(dir, keep) {
  const entries = readdirSync(join(ROOT, dir), { withFileTypes: true });
  return entries.filter(keep).map((entry) => entry.name);
}

function main() {
  const sources = gameSources();
  const markup = pageMarkup();
  const screens = namesIn(SCREENS_DIR, (entry) => entry.isDirectory());
  const stateFiles = namesIn(STATES_DIR, (entry) => entry.name.endsWith('.ts'));
  const states = stateFiles.map((name) => name.slice(0, -'.ts'.length));
  const problems = [
    ...unportedRoots(markup, sources),
    ...codeProblems(sources),
    ...stateProblems(screens, states),
  ];
  if (!problems.length) {
    const roots = [...markup.values()].reduce((count, text) => count + rootsOf(text).length, 0);
    console.log(`the page's UI is the kit's: ${roots} roots of its markup and ${PUT_BY_CODE.size} modules that add to`
      + ` it held, ${screens.length} screens (${STATES_OWED.size} still owed a state of lab ui)`);
    return;
  }
  console.error(`${problems.length} of the page's own that the UI kit doesn't draw, or that lab ui never sees:`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error('\nThe game\'s UI is drawn by the engine through the kit (src/ui/kit/AGENTS.md): draw a new panel'
    + ' with a sheet or panels of its own, its element kept as a kit-mirror, and give a new screen its state of'
    + ' lab ui (tools/lab/page/uiStates/). What is rightly the page\'s is listed in scripts/kit-usage.mjs, with why.');
  process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
