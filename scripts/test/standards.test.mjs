// The standards' rules (`scripts/standards/`) on planted faults: each must name what breaks it and pass what keeps it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assetProblem, audioProblems, isBinary } from '../standards/assets.mjs';
import { mayCallEngine, unnamedEngineCalls } from '../standards/engineCalls.mjs';
import { deadPaths, pathsIn, treeOf } from '../standards/notePaths.mjs';
import { isNote, MOST, sizeProblem } from '../standards/notesSize.mjs';
import { readsShaders, reversedSmoothsteps, shaderSwitches, templateLiterals } from '../standards/shaders.mjs';
import { entryProblems, playerSees, prProblems } from '../standards/whatsNew.mjs';


const entry = (name, text) => ({ file: `src/data/whatsNew/${name}`, text });

test('whats-new: entries in their form pass', () => {
  const entries = [
    entry('2026-12-05-999.txt', 'Swap gear into a full bag\n'),
    entry('2026-12-05-1168.txt', "Hover Hollis's circlet to see it\r\n"),
    entry('2026-12-06-1001.txt', 'Pause > Performance: Send'),
  ];
  assert.deepEqual(entryProblems(entries), []);
});

test('whats-new: an entry misnamed, not a day, twice, long, marked up, empty or of two lines is named', () => {
  const found = entryProblems([
    entry('2026-12-05-1200.txt', 'Fine'),
    entry('fixed-the-village.txt', 'Fixed the village slowing to a crawl'),
    entry('2026-02-30-1201.txt', 'A day that is none'),
    entry('2026-12-06-1202.txt', 'x'.repeat(73)),
    entry('2026-12-06-1203.txt', 'See **the** [guide](https://x)'),
    entry('2026-12-07-1200.txt', 'The same PR again'),
    entry('2026-12-07-1204.txt', '\n'),
    entry('2026-12-07-1205.txt', 'One line\nand another'),
  ]).map((problem) => `${problem.file.slice('src/data/whatsNew/'.length)}: ${problem.message}`);
  assert.equal(found.length, 7);
  assert.match(found[0], /^fixed-the-village\.txt: isn't named '.*YYYY-MM-DD-<PR>\.txt'/);
  assert.match(found[1], /^2026-02-30-1201\.txt: 2026-02-30 isn't a day/);
  assert.match(found[2], /^2026-12-06-1202\.txt: #1202's words are 73 characters, 72 at most/);
  assert.match(found[3], /^2026-12-06-1203\.txt: #1203's words hold markup/);
  assert.match(found[4], /^2026-12-07-1200\.txt: #1200 has an entry already .*2026-12-05-1200\.txt/);
  assert.match(found[5], /^2026-12-07-1204\.txt: #1204's entry is empty/);
  assert.match(found[6], /^2026-12-07-1205\.txt: #1205's entry is 2 lines/);
});

test('whats-new: a PR a player can see adds its own line, or carries no-news', () => {
  const changed = ['src/ui/floaters.ts', 'src/data/whatsNew/2026-12-14-1428.txt'];
  assert.match(prProblems({ pr: 1428, labels: [], changed, added: [] }).join(), /adds no entry for #1428/);
  assert.deepEqual(prProblems({ pr: 1428, labels: ['no-news'], changed, added: [] }), []);
  assert.deepEqual(prProblems({ pr: 1428, labels: [], changed, added: ['src/data/whatsNew/2026-12-14-1428.txt'] }), []);
});

test('whats-new: tools, docs, dev mode, tests and the entries themselves need no entry', () => {
  const changed = ['tools/music/check.ts', 'docs/agents/fire.md', 'src/dev/panel.ts', 'src/loot/bag.test.ts',
    'src/data/whatsNew/2026-12-14-1456.txt', 'src/data/whatsNew.ts',
    'src/ui/AGENTS.md', '.github/workflows/pr-checks.yml'];
  assert.deepEqual(changed.filter(playerSees), []);
  assert.deepEqual(prProblems({ pr: 1456, labels: [], changed, added: [] }), []);
});

test('whats-new: others\' lines only in a PR that changes nothing else a player sees', () => {
  const added = ['src/data/whatsNew/2026-12-13-1404.txt'];
  const withCode = ['src/ui/hud.ts', 'src/data/whatsNew/2026-12-13-1404.txt'];
  assert.match(prProblems({ pr: 1500, labels: ['no-news'], changed: withCode, added }).join(), /entries for #1404/);
  const catchUp = ['src/data/whatsNew/2026-12-13-1404.txt', 'README.md', 'docs/screenshots/forest.jpg'];
  assert.deepEqual(prProblems({ pr: 1421, labels: [], changed: catchUp, added }), []);
});

test('shaders: a reversed smoothstep in a shader\'s template is named, on its line', () => {
  const source = "const a = smoothstep(1, 0, x);\nconst wgsl = /* wgsl */ `\n  let w = 1.0 - smoothstep(0.0, 0.75, y);\n" +
    "  // smoothstep(2.0, 1.0, z) in a comment\n  let f = smoothstep(0.75, 0.0, p.y);\n  ${part(`smoothstep(.5, .5, t)`)}\n`;";
  const found = reversedSmoothsteps('src/engine/looks/x.ts', source);
  assert.deepEqual(found.map((problem) => problem.line), [5, 6]);
  assert.match(found[0].message, /write 1\.0 - smoothstep\(0\.0, 0\.75/);
});

test('shaders: a switch in a shader is named, one in a comment or in a script\'s own code isn\'t', () => {
  const source = 'switch (kind) { default: break; }\nconst wgsl = /* wgsl */ `\n  // never a switch (x) {\n' +
    '  switch (u32(m.draw.z)) {\n    case 1u: { return; }\n    default: {}\n  }\n`;';
  assert.deepEqual(shaderSwitches('src/engine/looks/x.ts', source).map((problem) => problem.line), [4]);
  assert.equal(shaderSwitches('src/engine/x.wgsl', 'fn a() { switch b { default: {} } }').length, 1);
  assert.deepEqual(shaderSwitches('src/ui/x.ts', 'const text = `flip the switch`;'), []);
});

test('shaders: a .wgsl file is read whole; built and test files aren\'t read', () => {
  assert.equal(reversedSmoothsteps('src/engine/x.wgsl', 'let a = smoothstep(1.0, 0.5f, b);').length, 1);
  assert.equal(readsShaders('src/engine/pkg/bulwark.js'), false);
  assert.equal(readsShaders('src/engine/api/math/maths.test.ts'), false);
  assert.equal(readsShaders('src/engine/looks/swarm.ts'), true);
});

test('shaders: template literals are found past strings, comments and nested expressions', () => {
  const parts = templateLiterals("const q = '`'; // `\nconst t = `a${f({ b: `c` })}d`;").map((part) => part.text);
  assert.deepEqual(parts, ['a', 'c', 'd']);
});

/** the lines of `source` the engine-calls rule names */
const unnamedAt = (source) => unnamedEngineCalls(source).map((problem) => problem.line);

test('engine-calls: a call written whole passes, in quotes too, as does what only looks like one', () => {
  assert.deepEqual(unnamedAt([
    'import type { Engine, Legs } from \'./pkg/bulwark\';',
    'engine.set_quality(4);',
    'engine[\'set_quality\'](4);',
    '// engine[name](4), and engine as any',
    'const said = \'engine[name]\';',
    'const bodies: Legs[] = [];',
    'bodies[at].feet();',
    'const calls = Object.getPrototypeOf(engine) as Record<string, unknown>;',
    'const lab = engine as unknown as { ui_faults(): string };',
    'type Free = Pick<Engine, \'set_quality\' | \'resize\'>;',
  ].join('\n')), []);
});

test('engine-calls: a call by a name made as the page runs is named, on its line', () => {
  const calls = [
    'engine[name](4)',
    'this.core.engine[`set_${what}`](4)',
    'engine?.[name]?.(4)',
    'engine![name](4)',
    '(engine as any)[name](4)',
    '(engine as { [name: string]: Call })[name](4)',
    'const calls = engine as unknown as Record<string, Call>;',
    'const name = asked as keyof Engine;',
    'Reflect.get(this.core.engine, name)',
  ];
  for (const call of calls) {
    assert.deepEqual(unnamedAt(`const quality = 4;\n${call}`), [2], call);
  }
});

test('engine-calls: the engine is known by its type, whatever the file calls it', () => {
  const typed = 'import type { Engine as Drawn, Legs } from \'../engine/pkg/bulwark\';\n';
  assert.deepEqual(unnamedAt(`${typed}function ask(held: Drawn, name: keyof Drawn) { held[name](); }`), [2, 2]);
  assert.deepEqual(unnamedAt(`${typed}get handle(): Drawn { return this.handle![name]; }`), [2]);
  assert.deepEqual(unnamedAt('import init, * as module from \'../../engine/pkg/bulwark.js\';\nmodule[name]();'), [2]);
  assert.deepEqual(unnamedAt('let made: import(\'./pkg-webgl/bulwark-webgl\').Engine;\nmade[name]();'), [2]);
  assert.deepEqual(unnamedAt('const held = [1];\n// (no engine)\nheld[at] = 2;'), []);
});

test('engine-calls: every script is read but the engine\'s builds', () => {
  assert.equal(mayCallEngine('src/engine/pkg/bulwark.js'), false);
  assert.equal(mayCallEngine('src/engine/pkg-webgl/bulwark-webgl.js'), false);
  assert.equal(mayCallEngine('tools/lab/headless/engine.mjs'), true);
  assert.equal(mayCallEngine('src/engine/bridge.ts'), true);
  assert.equal(mayCallEngine('docs/agents/engine-build.md'), false);
});

test('note-paths: paths in backticks are read; patterns, placeholders, Bulwark\'s and built files aren\'t', () => {
  const text = [
    'See `src/game/run.ts:42`, `game/run.ts`, and `models/head.ts`.',
    'Not paths: `npm run lab`, `a.b`, `foes/<foe>.ts`, `src/*.ts`, `gpu/draw.rs`, `dist/sw.js`, `out/check/x.json`.',
  ].join('\n');
  assert.deepEqual(pathsIn(text).map((found) => `${found.line} ${found.path}`),
    ['1 src/game/run.ts', '1 game/run.ts', '1 models/head.ts']);
});

test('note-paths: a path is read from the root, the note\'s folder, src, or as a tail of one', () => {
  const tree = treeOf(['src/game/run.ts', 'src/entities/models/head.ts', 'src/ui/AGENTS.md', 'src/ui/kit/press.ts']);
  const text = '`src/game/run.ts` `game/run.ts` `kit/press.ts` `models/head.ts` `src/ui/kit/`';
  assert.deepEqual(deadPaths({ note: 'src/ui/AGENTS.md', text, tree, baseText: text, baseTree: tree }), []);
});

test('note-paths: a path that died in this tree, or is new and names nothing, fails; old history may stay', () => {
  const baseTree = treeOf(['src/ui/AGENTS.md', 'src/ui/menu.ts', 'src/ui/kit/press.ts']);
  const tree = treeOf(['src/ui/AGENTS.md', 'src/ui/kit/press.ts']);
  const baseText = 'The menu: `ui/menu.ts`. Once `server/previews/` (in git\'s history).';
  const text = `${baseText}\nNew: \`ui/merchant.ts\`.`;
  const found = deadPaths({ note: 'src/ui/AGENTS.md', text, tree, baseText, baseTree });
  assert.deepEqual(found.map((dead) => dead.line), [1, 2]);
  assert.match(found[0].message, /`ui\/menu\.ts` names no file/);
  assert.match(found[1].message, /`ui\/merchant\.ts`/);
});

test('notes-size: a note may cross the limit never, and grow past it never', () => {
  assert.equal(sizeProblem(MOST, null), null);
  assert.match(sizeProblem(MOST + 1, MOST), /over 60000: move its largest area/);
  assert.match(sizeProblem(MOST + 1, null), /over 60000/);
  assert.match(sizeProblem(90_000, 89_000), /up from 89000/);
  assert.equal(sizeProblem(90_000, 90_000), null);
  assert.equal(sizeProblem(88_000, 90_000), null);
});

test('notes-size: AGENTS.md files and the notes are held, other Markdown isn\'t', () => {
  assert.ok(['AGENTS.md', 'src/ui/AGENTS.md', 'docs/agents/heroes.md', 'tools/lab/WORKINGS.md'].every(isNote));
  assert.ok(!['README.md', 'docs/agents/CLAUDE.md', 'tools/lab/COMMANDS.md', 'src/ui/CLAUDE.md'].some(isNote));
});

test('assets: Trials recordings are limited to the named effects and dialogue', () => {
  assert.equal(assetProblem('src/audio/sounds/hollis-strings.mp3', 300 * 1024), null);
  assert.match(assetProblem('src/audio/sounds/cave-suck-in.mp3', 129 * 1024), /over 128 KB/);
  assert.match(assetProblem('src/audio/sfx/sfx-moonleap-float.mp3', 21 * 1024), /over 20 KB/);
  assert.match(assetProblem('src/audio/sounds/other.mp3', 1000), /where none may be/);
});

const example = ext => readFileSync(new URL('../../src/audio/hollis/pages.' + ext, import.meta.url));
const audio = (files, read = file => example(file.split('.').at(-1))) => audioProblems(new Set(files), read);

test('assets: every standalone recording needs both formats, including existing effects and scene music', () => {
  for (const name of ['hollis/pages', 'castle/smith-a', 'forge/odo1', 'bertram-welcome',
    'sounds/hollis-dialogue', 'sfx/sfx-emote-cheer', 'sfx/sfx-emote-clap', 'sfx/sfx-dove-coo',
    'sfx/sfx-moonleap-float', 'sfx/sfx-wordwatch-note', 'sounds/cave-touch', 'sounds/hollow-star',
    'sounds/hollis-strings', 'future/reply']) {
    const mp3 = 'src/audio/' + name + '.mp3';
    const webm = 'src/audio/' + name + '.webm';
    assert.deepEqual(audio([mp3, webm]), []);
    assert.match(audio([mp3])[0].message, /Opus/);
    assert.match(audio([webm])[0].message, /MP3/);
  }
  assert.match(audio(['public/effect.mp3'])[0].message, /Opus/);
  assert.deepEqual(audio(['docs/preview.webm']), []);
});

test('assets: a streamed MP3 needs its Opus chunks and manifest', () => {
  for (const stem of ['src/audio/music/theme', 'src/audio/tour/theme']) {
    const track = stem + '.mp3';
    const manifest = stem + '/chunks.json';
    const first = stem + '/theme.00.webm';
    assert.deepEqual(audio([track, manifest, first]), []);
    assert.match(audio([track])[0].message, /Opus/);
    assert.match(audio([track, manifest])[0].message, /Opus/);
    assert.match(audio([track, first])[0].message, /Opus/);
    assert.match(audio([manifest, first])[0].message, /MP3/);
  }
});

test('assets: a renamed file, empty file or another WebM codec cannot pass for Opus', () => {
  const files = ['src/audio/odo/self.mp3', 'src/audio/odo/self.webm'];
  const wrong = example('webm');
  wrong.write('A_FAKE', wrong.indexOf('A_OPUS'));
  for (const bad of [example('mp3'), Buffer.alloc(0), wrong]) {
    const [issue] = audio(files, file => file === files[1] ? bad : example('mp3'));
    assert.equal(issue.file, files[1]);
    assert.match(issue.message, /Opus/);
  }
  assert.match(audio(files, () => example('webm'))[0].message, /MP3/);
});

test('assets: villagers use Opus in WebM with a separate MP3 fallback', () => {
  assert.equal(assetProblem('src/audio/hollis/pages.webm', 52 * 1024), null);
  assert.match(assetProblem('src/audio/odo/self.webm', 52 * 1024 + 1), /over 52 KB/);
  assert.equal(assetProblem('src/audio/sfx/sfx-dove-coo.webm', 12 * 1024), null);
  assert.match(assetProblem('src/audio/sounds/other.webm', 1000), /where none may be/);
  assert.equal(assetProblem('src/audio/hollis/check.mp3', 100 * 1024), null);
  assert.match(assetProblem('src/audio/odo/self.mp3', 100 * 1024 + 1), /over 100 KB/);
  assert.match(assetProblem('src/audio/bertram/self.wav', 1000), /where none may be/);
});

test('assets: the tour voice and its streamed chunks have separate limits', () => {
  assert.equal(assetProblem('src/audio/tour/tour-voice.mp3', 280 * 1024), null);
  assert.match(assetProblem('src/audio/tour/tour-voice/tour-voice.03.webm', 21 * 1024), /over 20 KB/);
  assert.match(assetProblem('src/audio/tour/extra.mp3', 1000), /where none may be/);
});

test('assets: a binary file outside the allowed folders, or over its folder\'s size, is named', () => {
  assert.ok(isBinary(Buffer.from([0x52, 0x49, 0x00, 0x46])));
  assert.ok(!isBinary(Buffer.from('<svg></svg>')));
  assert.match(assetProblem('src/ui/hud.png', 1000), /a binary file where none may be/);
  assert.match(assetProblem('src/ui/gear-bard.png', 1000), /where none may be/);
  assert.match(assetProblem('src/ui/skillArt/nova.webp', 70 * 1024), /70 KB, over 64 KB/);
  assert.equal(assetProblem('src/ui/skillArt/nova.webp', 40 * 1024), null);
  assert.equal(assetProblem('src/ui/gear-mage.webp', 230 * 1024), null);
  assert.equal(assetProblem('src/engine/pkg/bulwark_bg.wasm', 4e6), null);
});
