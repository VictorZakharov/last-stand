// Every foe's joints, posed with its surface out as the Patch build has it, beside the native fight's own body.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyAlone } from '../fight/bodies.ts';
import { bodyTables, gameBodies } from '../fight/gameBodies.ts';
import { omitPresentation } from './presentation.ts';
import { FOES as bandits } from '../../src/data/foes/highwaymen.ts';
import { FOES as wolves } from '../../src/data/foes/roadWolf.ts';

const game = await gameBodies();
// The build still needs accurate input models. Compare those independently of
// the combat bodies the two servers actually construct from the measurements.
const table = bodyTables(game);
const patch = await gameBodies([omitPresentation(false)], { ...table, __MEASURING__: 'true' });
const room = await gameBodies([omitPresentation()], table);
const measured = JSON.parse(table.__REACHES__);

test('every enemy refuses animation and has its measured contacts at any size and facing', () => {
  assert.deepEqual(room.models, game.models);
  for (const id of room.models) {
    const model = room.buildModel(id), { root } = model, values = measured[id];
    assert.equal(model.pose, undefined, id);
    assert.equal(model.joints, undefined, id);
    if (id === 'rootmother') {
      assert.equal(root.userData.thrown, undefined);
      assert.ok(root.userData.cage.roots.length > 0);
      assert.ok(root.userData.burrow.ridge && root.userData.bury.depth === 0);
    }
    if (id === 'stag') assert.ok(root.userData.stakes.length > 0);
    assert.throws(() => model.animate({}), /Enemy animation in a fight worker/, id);
    assert.equal(model.height, values.height, id);
    assert.equal(root.scale.x, values.scale, id);
    root.position.set(4, 3, 5);
    root.scale.multiplyScalar(1.75);
    root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    const check = (node, [x, y, z]) => {
      const at = node.getWorldPosition(root.position.clone()), scale = root.scale.x;
      assert.ok(Math.hypot(at.x - 4 - z * scale, at.y - 3 - y * scale, at.z - 5 + x * scale) < 1e-5, id);
    };
    for (const key of ['head', 'tip', 'release', 'throwHand', 'stone', 'tines']) {
      if (values[key]) check(model[key] ?? root.userData[key], values[key]);
    }
    if (id !== 'stag') continue;
    const data = root.userData;
    for (const [action, pair] of [['kick', data.hindHooves], ['stamp', data.foreHooves], ['strike', data.strikeHooves]]) {
      assert.equal(pair.length, 2);
      pair.forEach((node, i) => check(node, values[action][i]));
    }
    assert.ok(data.gore.length > 1);
    assert.notDeepEqual(values.gore.at(-1), values.gore[0]);
    data.gore.forEach((tips, step) => tips.forEach((tip, i) => check(tip, values.gore[step][i])));
  }
  assert.ok(measured.witch.tip && measured.brute.release && measured.twinslab.throwHand && measured.sentinel.stone);
});

/** The first number the two runs of poses differ at, or none. */
function firstDifference(real, bare) {
  if (real.places.length !== bare.places.length) return `${real.count} joints became ${bare.count}`;
  const at = real.places.findIndex((n, i) => Math.abs(n - bare.places[i]) > 1e-5);
  if (at < 0) return null;
  const joint = Math.floor(at / 16) % real.count, pose = Math.floor(at / 16 / real.count);
  return `joint ${joint} at pose ${pose}: ${real.places[at]} became ${bare.places[at]}`;
}

test('the surface swaps work for every foe, including road encounters', () => assert.deepEqual(patch.models, game.models));

test('the shipped arena registry omits only the quest-only road bodies', async () => {
  const road = Object.values({ ...bandits, ...wolves });
  assert.ok(road.every(({ def }) => def.questOnly));
  const excluded = new Set(road.map(({ def }) => def.model));
  const arena = await gameBodies([omitPresentation(true, false, { arenaOnly: true })], table);
  assert.deepEqual(arena.models, game.models.filter(id => !excluded.has(id)));
});

for (const id of game.models) {
  test(`${id} stands, moves and falls on the same joints`, () => {
    const real = game.poses(id), bare = patch.poses(id);
    assert.equal(firstDifference(real, bare), null);
    assert.deepEqual(bare.named, real.named);
    assert.ok(new Set(real.places).size > real.count, 'the poses moved nothing');
  });
}

test('each body reaches as far as the native fight measures it, at any size', () => {
  const real = game.reaches(), bare = patch.reaches();
  for (const id of game.models) for (const key of ['top', 'out', 'crown']) assert.ok(Math.abs(real[id][key] - bare[id][key]) < 1e-9, id);
});

test('a joint out of place is caught', () => {
  const real = game.poses('husk'), moved = { ...real, places: [...real.places] };
  moved.places[real.count * 16 * 3 + 12] += 1e-3;
  assert.match(firstDifference(real, moved), /joint 0 at pose 3/);
});

test('a surface that drew from the stream leaves its draws behind', () => {
  const source = `import { mulberry } from '../../util'; import { Sculpt } from './shapes';
    export function build() { const r = mulberry(1), S = new Sculpt();
      for (let i = 0; i < 3; i++) S.add(sphere(r()), i % 2 ? skin : r());
      return joint(root, r(), 0, 0); }`;
  const bare = bodyAlone(source, 'G:/game/src/entities/models/some.ts');
  assert.doesNotMatch(bare, /S\.add/);
  assert.match(bare, /r\(\)[^]*r\(\)[^]*joint\(root, r\(\)/);
});
