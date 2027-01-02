// Exercise the actual creature joints and cached geometry without booting the village.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import type { Node, Mesh } from '../../../src/engine/api/index';

test('the grey wolf listens, warns before biting and rests with closed eyes', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'observe-wolf-decisions',
      load(id) {
        if (id.endsWith('/entities/enemyAI.ts')) return `
          export const AI = { melee(e) { e.decision = 'hunt' } }
          export function seek(e, x) { e.decision = x > 0 ? 'scent' : 'home' }
        `;
      },
    }],
  });
  t.after(() => vite.close());
  const load = (name: string) => vite.ssrLoadModule('/src/entities/models/' + name + '.ts');
  const { roadWolfSteps } = await load('roadWolf');
  const { built } = await load('steps');
  const { weather } = await vite.ssrLoadModule('/src/game/weatherState.ts');
  await vite.ssrLoadModule('/src/entities/foes/roadWolf.ts');
  const { AI_TABLE } = await vite.ssrLoadModule('/src/entities/foeKit.ts');
  const animal = {
    brain: { denX: 18, denZ: 25, noseX: 22, noseZ: 25, scent: 4 },
    pos: { x: 19, z: 25 }, target: { pos: { x: 100, z: 25 } },
    toPlayer() { return { dist: this.target.pos.x - this.pos.x }; },
    facing: 0, faceTo(x: number) { this.facing = Math.sign(x - this.pos.x) * Math.PI / 2; }, decision: '',
  };
  function decision(time: number) {
    weather.time = time;
    weather.step(0, true);
    animal.decision = '';
    AI_TABLE.den(animal, 1 / 60);
    return animal.decision;
  }
  assert.equal(decision(100), 'scent');
  assert.equal(decision(180), 'home');
  animal.target.pos.x = 21;
  assert.equal(decision(180), 'hunt', 'a storm should not turn off the encounter');
  weather.time = 0;
  weather.step(0, true);
  let geometry: Mesh['geometry'] | undefined;
  for (const fps of [24, 60]) {
    const wolf = built(roadWolfSteps());
    t.after(() => wolf.dispose());
    const root: Node = wolf.root;
    root.position.set(18, 0, 25);
    const meshes: Mesh[] = [];
    root.traverse(node => {
      if ((node as Mesh).geometry) meshes.push(node as Mesh);
    });
    const triangles = meshes.reduce((sum, { geometry: g }) => sum + (g.index ?? g.attributes.position).count / 3, 0);
    t.diagnostic(`${fps} Hz · ${meshes.length} meshes, ${triangles} triangles`);
    assert.ok(triangles > 0 && triangles < 13056 && meshes.length <= 24);
    if (geometry) assert.equal(meshes[0].geometry, geometry, 'second build missed the shared geometry');
    geometry = meshes[0].geometry;
    const left = root.getObjectByName('Wolf left ear'), right = root.getObjectByName('Wolf right ear');
    const eyes = root.getObjectByName('Wolf eyes');
    assert.ok(left && right && eyes);
    const frame = (time: number, attack = -1, dead = 0) => {
      const action = attack < 0 ? null : { name: 'attack', t: attack, hit: 0.43 };
      wolf.animate({ t: time, dt: 1 / fps, move: 0, phase: 0, action, dead, hit: 0 });
      root.updateMatrixWorld(true);
    };
    let difference = 0, blink = 0, open = 0;
    for (let i = 0; i < 8 * fps; i++) {
      frame(i / fps);
      difference = Math.max(difference, Math.abs(left.rotation.x - right.rotation.x));
      if (eyes.scale.y < 0.25) blink++;
      if (eyes.scale.y > 0.95) open++;
    }
    assert.ok(difference > 0.15 && blink && open > fps * 7, 'independent ears and occasional blink');
    for (let i = 0; i <= fps; i++) {
      const phase = i / fps;
      frame(8 + phase, phase);
      if (phase > 0.24 && phase < 0.43) {
        assert.ok(left.rotation.x < -0.9 && right.rotation.x < -0.9, 'missed the bite warning');
      }
    }
    frame(9.1, -1, 1);
    assert.ok(eyes.scale.y < 0.1);
    const settled = meshes.map(mesh => mesh.matrixWorld.clone());
    frame(10.2, -1, 1);
    for (const [i, mesh] of meshes.entries()) {
      assert.deepEqual(mesh.matrixWorld.elements, settled[i].elements, 'fallen wolf still moves');
    }
    wolf.reset();
    frame(0);
    assert.ok(eyes.scale.y > 0.95, 'pooled eyes stay closed');
    const head = root.getObjectByName('Wolf head')!;
    const neutralEar = left.rotation.x;
    let sway = 0;
    for (let i = 0; i <= fps; i++) {
      weather.time = 171 + i / fps;
      weather.step(0, true);
      frame(i / fps);
      sway = Math.max(sway, Math.abs(head.rotation.z));
    }
    assert.ok(left.rotation.x < neutralEar - 0.27 && sway > 0.16, 'wet wolf never shook off the rain');
    weather.time = 0;
    weather.step(0, true);
    frame(1.01);
    assert.ok(Math.abs(head.rotation.z) < 0.07, 'dry wolf still shaking');
  }
});
