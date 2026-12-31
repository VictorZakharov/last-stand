import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { runnerImport } from 'vite';
import fight from '../fight/whole.config.ts';
import { minifySync } from 'rolldown/utils';
import { liftClosures } from './closures.ts';
import { packTables } from './packTables.ts';
import { shareKeys } from './keys.ts';
import { roomClass, roomSkills } from './roles.ts';
import { quietCalls } from './quiet.ts';

test('a recovery root needs an identity, a direct call alone needs none', () => {
  const { code } = liftClosures(`var simulation = (function(exports) {
    // src/entities/actor.ts
    function Body() {}
    const paint = { tint: 42 };
    const Face = class { draw() { return 42; } };
    const registration = later();
    function hit() {}
    function step() { hit(); }
    const run = () => step();
    function later() { run(); }
    const timers = [later, new Body()];
    exports.timers = timers;
    return exports;
  })({});`);
  const roots = code.slice(code.lastIndexOf('bindFight('));
  assert.match(roots, /\[Body, later\],\s*\[timers\]/);
  assert.doesNotMatch(roots, /\b(?:hit|step|run|Face|paint|registration)\b/);
  assert.match(code, /registration = later\(\)/);
});

test('discarded looks preserve rolls, observed values, unrelated calls and shadows', () => {
  const id = resolve(import.meta.dirname, '../../src/entities/foe.ts');
  const code = quietCalls(`
    import { sfx } from '../core/audio';
    import { Vec3 as Point } from '../engine/api/index.ts';
    const scratch = new Point(roll());
    export function shadowPoint(Point) { new Point(); }
    import { burst as dust, smokePuff } from '../fx/particles.ts';
    import { flash } from '../fx/lights';
    import { lightning, shockwave, soundRing } from '../fx/effects';
    import { burst } from '../other/particles';
    export function cast() {
      dust(point, { size: firstRoll() });
      smokePuff(point, { life: secondRoll() });
      sfx.slam();
      shockwave(point);
      lightning(point);
      soundRing(point, { onStep: hit });
      burst();
      return flash({ pos: point });
    }
    export function shadow(dust, sfx) { dust(); sfx.slam(); }
  `, id);
  const result = minifySync('foe.js', code, { module: true, mangle: false });
  assert.deepEqual(result.errors, []);
  const calls = result.code;
  assert.match(calls, /firstRoll\(\).*secondRoll\(\)/s);
  assert.ok(calls.includes('roll()'));
  assert.equal(calls.split('new Point').length, 2);
  assert.doesNotMatch(calls, /dust\(point|smokePuff\(point|shockwave\(point/);
  for (const call of ['lightning(point)', 'soundRing(point,', 'burst()', 'flash({', 'dust()', 'sfx.slam()']) {
    assert.ok(calls.includes(call), call);
  }
  assert.equal(calls.split('sfx.slam()').length, 2);
});

test('only JSON data created once per room goes into the tables, each occurrence separately', () => {
  const stats = { title: 'Gravestone ✦', values: [null, 0, 0.5, false, -36], nested: { speed: 12.25 } };
  const item = JSON.stringify(stats);
  const source = `var simulation = (function(exports) {
    const early = ${item};
    const roomTables = read('__PATCH_TABLES__');
    const first = ${item}, mixed = { run: next(), second: ${item} };
    const no = { prototype: {__proto__: null}, signed: -0, holes: [1,,3], get x() { return 4; } };
    const makeShot = () => (${item});
    return exports;
  })({});`;
  const packed = packTables(source);
  const data = packed.match(/read\('([^']+)'\)/)[1];
  const tables = JSON.parse(inflateRawSync(Buffer.from(data, 'base64')));
  assert.deepEqual(tables, [stats, stats]);
  assert.notEqual(tables[0], tables[1]);
  assert.ok(packed.includes('first = roomTables[0]'));
  assert.ok(packed.includes('run: next(), second: roomTables[1]'));
  assert.ok(packed.includes('signed: -0, holes: [1,,3]'));
  assert.ok(packed.includes('const early = ' + item));
  assert.ok(packed.includes('makeShot = () => (' + item + ')'));
});

test('a skill keeps casts and poses, dropping only page callbacks', () => {
  const code = roomSkills(`
    const cast = { anim: 'bow', cast() { hit() }, pose() { turn() }, warm: samples, hits() { notes() }, aim: () => show() };
    const channel = { anim: 'rain', tick() { fall() }, prepareWarm: () => prepare() };
    const item = { hits: () => damage() };
    const next = { anim: 'bow', cast() {}, warm: init() };
  `);
  for (const call of ['hit', 'turn', 'fall', 'damage', 'init']) assert.ok(code.includes(call + '()'));
  assert.doesNotMatch(code, /samples|notes|show|prepare/);
});

test('only the owned rig and bot read their own constant flags', () => {
  const code = roomClass(`class Enemy {
    constructor() { this.pooled = false; }
    read(other) {
      function inner() { return this.pooled; }
      return [this.hasRig, () => this.pooled, other.hasRig, inner];
    }
  }`, 'Enemy');
  assert.match(code, /this.pooled = false/);
  assert.match(code, /return this.pooled/);
  assert.match(code, /\[true, \(\) => false, other.hasRig/);
  const hero = roomClass('class Player { update() { check(this.local); } cast() { return this.eyes; } }', 'Player');
  assert.match(hero, /check\(this.local\)/);
  assert.match(hero, /return false/);
});

test('receiver names respect constructors, default arguments and nested receivers', async () => {
  const source = `class Hero extends Object {
    constructor() { super(); this.n = 2; }
    turn($self = this.n) {
      this.n++; this.n++; this.n++; this.n++; this.n++; this.n++;
      const nested = { n: 44, read() { return this.n; } };
      return [$self, this.n, (() => this.n)(), nested.read()];
    }
  }
  export const result = new Hero().turn();`;
  const packed = shareKeys(source);
  assert.ok((packed.match(/\bthis\b/g) ?? []).length < 7);
  const { result } = await import('data:text/javascript,' + encodeURIComponent(packed));
  assert.deepEqual(result, [2, 8, 8, 44]);
});

test('frequent short and optional keys keep the receiver, null check and wire names', async () => {
  const source = `let reads = 0;
    const target = {pos: 1, increment() { return this.pos++; }};
    function change(obj) {
      ${'obj?.increment();'.repeat(26)}
      ${'reads += target.pos;'.repeat(120)}
    }
    change(null); change(target);
    export const result = [reads, JSON.stringify(target)];`;
  const packed = shareKeys(source);
  assert.ok(packed.length < source.replace(/\s/g, '').length);
  assert.match(packed, /\?\.\[/);
  const { result } = await import('data:text/javascript,' + encodeURIComponent(packed));
  assert.deepEqual(result, [120 * 28, '{"pos":27}']);
});

test('combat leaves drawing out of the emitted room', () => {
  const room = readFileSync(new URL('./dist/server/fight.js', import.meta.url), 'utf8');
  for (const name of ['Color: unknown colour', 'Void Lance: portal', 'Lifethread: beam', 'deepstone beam glow',
    'guardian slash warning', 'lane edge', 'fire core', 'fx:rings', 'arrow rain', "belt skull's glow"]) {
    assert.ok(!room.includes(name), name);
  }
});

test('no cosmetic rolls or updates on the server, with the same hazards and shatter points', async () => {
  async function trace(room) {
    const { module } = await runnerImport(resolve(import.meta.dirname, 'combatMeasure.ts'), {
      root: fight.root, plugins: fight.plugins, resolve: fight.resolve, logLevel: 'error',
      define: { ...fight.define, 'import.meta.env.FIGHT_SERVER': String(room) },
    });
    assert.deepEqual(module.movementTrace(), [[-0.3, 0.1], [1, -1], [-0.3, 0.1], [0.2, -0.7]]);
    const combat = module.combatTrace();
    assert.deepEqual(module.slamTrace(), {
      hooks: 0, rings: room ? 0 : 3, before: [1, 2, 1, 'ground'], after: [2, 'ground'],
      remaining: room ? 0 : 1, last: ['ground'], end: 0, replaced: true, discovered: true,
    });
    const { skulls, hits, rolls, scheduled, live, landed } = await module.throwTrace();
    assert.deepEqual(landed, room ? [] : [true, false]);
    assert.equal(live, 0);
    assert.ok(hits.length >= 3);
    assert.equal(hits[0][0], 6); // the stone
    assert.equal(hits[1][0], 10); // the unblocked branch
    assert.ok(hits[2][0] > 10); // its bramble
    assert.equal(skulls.left, 0);
    assert.equal(skulls.live, 0);
    assert.equal(skulls.hits.filter(([, type]) => type === 'fire').length, 1);
    assert.equal(skulls.hits.filter(([, type]) => type === 'stun').length, 1);
    assert.ok(skulls.hits.filter(([, type]) => type === 'vitality').length > 1);
    assert.equal(skulls.warnings.length, 2);
    if (room) assert.deepEqual([rolls, skulls.pictures, skulls.kept, scheduled], [0, 0, 0, 3]);
    else assert.ok(skulls.pictures > 0 && skulls.kept > 0);
    return { ...combat, skulls, hits };
  }
  const reference = await trace(false), room = await trace(true);
  assert.ok(reference.pictures > 0 && reference.cosmeticRolls > 0 && reference.scheduled > 0);
  assert.equal(reference.events.filter(event => event.length === 4).length, 4);
  assert.ok(reference.events.some(event => event.length === 3 && event[2] === 4));
  assert.equal(room.pictures, 0);
  assert.equal(room.live, 0);
  assert.deepEqual(room.events, reference.events);
  assert.deepEqual(room.skulls.hits, reference.skulls.hits);
  assert.deepEqual(room.hits, reference.hits);
  assert.deepEqual(room.skulls.warnings, reference.skulls.warnings);
  assert.equal(room.scheduled, 0);
  assert.equal(room.cosmeticRolls, 0);
});

test('incremental saves track only reachable weak entries and refresh links when traversal changes', async () => {
  const { module: state } = await runnerImport(resolve(import.meta.dirname, 'freeze.ts'), {
    root: fight.root, plugins: fight.plugins, resolve: fight.resolve, logLevel: 'error', define: fight.define,
  });
  let root;
  const arena = { id: 8 };
  const map = new WeakMap([[arena, 42]]), set = new WeakSet();
  state.bindFight(null, [() => root, v => { root = v; }], [], [map, set, arena]);
  for (const _ of state.nameArena());
  const save = () => {
    const { save, problems } = state.freeze();
    assert.deepEqual(problems, []);
    return save;
  };
  assert.equal(save().weak[0].at(-1), 42, 'entry present before binding');
  map.delete(arena);
  Object.setPrototypeOf(arena, { id: 8 });
  delete arena.id;
  assert.deepEqual(save().changed[0].slice(1), [[]], 'an inherited value cannot mask a removed own field');
  arena.id = 8;
  assert.deepEqual(save().changed, [], 'restoring the own field restores the arena record');
  const child = { id: 9 }, other = { extra: -0 };
  root = { child };
  set.add(child);
  map.set(child, other);
  set.add(other);
  map.set({}, 55);
  const first = save();
  assert.deepEqual(first.weak, [[0, [1], [2]], [1, [1], [2]]]);
  const original = structuredClone(first);
  assert.equal(save().rows[0], first.rows[0], 'unchanged record reused');
  root = [other, root];
  assert.deepEqual(save().weak, [[0, [3], [1]], [1, [1], [3]]]);
  set.delete(other);
  map.delete(child);
  assert.deepEqual(save().weak, [[1, [3]]]);
  set.add(other);
  map.set(child, other);
  root = root[1];
  delete root.child;
  root.changed = child;
  assert.deepEqual(save().shapes[0], [0, 'changed']);
  delete root.changed;
  root.child = child;
  assert.deepEqual(save(), original, 'same snapshot after delete, reorder and reinsertion');

  root = [{ x: 1, z: 2 }, { x: 3, z: 4 }, { z: 5, x: 6 }, { 'x,z': 7, y: 8 }, { x: 9, 'z,y': 10 }];
  const batch = save();
  assert.deepEqual(batch.shapes, [[0, 'x', 'z'], [0, 'z', 'x'], [0, 'x,z', 'y'], [0, 'x', 'z,y']]);
  assert.deepEqual(batch.rows.slice(1), [[0, 1, 2], [0, 3, 4], [1, 5, 6], [2, 7, 8], [3, 9, 10]]);
  root[1].x = 11;
  assert.deepEqual(save().rows.slice(1, 3), [[0, 1, 2], [0, 11, 4]], 'only the names are shared');

  root = { a: 1, b: 2 };
  assert.deepEqual(save().shapes, [[0, 'a', 'b']]);
  delete root.a;
  root.a = 3;
  assert.deepEqual(save().shapes, [[0, 'b', 'a']], 'same names changed order');
  Object.defineProperty(root, 'a', { enumerable: false });
  assert.deepEqual(save().shapes, [[0, 'b']], 'a hidden field leaves the shape');

  const list = [1, 2, 3];
  root = [list, list, { item: list }];
  const held = save().rows[1];
  root.reverse();
  list.splice(0, 3, root);
  const reordered = save();
  assert.equal(reordered.rows[2], held, 'reuse the array row, even at a different index');
  assert.deepEqual(reordered.rows, [['a', [1], [2], [2]], [0, [2]], ['a', [0]]]);
  root = [list];
  list.length = 0;
  assert.deepEqual(save().rows, [['a', [1]], ['a']], 'forget removed entries and stale references');
});
