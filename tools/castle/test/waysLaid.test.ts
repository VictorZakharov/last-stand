// Where a place's ways out stand on its minimap (src/ui/waysLaid.ts): each badge whole inside the rim and clear of
// his arrow and of north's mark, whatever the turn, the zoom and wherever he is, the nearest of each kind always there.
import assert from 'node:assert/strict';
import test from 'node:test';
import { layWays, type RoundView, type WayLaid } from '../../../src/ui/waysLaid.ts';
import type { MapWay } from '../../../src/world/placeMap.ts';

const HALF = 100;
const BADGE = 9;
const ARROW = 8;
const EDGE = 1e-6;

/** The ward's ways, near enough: its arch, the keep's door and four stairs up to the walls. */
const WAYS: MapWay[] = [
  { at: [14, 40], kind: 'portal' },
  { at: [-8, 2], kind: 'door' },
  { at: [-15, -44], kind: 'up' },
  { at: [-43, 0], kind: 'up' },
  { at: [29, 11], kind: 'up' },
  { at: [-12, 44], kind: 'up' },
];

/** The round over `middle`, the map turned by `yaw`, `s` px a metre. */
function viewOf(hero: [number, number], yaw: number, s: number, middle = hero): RoundView {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return { half: HALF, badge: BADGE, arrow: ARROW, s, cos, sin, middle, hero, heart: [0, 0] };
}

/** Every view tried: he's about the ward and right on each way, the map at five zooms and turned right
 *  round, over him, and over the place's middle as it is zoomed out. */
function* views(): Generator<RoundView> {
  const spots: [number, number][] = WAYS.map(({ at: [x, z] }) => [x, z]);
  for (let x = -40; x <= 40; x += 16) {
    for (let z = -40; z <= 40; z += 16) spots.push([x, z]);
  }
  for (const spot of spots) {
    for (const s of [1.1, 2, 3.6, 5, 7]) {
      for (let turn = 0; turn < 12; turn++) yield viewOf(spot, (turn / 12) * Math.PI * 2, s);
    }
    for (let turn = 0; turn < 12; turn++) yield viewOf(spot, (turn / 12) * Math.PI * 2, 1.6, [0, 0]);
  }
}

/** Where he stands on the round (px from its middle). */
function heroOn({ hero, middle, s, cos, sin }: RoundView): [number, number] {
  const [left, down] = [(hero![0] - middle[0]) * s, (hero![1] - middle[1]) * s];
  return [left * cos - down * sin, left * sin + down * cos];
}
/** How far a badge is over what's `reach` px round (x, y), px: none where it's clear of it. */
const over = ({ x, y, r }: WayLaid, atX: number, atY: number, reach: number): number =>
  Math.max(0, r + reach - Math.hypot(x - atX, y - atY));

test('every badge is whole inside the rim', () => {
  for (const view of views()) {
    for (const laid of layWays(WAYS, new Set(), view)) {
      const out = Math.hypot(laid.x, laid.y) + laid.r + laid.tip;
      assert.ok(out <= HALF + EDGE, `${laid.way.kind} reaches ${out.toFixed(1)} of ${HALF}`);
    }
  }
});

test('no badge lies over his arrow', () => {
  for (const view of views()) {
    const [heroX, heroY] = heroOn(view);
    for (const laid of layWays(WAYS, new Set(), view)) {
      const by = over(laid, heroX, heroY, ARROW);
      assert.ok(by < 0.5, `${laid.way.kind} over him by ${by.toFixed(1)}`);
    }
  }
});

test("none covers the compass's mark at north", () => {
  for (const view of views()) {
    const [northX, northY] = [view.sin * (HALF - 6), -view.cos * (HALF - 6)];
    for (const laid of layWays(WAYS, new Set(), view)) {
      const by = over(laid, northX, northY, 5);
      assert.ok(by < 2, `${laid.way.kind} over north by ${by.toFixed(1)}`);
    }
  }
});

test('the nearest of each kind always shows, and whichever is kept', () => {
  const far = WAYS[2];
  for (const view of views()) {
    const shown = layWays(WAYS, new Set([far]), view).filter((laid) => laid.shown === 1);
    for (const kind of ['up', 'door', 'portal']) assert.ok(shown.some(({ way }) => way.kind === kind), `no ${kind}`);
    assert.ok(shown.some(({ way }) => way === far), 'the one a partner went by is not there');
  }
});

test('one out of the round has a tip towards it, one in the round none', () => {
  const north = { at: [0, -60], kind: 'up' } as const;
  const [out] = layWays([north], new Set(), viewOf([0, 0], 0.6, 4));
  assert.ok(out.tip > BADGE * 0.25, `its tip ${out.tip.toFixed(1)}`);
  assert.ok(Math.abs(Math.atan2(out.y, out.x) - out.toward) < 0.2, 'its tip points another way');
  const [near] = layWays([north], new Set(), viewOf([0, -50], 0.6, 4));
  assert.equal(near.tip, 0);
});

test('a tip is drawn whole or not at all', () => {
  for (const view of views()) {
    for (const { way, r, tip } of layWays(WAYS, new Set(), view)) {
      assert.ok(tip === 0 || tip > r * 0.6, `${way.kind}'s tip ${tip.toFixed(1)} px of a badge of ${r.toFixed(1)}`);
    }
  }
});

test('none in the round is drawn half there', () => {
  for (const view of views()) {
    for (const { way, shown } of layWays(WAYS, new Set(), view)) {
      const far = Math.hypot(way.at[0] - view.middle[0], way.at[1] - view.middle[1]) * view.s;
      if (far < HALF * 0.92) assert.equal(shown, 1, `${way.kind} ${far.toFixed(0)} out shows ${shown.toFixed(2)}`);
    }
  }
});

test('one in the round stands at its own spot', () => {
  const [door] = layWays([WAYS[1]], new Set(), viewOf([-8, 12], 0, 4));
  assert.deepEqual([door.x, door.y, door.r, door.held], [0, -40, BADGE, false]);
});

test('those held at the rim lie on none', () => {
  let worst = 0;
  for (const view of views()) {
    const laid = layWays(WAYS, new Set(), view).filter(({ shown }) => shown >= 0.5);
    for (const one of laid.filter(({ held }) => held)) {
      for (const other of laid) if (other !== one) worst = Math.max(worst, over(one, other.x, other.y, other.r));
    }
  }
  assert.ok(worst < 1, `one over another by ${worst.toFixed(1)} px`);
});
