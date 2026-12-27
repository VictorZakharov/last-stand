// Exercise the actual trims that were missed when only the later mesh could see a pair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

test('curio trims clear the faces under them', async () => {
  const host = await gameHost({ width: 800, height: 600 });
  try {
    const { Node } = await host.load('/src/engine/api/index.ts');
    const { drawnOf, overlapping } = await host.load('/tools/lab/page/decorOverlaps.ts');
    const pieces = [
      'anchor', 'armillary', 'dragonEgg', 'fan', 'inkwellSet', 'lyre', 'moth',
      'musicBox', 'peacock', 'runeTablet', 'tower', 'violin', 'windmill',
    ];
    const problems = [];
    for (const piece of pieces) {
      const { model } = await host.load('/src/world/decor/' + piece + '.ts');
      const root = new Node();
      model(root);
      const pairs = overlapping(drawnOf(root));
      if (pairs.length) problems.push(piece + ' ' + pairs.length + ' ' + pairs.slice(0, 5).join('; '));
    }
    assert.equal(problems.join('\n'), '');
  } finally {
    await host.close();
  }
});
