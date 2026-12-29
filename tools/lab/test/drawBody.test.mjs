// A hero drawn in Node (headless/drawBody.mjs): what is nearer covers what is behind, each leg in its own colour, a
// skinned mesh where its bones have it, and a view it doesn't have said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { BodyDrawing } from '../headless/drawBody.mjs';
import { Mat4 } from '../../../src/engine/api/math/mat4.ts';

const AT = { x: 0, y: 1, z: 0 };
const BACKGROUND = 58;

/** A square in the plane facing +z (`side` m), its middle at `middle`. */
function square(middle, side, extra = {}) {
  const [x, y, z] = middle, half = side / 2;
  const corners = [[x - half, y - half, z], [x + half, y - half, z], [x + half, y + half, z], [x - half, y + half, z]];
  const attributes = { position: attribute(corners), ...extra.attributes };
  return {
    isMesh: true,
    layers: { mask: 1 },
    matrixWorld: new Mat4(),
    material: { color: { r: 1, g: 1, b: 1 } },
    geometry: { index: { array: [0, 1, 2, 0, 2, 3] }, getAttribute: (name) => attributes[name] },
    ...extra.mesh,
  };
}

const attribute = (rows) => ({ count: rows.length, getComponent: (row, part) => rows[row][part] });

/** The colour at `x`, `y` (m from the middle) of a body of `meshes` seen from the front. */
async function colourAt(meshes, joints, x, y, view = 'front') {
  const root = { traverseVisible: (each) => meshes.forEach(each) };
  const [picture] = new BodyDrawing(root, joints).from([view], AT, 0);
  const canvas = createCanvas(picture.width, picture.height), pen = canvas.getContext('2d');
  pen.drawImage(await loadImage(picture.url), 0, 0);
  const metre = picture.height / 2.5;
  const seen = pen.getImageData(picture.width / 2 + x * metre, picture.height / 2 - y * metre, 1, 1).data;
  return [seen[0], seen[1], seen[2]];
}

test('his left leg is blue and his right one red, and the nearer covers the other', async () => {
  const joints = { thighL: {}, thighR: {} };
  const left = square([0, 1, 0], 0.6, { mesh: { parent: joints.thighL } });
  const right = square([0, 1, 0.3], 0.3, { mesh: { parent: joints.thighR } });
  const [middleRed, , middleBlue] = await colourAt([right, left], joints, 0, 0);
  const [edgeRed, , edgeBlue] = await colourAt([right, left], joints, 0.25, 0);
  assert.ok(middleRed > middleBlue + 40, 'the right leg, nearer, is red');
  assert.ok(edgeBlue > edgeRed + 40, 'the left leg, round it, is blue');
  const [fromBehindRed, , fromBehindBlue] = await colourAt([right, left], joints, 0, 0, 'back');
  assert.ok(fromBehindBlue > fromBehindRed + 40, 'from behind the left leg covers it');
});

test('a skinned mesh is drawn where its bone has it', async () => {
  const bone = { matrixWorld: new Mat4().makeTranslation(0.5, 0, 0) };
  const skinned = square([0, 1, 0], 0.3, {
    attributes: {
      skinIndex: attribute(Array(4).fill([0, 0, 0, 0])),
      skinWeight: attribute(Array(4).fill([1, 0, 0, 0])),
    },
    mesh: {
      isSkinnedMesh: true,
      bindMatrix: new Mat4(),
      bindInverseNow: () => new Mat4(),
      skeleton: { bones: [bone], boneInverses: [new Mat4()] },
    },
  });
  const [moved] = await colourAt([skinned], {}, 0.5, 0);
  const [left] = await colourAt([skinned], {}, 0, 0.05);
  assert.ok(moved > BACKGROUND + 60, 'it is where its bone went');
  assert.ok(Math.abs(left - BACKGROUND) < 12, 'and not where it was bound');
});

test('a view it has not got is said', () => {
  const drawing = new BodyDrawing({ traverseVisible: () => {} }, {});
  assert.throws(() => drawing.from(['beneath'], AT, 0), /no view beneath/);
});
