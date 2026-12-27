// What a house's room hands from its worker to the page (src/world/roomPack/pack.ts) holds no function: once the wall
// had one as a field, every house's room was refused as it crossed, and no door opened on anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../../src/world/${path}`, import.meta.url), 'utf8');
/** the fields of a class made with a function in them, by name */
const functionFields = (source) => {
  const field = new RegExp(
    String.raw`^ {2}(?:(?:private|protected|public|readonly) )*`
      + String.raw`(\w+)\b[^\n]*[^=!<>]= (?:async )?(?:function\b|\([^\n]*\)(?:: [^=\n]+)? =>)`,
    'gm',
  );
  return [...source.matchAll(field)].map(([, name]) => name);
};

test('a function made as a class\'s field is found', () => {
  assert.deepEqual(functionFields('class A {\n  private at = 0;\n'
    + '  readonly lies: (x: number) => number = () => 0;\n}'), ['lies']);
});

test('the wall, which crosses field by field, is made with no function in any', () => {
  assert.match(read('roomPack/codecs.ts'), /\['Wall', Wall\]/, 'the wall crosses as its plain fields');
  const source = read('wall.ts'), from = source.indexOf('export class Wall {');
  assert.ok(from > 0);
  assert.deepEqual(functionFields(source.slice(from)), []);
});
