// Which of a build's files are the castle's alone (src/world/castle/), so the service worker leaves them out of its
// install (scripts/pwa.ts) and keeps each once it's fetched: a beta most players never open (src/core/betaFeatures.ts),
// it was 1.1 MB more, gzipped, on every first visit. They're read off the build's own graph, never a list of names: a
// chunk is the castle's where nothing but the castle's own chunks lead to it, and what's in doubt is left installed.

/** What's read of a file of Vite's bundle: a chunk of the page's, or an asset (a worker is one, its code the source). */
export interface BuiltFile {
  type: 'chunk' | 'asset';
  isEntry?: boolean;
  imports?: readonly string[];
  dynamicImports?: readonly string[];
  /** the chunk's modules, by their path */
  modules?: Readonly<Record<string, unknown>>;
  code?: string;
  source?: string | Uint8Array;
}
export type BuiltFiles = Readonly<Record<string, BuiltFile>>;

const CASTLE = /[\\/]src[\\/]world[\\/]castle[\\/]/;
/** The builders the page must never fetch before the castle is wanted: each place's own, and its folk's heads. */
const BUILDERS = /[\\/]src[\\/]world[\\/]castle[\\/](room|keepRoom|highRooms|cellarRooms|folkFace|folkHead)\.ts$/;
/** A worker's file as the code that starts it names it. */
const WORKER_NAMED = /[\w.]+\.worker-[\w-]{8}\.js/g;

/** Whether most of `file`'s modules are the castle's (not a chunk of the village's with one shared piece in it). */
function mostlyCastle(file: BuiltFile | undefined): boolean {
  const modules = Object.keys(file?.modules ?? {});
  return modules.filter((module) => CASTLE.test(module)).length * 2 > modules.length;
}

/** The files `from` leads to, themselves among them, through nothing `barred` says no to. */
function reached(files: BuiltFiles, from: readonly string[], barred: (name: string) => boolean): Set<string> {
  const found = new Set<string>();
  const left = [...from];
  for (let name = left.pop(); name !== undefined; name = left.pop()) {
    const file = files[name];
    if (!file || found.has(name)) continue;
    found.add(name);
    left.push(...file.imports ?? []);
    left.push(...(file.dynamicImports ?? []).filter((next) => !barred(next)));
    const text = file.code ?? (name.endsWith('.js') && typeof file.source === 'string' ? file.source : '');
    left.push(...(text.match(WORKER_NAMED) ?? []).map((worker) => `assets/${worker}`).filter((next) => !barred(next)));
  }
  return found;
}

/** The castle's own files among a build's (`files`), `workers` its workers' modules' names (`scenery.worker`). Throws
 *  where a builder of the castle's is in what the page fetches as it starts: it's to be loaded as it's wanted. */
export function castleFiles(files: BuiltFiles, workers: readonly string[]): string[] {
  const names = Object.keys(files);
  const entries = names.filter((name) => files[name].isEntry);
  const isWorker = (name: string): boolean => workers.some((worker) => name.startsWith(`assets/${worker}-`));
  const atStart = reached(files, entries, () => true);
  for (const name of atStart) {
    const builder = Object.keys(files[name].modules ?? {}).find((module) => BUILDERS.test(module));
    if (builder) throw new Error(`${name}, fetched as the page starts, holds the castle's ${builder}: import() it`);
  }
  const barred = (name: string): boolean => isWorker(name) || (!atStart.has(name) && mostlyCastle(files[name]));
  const others = reached(files, entries, barred);
  const castle = reached(files, names.filter((name) => barred(name)), () => false);
  return [...castle].filter((name) => !others.has(name)).sort();
}
