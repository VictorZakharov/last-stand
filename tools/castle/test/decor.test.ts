import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import type { collectDecor } from '../../../src/world/castle/decorWorker.ts';

test('keep worker transfers the hall, hearths and upper rooms with their collision data', async () => {
  // Resolve the same extensionless imports and import.meta.env as the game.
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const path = '/src/world/castle/decorWorker.ts';
    const worker = await vite.ssrLoadModule(path) as { collectDecor: typeof collectDecor };
    const found = new Set<string>();
    const solid = new Set<string>();
    const landing = await vite.ssrLoadModule('/src/world/castle/sweepLine.ts');
    const pieces = new Set<string>();
    worker.collectDecor(({ value, transfer }) => {
      const batch = structuredClone(value, { transfer });
      for (const { name, data, at } of batch.nodes) {
        if (!data.orderInKeep) continue;
        pieces.add(name);
        if (name === "the Marshal's seat") {
          assert.equal(data.fixedSeat?.kind, 'chair');
          assert.equal(at[1], landing.LANDING);
        }
        assert.ok(!found.has(data.orderInKeep), data.orderInKeep);
        found.add(data.orderInKeep);
        if (data.keepCircles?.length) solid.add(name);
      }
    });
    for (const name of ['seat canopy', 'candle ring', 'limewash', 'panelling', 'rolls', 'desk']) {
      assert.ok(pieces.has(name), name);
    }
    for (const kind of ['rolls/', 'deeds/']) assert.ok([...pieces].some(name => name.startsWith(kind)), kind);
    for (const name of ['great hearth', 'kitchen hearth', "the castellan's desk", "the castellan's hearth",
      "the Marshal's seat", 'candlestand', 'map table', 'ladder', 'altar', 'pew', 'the candle stand',
      'west table', 'east table', 'desk']) {
      assert.ok(solid.has(name), name);
    }
    assert.ok(found.size > 275, found.size + ' placements');
  } finally {
    await vite.close();
  }
});

test('a transferred guard uniform and helm match the locally skinned mesh', async () => {
  const vite = await createServer({
    plugins: [{
      name: 'hands-without-skin-paint',
      enforce: 'pre',
      transform(code, id) {
        // This geometry test runs without a canvas. Keep the actual sculpt,
        // rig and bare/gloved switches, skipping only skin texture generation.
        if (!id.endsWith('/models/hands.ts')) return;
        const paint = /^function wrinkled\([^)]*\): void \{/m;
        assert.match(code, paint, 'the canvas-free test must intercept the skin painter');
        return code.replace(paint, '$& return;');
      },
    }],
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    type Engine = typeof import('../../../src/engine/api/index.ts');
    const { LitMaterial } = await vite.ssrLoadModule('/src/engine/api/index.ts') as Engine;
    type Rig = typeof import('../../../src/entities/models/rig.ts');
    const { buildHumanoid } = await vite.ssrLoadModule('/src/entities/models/rig.ts') as Rig;
    type DressKit = typeof import('../../../src/world/castle/dress.ts');
    const { Dress } = await vite.ssrLoadModule('/src/world/castle/dress.ts') as DressKit;
    const load = (name: string) => vite.ssrLoadModule('/src/world/castle/' + name + '.ts');
    const { outfit, proportions, ARCHERS_POST, PORTER_POST } = await load('outfit');
    assert.ok(outfit('carrier').yoked);
    for (const post of Object.values(PORTER_POST)) {
      const coat = outfit('carrier', undefined, post);
      assert.ok(coat.porter && !coat.yoked && !coat.rolled);
    }
    const { dressTrunk } = await load('tailoring');
    const { dressLimbs } = await load('limbwear');
    const { dressHelm } = await load('headwear');
    const { lighten } = await load('lighter');
    type Hands = typeof import('../../../src/entities/models/hands.ts');
    const { buildHand, bare } = await vite.ssrLoadModule('/src/entities/models/hands.ts') as Hands;
    const plain = new LitMaterial();
    const materials = { cloth: plain, metal: plain, skin: plain };
    for (const post of [0, ARCHERS_POST]) {
      const look = outfit('guard', undefined, post);
      const rig = () => buildHumanoid({ skin: plain }, proportions(look), true);
      const make = () => {
        const j = rig();
        const dress = new Dress(j.root);
        dressTrunk(dress, j, look, 'guard');
        dressLimbs(dress, j, look, 0);
        dressHelm(dress, j, look.helm, look.light);
        return { j, dress };
      };
      const local = make(), worker = make();
      const hand = buildHand(local.j.handL, 1, plain, plain, 1.05, plain);
      lighten(hand.vis);
      for (const slot of [hand.skin, hand.bareSkin!, hand.glove, hand.nails]) {
        assert.ok(slot.userData.drawnOn === slot);
        slot.geometry.computeBoundingSphere();
        const bounds = slot.geometry.boundingSphere!;
        const extra = slot.castShadow ? 8 : 0;
        assert.ok(bounds.center.length() + bounds.radius + extra < slot.userData.reach);
        assert.ok(slot.userData.reach <= 0.5 + extra);
      }
      bare(hand, true);
      assert.ok(hand.bareSkin!.visible && !hand.glove.visible);
      bare(hand, false);
      assert.ok(!hand.bareSkin!.visible && hand.glove.visible);
      const cut = structuredClone(worker.dress.cut(worker.j));
      const j = rig();
      const live = new Dress(j.root);
      live.fromCut(j, cut);
      const meshes = (dress: InstanceType<typeof Dress>) => {
        const it = dress.hang(materials);
        let step = it.next();
        while (!step.done) step = it.next();
        return step.value;
      };
      const expected = meshes(local.dress);
      const got = meshes(live);
      assert.equal(got.length, expected.length);
      for (const [i, mesh] of expected.entries()) {
        const shape = got[i].geometry;
        assert.equal(got[i].name, mesh.name);
        // Both paths must hand Bulwark a moving, bounded body. Leaving a
        // skin without a root means drawing it even behind the camera.
        assert.ok(mesh.userData.drawnOn === local.j.root);
        assert.ok(got[i].userData.drawnOn === j.root);
        shape.computeBoundingSphere();
        const sphere = shape.boundingSphere!;
        const extent = sphere.center.length() + sphere.radius;
        assert.ok(got[i].userData.reach > extent + 8, 'whole outfit and its shadow');
        assert.ok(got[i].userData.reach < 12, 'finite near-body bound');
        assert.deepEqual(shape.index!.array, mesh.geometry.index!.array);
        for (const [name, attr] of Object.entries(mesh.geometry.attributes)) {
          assert.deepEqual(shape.attributes[name].array, attr.array, name);
        }
      }
    }
  } finally {
    await vite.close();
  }
});

test('a wall of books matches the separate covers and pages, including a tilted volume', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const books = await vite.ssrLoadModule('/src/world/books.ts') as typeof import('../../../src/world/books.ts');
    type Engine = typeof import('../../../src/engine/api/index.ts');
    const api = await vite.ssrLoadModule('/src/engine/api/index.ts') as Engine;
    const rows = books.shelvingOf();
    assert.equal(books.shelfGeometry(rows).next().value, null);
    const { cover, pages } = books.bookModel();
    const expected = [];
    for (let i = 0; i < 17; i++) {
      const design = i < 9 ? 0 : 4;
      const at = new api.Mat4().makeRotationZ(0.1 * i).multiply(new api.Mat4().makeScale(0.04, 0.3, 0.2));
      at.setPosition(i, 1, 2);
      const colour = new api.Color(0x7a1e16);
      rows[design].matrices.push(at);
      rows[design].colours.push(colour);
      for (const shape of [cover, pages]) {
        const part = shape.clone().applyMatrix4(at);
        const uv = part.attributes.uv;
        const rgb = new Float32Array(uv.count * 3);
        for (let v = 0; v < uv.count; v++) {
          if (shape === pages) uv.setXY(v, 328 / 336, 0.5);
          else uv.setXY(v, (64 * design + 64 * uv.getX(v)) / 336, uv.getY(v));
          rgb.set(shape === pages ? [1, 1, 1] : [colour.r, colour.g, colour.b], v * 3);
        }
        part.setAttribute('color', new api.Attribute(rgb, 3));
        expected.push(part);
      }
    }
    const steps = books.shelfGeometry(rows);
    let step = steps.next();
    assert.ok(!step.done);
    while (!step.done) step = steps.next();
    assert.ok(step.value);
    const reference = api.mergeGeometries(expected);
    for (const name of ['position', 'normal', 'uv', 'color']) {
      assert.deepEqual(step.value.attributes[name].array, reference.attributes[name].array, name);
    }
  } finally {
    await vite.close();
  }
});
