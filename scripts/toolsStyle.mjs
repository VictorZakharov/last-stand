// What breaks the tools style rule (tools/AGENTS.md): node scripts/toolsStyle.mjs [folder or start of a path...]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { faultsOf } from './standards/toolsStyle.mjs';

const wanted = process.argv.slice(2);
const starts = wanted.length ? wanted : ['tools/'];

const files = execFileSync('git', ['ls-files', 'tools'], { encoding: 'utf8', maxBuffer: 2 ** 26 }).split('\n')
  .filter((file) => /\.(mjs|ts|js)$/.test(file) && starts.some((start) => file.startsWith(start)));
const faults = files.map(file => faultsOf(file, readFileSync(file, 'utf8'))).filter(({ long, packed, bare }) => long.length + packed.length + bare.length);
for (const { file, long, packed, bare } of faults) {
  console.log(`${file}: long [${long}], packed [${packed}], exports with no comment [${bare}]`);
}
const sum = (kind) => faults.reduce((total, fault) => total + fault[kind].length, 0);
console.log(`${faults.length} of ${files.length} files: ${sum('long')} long lines, ${sum('packed')} packed lines, `
  + `${sum('bare')} exports with no comment`);
