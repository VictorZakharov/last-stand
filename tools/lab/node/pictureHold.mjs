// A run's pictures held on disk till they're written and compared (tools/lab): a run of every UI state on two
// screens can take more of them than Node's memory holds, each a data URL in its report (`lab ui`, #1632).
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** the file each held tile's picture is in: beside the tile, not on it, so a report kept as JSON names no file that
 *  is gone by the time it's read back (sideCache.mjs) */
const FILES = new WeakMap();
/** how a picture's data URL begins, with its type */
const DATA_URL = /^data:([^,]*);base64,/;

/** the folders held now, let go of as the process exits too: a run stopped midway (`lab stop`) left its gigabytes */
const FOLDERS = new Set();
const letGo = (dir) => {
  FOLDERS.delete(dir);
  rmSync(dir, { recursive: true, force: true });
};
process.on('exit', () => FOLDERS.forEach(letGo));

/** The bytes of data URL `url`. */
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** One run's held pictures, in a folder of its own under `root`, made as the first comes. */
export class PictureHold {
  constructor(root) {
    this.root = root;
    this.dir = null;
    this.count = 0;
  }

  /** `moment` with its tiles' pictures put on disk: each tile reads as
   * before, its `png` read back as it's asked for. */
  take(moment) {
    return { ...moment, tiles: moment.tiles.map((tile) => this.held(tile)) };
  }

  /** `tile` with its picture on disk (as it is where it has none to put there). */
  held(tile) {
    const found = DATA_URL.exec(tile.png ?? '');
    if (!found) return tile;
    // (its type written out again: a piece cut from the URL keeps the whole of it in memory, V8's sliced string)
    const type = Buffer.from(found[1]).toString();
    if (!this.dir) {
      mkdirSync(this.root, { recursive: true });
      this.dir = mkdtempSync(join(this.root, 'pictures-'));
      FOLDERS.add(this.dir);
    }
    const file = join(this.dir, `${this.count++}.png`);
    writeFileSync(file, bytesOf(tile.png));
    const { png, ...rest } = tile;
    const held = {
      ...rest,
      get png() {
        return `data:${type};base64,${readFileSync(FILES.get(held)).toString('base64')}`;
      },
    };
    FILES.set(held, file);
    return held;
  }

  /** What's still held let go of, its folder with it. */
  release() {
    if (this.dir) letGo(this.dir);
    this.dir = null;
  }
}

/** `tile`'s picture written to `file`: a held one moved there, and read from there after. */
export function placePicture(tile, file) {
  const from = FILES.get(tile);
  if (!from) {
    writeFileSync(file, bytesOf(tile.png));
    return;
  }
  renameSync(from, file);
  FILES.set(tile, file);
}
