// Static castle batches have thousands of tiny parts. A flat list avoids cloning and
// walking a general scene graph (materials, nested attributes and transforms) twice.
import { Attribute, Box3, Geometry, InstancedMesh, keepTurn, type Material, Mat4, Mesh, Node, Sphere, turnOf, Vec3 } from '../../engine/api/index.ts';
import type { GreenMats } from './gardenMaps';
import type { CastleMats } from './mats';
import type { Pieces } from './scenery';

function describe(geometry: Geometry) {
  const attributes = Object.entries(geometry.attributes).map(([name, { array, itemSize, normalized }]) => {
    return { name, array, itemSize, normalized };
  });
  const index = geometry.index?.array;
  // Measure the finished vertex buffer once. Some recipes edit positions after
  // computing intermediate bounds, so don't forward those unchecked.
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const box = geometry.boundingBox!, ball = geometry.boundingSphere!;
  const bounds = { min: box.min.toArray(), max: box.max.toArray(), center: ball.center.toArray(), radius: ball.radius };
  return { attributes, index, bounds, groups: geometry.groups, range: geometry.drawRange, data: geometry.userData };
}

function describeNode(node: Node, parent: number, shape: (geometry: Geometry) => number) {
  const mesh = node instanceof Mesh ? node : null;
  if (mesh instanceof InstancedMesh) throw new Error('Castle instances need their placement data');
  const shadow = mesh?.userData.bakedCaster === true;
  const material = mesh && !Array.isArray(mesh.material) ? mesh.material : null;
  if (mesh && (!material || (!shadow && !material.userData.slot))) throw new Error('Unknown castle material');
  return {
    parent, name: node.name, at: node.position.toArray(), turn: turnOf(node), scale: node.scale.toArray(),
    matrix: node.matrixAutoUpdate ? null : node.matrix.toArray(), mask: node.layers.mask,
    cast: node.castShadow, receive: node.receiveShadow, visible: node.visible, order: node.renderOrder,
    data: node.userData, shape: mesh ? shape(mesh.geometry) : -1,
    slot: material && !shadow ? material.userData.slot as keyof CastleMats | 'hedge' | 'tuft' : null,
    side: material?.side, shadowSide: material?.shadowSide,
  };
}

export function flatten({ group, stretches, cuts, solids, perches, obstacles, fountain, stairs, keep, land }: Pieces) {
  const geometries = new Map<Geometry, number>();
  const shapes: ReturnType<typeof describe>[] = [];
  const shape = (geometry: Geometry) => {
    let index = geometries.get(geometry);
    if (index === undefined) {
      index = shapes.push(describe(geometry)) - 1;
      geometries.set(geometry, index);
    }
    return index;
  };
  const ids = new Map<Node, number>();
  const nodes: ReturnType<typeof describeNode>[] = [];
  group.traverse((node) => {
    ids.set(node, nodes.length);
    nodes.push(describeNode(node, node.parent ? ids.get(node.parent)! : -1, shape));
  });
  const value = {
    land: land && {
      trees: land.trees,
      rocks: land.rocks.map(({ mine, coarse, fine }) => ({ mine, coarse: shape(coarse), fine: shape(fine) })),
    },
    fountain: fountain && { basin: shape(fountain.basin), tiers: shape(fountain.tiers) },
    nodes, shapes, obstacles, perches: perches.map((v) => v.toArray()),
    keep: keep && ids.get(keep),
    stairs: stairs?.map(({ upper, shell }) => ({ upper: ids.get(upper)!, shell: ids.get(shell)! })),
    cuts: cuts.map(({ node, on, ...cut }) => ({ ...cut, node: ids.get(node)!, on: on && ids.get(on) })),
    stretches: stretches.map(({ node, frame }) => ({ node: ids.get(node)!, frame })),
    solids: solids.map(({ geometry, at, ...solid }) => ({ ...solid, geometry: shape(geometry), at: at.toArray() })),
  };
  // IndexedDB and postMessage both pay per backing store. Keep one per batch,
  // retaining the exact typed views (including 16-bit indices beside float positions).
  const aligned = (bytes: number) => Math.ceil(bytes / 8) * 8;
  let length = 0;
  for (const { attributes, index } of shapes) {
    if (index) length += aligned(index.byteLength);
    for (const { array } of attributes) length += aligned(array.byteLength);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  function store<A extends Attribute['array']>(array: A): A {
    const View = array.constructor as new (buffer: ArrayBuffer, offset: number, count: number) => A;
    const view = new View(bytes.buffer, offset, array.length);
    bytes.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), offset);
    offset += aligned(array.byteLength);
    return view;
  }
  for (const shape of shapes) {
    if (shape.index) shape.index = store(shape.index);
    for (const a of shape.attributes) a.array = store(a.array);
  }
  return { value: { ...value, buffer: bytes.buffer }, transfer: [bytes.buffer] };
}

export type Batch = ReturnType<typeof flatten>['value'];

export function* restore(batch: Batch, mats: CastleMats,
  casterMaterial?: (side: Material['side'], shadowSide: Material['shadowSide']) => Material, green?: GreenMats, unbaked = false): Generator<void, Pieces> {
  const shapes: Geometry[] = [];
  for (const { attributes, index, bounds, groups, range, data } of batch.shapes) {
    const geometry = new Geometry();
    for (const a of attributes) geometry.setAttribute(a.name, new Attribute(a.array, a.itemSize, a.normalized));
    if (index) geometry.setIndex(new Attribute(index, 1));
    geometry.groups = groups;
    geometry.setDrawRange(range.start, range.count);
    geometry.boundingBox = new Box3(new Vec3().fromArray(bounds.min), new Vec3().fromArray(bounds.max));
    geometry.boundingSphere = new Sphere(new Vec3().fromArray(bounds.center), bounds.radius);
    geometry.userData = data;
    shapes.push(geometry);
    if (shapes.length % (unbaked ? 32 : 128) === 0) yield;
  }
  const nodes: Node[] = [];
  const casters: Mesh[] = [];
  for (const entry of batch.nodes) {
    let node: Node;
    if (entry.slot) {
      const material = entry.slot === 'hedge' || entry.slot === 'tuft' ? green?.[entry.slot] : mats[entry.slot];
      if (!material) throw new Error('Missing castle material: ' + entry.slot);
      // Only a baked batch has already used the face direction to cast shadows.
      if (!unbaked && (entry.side !== material.side || entry.shadowSide !== material.shadowSide)) {
        throw new Error('Castle material changed face direction: ' + entry.slot);
      }
      node = new Mesh(shapes[entry.shape], material);
    } else if (entry.shape >= 0 && entry.side !== undefined && entry.data.bakedCaster && casterMaterial) {
      const caster = new Mesh(shapes[entry.shape], casterMaterial(entry.side, entry.shadowSide ?? null));
      casters.push(caster);
      node = caster;
    } else if (entry.shape >= 0) throw new Error('Missing castle material');
    else node = new Node();
    node.name = entry.name;
    node.position.fromArray(entry.at);
    keepTurn(node, entry.turn);
    node.scale.fromArray(entry.scale);
    if (entry.matrix) {
      node.matrixAutoUpdate = false;
      node.matrix.fromArray(entry.matrix);
    }
    node.layers.mask = entry.mask;
    node.castShadow = entry.cast;
    node.receiveShadow = entry.receive;
    node.visible = entry.visible;
    node.renderOrder = entry.order;
    node.userData = entry.data;
    if (entry.data.posts) node.userData.posts = entry.data.posts.map(({ x, y, z }: Vec3) => new Vec3(x, y, z));
    if (entry.parent >= 0) nodes[entry.parent].add(node);
    nodes.push(node);
    if (nodes.length % (unbaked ? 32 : 128) === 0) yield;
  }
  for (const caster of casters) caster.userData.noBake = true;
  return {
    casters,
    land: batch.land && {
      trees: batch.land.trees,
      rocks: batch.land.rocks.map(({ mine, coarse, fine }) => ({ mine, coarse: shapes[coarse], fine: shapes[fine] })),
    },
    keep: batch.keep === undefined ? undefined : nodes[batch.keep],
    stairs: batch.stairs?.map(({ upper, shell }) => ({ upper: nodes[upper], shell: nodes[shell] })),
    group: nodes[0], obstacles: batch.obstacles, perches: batch.perches.map((v) => new Vec3().fromArray(v)),
    fountain: batch.fountain && { basin: shapes[batch.fountain.basin], tiers: shapes[batch.fountain.tiers] },
    cuts: batch.cuts.map(({ node, on, ...cut }) => ({ ...cut, node: nodes[node], on: on === undefined ? undefined : nodes[on] })),
    stretches: batch.stretches.map(({ node, frame }) => ({ node: nodes[node], frame })),
    solids: batch.solids.map(({ geometry, at, ...solid }) => ({ ...solid, geometry: shapes[geometry], at: new Mat4().fromArray(at) })),
  };
}
