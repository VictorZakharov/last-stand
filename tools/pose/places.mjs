// Where the studio lies and writes, and the kept studio's note of itself.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Directory of the pose tools. */
export const HERE = dirname(fileURLToPath(import.meta.url));
/** Game root used to resolve studio assets. */
export const ROOT = resolve(HERE, '../..');
/** everything it writes: strips, films, its server's cache */
export const OUT = join(HERE, 'out');
/** the kept studio's note of itself while it's up: its port and its process */
export const NOTE = join(OUT, 'kept.json');
/** the last line of a kept studio's answer: what the command ends with */
export const ENDS = 'exit ';
