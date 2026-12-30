import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { minifySync } from 'rolldown/utils';
import { packTables } from './packTables.ts';
import { quietCalls } from './quiet.ts';

test('discarded looks preserve rolls, observed values, unrelated calls and shadows', () => {
  const id = resolve(import.meta.dirname, '../../src/entities/foe.ts');
  const code = quietCalls(`
    import { sfx } from '../core/audio';
    import { burst as dust, particles } from '../fx/particles.ts';
    import { flash } from '../fx/lights';
    import { lightning, shockwave, soundRing } from '../fx/effects';
    import { burst } from '../other/particles';
    export function cast() {
      dust(point, { size: firstRoll() });
      particles.glow.spawn({ life: secondRoll() });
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
  assert.doesNotMatch(calls, /dust\(point|\.spawn\(|shockwave\(point/);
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
