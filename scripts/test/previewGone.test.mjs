// A preview taken down says so (scripts/previewGone.ts): the hosts it takes for previews are the ones Dokci serves them
// at, never production's or the relay's, and what it lets go is every store the game keeps what it makes in. How the
// worker behaves in a browser is `npm run lab -- pwa --part gone`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MADE_STORES, PREVIEW_HOST } from '../previewGone.ts';

const REPO = fileURLToPath(new URL('../../', import.meta.url));

/** The host a template of `.dokci/project.yaml` gives, its `{{ ... }}` filled in with `value`. */
function hostOf(policy, template, value) {
  const written = new RegExp(`^\\s*${template}: "([^"]+)"`, 'm').exec(policy)?.[1];
  assert.ok(written, `.dokci/project.yaml names no ${template}`);
  return written.replace(/\{\{[^}]+\}\}/, value);
}

test('a PR\'s preview and a commit build are known by the hosts Dokci serves them at', () => {
  const policy = readFileSync(join(REPO, '.dokci/project.yaml'), 'utf8');
  assert.match(hostOf(policy, 'hostTemplate', '1724'), PREVIEW_HOST);
  assert.match(hostOf(policy, 'commitHostTemplate', '36ec9ced3b01'), PREVIEW_HOST);
});

test('no other host is a preview\'s: production, the relay, a PC\'s own, one made to look alike', () => {
  const others = ['last-stand.cc', 'ls.wellscoped.dev', 'localhost', '127.0.0.1', 'victorzakharov.github.io',
    'pr-1.ls.wellscoped.dev.example.com', 'my-pr-1.ls.wellscoped.dev', 'pr-.ls.wellscoped.dev'];
  for (const host of others) assert.doesNotMatch(host, PREVIEW_HOST);
});

test('every store the game keeps in the browser is let go with the preview', () => {
  const source = join(REPO, 'src');
  const opened = readdirSync(source, { recursive: true })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => readFileSync(join(source, file), 'utf8'))
    .filter((text) => text.includes('indexedDB.open('))
    .map((text) => /\b(?:DB|db)\s*[:=]\s*'([^']+)'/.exec(text)?.[1]);
  assert.deepEqual(opened.sort(), [...MADE_STORES].sort());
});
