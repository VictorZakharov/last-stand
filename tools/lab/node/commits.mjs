// Another commit of the game for an A/B (tools/lab, `--ab`): exported with `git archive` (no worktree, no links into
// this tree's folders), and served by a Vite config that finds its packages in this tree's node_modules, or in its
// own where its lockfile differs from this tree's (a package bumped: three.js measured against the one it replaces).
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { labError } from './errors.mjs';

/** how many exported commits are kept, the newest */
const EXPORTS_KEPT = 3;
/** the file an export's folder holds once it's complete: its commit's sha */
const COMPLETE = '.lab-sha';
/** the file an export's own node_modules holds once its packages are installed */
const INSTALLED = '.lab-installed';
const LOCKFILE = 'package-lock.json';

const toSlashes = (path) => path.split('\\').join('/');

/** Runs a program and returns what it printed. */
function run(program, args, cwd) {
  return execFileSync(program, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
}

/** The sha of commit `ref`; throws if git knows none by that name. */
function commitOf(git, ref) {
  try {
    return git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  } catch {
    throw labError(`--ab: git knows no commit ${ref}`);
  }
}

/**
 * Exports commit `ref` into `outDir`/commits/<sha> (once: kept while it's among the newest few). A remote's branch
 * (`origin/main`) is fetched first. Returns its sha and folder.
 */
export function exportCommit(repoRoot, outDir, ref) {
  const git = (...args) => run('git', args, repoRoot);
  if (ref.startsWith('origin/')) {
    try {
      git('fetch', '-q', 'origin');
    } catch {
      console.log(`lab: git fetch failed; comparing with the last fetched ${ref}`);
    }
  }
  const sha = commitOf(git, ref);
  const base = join(outDir, 'commits');
  const dir = join(base, sha.slice(0, 12));
  if (!existsSync(join(dir, COMPLETE))) {
    // (a folder left by an export cut short is exported again from scratch)
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const archive = join(base, 'export.tar');
    git('archive', '-o', archive, sha);
    // (a relative path: to GNU tar, a C: in one names a remote host)
    run('tar', ['-xf', '../export.tar'], dir);
    rmSync(archive);
    writeFileSync(join(dir, COMPLETE), sha);
  }
  installOwnPackages(repoRoot, dir);
  pruneExports(base, dir);
  return { sha, dir };
}

/** Whether the exported tree `dir` locks other packages than this tree (`repoRoot`). */
function locksOtherPackages(repoRoot, dir) {
  const ours = join(repoRoot, LOCKFILE);
  const theirs = join(dir, LOCKFILE);
  if (!existsSync(ours) || !existsSync(theirs)) return false;
  return readFileSync(ours, 'utf8') !== readFileSync(theirs, 'utf8');
}

/**
 * The exported tree's own packages installed (once), where its lockfile differs from this tree's: served with this
 * tree's, an A/B of a bumped package measured the new one on both sides. Installed without their scripts: the side
 * only serves the game's modules.
 */
function installOwnPackages(repoRoot, dir) {
  const modules = join(dir, 'node_modules');
  if (existsSync(join(modules, INSTALLED)) || !locksOtherPackages(repoRoot, dir)) return;
  rmSync(modules, { recursive: true, force: true });
  console.log(`lab: ${dir} locks other packages than this tree; installing its own (npm ci)`);
  try {
    // (through the shell, which finds npm's own launcher on Windows)
    execSync('npm ci --ignore-scripts --no-audit --no-fund', { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    throw labError(`--ab: npm ci failed in ${dir}: ${error.stderr?.toString().trim() ?? error.message}`);
  }
  writeFileSync(join(modules, INSTALLED), 'installed by the lab');
}

/** The tree whose node_modules serve the exported tree `treeRoot`: its own where it has them, else this tree's. */
export function packagesRoot(treeRoot, repoRoot) {
  return existsSync(join(treeRoot, 'node_modules', INSTALLED)) ? treeRoot : repoRoot;
}

/** Keeps the newest few exports besides `keep`. */
function pruneExports(base, keep) {
  const others = readdirSync(base)
    .map((name) => join(base, name))
    .filter((path) => path !== keep && statSync(path).isDirectory())
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const old of others.slice(EXPORTS_KEPT - 1)) removeUnlessHeld(old);
}

/** Deletes an old export, or leaves it for a later prune while a page or a Vite server still holds a file of it
 *  (Windows refuses with EPERM or EBUSY): the A/B that asked for a new export failed on it before. */
function removeUnlessHeld(path) {
  try {
    rmSync(path, { recursive: true, force: true });
  } catch (error) {
    if (error.code !== 'EPERM' && error.code !== 'EBUSY') throw error;
  }
}

/** The lab's stand-ins for the scene API's modules, by the path sceneApi.ts imports each by, for a tree from before
 *  the API (VictorZakharov/last-stand#973): its game is three's, and these bind the API's names to three's. */
const API_STAND_INS = {
  'src/engine/api/index.ts': 'tools/lab/page/threeAsApi.js',
  'src/engine/api/shapes/index.ts': 'tools/lab/page/threeShapes.js',
};

/** The stand-in in `treeRoot` for the API module `source` that `importer` asks for, where the tree hasn't the API
 *  and the importer is the lab's sceneApi.ts; else null. */
export function apiStandIn(treeRoot, source, importer) {
  if (!importer || !toSlashes(importer).endsWith('tools/lab/page/sceneApi.ts')) return null;
  const asked = Object.keys(API_STAND_INS).find((path) => toSlashes(source).endsWith(path));
  if (!asked || existsSync(join(treeRoot, asked))) return null;
  return join(treeRoot, API_STAND_INS[asked]);
}

/**
 * A Vite plugin for an exported tree, whose config finds its packages in its own node_modules, which it hasn't
 * unless its lockfile differs (`packagesRoot`): they are this tree's. It points the tree's ez-tree alias, and the
 * its texture and scene imports, at them, written exactly as this tree's config writes them: a path cased otherwise
 * opens the same file on Windows but is another module to Vite (its lowercased alias bundled ez-tree with a second
 * copy of three, and the two sides drew random numbers apart). A tree from before the scene API is handed the lab's
 * three-backed stand-ins for it (`apiStandIn`), so the lab's measures, written against the API, run there too. A
 * build bundles each worker with plugins of its own (`worker.plugins`), so it is put among those too: the village's
 * trees, grown in a worker, asked for three.js itself, and no `lab pwa` could build main's tree.
 */
export function exportedTreePaths(treeRoot, repoRoot) {
  const ezTree = toSlashes(join(packagesRoot(treeRoot, repoRoot), 'node_modules/@dgreenheck/ez-tree/src/lib/'));
  // The current lab page runs on both sides. Before #1942 these two exports
  // lived in separate modules. Read the archived game's own instances.
  const pkg = join(treeRoot, 'src/engine/pkg');
  const bindings = toSlashes(join(pkg, 'bulwark.js'));
  const legacy = ['delivery', 'webglBindings']
    .filter(name => existsSync(join(pkg, 'runtime', name + '.ts')))
    .map(name => `\nexport { ${name} } from './runtime/${name}.ts';`).join('');
  const paths = {
    name: 'lab-exported-tree-paths',
    enforce: 'pre',
    transform(code, id) {
      if (legacy && toSlashes(id) === bindings) return { code: code + legacy, map: null };
    },
    resolveId(source, importer) {
      const standIn = apiStandIn(treeRoot, source, importer);
      if (standIn) return standIn;
      const fromEzTree = importer && toSlashes(importer).toLowerCase().startsWith(ezTree.toLowerCase());
      if (!fromEzTree) return null;
      if (source === './textures') return join(treeRoot, 'src/world/ezTreeTextures.ts');
      // The export's bulwark-trees plugin watches its own node_modules, not the shared one.
      // Older revisions without the adapter still need their original dependency.
      const adapter = join(treeRoot, 'src/world/ezTreeThree.ts');
      return source === 'three' && existsSync(adapter) ? adapter : null;
    },
  };
  return {
    ...paths,
    config(config) {
      const alias = config.resolve?.alias;
      if (Array.isArray(alias)) {
        for (const entry of alias) if (entry.find === 'ez-tree') entry.replacement = ezTree + 'index.js';
      } else if (alias?.['ez-tree']) {
        alias['ez-tree'] = ezTree + 'index.js';
      }
      const ofWorkers = config.worker?.plugins;
      config.worker = { ...config.worker, plugins: () => [paths, ...(ofWorkers?.() ?? [])] };
    },
  };
}
