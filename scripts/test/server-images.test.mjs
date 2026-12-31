// The server images' check (scripts/server-images.mjs): every module an image runs, and every package it imports,
// is in the image. Each rule on a planted image, and the real ones read whole.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';
import { allProblems, buildsOf, COMPOSE_FILES, imageProblems, wantsOf } from '../server-images.mjs';

/** An image of planted files: a Dockerfile and its context's files, read by path from the root. */
function planted(dockerfile, files) {
  const all = { 'srv/Dockerfile': dockerfile, ...files };
  const read = (path) => {
    if (!(path in all)) throw new Error(`read ${path}, not planted`);
    return all[path];
  };
  return imageProblems({ context: 'srv', dockerfile: 'srv/Dockerfile' }, read);
}

const RELAY_LIKE = [
  'FROM node:24-alpine',
  'WORKDIR /app',
  'COPY package.json package-lock.json ./',
  'COPY relay.mjs rooms.mjs ./',
  'CMD ["node", "relay.mjs"]',
].join('\n');
const MANIFEST = JSON.stringify({ dependencies: { ws: '8' }, devDependencies: { vitest: '1' } });

test('an image holding every module it runs passes', () => {
  const problems = planted(RELAY_LIKE, {
    'srv/package.json': MANIFEST,
    'srv/relay.mjs': "import { WebSocketServer } from 'ws';\nimport { rooms } from './rooms.mjs';\nimport 'node:http';",
    'srv/rooms.mjs': "import { createHash } from 'crypto';\nexport const rooms = 1;",
  });
  assert.deepEqual(problems, []);
});

test('a module imported but not copied fails, naming it', () => {
  const problems = planted(RELAY_LIKE, {
    'srv/package.json': MANIFEST,
    'srv/relay.mjs': "import { rooms } from './rooms.mjs';",
    'srv/rooms.mjs': "export { heirs } from './heirs.mjs';",
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /srv\/rooms\.mjs needs \.\/heirs\.mjs/);
});

test('a dynamic import, a worker by URL and a path by HERE are followed', () => {
  const problems = planted(RELAY_LIKE, {
    'srv/package.json': MANIFEST,
    'srv/relay.mjs': [
      "const late = await import('./late.mjs');",
      "new Worker(new URL('./worker.mjs', import.meta.url));",
      'const HERE = "/app/";',
      'const room = `${HERE}room.worker.mjs`;',
    ].join('\n'),
    'srv/rooms.mjs': '',
  });
  assert.equal(problems.length, 3);
});

test('a package that is only a dev dependency, or none, fails', () => {
  const problems = planted(RELAY_LIKE, {
    'srv/package.json': MANIFEST,
    'srv/relay.mjs': "import { x } from 'vitest';\nimport y from '@scope/thing/sub';",
    'srv/rooms.mjs': '',
  });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /'vitest'/);
});

test('a built folder from an earlier stage and a written package.json are held', () => {
  const dockerfile = [
    'FROM node:24-alpine AS build',
    'COPY . .',
    'FROM node:24-alpine',
    'COPY service.mjs ./',
    'COPY --from=build /src/dist ./dist',
    `RUN echo '{"type":"module"}' > package.json`,
  ].join('\n');
  const service = 'const HERE = "/app/";\nconst bundle = `${HERE}dist/fight.js`;\nimport { Ws } from "ws";';
  const problems = planted(dockerfile, { 'srv/service.mjs': service });
  assert.equal(problems.length, 1, 'ws: the written package.json installs nothing');
  assert.match(problems[0], /'ws'/);
});

test('specifiers read from code: relative, bare, side-effect imports', () => {
  const wants = wantsOf("import './a.mjs';\nimport b from 'b';\nexport * from './c.mjs';");
  assert.deepEqual(wants.relative, ['./a.mjs', './c.mjs']);
  assert.deepEqual(wants.bare, ['b']);
});

test('compose builds resolve their context and Dockerfile from the root', () => {
  const compose = 'services:\n  a:\n    build:\n      context: ../..\n      dockerfile: server/x/Dockerfile\n'
    + '  b:\n    build:\n      context: ../t\n      dockerfile: Dockerfile\n';
  assert.deepEqual(buildsOf(compose, 'server/relay'), [
    { context: '.', dockerfile: 'server/x/Dockerfile' },
    { context: 'server/t', dockerfile: 'server/t/Dockerfile' },
  ]);
});

test("the preview's build gets every script it imports past the root's .dockerignore", () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const letIn = read('.dockerignore').split(/\r?\n/).filter((line) => line.startsWith('!')).map((line) => line.slice(1));
  const imported = ['vite.config.ts'];
  for (const path of imported) {
    for (const want of wantsOf(read(path)).relative) {
      const target = posix.join(posix.dirname(path), want);
      if (target.startsWith('scripts/') && !imported.includes(target)) imported.push(target);
    }
  }
  assert.ok(imported.includes('scripts/pwa.ts'), 'the build\'s scripts are followed');
  assert.deepEqual(imported.filter((path) => !letIn.includes(path)), []);
});

test('the preview includes every public screenshot and changes to them deploy Pages', () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const pages = ['index.html', 'heroes.html', 'pictures.html'];
  const images = pages.flatMap(page => [...read(page).matchAll(/src="\/(docs\/screenshots\/[^"]+)"/g)].map(m => m[1]));
  const preview = [...read('.dockerignore').matchAll(/^!(docs\/screenshots\/.+)$/gm)].map(m => m[1]);
  const deploy = [...read('.github/workflows/deploy-pages.yml').matchAll(/- '(docs\/screenshots\/[^']+)'/g)]
    .map(m => m[1]);
  assert.ok(images.length, 'found the public screenshots');
  for (const path of images) {
    assert.ok(preview.some(glob => posix.matchesGlob(path, glob)), path + ' missing in the preview');
    assert.ok(deploy.some(glob => posix.matchesGlob(path, glob)), path + ' missing from Pages paths');
  }
});

test('the real images: every one Dokci builds is read, and holds what it runs', () => {
  assert.ok(COMPOSE_FILES.length >= 2);
  assert.deepEqual(allProblems(), []);
});
