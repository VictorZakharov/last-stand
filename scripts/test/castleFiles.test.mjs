// The castle's own files (scripts/castleFiles.ts), left out of the service worker's install: those only the castle leads
// to, never one another place needs, and a build that would fetch a builder of it as the page starts fails.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castleFiles } from '../castleFiles.ts';

const WORKERS = ['scenery.worker', 'portrait.worker'];
const HERE = 'G:/repo/src/world';

/** A chunk of `modules` (under src/world), leading to what `leads` says. */
const chunk = (modules, leads = {}) => ({
  type: 'chunk', isEntry: false, imports: [], dynamicImports: [], code: '',
  modules: Object.fromEntries(modules.map((module) => [`${HERE}/${module}`, {}])), ...leads,
});
const worker = (source = '') => ({ type: 'asset', source });

/** A build as the game's is: the page starts the castle's builder and a worker of it, and shares pieces with it. */
const build = (changes = {}) => ({
  'assets/play.js': chunk(['places/castle.ts', 'castle/arch.ts', 'village.ts', 'arena.ts'], {
    isEntry: true, imports: ['assets/wall.js'], dynamicImports: ['assets/room.js', 'assets/tavern.js'],
    code: 'new Worker(new URL("scenery.worker-AAAAAAAA.js")); new Worker(new URL("pbr.worker-BBBBBBBB.js"))',
  }),
  'assets/wall.js': chunk(['wall.ts']),
  'assets/tavern.js': chunk(['houses/tavern.ts'], { imports: ['assets/clock.js'] }),
  'assets/clock.js': chunk(['clock.ts', 'castle/hours.ts', 'dial.ts']),
  'assets/room.js': chunk(['castle/room.ts', 'castle/gate.ts'], {
    imports: ['assets/wall.js', 'assets/clock.js', 'assets/stone.js'],
    code: 'new Worker(new URL("donkey.worker-CCCCCCCC.js"))',
  }),
  'assets/stone.js': chunk(['castle/stone.ts']),
  'assets/scenery.worker-AAAAAAAA.js': worker(),
  'assets/pbr.worker-BBBBBBBB.js': worker(),
  'assets/donkey.worker-CCCCCCCC.js': worker(),
  'assets/orphan.js': chunk(['unknown.ts']),
  'assets/play.css': { type: 'asset', source: '' },
  ...changes,
});

test('what the castle alone leads to is its own: its chunks, its workers, a worker only its builder starts', () => {
  assert.deepEqual(castleFiles(build(), WORKERS), [
    'assets/donkey.worker-CCCCCCCC.js', 'assets/room.js', 'assets/scenery.worker-AAAAAAAA.js', 'assets/stone.js',
  ]);
});

test('what another place leads to as well stays installed, and so does what nothing is seen to lead to', () => {
  const own = castleFiles(build(), WORKERS);
  for (const shared of ['wall', 'clock', 'tavern', 'orphan']) assert.ok(!own.includes(`assets/${shared}.js`), shared);
  const tavern = chunk(['houses/tavern.ts'], { imports: ['assets/clock.js', 'assets/stone.js'] });
  assert.ok(!castleFiles(build({ 'assets/tavern.js': tavern }), WORKERS).includes('assets/stone.js'));
});

test('a builder of the castle\'s fetched as the page starts fails the build', () => {
  const wall = chunk(['wall.ts', 'castle/keepRoom.ts']);
  assert.throws(() => castleFiles(build({ 'assets/wall.js': wall }), WORKERS), /keepRoom\.ts: import\(\) it/);
});

test('its folk\'s heads fetched as the page starts fail the build too', () => {
  const wall = chunk(['wall.ts', 'castle/folkHead.ts']);
  assert.throws(() => castleFiles(build({ 'assets/wall.js': wall }), WORKERS), /folkHead\.ts: import\(\) it/);
});
