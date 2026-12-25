// Face harness, a fit's values written into the game (fit.mjs --apply): a class's entry of FACES in face.ts.
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { MASK_LISTS } from './fitProblem.mjs';

const FACE = join(dirname(fileURLToPath(import.meta.url)), '../../src/entities/models/face.ts');

/** `block` with `name` set to `value`, added before the mask when it isn't there. */
function withScalar(block, name, value) {
  const written = new RegExp(`(\\b${name}: )(-?[\\d.]+)`);
  if (written.test(block)) return block.replace(written, `$1${value}`);
  return block.replace('mask: {', `${name}: ${value},\n    mask: {`);
}

/**
 * Writes a fit's values into `cls`'s entry of FACES.
 * @param {string} cls
 * @param {{ scalars: Record<string, number>, mask: Record<string, number[]> & { hollow?: number } }} fitted
 */
export function writeIntoFaces(cls, { scalars, mask }) {
  const source = readFileSync(FACE, 'utf8');
  // (the class's entry runs to its mask's end)
  const start = source.indexOf(`  ${cls}: {`);
  const end = source.indexOf('} },', start) + 4;
  let block = source.slice(start, end);
  for (const [name, value] of Object.entries(scalars)) block = withScalar(block, name, value);
  for (const list of MASK_LISTS) {
    block = block.replace(new RegExp(`(\\b${list}: \\[)[^\\]]*\\]`), `$1${mask[list].join(', ')}]`);
  }
  if (mask.hollow !== undefined) block = block.replace(/hollow: [\d.]+/, `hollow: ${mask.hollow}`);
  writeFileSync(FACE, source.slice(0, start) + block + source.slice(end));
}
