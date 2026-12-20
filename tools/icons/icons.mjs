// `npm run icons -- <command>`: the skill icons (`src/ui/skillArt/<impl>.webp`): each class's side by side at a slot's
// size (`sheet`), how each fits the round touch buttons (`check`), a painted original made into one (`add`) and each
// class's default keys drawn for the README (`keys`). The foes' moves a Versus player makes have icons of their own
// (`src/ui/skillArt/foes/foe-<id>.webp`, named by the move's `art`: `add --foe`, `check --foes`; the prefix
// keeps them out of the install's precache, scripts/pwa.ts). README.md says how
// to run each.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { exportIcon, squared } from './export.mjs';
import { fitLine, measure, problems } from './fit.mjs';
import { readRgb } from './image.mjs';
import { writeDiagrams } from './keys.mjs';
import { sheet } from './sheet.mjs';
import { ROOT, artOf, classSkills } from './skills.mjs';

/** where the sheet goes unless told otherwise */
const SHEET = join(ROOT, 'tools', 'icons', 'out', 'sheet.png');
/** where the classes' key diagrams go: the README's pictures */
const KEYS = join(ROOT, 'docs', 'screenshots');
/** where the foes' move icons are, each `foe-<art>.webp` by its move's `art` (entities/foeMoves.ts) */
const FOE_ART = join(ROOT, 'src', 'ui', 'skillArt', 'foes');
/** the width a skill's name is padded to in `check`'s lines */
const NAME_WIDTH = 18;

const USAGE = `usage: npm run icons -- <command>
  sheet [--try impl=picture]... [--zoom z] [--classes a,b] [--out file]
        each class's icons side by side, at a slot's size too (default: ${relative(ROOT, SHEET)})
  check [--classes a,b] [--foes]
        how each icon fits the round touch buttons; exits with 1 when one doesn't, or a skill has none;
        --foes the foes' move icons instead (src/ui/skillArt/foes)
  add <impl> <picture> [--zoom z] [--out file] [--foe]
        a painted original made into the skill's icon (default: src/ui/skillArt/<impl>.webp);
        --zoom enlarges its middle z times, faded out to the round button's edge;
        --foe: <impl> is a foe move's art, its icon src/ui/skillArt/foes/foe-<impl>.webp
  keys [--classes a,b] [--out folder]
        each class's default keys as a diagram for the README (default: ${relative(ROOT, KEYS)})`;

/** The `--zoom` asked for, 1 without one (an original's middle enlarged: export.mjs `zoomed`). */
function zoomOf(options) {
  const zoom = options.zoom === undefined ? 1 : Number(options.zoom);
  if (!(zoom >= 1 && zoom <= 2)) {
    refuse(`--zoom wants a number from 1 to 2: ${options.zoom}`);
  }
  return zoom;
}

/** Stops with `message` and the usage. */
function refuse(message) {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(2);
}

/** A path as the repo names it when it's inside it, else as it is. */
function shown(path) {
  const inside = relative(ROOT, path);
  return inside.startsWith('..') || isAbsolute(inside) ? path : inside;
}

/**
 * `impl=picture` pairs as a map, each picture checked to exist.
 * @param {string[]} tries
 * @returns {Map<string, string>}
 */
export function parseTries(tries) {
  const pictures = new Map();
  for (const pair of tries) {
    const at = pair.indexOf('=');
    const impl = at < 0 ? pair : pair.slice(0, at);
    const picture = at < 0 ? '' : pair.slice(at + 1);
    if (!impl || !picture || !existsSync(picture)) {
      refuse(`--try wants impl=picture, with a picture that exists: ${pair}`);
    }
    pictures.set(impl, picture);
  }
  return pictures;
}

/**
 * The classes named (comma separated), or every class.
 * @param {string | undefined} names
 */
function chosenClasses(names) {
  const classes = classSkills();
  if (!names) {
    return classes;
  }
  const wanted = names.split(',');
  const unknown = wanted.filter((name) => !classes.has(name));
  if (unknown.length) {
    refuse(`no such class: ${unknown.join(', ')} (there are ${[...classes.keys()].join(', ')})`);
  }
  return new Map(wanted.map((name) => [name, classes.get(name)]));
}

/** `sheet`: writes the sheet of the classes' icons. */
async function runSheet(options) {
  const out = options.out ? resolve(options.out) : SHEET;
  mkdirSync(dirname(out), { recursive: true });
  const canvas = await sheet(chosenClasses(options.classes), parseTries(options.try ?? []), zoomOf(options));
  writeFileSync(out, await canvas.encode('png'));
  console.log(`sheet: ${out}`);
  return 0;
}

/** `check`: how each class's icons fit the round buttons; 1 when one doesn't fit or a skill has none. */
async function runCheck(options) {
  if (options.foes) {
    return runCheckFoes();
  }
  let failed = false;
  for (const [name, skills] of chosenClasses(options.classes)) {
    console.log(name);
    for (const skill of skills) {
      const label = skill.name.padEnd(NAME_WIDTH);
      if (!existsSync(artOf(skill))) {
        console.log(`  ${label} no painted icon: shows its glyph`);
        failed = true;
        continue;
      }
      const fit = measure(await readRgb(artOf(skill)));
      const found = problems(fit);
      failed = failed || found.length > 0;
      console.log(`  ${label} ${fitLine(fit)}${found.map((problem) => `\n    ${problem}`).join('')}`);
    }
  }
  return failed ? 1 : 0;
}

/** `check --foes`: how each foe move's icon fits the round buttons; 1 when one doesn't. */
async function runCheckFoes() {
  let failed = false;
  const icons = readdirSync(FOE_ART).filter((name) => name.startsWith('foe-') && name.endsWith('.webp')).sort();
  console.log(`the foes' moves (${icons.length})`);
  for (const name of icons) {
    const fit = measure(await readRgb(join(FOE_ART, name)));
    const found = problems(fit);
    failed = failed || found.length > 0;
    const label = name.slice('foe-'.length, -'.webp'.length).padEnd(NAME_WIDTH);
    console.log(`  ${label} ${fitLine(fit)}${found.map((problem) => `\n    ${problem}`).join('')}`);
  }
  return failed ? 1 : 0;
}

/** Where `add` writes `impl`'s icon, and its name for the report: a class's skill's, or with `--foe` a foe move's. */
function addTarget(impl, options) {
  if (options.foe) {
    if (!/^[a-z][A-Za-z0-9]*$/.test(impl)) {
      refuse(`a foe move's art is a camelCase id: ${impl}`);
    }
    return { out: options.out ? resolve(options.out) : join(FOE_ART, `foe-${impl}.webp`), name: impl };
  }
  const skill = [...classSkills().values()].flat().find((listed) => listed.impl === impl);
  if (!skill) {
    refuse(`no skill has the impl ${impl} (a foe move's: --foe)`);
  }
  return { out: options.out ? resolve(options.out) : artOf(skill), name: skill.name };
}

/**
 * `add`: makes a painted original into a skill's icon, padded to fit the round buttons: into the game, or into
 * `--out` (to compare one made again with the one the game has).
 */
async function runAdd(positionals, options) {
  const [impl, picture] = positionals;
  if (!impl || !picture) {
    refuse('add wants a skill\'s impl and a picture');
  }
  if (!existsSync(picture)) {
    refuse(`no picture at ${picture}`);
  }
  const { out, name } = addTarget(impl, options);
  mkdirSync(dirname(out), { recursive: true });
  const zoom = zoomOf(options);
  const before = measure(squared(await readRgb(picture)));
  const icon = await exportIcon(picture, out, zoom);
  const after = measure(icon);
  const size = statSync(out).size;
  console.log(`${name}: ${shown(out)} (${Math.round(size / 1024)} KB)`);
  console.log(`  original  ${fitLine(before)}`);
  console.log(`  icon      ${fitLine(after)}`);
  return 0;
}

/** `keys`: each class's default keys drawn as a diagram for the README. */
async function runKeys(options) {
  const folder = options.out ? resolve(options.out) : KEYS;
  const written = await writeDiagrams(folder, [...chosenClasses(options.classes).keys()]);
  for (const path of written) {
    const { width, height } = await readRgb(path);
    console.log(`${shown(path)}: ${width}x${height}, ${Math.round(statSync(path).size / 1024)} KB`);
  }
  return 0;
}

/** The command line's options, each command's own. */
const OPTIONS = {
  try: { type: 'string', multiple: true },
  classes: { type: 'string' },
  out: { type: 'string' },
  zoom: { type: 'string' },
  foe: { type: 'boolean' },
  foes: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
};

async function main() {
  const { values, positionals } = parseArgs({ options: OPTIONS, allowPositionals: true });
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return command || values.help ? 0 : 2;
  }
  const commands = {
    sheet: () => runSheet(values),
    check: () => runCheck(values),
    add: () => runAdd(rest, values),
    keys: () => runKeys(values),
  };
  if (!(command in commands)) {
    refuse(`no command ${command}`);
  }
  return commands[command]();
}

process.exitCode = await main();
