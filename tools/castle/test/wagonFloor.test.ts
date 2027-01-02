import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { EAST_SILL, keepOnRoad, roadX, WAGON_END } from '../../../src/data/wagon.ts';
import { clearing, roadsideStops } from '../../../src/data/wagonStops.ts';
import { roadTrees } from '../../../src/data/wagonWoods.ts';

test('both gates retain nearby ground cover, cull distant patches and restore the full map', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    type Engine = typeof import('../../../src/engine/api/index.ts');
    const api = await vite.ssrLoadModule('/src/engine/api/index.ts') as Engine;
    const { RoadDetail } = await vite.ssrLoadModule('/src/world/wagonDetail.ts');
    const group = new api.Node(), pose = new api.Mat4(), tint = new api.Color();
    const detail = new RoadDetail(group);
    const grass = new api.InstancedMesh(new api.Geometry(), new api.LitMaterial(), 157);
    for (let i = 0; i < grass.count; i++) {
      grass.setMatrixAt(i, pose.makeTranslation(0, 0, WAGON_END + i));
      grass.setColorAt(i, tint.setRGB(i, 1, 1));
    }
    detail.add(grass);
    function visible(z: number, whole = false) {
      detail.show(z, whole);
      const found = new Set<number>();
      for (const band of group.children) if (band.visible) {
        for (const part of band.children) {
          assert.ok(part instanceof api.InstancedMesh);
          for (let i = 0; i < part.count; i++) {
            part.getMatrixAt(i, pose);
            part.getColorAt(i, tint);
            const at = pose.elements[14];
            assert.equal(at - WAGON_END, tint.r);
            assert.ok(!found.has(at));
            found.add(at);
          }
        }
      }
      return found;
    }
    for (const direction of [-1, 1]) {
      for (let i = -9; i <= 166; i += 2) {
        const z = WAGON_END + (direction > 0 ? i : 156 - i), seen = visible(z);
        for (let j = 0; j < grass.count; j++) {
          if (Math.abs(z - WAGON_END - j) < 38) assert.ok(seen.has(WAGON_END + j));
        }
      }
    }
    assert.ok(visible(EAST_SILL + 15).size < grass.count / 2);
    assert.ok(visible(WAGON_END - 15).size < grass.count / 2);
    assert.equal(visible(EAST_SILL + 15, true).size, grass.count);
    // The same positions as shrubs must persist beyond the grass cut.
    const wood = new api.Node(), shrubs = new RoadDetail(wood);
    shrubs.shrubs(grass);
    const raven = new api.Node();
    raven.position.z = 16;
    shrubs.wildlife.push(raven);
    shrubs.show(170, false, 135);
    assert.ok(!raven.visible);
    shrubs.show(160, false, 135);
    assert.ok(raven.visible);
    for (const far of [79, 135]) {
      for (const z of [EAST_SILL + 26, 50, WAGON_END - 20, 80, EAST_SILL]) {
        shrubs.show(z, false, far);
        const seen = new Set<number>();
        for (let i = 0; i < grass.count; i++) {
          grass.getMatrixAt(i, pose);
          grass.getColorAt(i, tint);
          assert.equal(pose.elements[14] - WAGON_END, tint.r);
          seen.add(pose.elements[14]);
        }
        for (let i = 0; i < grass.instanceMatrix.count; i++) {
          const at = WAGON_END + i;
          if (Math.abs(z - at) <= far + 4) assert.ok(seen.has(at));
        }
        if (z === EAST_SILL + 26) assert.ok(!seen.has(WAGON_END));
      }
    }
    shrubs.show(500, true, 79);
    assert.ok(raven.visible);
    assert.equal(grass.count, grass.instanceMatrix.count);
  } finally {
    await vite.close();
  }
});

test('the wood follows the actual hillside, leaving a level path and doorsteps', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (file: string) => vite.ssrLoadModule('/src/world/' + file + '.ts');
    const api = await vite.ssrLoadModule('/src/engine/api/index.ts');
    const { Node, InstancedMesh, Mat4, LitMaterial, Vec3 } = api as typeof import('../../../src/engine/api/index.ts');
    const { woodlandFloor } = await load('wagonFloor');
    const { ground } = await load('wagonSurface');
    const { footGrid } = await load('wagonRelief');
    const { groundHeight, setRelief } = await load('ground');
    const mat = new LitMaterial(), group = new Node();
    const relief = ground(new Node(), { earth: mat });
    const height = (x: number, z: number) => relief(x - roadX(z), z);
    setRelief(footGrid(relief));
    let worst = 0, at = '', level = 0, peak = 0, highestAt = '';
    let between = 0, where = '';
    for (let z = WAGON_END; z < EAST_SILL; z += 0.125) {
      for (let x = -27; x < 27; x += 0.125) {
        const p = { x, z };
        keepOnRoad(p, 0.38);
        if (Math.hypot(p.x - x, p.z - z) > 0.001) continue;
        const h = height(x, z), gap = Math.abs(groundHeight(x, z) - h);
        peak = Math.max(peak, h);
        if (gap > worst) {
          worst = gap;
          at = x + ',' + z;
        }
        if ((x * 4 % 1 || z * 4 % 1) && gap > between) {
          between = gap;
          where = x + ',' + z;
        }
        if (Math.abs(x - roadX(z)) < 4 && Math.abs(h) > level) {
          level = Math.abs(h);
          highestAt = x + ',' + z;
        }
      }
    }
    for (const stop of roadsideStops()) {
      for (const d of [-stop.r, 0, stop.r]) for (const [x, z] of [[stop.x + d, stop.z], [stop.x, stop.z + d]]) {
        const h = Math.max(Math.abs(height(x, z)), Math.abs(groundHeight(x, z)));
        if (h > level) {
          highestAt = x + ',' + z;
          level = h;
        }
      }
    }
    ctx.diagnostic('Peak ' + peak.toFixed(3) + ' m, worst grid error ' + worst.toFixed(4) + ' m at ' + at);
    ctx.diagnostic('Quarter cell ' + between.toFixed(4) + ' m at ' + where);
    ctx.diagnostic('Lane and stops ' + level.toFixed(4) + ' m' + (highestAt && ' at ' + highestAt));
    assert.ok(peak > 0.2 && worst < 0.03);
    assert.ok(level < 0.001, 'lane or doorstep at ' + highestAt);

    woodlandFloor(group, { timber: mat }, relief);
    const pose = new Mat4(), point = new Vec3();
    assert.equal(group.children.length, 3);
    let triangles = 0, lane = Infinity;
    for (const mesh of group.children) {
      assert.ok(mesh instanceof InstancedMesh);
      const position = mesh.geometry.attributes.position;
      let highestGap = -Infinity, raised = 0;
      triangles += mesh.geometry.index!.count * mesh.count / 3;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, pose);
        assert.ok(pose.determinant() > 0);
        const e = pose.elements;
        if (mesh.userData.tree) {
          assert.ok(roadTrees.some(t => Math.hypot(t.x - e[12], t.z - e[14]) < 0.002), 'root lost its tree');
        }
        let lowest = Infinity, highest = -Infinity, tip = Infinity;
        for (let j = 0; j < position.count; j++) {
          const { x, y, z } = point.fromBufferAttribute(position, j).applyMatrix4(pose);
          assert.ok(z > WAGON_END + 4 && z < EAST_SILL - 4 && Math.abs(x - roadX(z)) > 4);
          assert.ok(!clearing(x, z), mesh.name + ' on a road stop at ' + x + ',' + z);
          const h = height(x, z);
          if (Math.abs(x - roadX(z)) < 12) for (let k = -16; k <= 16; k++) {
            lane = Math.min(lane, (x - roadX(z + k / 4)) ** 2 + (k / 4) ** 2);
          }
          if (h > 0.05) raised++;
          lowest = Math.min(lowest, y - h);
          highest = Math.max(highest, y - h);
          if (position.getX(j) > 0.99) tip = Math.min(tip, y - h);
        }
        highestGap = Math.max(highestGap, lowest);
        assert.ok(highest > 0, 'buried ' + mesh.name);
        if (!mesh.userData.grass) assert.ok(tip < 0.002, 'floating tip on ' + mesh.name);
      }
      ctx.diagnostic(mesh.name + ' ' + mesh.count + ' instances, worst gap ' + highestGap.toFixed(4) + ' m');
      assert.ok(highestGap < 0.002 && mesh.count > 50 && raised > 100);
    }
    ctx.diagnostic(triangles + ' triangles across three draws, lane ' + Math.sqrt(lane).toFixed(2) + ' m');
    assert.ok(lane >= 4 ** 2);
    assert.ok(triangles < 35000);
  } finally {
    await vite.close();
  }
});
