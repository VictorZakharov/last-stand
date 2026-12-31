// A ray meets a body's mesh by its tree of boxes (entities/models/hullHit.ts) where it meets it triangle by triangle,
// every vertex posed: the crosshair, a shot and a headshot read the first, and a box that let a ray through where a
// posed triangle lies would put the aim on the floor behind a foe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Attribute, BackSide, Bone, DoubleSide, FrontSide, Geometry, Mesh, Node, Raycaster, Skeleton, SkinnedMesh,
  UnlitMaterial, Vec3,
} from '../../../src/engine/api/index.ts';
import { bodyHit, hullHit } from '../../../src/entities/models/hullHit.ts';
import { hullTreeOf } from '../../../src/entities/models/hullTree.ts';

/** a body's joints in a chain, how far apart (m), and the points round it and along it */
const JOINTS = 6;
const APART = 0.3;
const ROUND = 24;
const ALONG = 60;
/** the rays cast at each pose, and how near two ways of meeting must agree (m) */
const RAYS = 90;
const SAME = 1e-5;
/** a tree's walk may pose this share of the triangles a ray, on the average, at the most */
const POSED_MOST = 0.05;

/** a seeded random number in [0, 1), the same every run */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** a lumpy tube along +y, its points skinned to the joints either side of them (and a third, now and then) */
function tube(random, skinned) {
  const points = [];
  const bones = [];
  const weights = [];
  const corners = [];
  for (let ring = 0; ring <= ALONG; ring++) {
    const along = ring / ALONG * (JOINTS - 1);
    const joint = Math.min(JOINTS - 2, Math.floor(along));
    for (let step = 0; step < ROUND; step++) {
      const way = step / ROUND * Math.PI * 2;
      const radius = 0.12 + random() * 0.03;
      points.push(Math.cos(way) * radius, along * APART, Math.sin(way) * radius);
      const third = random() < 0.1 ? 0.2 : 0;
      const share = (along - joint) * (1 - third);
      bones.push(joint, joint + 1, Math.max(0, joint - 1), 0);
      weights.push(1 - third - share, share, third, 0);
      if (ring === ALONG) continue;
      const here = ring * ROUND + step;
      const beside = ring * ROUND + (step + 1) % ROUND;
      corners.push(here, here + ROUND, beside, beside, here + ROUND, beside + ROUND);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(points), 3));
  geometry.setIndex(new Attribute(new Uint16Array(corners), 1));
  if (skinned) {
    geometry.setAttribute('skinIndex', new Attribute(new Uint16Array(bones), 4));
    geometry.setAttribute('skinWeight', new Attribute(new Float32Array(weights), 4));
  }
  return geometry;
}

/** a skinned tube on its chain of joints under a root, and the joints to pose */
function skinnedBody(random, side) {
  const root = new Node();
  const joints = Array.from({ length: JOINTS }, (_, at) => {
    const joint = new Bone();
    joint.position.y = at ? APART : 0;
    return joint;
  });
  joints.reduce((parent, joint) => (parent.add(joint), joint), root);
  const mesh = new SkinnedMesh(tube(random, true), new UnlitMaterial({ side }));
  root.add(mesh);
  mesh.bind(new Skeleton(joints));
  return { root, joints, mesh };
}

/** a ray from about the body's middle's side, at some point near it */
function rayAt(random, middle) {
  const spread = () => random() - 0.5;
  const from = middle.clone().add(new Vec3(spread(), spread(), spread()).normalize().multiplyScalar(4));
  const at = middle.clone().add(new Vec3(spread(), spread() * 2, spread()));
  return new Raycaster(from, at.sub(from).normalize());
}

/** the nearest `mesh` is met at triangle by triangle, or null */
function plainHit(mesh, ray) {
  const hits = [];
  mesh.raycast(ray, hits);
  return hits.reduce((best, hit) => (best && best.distance <= hit.distance ? best : hit), null);
}

/** `RAYS` rays at `mesh` met both ways alike; how many met it */
function alike(mesh, random, middle, what) {
  let met = 0;
  for (let at = 0; at < RAYS; at++) {
    const ray = rayAt(random, middle);
    const plain = plainHit(mesh, ray);
    const hull = hullHit(mesh, ray);
    assert.equal(Boolean(hull), Boolean(plain), `${what}, ray ${at}: met`);
    if (!plain) continue;
    met++;
    assert.ok(
      Math.abs(hull.distance - plain.distance) < SAME,
      `${what}, ray ${at}: ${hull.distance} ${plain.distance}`
    );
  }
  assert.ok(met > RAYS / 20, `${what}: only ${met} rays met it`);
}

test('a posed body is met where its triangles are, from either side of its faces', () => {
  const random = seeded(7);
  for (const side of [FrontSide, BackSide, DoubleSide]) {
    const { root, joints, mesh } = skinnedBody(random, side);
    for (let pose = 0; pose < 3; pose++) {
      root.position.set(random() * 9, random(), random() * 9);
      root.rotation.set(0, random() * 6, 0);
      root.scale.setScalar(0.7 + random());
      for (const joint of joints) joint.rotation.set(random() - 0.5, random() - 0.5, random() - 0.5);
      alike(mesh, random, joints[3].getWorldPosition(new Vec3()), `side ${side}, pose ${pose}`);
    }
  }
});

test('a body of several meshes on one skeleton is met as each of its meshes is, those left out let through', () => {
  const random = seeded(17);
  const { root, joints, mesh } = skinnedBody(random, FrontSide);
  const other = new SkinnedMesh(tube(random, true), new UnlitMaterial({ side: DoubleSide }));
  root.add(other);
  other.bind(mesh.skeleton, mesh.bindMatrix);
  other.geometry.translate(0.1, 0.05, 0);
  for (const joint of joints) joint.rotation.set(random() - 0.5, random() - 0.5, random() - 0.5);
  const body = { meshes: [mesh, other], geometries: [mesh.geometry, other.geometry] };
  const middle = joints[3].getWorldPosition(new Vec3());
  let met = 0;
  for (let at = 0; at < RAYS; at++) {
    const ray = rayAt(random, middle);
    const each = [hullHit(mesh, ray), hullHit(other, ray)];
    for (const solid of [1, 2, 3]) {
      const wanted = each.filter((hit, slot) => hit && solid >> slot & 1).sort((a, b) => a.distance - b.distance)[0];
      const hit = bodyHit(body, ray, solid);
      assert.equal(hit?.object, wanted?.object, `ray ${at}, meshes ${solid}`);
      if (!wanted) continue;
      met++;
      assert.ok(Math.abs(hit.distance - wanted.distance) < SAME);
      assert.equal(hit.joint, wanted.joint, `ray ${at}: the joint`);
    }
  }
  assert.ok(met > RAYS / 20, `only ${met} met it`);
});

test('a rigid mesh is met where its triangles are, mirrored too', () => {
  const random = seeded(11);
  for (const mirror of [1, -1]) {
    for (const side of [FrontSide, BackSide, DoubleSide]) {
      const mesh = new Mesh(tube(random, false), new UnlitMaterial({ side }));
      mesh.position.set(2, 1, -3);
      mesh.rotation.set(0.4, 1.2, -0.3);
      mesh.scale.set(mirror * 0.8, 1.1, 0.9);
      alike(mesh, random, mesh.localToWorld(new Vec3(0, 0.75, 0)), `side ${side}, mirror ${mirror}`);
    }
  }
});

test('a ray within its span alone', () => {
  const random = seeded(3);
  const { mesh, joints } = skinnedBody(random, DoubleSide);
  const middle = joints[3].getWorldPosition(new Vec3());
  const ray = new Raycaster(middle.clone().add(new Vec3(4, 0, 0)), new Vec3(-1, 0, 0));
  const first = hullHit(mesh, ray);
  assert.ok(first && Math.abs(first.distance - 3.87) < 0.05);
  ray.near = first.distance + 0.01;
  const second = hullHit(mesh, ray);
  assert.ok(second && second.distance > 4, 'its far side past its near one');
  ray.near = 0;
  ray.far = first.distance - 0.01;
  assert.equal(hullHit(mesh, ray), null, 'nothing before it');
});

test('a tree holds each triangle once, and its boxes what is inside them', () => {
  const geometry = tube(seeded(5), true);
  const tree = hullTreeOf(geometry);
  const triangles = geometry.index.count / 3;
  const key = (list, at) => [list[at], list[at + 1], list[at + 2]].join();
  const wanted = Array.from({ length: triangles }, (_, at) => key(geometry.index.array, at * 3)).sort();
  const had = Array.from({ length: triangles }, (_, at) => key(tree.corners, at * 3)).sort();
  assert.deepEqual(had, wanted);
  const heldAll = tree.held.reduce((sum, count) => sum + count, 0);
  assert.equal(heldAll, triangles, 'held by the leaves');
  for (let box = 0; box < tree.count; box++) {
    const bones = new Set(tree.sets[tree.boneSet[box]]);
    for (let under = box; under < tree.past[box]; under++) {
      for (const bone of tree.sets[tree.boneSet[under]]) assert.ok(bones.has(bone), `box ${box}'s bones`);
      for (let axis = 0; axis < 3; axis++) {
        const [middle, half] = [tree.boxes[box * 6 + axis], tree.boxes[box * 6 + 3 + axis]];
        const [inner, innerHalf] = [tree.boxes[under * 6 + axis], tree.boxes[under * 6 + 3 + axis]];
        assert.ok(Math.abs(inner - middle) + innerHalf <= half + 1e-4, `box ${box} round box ${under}`);
      }
    }
  }
});

test('a ray poses a few of a body\'s triangles', () => {
  const random = seeded(13);
  const { mesh, joints } = skinnedBody(random, FrontSide);
  const middle = joints[3].getWorldPosition(new Vec3());
  const position = mesh.geometry.attributes.position;
  const read = position.getX.bind(position);
  hullHit(mesh, rayAt(random, middle));
  let posed = 0;
  position.getX = (at) => (posed++, read(at));
  for (let at = 0; at < RAYS; at++) hullHit(mesh, rayAt(random, middle));
  const share = posed / 3 / RAYS / (mesh.geometry.index.count / 3);
  assert.ok(posed > 0 && share < POSED_MOST, `${(share * 100).toFixed(1)}% of its triangles a ray`);
});
