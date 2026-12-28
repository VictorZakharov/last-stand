// A hero may stay on the lower stair through both changes of shift.
// Exercise actual scene parent and material transitions at a fixed camera.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { UPPER } from '../../../src/data/castleKeep.ts';
import { LitMaterial, Mesh, Node } from '../../../src/engine/api/index.ts';

test('the last wedge belongs to the stair and the deck takes over at its edge', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    type Fade = typeof import('../../../src/world/castle/stairFade.ts');
    type Gallery = typeof import('../../../src/world/castle/galleryTreads.ts');
    const { fading, onGallery, shownFrom } = await vite.ssrLoadModule('/src/world/castle/stairFade.ts') as Fade;
    const { GalleryTreads } = await vite.ssrLoadModule('/src/world/castle/galleryTreads.ts') as Gallery;
    const stair = new GalleryTreads([]);
    const room = new Node(), deck = new Node(), page = new Node(), torso = new Node();
    room.add(deck, page);
    const move = (z: number) => {
      const level = stair.height(-4.9, z);
      page.position.set(-4.9, level, z);
      const parent = onGallery(level, z) ? deck : room;
      if (page.parent !== parent) parent.add(page);
    };
    const inside = UPPER.north + 0.05, outside = UPPER.north - 0.2;
    await t.test('both directions with the gallery cut away', () => {
      deck.visible = false;
      move(outside);
      assert.equal(page.position.y, UPPER.top, 'the projected pitch reaches the top early');
      assert.ok(page.parent === room);
      move(UPPER.north);
      assert.ok(page.parent === deck);
      move(inside);
      assert.ok(page.parent === deck);
      move(outside);
      assert.ok(page.parent === room);
      assert.ok(onGallery(UPPER.top), 'upstairs rooms away from the stair');
      deck.visible = true;
    });

    const metal = new LitMaterial(), cloth = new LitMaterial({ opacity: 0.8 });
    const belt = new Mesh(undefined, metal), shirt = new Mesh(undefined, cloth);
    const rail = new Mesh(undefined, metal);
    deck.add(rail);
    page.add(torso);
    torso.add(belt, shirt);
    const show = fading([deck]);
    const part = shownFrom(1.5, 0);
    await t.test('a worker arriving during a partial fade adopts its current share', () => {
      assert.ok(part > 0 && part < 1);
      show(part);
      assert.ok(belt.material === metal && rail.material !== metal);
      move(inside);
      assert.ok(belt.material === rail.material);
      assert.ok(shirt.material !== cloth);
      assert.equal(shirt.material.opacity, part * cloth.opacity);
      assert.equal(shirt.material.depthWrite, false);
    });
    await t.test('a departing worker is solid immediately and stays so across later cuts', () => {
      move(outside);
      assert.ok(belt.material === metal && shirt.material === cloth);
      show(part);
      assert.equal(rail.material.opacity, part);
      show(0.6);
      assert.equal(metal.opacity, 1);
      move(inside);
      assert.equal(shirt.material.opacity, 0.6 * cloth.opacity);
      move(outside);
      show(0);
      assert.ok(rail.material === metal && shirt.material === cloth);
      move(inside);
      assert.ok(belt.material === metal);
      show(part);
      assert.equal(belt.material.opacity, part);
      show(1);
      assert.ok(rail.material === metal && belt.material === metal && shirt.material === cloth);
      assert.equal(metal.depthWrite, true);
    });
  } finally {
    await vite.close();
  }
});
