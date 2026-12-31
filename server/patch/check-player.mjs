// Run on the finished upload tree. Catch the ordinary build going here, the relay leaking into the
// player, an absent renderer or a path which would escape when hosted under a release subdirectory.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';

const root = join(import.meta.dirname, 'dist');
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(root.length + 1).split(sep).join('/'));
const read = name => readFileSync(join(root, name), 'utf8');
const bytes = names => names.reduce((total, name) => total + statSync(join(root, name)).size, 0);
const server = files.filter(name => name.startsWith('server/'));
for (const name of ['room.js', 'fight.js', 'route.js', 'recovery.js', 'frames.js']) assert(server.includes('server/' + name), name);
assert(bytes(server) <= 1_000_000, 'Server exceeds 1 MB');
assert.deepEqual(files.filter(name => name.endsWith('.html')), ['index.html']);
assert(files.every(name => !/\.webmanifest$|^sw\.js$|relaySocket|\.map$/.test(name)), 'Unexpected site files');
assert(files.filter(name => name.endsWith('.wasm')).length >= 2, 'Expected both Bulwark renderers');
for (const family of ['alegreya-sans', 'cinzel']) {
  assert(files.includes('licenses/' + family + '.txt'));
  assert(files.some(name => name.includes(family) && name.endsWith('.woff2')));
}
const html = read('index.html');
assert.match(html, /id="boot-art"/);
assert.match(html, /id="coop"/);
assert.doesNotMatch(html, /<link [^>]*(?:manifest|https?:)/);
for (const [, path] of html.matchAll(/<(?:script|img|link)\s[^>]*?(?:src|href)="([^"]+)"/g)) {
  if (/^(?:#|data:)/.test(path)) continue;
  assert(files.includes(path.replace(/^\.\//, '')), 'Missing player asset ' + path);
}
const js = files.filter(name => name.startsWith('assets/') && name.endsWith('.js')).map(read).join('\n');
assert.match(js, /\.getLaunch\(/);
assert.match(js, /\.rooms\.create\(/);
assert.match(js, /\.rooms\.join\(/);
assert.doesNotMatch(js, /new WebSocket\(|wss?:\/\/|https?:\/\/ls\.wellscoped\.dev|\.register\([^)]*sw\.js/);
// Patch refuses a game that asks another host. These are the page's links, opened by a player, and a name of a namespace.
const LINKS = ['www.w3.org', 'github.com', 'discord.gg', 'www.linkedin.com', 'x.com', 'fight.localhost'];
const pages = [html, js, ...files.filter(name => name.endsWith('.css')).map(read)].join('\n');
const asked = new Set([...pages.matchAll(/https?:\/\/([\w.-]+)/g)].map(([, host]) => host).filter(host => !LINKS.includes(host)));
assert.deepEqual([...asked], [], 'The player names other hosts');
console.log(`Patch package checked, ${files.length} files, ${bytes(files) - bytes(server)} player bytes, ${bytes(server)} server bytes`);
