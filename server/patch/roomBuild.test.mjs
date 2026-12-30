import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { runnerImport } from 'vite';
import fight from '../fight/whole.config.ts';
import { minifySync } from 'rolldown/utils';
import { packTables } from './packTables.ts';
import { shareKeys } from './keys.ts';
import { roomClass, roomSkills } from './roles.ts';
import { quietCalls } from './quiet.ts';

test('discarded looks preserve rolls, observed values, unrelated calls and shadows', () => {
  const id = resolve(import.meta.dirname, '../../src/entities/foe.ts');
  const code = quietCalls(`
    import { sfx } from '../core/audio';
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

test('combat leaves drawing out of the emitted room', () => {
  const room = readFileSync(new URL('./dist/server/fight.js', import.meta.url), 'utf8');
  for (const name of ['Void Lance: portal', 'Lifethread: beam', 'deepstone beam glow',
    'guardian slash warning', 'lane edge', 'fire core', 'fx:rings', 'arrow rain']) {
    assert.ok(!room.includes(name), name);
  }
});

test('no cosmetic rolls or updates on the server, with the same hazards and shatter points', async () => {
  async function trace(room) {
    const { module } = await runnerImport(resolve(import.meta.dirname, 'combatMeasure.ts'), {
      root: fight.root, plugins: fight.plugins, resolve: fight.resolve, logLevel: 'error',
      define: { ...fight.define, 'import.meta.env.FIGHT_SERVER': String(room) },
    });
    return module.combatTrace();
  }
  const reference = await trace(false), room = await trace(true);
  assert.ok(reference.pictures > 0 && reference.cosmeticRolls > 0 && reference.scheduled > 0);
  assert.equal(reference.events.filter(event => event.length === 4).length, 4);
  assert.ok(reference.events.some(event => event.length === 3 && event[2] === 4));
  assert.equal(room.pictures, 0);
  assert.equal(room.live, 0);
  assert.deepEqual(room.events, reference.events);
  assert.equal(room.scheduled, 0);
  assert.equal(room.cosmeticRolls, 0);
});
