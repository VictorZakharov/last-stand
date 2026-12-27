// Plant each fault in a separate block and make sure one category cannot pay for another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedTools, faultsOf, styleFindings } from '../standards/toolsStyle.mjs';

const file = 'tools/sample.ts';
const full = '//' + 'x'.repeat(118);

test('120 characters pass, 121 fail even with CRLF and astral characters', () => {
  assert.deepEqual(faultsOf(file, full + '\r\n' + full + '🌙').long, [2]);
});

test('a new tool names each fault and the line that caused it', () => {
  const findings = styleFindings(file, 'const x = 1; x();\nexport const y = 2;\n' + full + 'x', null);
  assert.deepEqual(findings.map(f => f.file).sort(), [1, 2, 3].map(n => file + ':' + n));
});

test('blocks and switch cases count once per packed line', () => {
  const code = 'function f(){ a(); b(); c(); }\nswitch(x){ case 1: a(); break; }';
  assert.deepEqual(faultsOf(file, code).packed, [1, 2]);
});

test('re-exports, defaults and documented declarations pass', () => {
  const code = "export { x } from './other';\nexport default 2;\n/** Entry */\nexport type T = string;";
  assert.deepEqual(styleFindings(file, code, null), []);
});

test('old faults may remain or shrink but cannot trade places between rules', () => {
  const before = 'a(); b();';
  assert.deepEqual(styleFindings(file, before, before), []);
  assert.deepEqual(styleFindings(file, 'a();', before), []);
  assert.equal(styleFindings(file, 'export const x = 0;', before).length, 1);
});

test('renames retain the previous path and new files have no allowance', () => {
  const diff = ['R097', 'tools/old.ts', file, 'D', 'tools/gone.ts', 'A', 'tools/new.js', 'M', 'tools/doc.md', ''];
  assert.deepEqual(changedTools(diff.join('\0')), [
    { file, previous: 'tools/old.ts' }, { file: 'tools/new.js', previous: null },
  ]);
});
