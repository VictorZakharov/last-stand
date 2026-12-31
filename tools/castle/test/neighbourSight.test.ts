// Build just the keep's real partitions, including the upper floor's
// walk-only hulls. No room, actors, painted textures or renderer required.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Castle speech respects the current floor, open arches, stairs and raised gate', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    define: { 'self.location.pathname': "'/'", 'location.search': "'?hour=12'" },
    plugins: [{
      name: 'neighbour-sight',
      transform(_code, id) {
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev:0}, TRAMPLES_FROM = Infinity';
        if (id.endsWith('/core/renderer.ts')) return 'export const viewMode = {};';
        if (id.endsWith('/fx/particles.ts')) return 'export const particles = {};';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (path: string) => vite.ssrLoadModule('/src/' + path + '.ts');
  const { connects } = await load('game/neighbourSight');
  const { G } = await load('state');
  const { Vec3, Node, LitMaterial, Mat4 } = await load('engine/api/index');
  const { box } = await load('engine/api/shapes/index');
  const { hullOf } = await load('world/hull');
  const { FloorWall } = await load('world/castle/floorWall');
  const { innerWalls } = await load('world/castle/innerWalls');
  const { HALL, KEEP_HANDS, UPPER } = await load('data/castleKeep');
  const { KEEP_PLAN } = await load('data/castleRooms');
  const { setRelief, setAloft } = await load('world/ground');
  const { lineClear } = await load('world/navigation');
  const wall = new FloorWall(22, 16.5);
  const stone = new LitMaterial();
  for (const up of [false, true]) {
    const nodes = { between: new Node(), east: new Node(), west: new Node() };
    nodes.east.position.x = HALL.half;
    nodes.east.rotation.y = -Math.PI / 2;
    nodes.west.position.x = -HALL.half;
    nodes.west.rotation.y = Math.PI / 2;
    nodes.west.updateMatrix();
    nodes.east.updateMatrix();
    const solids: import('../../../src/world/castle/innerWalls').Solid[] = [];
    const floor = up ? UPPER.top : 0, high = up ? HALL.high : HALL.sideHigh;
    Array.from(innerWalls(KEEP_PLAN, up, { nodes, stump: new Node(), floor, high, stone, solids }));
    assert.ok(solids.length);
    for (const { geometry, at, name } of solids) {
      const hull = hullOf(geometry);
      wall.addGeometry(hull.geometry, at, false, up ? 'keep' : 'wall', hull.planes, name, up);
    }
  }
  let raised = false;
  const grille = hullOf(box(3, 2, 0.12));
  wall.addGeometry(grille.geometry, new Mat4().makeTranslation(0, 1, 10), false,
    'beyond', grille.planes, 'portcullis', false, () => raised);
  wall.seal();
  G.arena = { room: 'castleKeep', wall, obstacles: [] };
  const flat = (y: number) => new Float32Array(35 * 35).fill(y);
  setRelief({ half: 17, cell: 1, n: 35, heights: flat(0), dais: false,
    upper: { heights: flat(UPPER.top), from: 2.7, top: UPPER.top, stair: [] } });
  const at = (x: number, z: number, y = 1.56) => new Vec3(x, y, z);
  const [x, z] = KEEP_HANDS[2].round[0].at;
  const guard = at(x, z);
  assert.ok(lineClear(x, z, 12.1, z, 0.04, 1.03), 'obstacle circles alone miss the partition');
  assert.ok(!connects(guard, at(12.1, z), 2.48), 'treasury through stone');
  assert.ok(!connects(at(12.1, z), guard, 2.48), 'treasury looking back');
  assert.ok(connects(guard, at(11.9, -0.95), 2.48), 'clear line through the treasury gate');
  assert.ok(connects(at(4.95, -6), at(7, -6), 2.48), 'lower hall arch');
  setAloft(true);
  const upstairs = (z: number) => connects(at(4.95, z, 6.06), at(7, z, 6.06), 2.48);
  assert.ok(!upstairs(-6), 'carried the lower arch to the upper floor');
  assert.ok(upstairs(-4.5), 'upper gallery arch');
  const screen = { x: 6.2, z: -4.5, h: 1.8, r: 0.15, aloft: false };
  G.arena.obstacles.push(screen);
  assert.ok(upstairs(-4.5), 'furniture downstairs');
  screen.aloft = true;
  assert.ok(!upstairs(-4.5), 'tall partition on this floor');
  screen.h = 1.18;
  assert.ok(upstairs(-4.5), 'look over a low divider');
  setAloft(false);
  assert.ok(connects(at(0, -5.5), at(0, -6.8, 2.38), 2.48), 'adjacent on the open flight');
  assert.ok(!connects(at(0, -5.5), at(0, -6.8, 6.06), 2.48), 'different levels');
  G.arena.room = 'castle';
  const across = () => connects(at(0, 9), at(0, 11), 2.48);
  assert.ok(!across(), 'closed grille');
  raised = true;
  assert.ok(across(), 'raised grille');
  raised = false;
  assert.ok(!across(), 'closed mid-conversation');
});
