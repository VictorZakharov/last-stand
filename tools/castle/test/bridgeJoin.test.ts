import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { GATE } from '../../../src/data/castlePlan.ts';
import { BANK, roadCut, roadLimits, roadX } from '../../../src/data/wagon.ts';
import type { Mesh, Node } from '../../../src/engine/api/index.ts';
import type { CastleMats } from '../../../src/world/castle/mats.ts';
import { bindRoad, roadGroups } from '../../../src/world/castle/pass/roadJoin.ts';
import { bridgeRow, roadHeight, roadRow, roadRows } from '../../../src/world/wagonRelief.ts';

const { far, left, right } = roadLimits;
const dx = GATE.x - roadX(far), dz = BANK - far;
const eps = 0.00003;

/** Area under the actual triangles, independent of which way each square split. */
function read(group: Node, joined: boolean) {
  let area = 0, stood = 0;
  const edge = new Set<number>();
  for (const part of group.children.filter(p => p.visible)) {
    for (const item of part.children) {
      const { attributes, index } = (item as Mesh).geometry;
      const p = attributes.position, indices = index!.array;
      const x = (i: number) => p.getX(indices[i]) - dx;
      const z = (i: number) => p.getZ(indices[i]) - dz;
      for (let i = 0; i < indices.length; i += 3) {
        const cross = (x(i + 1) - x(i)) * (z(i + 2) - z(i)) - (x(i + 2) - x(i)) * (z(i + 1) - z(i));
        area += Math.abs(cross) * 0.5;
        const a = (x(i) + x(i + 1) + x(i + 2)) / 3, b = (z(i) + z(i + 1) + z(i + 2)) / 3;
        if (a > left + eps && a < right - eps && b > far + eps && b < roadCut(a) - eps) stood++;
      }
      if (!joined) continue;
      for (const k of new Set(indices)) {
        const a = p.getX(k) - dx, b = p.getZ(k) - dz;
        if (a < left - eps || a > right + eps || b < far - eps || b > roadCut(a) + eps) continue;
        const h = p.getY(k);
        if (b > far + eps) {
          assert.ok(Math.abs(h) < eps, 'Side lifted at ' + [a, b, h]);
          continue;
        }
        const knot = bridgeRow.findIndex(x => Math.abs(x - a) < eps);
        if (knot >= 0) {
          edge.add(knot);
          assert.ok(Math.abs(h - roadHeight(bridgeRow[knot], far)) < eps, 'Step at ' + a);
          continue;
        }
        const hi = bridgeRow.find(x => x >= a)!, lo = bridgeRow[bridgeRow.indexOf(hi) - 1];
        const t = (a - lo) / (hi - lo);
        const want = roadHeight(lo, far) * (1 - t) + roadHeight(hi, far) * t;
        assert.ok(Math.abs(h - want) < eps, 'Broken chord at ' + a);
      }
    }
  }
  return { area, stood, edge };
}

test('the joined castle sheet yields exactly the forest floor and meets every bridge sample', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    type Pass = typeof import('../../../src/world/castle/pass/sheet.ts');
    type Engine = typeof import('../../../src/engine/api/index.ts');
    const { sheet } = await vite.ssrLoadModule('/src/world/castle/pass/sheet.ts') as Pass;
    const { Node, LitMaterial } = await vite.ssrLoadModule('/src/engine/api/index.ts') as Engine;
    type Data = typeof import('../../../src/world/castle/sceneryData.ts');
    const { flatten, restore } = await vite.ssrLoadModule('/src/world/castle/sceneryData.ts') as Data;
    const made = new Node(), highland = new LitMaterial();
    highland.userData.slot = 'highland';
    const mats = { highland } as CastleMats;
    for (const _ of sheet(made, mats)) { /* lay the full pass */ }
    const { value, transfer } = flatten({
      group: made, stretches: [], cuts: [], solids: [], perches: [], obstacles: [],
    });
    const reading = restore(structuredClone(value, { transfer }), mats);
    let step = reading.next();
    while (!step.done) step = reading.next();
    const { group } = step.value;
    type Details = typeof import('../../../src/world/castle/bridgeBank.ts');
    const { bankFloor, bridgeBank } = await vite.ssrLoadModule('/src/world/castle/bridgeBank.ts') as Details;
    const ground = bankFloor(group), linked = bankFloor(group, true);
    const details = bridgeBank(ground);
    const { position, color } = details.attributes;
    assert.equal(color.count, position.count);
    const indices = details.index!.array;
    const tris = indices.length / 3;
    assert.ok(tris > 1200 && tris < 4600, String(tris));
    // Every disconnected leaf, stalk and stone must have a foot on both variants of the bank.
    const root = Array.from({ length: position.count }, (_, i) => i);
    const find = (i: number): number => root[i] === i ? i : find(root[i]);
    for (let i = 0; i < indices.length; i++) root[find(indices[i])] = find(indices[i - i % 3]);
    const buried = new Map<number, number>();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), y = position.getY(i);
      assert.ok(Math.abs(x - GATE.x) > 2.85 && z < BANK && Number.isFinite(y), String([x, z, y]));
      const gap = y - Math.min(ground(x, z), linked(x, z));
      buried.set(find(i), Math.min(buried.get(find(i)) ?? Infinity, gap));
    }
    assert.ok(buried.size > 100);
    for (const gap of buried.values()) assert.ok(gap < 0, 'Floating detail ' + gap);
    const join = bindRoad(group);
    const before = read(group, false);
    assert.ok(before.stood > 1000);
    group.userData.joinedRoad(true);
    const seen = read(group, true);
    assert.equal(seen.stood, 0);
    assert.equal(seen.edge.size, bridgeRow.length);
    let area = 0;
    for (let i = 1; i < roadRows.length; i++) {
      const [a, b] = [roadRows[i - 1], roadRows[i]];
      area += (b - a) * (right - (roadRow(a)[0] + roadRow(b)[0]) / 2);
    }
    assert.ok(Math.abs(before.area - seen.area - area) < 0.01, 'Missing ground or double cover');
    const late = new Node();
    late.userData.roadPart = false;
    join(late);
    assert.equal(late.visible, false);
    group.userData.joinedRoad(false);
    assert.equal(late.visible, true);
    assert.deepEqual(read(group, false), before);
  } finally {
    await vite.close();
  }
});

test('planting on the old ground leaves with it, including the foot of the bridge', () => {
  const town = { x: 0, z: 5 };
  const foot = { x: GATE.x, z: BANK }, old = { x: GATE.x, z: BANK + 50 };
  const groups = [...roadGroups([town, foot, old])];
  assert.deepEqual(groups, [[[town], false], [[foot, old], true]]);
});
