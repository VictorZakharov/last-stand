// A hero stands to the war table's hourglass within a hand of its brass: the table's own circles must let him there, or
// he walks at it, never comes within the flip's 12 mm and gives up (as from 2026-12-21 to 2026-12-29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** the flip starts within this of its stand (m: `updateHourglass` in src/game/hourglass.ts) */
const STARTS = 0.012;

test('the war table lets a hero stand to its hourglass', async () => {
  const host = await gameHost({ width: 800, height: 600 });
  try {
    const { Node } = await host.load('/src/engine/api/index.ts');
    const { begin } = await host.load('/src/world/rooms.ts');
    const { buildWarTable } = await host.load('/src/world/warTable.ts');
    const { WAR_TABLE_AT, HOUSE } = await host.load('/src/data/houses/records.ts');
    const { HERO_RADIUS } = await host.load('/src/data/balance.ts');
    const { M } = begin('records', new Node(), 1);
    const room = new Node();
    const circles = [];
    buildWarTable(room, M, WAR_TABLE_AT.x, WAR_TABLE_AT.z, circles, room);
    const [x, z] = HOUSE.objects(HOUSE.half).find(({ id }) => id === 'hourglass').stand;
    const short = Math.max(...circles.map((c) => c.r + HERO_RADIUS - Math.hypot(c.x - x, c.z - z)));
    assert.ok(short < STARTS / 2, `held ${(short * 1000).toFixed(0)} mm short of it`);
  } finally {
    await host.close();
  }
});
