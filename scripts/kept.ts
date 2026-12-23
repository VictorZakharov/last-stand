// What the build makes from few files (its pictures, the game's stylesheet), kept between builds: nine in ten would
// make each again from the same source. Only
// where BUILD_KEEP names a folder (a PR preview's Docker build gives it one that outlives the image,
// server/game-preview/Dockerfile); every other build makes them each time.
import { createHash } from 'node:crypto';
import {
  mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, utimesSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const FOLDER = process.env.BUILD_KEEP;
export const KEEPS = !!FOLDER;
/** one no build asked for in this long goes */
const KEEP_MS = 14 * 24 * 3600 * 1000;

let swept = false;
function sweep(folder: string): void {
  if (swept) return;
  swept = true;
  for (const name of readdirSync(folder)) {
    try {
      if (Date.now() - statSync(join(folder, name)).mtimeMs > KEEP_MS) unlinkSync(join(folder, name));
    } catch { /* another build's sweep took it */ }
  }
}

/** What `make` makes, or what it made before from the same `from`: everything its bytes depend on, its code's own
 *  source and the lockfile (the libraries that draw it) among them. */
export async function kept(
  from: (string | Buffer | number | undefined)[], make: () => Buffer | Promise<Buffer>,
): Promise<Buffer> {
  if (!FOLDER) return make();
  const hash = createHash('sha256');
  for (const part of from) {
    const bytes = Buffer.isBuffer(part) ? part : Buffer.from(String(part));
    hash.update(`${bytes.length}:`).update(bytes);
  }
  const file = join(FOLDER, hash.digest('hex'));
  try {
    const found = readFileSync(file);
    const now = new Date();
    utimesSync(file, now, now);
    return found;
  } catch { /* not made yet */ }
  const made = await make();
  mkdirSync(FOLDER, { recursive: true });
  sweep(FOLDER);
  // (whole or not at all: builds of two PRs share the folder at once)
  const part = `${file}.${process.pid}`;
  writeFileSync(part, made);
  renameSync(part, file);
  return made;
}

/** The lockfile and a script's own source, as part of what it makes is made from. */
export const madeBy = (script: string): string => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  return read('../package-lock.json') + read(script);
};
