// The production builds `lab pwa` plays (pwa.mjs), each kept until what it is made from changes: a run's builds were
// 40 to 140 s of it, and its canary, run straight after, made every one of them again.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportedTreePaths } from './commits.mjs';
import { REPO } from './paths.mjs';

/** what the page's build reads (the preview's Dockerfile copies the same), and the lab's own part in an exported one */
const READ_BY_BUILD = [
  'index.html', 'heroes.html', 'pictures.html', 'play.html', 'vite.config.ts', 'tsconfig.json', 'package-lock.json',
  'docs/screenshots', 'scripts',
  'public', 'src', 'tools/lab/node/commits.mjs', 'tools/lab/node/pwaBuilds.mjs',
];

/** What this tree's builds are made from, as one hash; null while any of it is changed and not committed. */
function sourceKey() {
  const git = (...args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (git('status', '--porcelain', '--', ...READ_BY_BUILD).trim()) return null;
  return createHash('sha256').update(git('ls-files', '-s', '--', ...READ_BY_BUILD)).digest('hex');
}

/**
 * Builds the game in `root` for production into `outDir`, unless the build there is already of it: this tree at the
 * same sources, or the exported commit `exported` with this tree's packages. `sha`, when given, is the commit the
 * build says it is (a preview's: its bundle and its worker's cache another build's).
 */
export async function buildTree(root, outDir, { exported = null, sha = null } = {}) {
  const source = sourceKey();
  const key = source && JSON.stringify({ source, exported, sha });
  const keyFile = `${outDir}.key`;
  if (key && existsSync(keyFile) && readFileSync(keyFile, 'utf8') === key) return;
  // (gone first: a build cut short must not pass for the one before it)
  rmSync(keyFile, { force: true });
  await build(root, outDir, exported !== null, sha);
  if (key) writeFileSync(keyFile, key);
}

/** The build itself; an exported tree finds its packages in this one's. */
async function build(root, outDir, exported, sha) {
  const vite = await import('vite');
  const buildSha = process.env.BUILD_SHA;
  if (sha) process.env.BUILD_SHA = sha;
  // (in the tree's own folder: an older commit's PWA plugin read `public/` from the working directory, and built
  // there from another tree listed that one's files to precache, its worker never installing for a file it lacked)
  const workingDir = process.cwd();
  process.chdir(root);
  try {
    await vite.build({
      root,
      configFile: join(root, 'vite.config.ts'),
      configLoader: 'runner',
      logLevel: 'error',
      ...(exported ? { plugins: [exportedTreePaths(root, REPO)] } : {}),
      build: { outDir, emptyOutDir: true },
    });
  } finally {
    process.chdir(workingDir);
    if (sha) restoreEnv('BUILD_SHA', buildSha);
  }
}

/** Puts an environment variable back as it was (`value` undefined: it wasn't set). */
function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
