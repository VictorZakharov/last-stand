// The large map brought closer (src/ui/villageMapZoom.ts): what's under the pointer stays under it, and the sheet never
// leaves its place bare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  centredOn, CLOSEST, comesAbout, dragged, eased, isZoomed, WHOLE, zoomedAbout,
} from '../../../src/ui/villageMapZoom.ts';

/** the place on the sheet (a share of it) that lies at `at` of its box */
const under = ({ zoom, x, y }, at) => [(at.x - x) / zoom, (at.y - y) / zoom];
const near = (one, other, by = 1e-9) => one.every((value, nth) => Math.abs(value - other[nth]) <= by);
const covers = ({ zoom, x, y }) => x <= 0 && y <= 0 && x + zoom >= 1 - 1e-9 && y + zoom >= 1 - 1e-9;

test('what lies under the pointer stays there as the map comes closer', () => {
  for (const at of [{ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.9 }, { x: 0, y: 1 }]) {
    let view = WHOLE;
    for (const zoom of [1.2, 1.7, 2.4, 3]) {
      const before = under(view, at);
      view = zoomedAbout(view, zoom, at);
      assert.ok(near(before, under(view, at)), `${JSON.stringify(at)} at ${zoom}`);
      assert.ok(covers(view));
    }
  }
});

test('it comes no closer than its closest and lies whole at its farthest', () => {
  assert.equal(zoomedAbout(WHOLE, 9, { x: 0.3, y: 0.3 }).zoom, CLOSEST);
  const back = zoomedAbout(zoomedAbout(WHOLE, 2, { x: 0.2, y: 0.8 }), 0.4, { x: 0.9, y: 0.1 });
  assert.deepEqual(back, { ...WHOLE });
  assert.ok(!isZoomed(back));
});

test('drawn along it stops at its own edges', () => {
  const closer = zoomedAbout(WHOLE, 2, { x: 0.5, y: 0.5 });
  assert.deepEqual(dragged(closer, 0.2, -0.1), { zoom: 2, x: -0.3, y: -0.6 });
  assert.deepEqual(dragged(closer, 9, 9), { zoom: 2, x: 0, y: 0 });
  assert.deepEqual(dragged(closer, -9, -9), { zoom: 2, x: -1, y: -1 });
  assert.deepEqual(dragged(WHOLE, 0.4, 0.4), { ...WHOLE });
});

test('it comes there smoothly, whatever the frames, and at once with motion reduced', () => {
  const at = { x: 0.25, y: 0.6 };
  const after = (frames, dt) => {
    let view = WHOLE;
    for (let frame = 0; frame < frames; frame++) view = eased(view, 2, at, dt);
    return view;
  };
  const [fine, coarse] = [after(12, 1 / 120), after(3, 1 / 30)];
  assert.ok(Math.abs(fine.zoom - coarse.zoom) < 1e-9 && fine.zoom > 1.5 && fine.zoom < 2);
  assert.equal(after(120, 1 / 60).zoom, 2);
  assert.equal(eased(WHOLE, 2, at, 1 / 60, true).zoom, 2);
});

test('opened again it lies with him in the middle, or as near it as the sheet\'s edges leave it', () => {
  const middle = { x: 0.5, y: 0.5 };
  const inside = centredOn({ x: 0.4, y: 0.6 }, 2.5);
  assert.ok(near(under(inside, middle), [0.4, 0.6]));
  assert.ok(covers(inside));
  const corner = centredOn({ x: 0.02, y: 0.99 }, 2.5);
  assert.deepEqual(corner, { zoom: 2.5, x: 0, y: -1.5 });
});

test('it comes there from lying whole about the place it ends at', () => {
  for (const place of [{ x: 0.4, y: 0.6 }, { x: 0.02, y: 0.99 }, { x: 0.8, y: 0.3 }]) {
    const to = centredOn(place, 2.2);
    let view = WHOLE;
    for (let frame = 0; frame < 120; frame++) view = eased(view, to.zoom, comesAbout(to), 1 / 60);
    assert.ok(near([view.zoom, view.x, view.y], [to.zoom, to.x, to.y], 1e-6), JSON.stringify(place));
  }
});
