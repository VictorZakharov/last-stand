// Build a self-contained recording sheet from the missing replies, outside the published game.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function prompts(rows, role) {
  const unique = new Set(rows.filter(row => row.role === role).map(row => row.text));
  if (!unique.size || !/^[a-zA-Z0-9_-]+$/.test(role)) throw Error('Choose a role in missing.json');
  return [...unique];
}

function sheet(folder, role) {
  const read = file => readFileSync(file, 'utf8');
  const lines = prompts(JSON.parse(read(join(folder, 'missing.json'))), role);
  const lib = resolve(import.meta.dirname, '../../node_modules/fflate');
  const zip = read(join(lib, 'umd/index.js'));
  const notice = read(join(lib, 'LICENSE'));
  const page = read(join(import.meta.dirname, 'record.html'));
  const script = JSON.stringify({ role, lines }).replaceAll('<', '\\u003c');
  const html = page.replace('/* ZIP */', () => '/* ' + notice + ' */\n' + zip)
    .replace('/* SCRIPT */', () => script);
  writeFileSync(join(folder, role + '.html'), html);
  console.log(role, lines.length, 'distinct lines');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  sheet(process.argv[2], process.argv[3]);
}
