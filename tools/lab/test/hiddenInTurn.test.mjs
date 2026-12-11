// `byPlace`'s turns (page/hiddenInTurn.ts): each place hidden while the frame is read, shown again as it was, and
// the places whose share can't be read by hiding them passed over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnElsewhere, hiddenInTurn } from '../page/hiddenInTurn.ts';

/** A node as the scene's: its name, whether it's shown, its parent and children, its own data. */
function node(name, parent = null, userData = {}) {
  const made = { name, visible: true, parent, children: [], userData };
  parent?.children.push(made);
  return made;
}

/** A scene of a village, a hero and the heroes' merged meshes drawn on his root. */
function scene() {
  const world = node('world');
  const village = node('village', world);
  const hero = node('hero ranger', world);
  node('hero ranger body', hero);
  const holder = node('heroes as one', world);
  const merged = node('hero ranger as one', holder, { drawnOn: hero });
  return { world, village, hero, holder, merged };
}

test('a mesh drawn on a node outside its place is found; one drawn on a node within it is not', () => {
  const { hero, holder, merged } = scene();
  assert.equal(drawnElsewhere(holder), hero);
  assert.equal(drawnElsewhere(merged), hero);
  const inside = node('a body', null);
  node('its merged mesh', inside, { drawnOn: inside });
  assert.equal(drawnElsewhere(inside), null);
});

test('each place is read hidden, the others shown, and every one is shown again after', () => {
  const { world, village, hero } = scene();
  const read = hiddenInTurn([village, hero], world, () => [village.visible, hero.visible]);
  assert.deepEqual(read.turns.map((turn) => turn.without), [[false, true], [true, false]]);
  assert.deepEqual(read.passed, []);
  assert.equal(village.visible, true);
  assert.equal(hero.visible, true);
});

test('a place is shown again even where reading it throws', () => {
  const { world, village } = scene();
  assert.throws(() => hiddenInTurn([village], world, () => { throw new Error('no frame'); }), /no frame/);
  assert.equal(village.visible, true);
});

test('a merged set drawn on another node is passed over, never hidden, and its root named', () => {
  const { world, hero, holder, merged } = scene();
  const hidden = [];
  const read = hiddenInTurn([merged, holder], world, () => hidden.push(merged.visible || holder.visible));
  assert.equal(read.turns.length, 0);
  assert.deepEqual(read.passed.map((one) => [one.place.name, one.drawnOn?.name]), [
    ['hero ranger as one', hero.name], ['heroes as one', hero.name],
  ]);
  assert.deepEqual(hidden, []);
  assert.equal(merged.visible, true);
});

test('a place hidden or taken out of the scene since it was listed is passed over and left as it is', () => {
  const { world, village, hero } = scene();
  // (the frames of the turns before it hid the one and took the other away, as a hero's merge is let go)
  const read = hiddenInTurn([village, hero], world, () => {
    hero.visible = false;
    village.parent = null;
    world.children.splice(world.children.indexOf(village), 1);
  });
  assert.deepEqual(read.turns.map((turn) => turn.place.name), ['village']);
  assert.deepEqual(read.passed, [{ place: hero, drawnOn: null }]);
  assert.equal(hero.visible, false);
});
