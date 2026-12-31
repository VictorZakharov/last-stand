// A shelf's row of books (src/world/books.ts) ends inside its case: the last book of a row stood up to 6 cm in the
// case's side where it leaned.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { Node, Quat, Vec3 } from '../../../src/engine/api/index.ts';

/** what the page's build adds to a module's name with no ending */
const ENDINGS = ['.ts', '/index.ts'];
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith('.') || /\.\w+$/.test(specifier)) return next(specifier, context);
    const ending = ENDINGS.find((end) => existsSync(new URL(specifier + end, context.parentURL)));
    return next(specifier + (ending ?? ''), context);
  },
});
const { shelfOfBooks, shelvingOf } = await import('../../../src/world/books.ts');
const { mulberry } = await import('../../../src/util.ts');

/** the rows filled, each with a chance of its own, and a row's length (m) */
const ROWS = 400;
const LONG = 0.9;
/** the most a book laid flat, a little turned, may stand past the row's end (m): the case's side is 3 cm off it */
const PAST_MOST = 0.02;

/** How far a book reaches along its row (m), from its middle. */
function reachOf(turn, size) {
  const along = (x, y, z) => Math.abs(new Vec3(x, y, z).applyQuaternion(turn).x);
  return (along(size.x, 0, 0) + along(0, size.y, 0) + along(0, 0, size.z)) / 2;
}

/** The furthest any book of the rows stands past its row's end (m), and how many lean. */
function rowsRead() {
  let past = -Infinity;
  let leaning = 0;
  for (let row = 0; row < ROWS; row++) {
    const shelving = shelvingOf();
    const frame = new Node();
    shelfOfBooks(frame, {}, shelving, frame, 0, LONG, 0, 0.35, mulberry(row + 1));
    for (const { matrices } of shelving) {
      for (const matrix of matrices) {
        const [at, turn, size] = [new Vec3(), new Quat(), new Vec3()];
        matrix.decompose(at, turn, size);
        const up = new Vec3(0, 1, 0).applyQuaternion(turn).y;
        if (up < 0.99 && up > 0.5) leaning++;
        past = Math.max(past, at.x + reachOf(turn, size) - LONG);
      }
    }
  }
  return { past, leaning };
}

test('no book of a row stands in its case\'s side, the leaning ones neither', () => {
  const { past, leaning } = rowsRead();
  assert.ok(leaning > 100, `${leaning} books leaned: too few to say anything`);
  assert.ok(past <= PAST_MOST, `a book ${(past * 100).toFixed(1)} cm past its row's end`);
});
