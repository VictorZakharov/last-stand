// The open book Brother Hollis reads, wholly shut, is the shelf's book it takes the place of (#1799): as big, and its
// own painted spine outside everything else of it. Its spine was a plain plate level with its pages' ends and hidden
// while it lay open: as the one book took the other's place, two bright lines of page showed at the spine for a
// frame, and the
// painted spine turned plain.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** how wide across the open book is built (m, as the library builds it) and the shelf's book it's opened as: its
 *  thickness, its height and its depth (m) */
const WIDTH = 0.44;
const SHELVED = [0.045, 0.27, 0.19];
/** the shelf's book's colour: none a book is built in */
const COLOUR = 0xb08020;
/** how far its size may be off the shelf's book's (m) */
const OFF_MOST = 0.002;

let host;
let api;
let book;
let painted;

/** The box round `node` in the world. */
function boundsOf(node) {
  book.updateMatrixWorld(true);
  return api.boundsOf(node);
}

const partsNamed = (name) => {
  const parts = [];
  book.traverse((part) => {
    if (part.name === name) parts.push(part);
  });
  return parts;
};

before(async () => {
  host = await gameHost({ width: 640, height: 360 });
  api = await host.load('/src/engine/api/index.ts');
  const { openBook, openAsOf } = await host.load('/src/world/openBook.ts');
  const made = ['wood', 'paper', 'leather', 'gold'].map((name) => [name, new api.LitMaterial()]);
  const materials = Object.fromEntries(made);
  book = new api.Node();
  openBook(book, materials, 0, 0, 0, 0, WIDTH, 4, { hinged: new api.LitMaterial() });
  painted = new api.Texture();
  openAsOf(book, WIDTH)(new api.Vec3(...SHELVED), new api.Color(COLOUR), 4, painted);
});

after(() => host?.close());

test('shut, it is as big as the shelf\'s book', async () => {
  const { foldBook } = await host.load('/src/world/openBook.ts');
  foldBook(book, 1, SHELVED[0]);
  const size = boundsOf(book).getSize(new api.Vec3());
  const [thick, tall, deep] = SHELVED;
  const read = `${size.x.toFixed(4)} deep, ${size.y.toFixed(4)} thick, ${size.z.toFixed(4)} tall`;
  assert.ok(Math.abs(size.x - deep) < OFF_MOST, read);
  assert.ok(Math.abs(size.y - thick) < OFF_MOST, read);
  assert.ok(Math.abs(size.z - tall) < OFF_MOST, read);
});

test('shut, its painted spine is outside its pages and its boards', async () => {
  const { foldBook } = await host.load('/src/world/openBook.ts');
  foldBook(book, 1, SHELVED[0]);
  const [spine] = partsNamed('open book spine');
  assert.equal(spine.material.map, painted);
  // (it lies along the side the pages' ends are at: the side its own box reaches further out on than any other part)
  const out = boundsOf(spine);
  for (const part of [...partsNamed('open book cover'), ...partsNamed('open book half')]) {
    const inside = boundsOf(part);
    const past = Math.max(inside.min.x - out.min.x, out.max.x - inside.max.x);
    assert.ok(past > SHELVED[2] * 0.05, `${part.name}: the spine is ${(past * 1000).toFixed(1)} mm outside it`);
  }
});

test('its spine is never hidden, however far open: the engine shows a hidden thing a frame late', async () => {
  const { foldBook } = await host.load('/src/world/openBook.ts');
  const [spine] = partsNamed('open book spine');
  for (const shut of [0, 0.01, 0.5, 0.99, 1]) {
    foldBook(book, shut, SHELVED[0]);
    assert.ok(spine.visible, `${shut} of the way shut`);
  }
});

test('it is the shelf\'s book\'s colour, boards and spine', async () => {
  const { BOOK_LEATHER } = await host.load('/src/world/books.ts');
  const plain = new api.Color(COLOUR);
  const leather = plain.clone().multiply(new api.Color(BOOK_LEATHER));
  // (its spine's leather is in its map: the colour alone there)
  assert.equal(partsNamed('open book spine')[0].material.color.getHex(), plain.getHex());
  for (const board of partsNamed('open book cover')) assert.equal(board.material.color.getHex(), leather.getHex());
});
