import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { COOK, dayBook, GOODS, ISSUE, RUNS, TRANSFER } from '../../../src/world/castle/dayBook.ts';

test('each drawer fits every reserve and conceals the change in either direction', async t => {
  // The room kit reads its cache key at import, even with no texture generator.
  const original = Object.getOwnPropertyDescriptor(globalThis, 'self');
  Object.defineProperty(globalThis, 'self', { configurable: true, value: { location: { pathname: '/castle' } } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'self', original);
    else Reflect.deleteProperty(globalThis, 'self');
  });
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => vite.close());
  const load = (file: string) => vite.ssrLoadModule('/src/' + file + '.ts');
  const { Node, LitMaterial, Raycaster, Vec3, Mat4 } = await load('engine/api/index');
  const { racks } = await load('world/castle/cellarDeliveryKit');
  const { mergeRoom } = await load('world/rooms');
  const mat = new LitMaterial(), station = new Node();
  const drawer = racks(station, new Proxy({}, { get: () => mat }), []);
  mergeRoom(station);
  const ray = new Raycaster(), at = new Vec3(), matrix = new Mat4();
  for (const goods of GOODS) {
    const body = station.getObjectByName('reserve ' + goods + ' 0');
    const lid = station.getObjectByName('reserve ' + goods + ' 1');
    const cover = station.getObjectByName('reserve blind ' + goods);
    for (let i = 0; i < RUNS; i++) for (const tick of [0, ISSUE, COOK]) {
      const count = dayBook(i, tick)[goods].stored;
      drawer.count(goods, count);
      assert.ok(count <= body.instanceMatrix.count, goods + ' over capacity');
      assert.equal(body.count, count);
      assert.equal(lid.count, count);
    }
    for (const direction of [-1, 1]) {
      let last = 0;
      for (let k = -24; k <= 24; k++) {
        const u = TRANSFER.rack + direction * k / 24;
        drawer.wind({ load: goods, u });
        station.updateWorldMatrix(true, true);
        assert.ok(Math.abs(last - cover.scale.y) < 0.1, 'blind jumped');
        last = cover.scale.y;
        if (Math.abs(k) > 3 && Math.abs(k) < 23) continue;
        for (const x of [-1, 1]) for (const y of [0.28, 0.476]) {
          cover.parent.localToWorld(at.set(x * (goods === 'chest' ? 0.424 : 0.219), y, 0.35));
          ray.set(at, new Vec3(0, 0, 1));
          assert.equal(ray.intersectObject(cover).length > 0, Math.abs(k) <= 3);
        }
      }
    }
    drawer.count(goods, body.instanceMatrix.count);
    for (let i = 0; i < body.count; i++) {
      body.getMatrixAt(i, matrix);
      body.localToWorld(at.set(0, 0, 0).applyMatrix4(matrix));
      const foot = at.y;
      at.y += 0.012;
      ray.set(at, new Vec3(0, -1, 0));
      const floor = ray.intersectObject(station).find((hit: {object: unknown}) => hit.object !== body);
      assert.ok(floor && Math.abs(floor.point.y - foot) < 0.001, goods + ' unsupported at ' + i);
    }
  }
});
