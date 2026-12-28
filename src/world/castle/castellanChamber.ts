// Keep the instanced books and moving flame on the page with their real materials.
import { KEEP_ROOMS } from '../../data/castleRooms';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOneSteps, shelvingOf } from '../books';
import { standing } from '../solids';
import { bookBays, bookcase } from './casework';
import { castellanDecor } from './castellanDecor';
import type { Shell } from './keep';
import { igniteHearth } from './keepFire';
import { at, type Yard } from './kit';
import { unlit } from './ridersRooms';

export function* castellanChamber(yard: Yard, shell: Shell): Generator<void> {
  yield* castellanDecor(yard, shell, {
    ignite: node => igniteHearth(yard, node, unlit(), 0),
    books: books(yard),
  });
}

function* books(yard: Yard): Generator<void> {
  const { mats, group } = yard;
  const { north } = KEEP_ROOMS.castellan;
  const shelving = shelvingOf();
  const rng = mulberry(47);
  const shelves = at(yard, "the castellan's books", 9.3, north, 0);
  const wide = 3.2;
  bookcase(shelves, mats, wide, 0.12, 0.46, 5);
  shelves.updateMatrix();
  for (let k = 0; k < 4; k++) {
    yield;
    for (const [from, to] of bookBays(wide)) {
      shelfOfBooks(group, { oak: mats.planks }, shelving, shelves, from, to, 0.17 + k * 0.46, 0.41, rng);
    }
  }
  yield;
  standing(shelves, group, yard.obstacles, { h: 2.1 });
  yield;
  yield* shelveAsOneSteps(group, shelving);
  yield;
}
