// The PR description's rules on pictures (scripts/standards/prBody.mjs) on planted bodies: each must name what
// breaks it and pass what keeps it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyProblems, linkProblems, lookFiles, NO_PICTURES, picturesIn } from '../standards/prBody.mjs';

const UPLOADED = 'https://github.com/user-attachments/assets/0f8e2a7c-1b2d-4e5f-9a8b-7c6d5e4f3a2b';
const failures = (problems) => problems.filter((problem) => !problem.warning);

test('looks: models, effects, the world, the UI, the page and shaders; never notes, tests or logic folders', () => {
  const changed = [
    'src/entities/models/head.ts', 'src/fx/lights.ts', 'src/world/village.ts', 'src/ui/styles/_hud.scss',
    'index.html', 'src/engine/shaders/x.wgsl', 'src/ui/AGENTS.md', 'src/world/test/nav.test.mjs',
    'src/net/session.ts', 'src/core/perf.ts', 'tools/lab/node/commands/fight.mjs', 'server/relay/relay.mjs',
  ];
  assert.deepEqual(lookFiles(changed), changed.slice(0, 6));
});

test('pictures: Markdown, HTML and a bare upload on its line are found; comments and links are not', () => {
  const body = [
    '| View | Before | After |', `| a | ![Before](${UPLOADED}) | <img src="./after.png" width="400"> |`,
    UPLOADED, `See [the run](${UPLOADED}) and <!-- ![hidden](./x.png) -->`,
  ].join('\n');
  assert.deepEqual(picturesIn(body), [UPLOADED, './after.png', UPLOADED]);
});

test('links: a local path, a placeholder and a broken upload fail; a branch-hosted picture warns', () => {
  const body = [
    '![a](./before-desktop.png)', '![b](https://github.com/user-attachments/assets/UNDER_DESKTOP)',
    '![c](https://github.com/user-attachments/assets/0f8e2a7c-1b2d)', `![d](${UPLOADED})`,
    '![e](https://raw.githubusercontent.com/VictorZakharov/last-stand/pr-pictures/x/a.png)',
  ].join('\n');
  const problems = linkProblems(body);
  assert.equal(problems.length, 4);
  assert.match(problems[0].message, /path on the author's machine/);
  assert.match(problems[1].message, /placeholder/);
  assert.match(problems[2].message, /id is broken/);
  assert.equal(problems[3].warning, true);
});

test('a look change with no picture fails, naming its files; a picture, the label or a draft passes it', () => {
  const changed = ['src/fx/fog.ts', 'src/data/whatsNew/2026-12-14-1500.txt'];
  const bare = { body: 'Fog drifts now.', changed, labels: [], draft: false };
  const found = failures(bodyProblems(bare));
  assert.equal(found.length, 1);
  assert.match(found[0].message, /src\/fx\/fog\.ts/);
  assert.deepEqual(failures(bodyProblems({ ...bare, body: `![After](${UPLOADED})` })), []);
  assert.deepEqual(failures(bodyProblems({ ...bare, labels: [NO_PICTURES] })), []);
  assert.deepEqual(failures(bodyProblems({ ...bare, draft: true })), []);
});

test('a PR changing no look needs no picture: perf, co-op, servers, tools, docs', () => {
  const changed = ['src/core/frame.ts', 'src/net/sync.ts', 'server/fight/service.mjs', 'docs/agents/fire.md'];
  assert.deepEqual(bodyProblems({ body: '', changed, labels: [], draft: false }), []);
});

test('the label passes the picture rule, never a broken link', () => {
  const body = '![a](./before.png)';
  const found = failures(bodyProblems({ body, changed: ['src/fx/a.ts'], labels: [NO_PICTURES], draft: false }));
  assert.equal(found.length, 1);
  assert.match(found[0].message, /\.\/before\.png/);
});
